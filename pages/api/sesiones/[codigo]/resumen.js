import { getSupabaseAdmin } from "../../../../lib/supabase";

// Resumen con la respuesta correcta de cada nodo, para la pantalla final
// ("Ver respuestas correctas"). Como cada partida se ramifica distinto
// (ver siguiente-nodo.js), el resumen sale de sesion_estado de ESE
// device_token puntual -son los nodos que esa partida realmente jugó-, no
// de un árbol fijo por caso.
export default async function handler(req, res) {
  if (req.method !== "GET") {
    res.setHeader("Allow", ["GET"]);
    return res.status(405).json({ error: "Método no permitido" });
  }

  const { codigo, deviceToken } = req.query;
  if (!deviceToken) {
    return res.status(400).json({ error: "Falta deviceToken." });
  }

  const supabase = getSupabaseAdmin();
  if (!supabase) {
    return res.status(501).json({ error: "Supabase todavía no está configurado en este entorno." });
  }

  const { data: sesion, error } = await supabase.from("sesiones_vivo").select("id, estado, expira_en").eq("codigo", String(codigo).toUpperCase()).single();

  if (error || !sesion) {
    return res.status(404).json({ error: "Código no encontrado." });
  }
  if (sesion.estado !== "activa") {
    return res.status(410).json({ error: "Esta sesión ya fue cerrada por el/la profesor/a." });
  }
  if (new Date(sesion.expira_en) < new Date()) {
    return res.status(410).json({ error: "Esta sesión expiró." });
  }

  const { data: estado, error: estadoError } = await supabase
    .from("sesion_estado")
    .select("nodos")
    .eq("sesion_id", sesion.id)
    .eq("device_token", deviceToken)
    .maybeSingle();
  if (estadoError || !estado) {
    return res.status(404).json({ error: "No se encontró el progreso de esta partida." });
  }

  const resumen = estado.nodos.map((node, i) => {
    const correcta = node.options.find((o) => o.tier === "optima");
    return {
      nodeIndex: i,
      context: node.context,
      label: correcta ? correcta.label : null,
      feedback: correcta ? correcta.feedback : null,
    };
  });

  return res.status(200).json({ resumen });
}
