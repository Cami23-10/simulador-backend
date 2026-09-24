import { getSupabaseAdmin } from "../../lib/supabase";

// Guarda el avance de un/a estudiante en una sesión en vivo, SOLO si
// eligió guardarlo (checkbox opt-in en /simulador/[codigo]). device_token
// es un id anónimo generado en su navegador (localStorage), no requiere
// cuenta ni datos personales.
export default async function handler(req, res) {
  if (req.method !== "POST") {
    res.setHeader("Allow", ["POST"]);
    return res.status(405).json({ error: "Método no permitido" });
  }

  const { sesionId, deviceToken, nodoActual, puntaje, respuestas, nombreEstudiante } = req.body || {};
  if (!sesionId || !deviceToken) {
    return res.status(400).json({ error: "Falta sesionId o deviceToken." });
  }
  if (!nombreEstudiante || !nombreEstudiante.trim()) {
    return res.status(400).json({ error: "Falta el nombre del/la estudiante." });
  }

  const supabase = getSupabaseAdmin();
  if (!supabase) {
    return res.status(501).json({ error: "Supabase todavía no está configurado en este entorno." });
  }

  const { error } = await supabase.from("progreso_estudiante").upsert(
    {
      sesion_id: sesionId,
      device_token: deviceToken,
      nombre_estudiante: nombreEstudiante.trim(),
      nodo_actual: nodoActual ?? 0,
      puntaje: puntaje ?? 0,
      respuestas: respuestas ?? [],
      actualizado_en: new Date().toISOString(),
    },
    { onConflict: "sesion_id,device_token" }
  );

  if (error) {
    return res.status(500).json({ error: error.message });
  }

  return res.status(200).json({ ok: true });
}
