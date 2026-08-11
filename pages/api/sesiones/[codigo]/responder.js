import { getSupabaseAdmin } from "../../../../lib/supabase";

// Resuelve UNA elección del/la estudiante en el servidor: recibe qué nodo y
// qué opción marcó, y devuelve tier/feedback/points recién ahí. Así el
// caso que se manda al navegador (ver [codigo].js) nunca trae la respuesta
// correcta de antemano.
export default async function handler(req, res) {
  if (req.method !== "POST") {
    res.setHeader("Allow", ["POST"]);
    return res.status(405).json({ error: "Método no permitido" });
  }

  const { codigo } = req.query;
  const { nodeIndex, optionIndex } = req.body || {};
  if (!Number.isInteger(nodeIndex) || !Number.isInteger(optionIndex)) {
    return res.status(400).json({ error: "Falta nodeIndex u optionIndex." });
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

  const node = sesion.casos.data.nodes[nodeIndex];
  const opt = node && node.options[optionIndex];
  if (!opt) {
    return res.status(400).json({ error: "Opción inválida." });
  }

  return res.status(200).json({ tier: opt.tier, feedback: opt.feedback, points: opt.points, label: opt.label });
}
