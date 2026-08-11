import { getSupabaseAdmin } from "../../../../lib/supabase";

// Resumen con la respuesta correcta de cada nodo, para la pantalla final
// ("Ver respuestas correctas"). Solo tiene sentido pedirlo una vez
// terminado el caso, así que vive aparte de [codigo].js.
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

  const resumen = sesion.casos.data.nodes.map((node, i) => {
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
