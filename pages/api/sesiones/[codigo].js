import { getSupabaseAdmin } from "../../../lib/supabase";
import { sanitizeCaseForClient } from "../../../lib/caseUtils";

// Endpoint publico (sin login): el/la estudiante entra con el codigo
// que dicto el profesor en clase y recibe el caso, nada mas.
// El caso va sanitizado (sin tier/feedback/points, y para modos
// estandar/extendido solo con el nodo 1): cada eleccion se resuelve y el
// nodo siguiente se genera en /api/sesiones/[codigo]/siguiente-nodo, para
// que no se pueda ver la respuesta correcta ni el resto del caso antes de
// jugarlo.
export default async function handler(req, res) {
  if (req.method !== "GET") {
    res.setHeader("Allow", ["GET"]);
    return res.status(405).json({ error: "Método no permitido" });
  }

  const { codigo } = req.query;
  const supabase = getSupabaseAdmin();
  if (!supabase) {
    return res.status(501).json({ error: "Supabase todavía no está configurado en este entorno." });
  }

  const { data: sesion, error } = await supabase
    .from("sesiones_vivo")
    .select("id, estado, expira_en, casos ( data )")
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

  return res.status(200).json({ caso: sanitizeCaseForClient(sesion.casos.data), sesionId: sesion.id });
}
