import { getSupabaseAdmin, getProfesorFromRequest } from "../../../../lib/supabase";

// Progreso guardado (opt-in) de estudiantes en una sesión puntual, para que
// la profesora/profesor dueña del caso lo revise. Protegido: solo el/la
// profesor/a que generó el caso detrás de esta sesión puede verlo.
export default async function handler(req, res) {
  if (req.method !== "GET") {
    res.setHeader("Allow", ["GET"]);
    return res.status(405).json({ error: "Método no permitido" });
  }

  const profesor = await getProfesorFromRequest(req);
  if (!profesor) {
    return res.status(401).json({ error: "Sesión inválida o expirada. Vuelve a iniciar sesión." });
  }

  const { codigo } = req.query;
  const supabase = getSupabaseAdmin();
  if (!supabase) {
    return res.status(501).json({ error: "Supabase todavía no está configurado en este entorno." });
  }

  const { data: sesion, error } = await supabase
    .from("sesiones_vivo")
    .select("id, casos ( profesor_id )")
    .eq("codigo", String(codigo).toUpperCase())
    .single();

  if (error || !sesion) {
    return res.status(404).json({ error: "Código no encontrado." });
  }
  if (sesion.casos.profesor_id !== profesor.id) {
    return res.status(403).json({ error: "Esta sesión no te pertenece." });
  }

  const { data: progreso, error: progresoError } = await supabase
    .from("progreso_estudiante")
    .select("nombre_estudiante, nodo_actual, puntaje, respuestas, actualizado_en")
    .eq("sesion_id", sesion.id)
    .order("nombre_estudiante", { ascending: true });

  if (progresoError) {
    return res.status(500).json({ error: progresoError.message });
  }

  return res.status(200).json({ progreso });
}
