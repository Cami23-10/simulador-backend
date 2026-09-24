import { getSupabaseAdmin } from "../../../../lib/supabase";
import { callClaudeJson, callClaude } from "../../../../lib/anthropic";
import { buildSystemPacienteVirtual, buildSystemEvaluarConsulta } from "../../../../lib/prompts";

// Cada cuantos mensajes del/la estudiante se revisa (liviano, no en cada
// turno) si la consulta ya cubrio lo esencial del guion, para sugerir un
// cierre -nunca forzarlo, ver ConsultaChat.js-.
const CADA_CUANTOS_TURNOS_EVALUAR = 4;

// Un turno del chat del modo "consulta real": el/la estudiante escribe y
// esta ruta hace que la IA responda EN EL ROL de la paciente, usando el
// guion oculto que nunca sale del servidor (ver sanitizeCaseForClient).
export default async function handler(req, res) {
  if (req.method !== "POST") {
    res.setHeader("Allow", ["POST"]);
    return res.status(405).json({ error: "Método no permitido" });
  }

  const { codigo } = req.query;
  const { mensajes } = req.body || {};
  if (!Array.isArray(mensajes) || mensajes.length === 0 || mensajes[mensajes.length - 1].role !== "user") {
    return res.status(400).json({ error: "Falta el mensaje del/la estudiante." });
  }

  const supabase = getSupabaseAdmin();
  if (!supabase) {
    return res.status(501).json({ error: "Supabase todavía no está configurado en este entorno." });
  }

  const { data: sesion, error } = await supabase
    .from("sesiones_vivo")
    .select("estado, expira_en, casos ( data )")
    .eq("codigo", String(codigo).toUpperCase())
    .single();

  if (error || !sesion) {
    return res.status(404).json({ error: "Código no encontrado." });
  }
  if (sesion.estado !== "activa") {
    return res.status(410).json({ error: "Esta sesión ya fue cerrada por el/la profesor/a." });
  }
  if (new Date(sesion.expira_en) < new Date()) {
    return res.status(410).json({ error: "Esta sesión expiró." });
  }

  const caso = sesion.casos.data;
  if (caso.modo !== "consulta" || !caso.guion) {
    return res.status(400).json({ error: "Esta sesión no es de modo consulta real." });
  }

  const system = buildSystemPacienteVirtual(caso.patient, caso.guion);
  const apiMessages = mensajes.map((m) => ({ role: m.role, content: m.text }));

  try {
    let respuesta;
    let examenNuevo = null;
    try {
      const r = await callClaudeJson(system, apiMessages);
      respuesta = r.respuestaPaciente;
      examenNuevo = r.examenNuevo || null;
    } catch (jsonErr) {
      // El modelo no siguio el formato JSON esta vez (pasa ocasionalmente
      // en conversaciones largas): en vez de cortar la consulta, se usa el
      // texto crudo tal cual como respuesta de la paciente. Solo se pierde
      // la revelacion de examenNuevo en ese turno puntual, no la conversacion.
      if (!jsonErr.rawText) throw jsonErr;
      respuesta = jsonErr.rawText.trim();
    }

    const turnoEstudiante = mensajes.filter((m) => m.role === "user").length;
    let sugerirCierre = false;
    if (turnoEstudiante % CADA_CUANTOS_TURNOS_EVALUAR === 0) {
      const transcripcion = [...mensajes, { role: "assistant", text: respuesta }]
        .map((m) => (m.role === "user" ? "Estudiante" : "Paciente") + ": " + m.text)
        .join("\n");
      try {
        const evalR = await callClaude(buildSystemEvaluarConsulta(caso.guion), transcripcion);
        sugerirCierre = !!evalR.cubierto;
      } catch {
        sugerirCierre = false; // si falla la evaluacion, no bloquea la consulta
      }
    }

    return res.status(200).json({ respuesta, examenNuevo, turnoEstudiante, sugerirCierre });
  } catch (err) {
    return res.status(502).json({ error: err.message || "Error consultando a la paciente virtual." });
  }
}
