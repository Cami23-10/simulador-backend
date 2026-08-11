import { customAlphabet } from "nanoid";
import { getSupabaseAdmin } from "../../../lib/supabase";

// Código corto, sin caracteres ambiguos (sin 0/O, 1/I), fácil de dictar en clase.
const nanoid = customAlphabet("ABCDEFGHJKMNPQRSTUVWXYZ23456789", 6);

export default async function handler(req, res) {
  if (req.method !== "POST") {
    res.setHeader("Allow", ["POST"]);
    return res.status(405).json({ error: "Método no permitido" });
  }

  const { casoId, minutosDuracion = 90 } = req.body || {};
  if (!casoId) {
    return res.status(400).json({ error: "Falta casoId (el caso debe estar guardado primero)." });
  }

  const supabase = getSupabaseAdmin();
  if (!supabase) {
    return res.status(501).json({ error: "Supabase todavía no está configurado en este entorno." });
  }

  const codigo = nanoid();
  const expiraEn = new Date(Date.now() + minutosDuracion * 60 * 1000).toISOString();

  const { data, error } = await supabase
    .from("sesiones_vivo")
    .insert({ caso_id: casoId, codigo, estado: "activa", expira_en: expiraEn })
    .select("codigo, expira_en")
    .single();

  if (error) {
    return res.status(500).json({ error: error.message });
  }

  return res.status(200).json({ codigo: data.codigo, expiraEn: data.expira_en });
}
