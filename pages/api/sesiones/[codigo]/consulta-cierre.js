import { getSupabaseAdmin } from "../../../../lib/supabase";
import { callClaude } from "../../../../lib/anthropic";
import { buildSystemCierreConsulta } from "../../../../lib/prompts";

// Retroalimentación al finalizar una consulta (modo chat libre): compara la
// conversación real contra la conductaEsperada/erroresComunes del guion
// oculto (ver buildSystemGuionConsulta) — mismo espíritu que "ver
// alternativas y justificación" en el modo ramificado.
export default async function handler(req, res) {
  if (req.method !== "POST") {
    res.setHeader("Allow", ["POST"]);
    return res.status(405).json({ error: "Método no permitido" });
  }

  const { codigo } = req.query;
  const { mensajes } = req.body || {};
  if (!Array.isArray(mensajes) || mensajes.length === 0) {
    return res.status(400).json({ error: "Falta la transcripción de la consulta." });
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

  const transcripcion = mensajes.map((m) => (m.role === "user" ? "Estudiante" : "Paciente") + ": " + m.text).join("\n");

  try {
    const r = await callClaude(buildSystemCierreConsulta(caso.guion), transcripcion);
    return res.status(200).json({ cobertura: r.cobertura, faltante: r.faltante, conductaEsperada: caso.guion.conductaEsperada });
  } catch (err) {
    return res.status(502).json({ error: err.message || "Error generando la retroalimentación." });
  }
}
