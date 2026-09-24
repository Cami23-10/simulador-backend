import mammoth from "mammoth";
import WordExtractor from "word-extractor";
import { callClaude } from "../../../lib/anthropic";
import { getSupabaseAdmin, getProfesorFromRequest } from "../../../lib/supabase";
import { buildSystemPerfilSemestre } from "../../../lib/prompts";

// El archivo viaja como base64 en el body: sube el límite por defecto de Next.
export const config = { api: { bodyParser: { sizeLimit: "10mb" } } };

// Claude solo acepta PDF como documento adjunto (media_type debe ser
// exactamente 'application/pdf'; el mediaType que reporta el navegador no
// siempre es confiable). Para .doc/.docx extraemos el texto acá mismo y se
// lo mandamos a Claude como texto plano, sin adjunto.
async function extraerTextoWord(syllabus) {
  const nombre = (syllabus.nombre || "").toLowerCase();
  const buffer = Buffer.from(syllabus.data, "base64");
  if (nombre.endsWith(".docx")) {
    const { value } = await mammoth.extractRawText({ buffer });
    return value;
  }
  if (nombre.endsWith(".doc")) {
    const doc = await new WordExtractor().extract(buffer);
    return doc.getBody();
  }
  return null;
}

// Reemplaza el syllabus único por profesor (ver /api/perfil/syllabus, que
// queda sin uso): cada profesor puede tener varias asignaturas, cada una
// con su propio syllabus/programa y perfil de semestre extraído por IA.
export default async function handler(req, res) {
  const profesor = await getProfesorFromRequest(req);
  if (!profesor) {
    return res.status(401).json({ error: "Sesión inválida o expirada. Vuelve a iniciar sesión." });
  }

  const supabase = getSupabaseAdmin();
  if (!supabase) {
    return res.status(501).json({ error: "Supabase todavía no está configurado en este entorno." });
  }

  if (req.method === "GET") {
    const { data, error } = await supabase
      .from("asignaturas")
      .select("id, nombre, syllabus_nombre, syllabus_actualizado_en")
      .eq("profesor_id", profesor.id)
      .order("creado_en", { ascending: true });
    if (error) return res.status(500).json({ error: error.message });
    return res.status(200).json({ asignaturas: data });
  }

  if (req.method === "POST") {
    const { asignaturaId, nombre, syllabus } = req.body || {};
    if (!syllabus || !syllabus.data) {
      return res.status(400).json({ error: "Falta el archivo del syllabus o programa." });
    }
    if (!asignaturaId && (!nombre || !nombre.trim())) {
      return res.status(400).json({ error: "Falta el nombre de la asignatura." });
    }

    try {
      const esPdf = (syllabus.nombre || "").toLowerCase().endsWith(".pdf") || syllabus.mediaType === "application/pdf";
      let r;
      if (esPdf) {
        r = await callClaude(buildSystemPerfilSemestre(), "Extrae el perfil del semestre a partir de este programa de asignatura.", {
          mediaType: "application/pdf",
          data: syllabus.data,
        });
      } else {
        const texto = await extraerTextoWord(syllabus);
        if (!texto || !texto.trim()) {
          return res.status(400).json({ error: "Formato no reconocido. Sube el programa en PDF, .doc o .docx." });
        }
        r = await callClaude(buildSystemPerfilSemestre(), "Extrae el perfil del semestre a partir de este programa de asignatura:\n\n" + texto.slice(0, 20000));
      }
      const perfilSemestre = r.perfilSemestre || "";
      const syllabusNombre = syllabus.nombre || "syllabus.pdf";
      const actualizadoEn = new Date().toISOString();

      if (asignaturaId) {
        const { data, error } = await supabase
          .from("asignaturas")
          .update({ perfil_semestre: perfilSemestre, syllabus_nombre: syllabusNombre, syllabus_actualizado_en: actualizadoEn })
          .eq("id", asignaturaId)
          .eq("profesor_id", profesor.id)
          .select("id, nombre, syllabus_nombre, syllabus_actualizado_en")
          .single();
        if (error) throw error;
        return res.status(200).json({ asignatura: data });
      }

      const { data, error } = await supabase
        .from("asignaturas")
        .insert({ profesor_id: profesor.id, nombre: nombre.trim(), perfil_semestre: perfilSemestre, syllabus_nombre: syllabusNombre, syllabus_actualizado_en: actualizadoEn })
        .select("id, nombre, syllabus_nombre, syllabus_actualizado_en")
        .single();
      if (error) throw error;
      return res.status(200).json({ asignatura: data });
    } catch (err) {
      return res.status(502).json({ error: err.message || "No se pudo procesar el syllabus o programa." });
    }
  }

  if (req.method === "DELETE") {
    const { asignaturaId } = req.body || {};
    if (!asignaturaId) return res.status(400).json({ error: "Falta asignaturaId." });
    const { error } = await supabase.from("asignaturas").delete().eq("id", asignaturaId).eq("profesor_id", profesor.id);
    if (error) return res.status(500).json({ error: error.message });
    return res.status(200).json({ ok: true });
  }

  res.setHeader("Allow", ["GET", "POST", "DELETE"]);
  return res.status(405).json({ error: "Método no permitido" });
}
