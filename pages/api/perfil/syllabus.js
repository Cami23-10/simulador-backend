import { callClaude } from "../../../lib/anthropic";
import { getSupabaseAdmin, getProfesorFromRequest } from "../../../lib/supabase";
import { buildSystemPerfilSemestre } from "../../../lib/prompts";

// El PDF viaja como base64 en el body: sube el límite por defecto de Next.
export const config = { api: { bodyParser: { sizeLimit: "10mb" } } };

export default async function handler(req, res) {
  if (req.method !== "GET" && req.method !== "POST") {
    res.setHeader("Allow", ["GET", "POST"]);
    return res.status(405).json({ error: "Método no permitido" });
  }

  const profesor = await getProfesorFromRequest(req);
  if (!profesor) {
    return res.status(401).json({ error: "Sesión inválida o expirada. Vuelve a iniciar sesión." });
  }

  if (req.method === "GET") {
    return res.status(200).json({
      syllabusNombre: profesor.syllabus_nombre || null,
      syllabusActualizadoEn: profesor.syllabus_actualizado_en || null,
      perfilSemestre: profesor.perfil_semestre || "",
    });
  }

  const { syllabus } = req.body || {};
  if (!syllabus || !syllabus.data) {
    return res.status(400).json({ error: "Falta el archivo del syllabus." });
  }

  try {
    const r = await callClaude(
      buildSystemPerfilSemestre(),
      "Extrae el perfil del semestre a partir de este programa de asignatura.",
      { mediaType: syllabus.mediaType || "application/pdf", data: syllabus.data }
    );
    const perfilSemestre = r.perfilSemestre || "";

    const supabase = getSupabaseAdmin();
    const { error } = await supabase
      .from("profesores")
      .update({ perfil_semestre: perfilSemestre, syllabus_nombre: syllabus.nombre || "syllabus.pdf", syllabus_actualizado_en: new Date().toISOString() })
      .eq("id", profesor.id);
    if (error) throw error;

    return res.status(200).json({ perfilSemestre, syllabusNombre: syllabus.nombre || "syllabus.pdf" });
  } catch (err) {
    return res.status(502).json({ error: err.message || "No se pudo procesar el syllabus." });
  }
}
