import { getSupabaseAdmin } from "../../../../lib/supabase";
import { callClaudeTexto } from "../../../../lib/anthropic";
import { buildSystemPacienteVirtual } from "../../../../lib/prompts";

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
    const respuesta = await callClaudeTexto(system, apiMessages);
    return res.status(200).json({ respuesta });
  } catch (err) {
    return res.status(502).json({ error: err.message || "Error consultando a la paciente virtual." });
  }
}
