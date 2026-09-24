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

  const avisoTope = await revisarTopeSesionesMes(supabase, casoId);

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

  return res.status(200).json({ codigo: data.codigo, expiraEn: data.expira_en, avisoTope });
}

// Chequeo blando: nunca bloquea la creación de la sesión (una clase nunca se
// corta por esto), solo informa si la institución dueña de este caso ya
// alcanzó su tope de sesiones del mes, para poder conversar un upgrade de
// plan con ella. Instituciones sin tope configurado (o profesores sin
// institución asignada, como la cuenta única de hoy) no generan aviso.
async function revisarTopeSesionesMes(supabase, casoId) {
  const { data: caso } = await supabase.from("casos").select("profesor_id").eq("id", casoId).single();
  if (!caso?.profesor_id) return null;

  const { data: profesor } = await supabase.from("profesores").select("institucion_id").eq("id", caso.profesor_id).single();
  if (!profesor?.institucion_id) return null;

  const { data: institucion } = await supabase
    .from("instituciones")
    .select("nombre, tope_sesiones_mes")
    .eq("id", profesor.institucion_id)
    .single();
  if (!institucion?.tope_sesiones_mes) return null;

  const { data: profesoresInstitucion } = await supabase.from("profesores").select("id").eq("institucion_id", profesor.institucion_id);
  const profesorIds = (profesoresInstitucion || []).map((p) => p.id);
  if (profesorIds.length === 0) return null;

  const { data: casosInstitucion } = await supabase.from("casos").select("id").in("profesor_id", profesorIds);
  const casoIds = (casosInstitucion || []).map((c) => c.id);
  if (casoIds.length === 0) return null;

  const inicioMes = new Date();
  inicioMes.setDate(1);
  inicioMes.setHours(0, 0, 0, 0);

  const { count } = await supabase
    .from("sesiones_vivo")
    .select("id", { count: "exact", head: true })
    .in("caso_id", casoIds)
    .gte("creado_en", inicioMes.toISOString());

  if ((count || 0) >= institucion.tope_sesiones_mes) {
    return { institucion: institucion.nombre, sesionesEsteMes: count, tope: institucion.tope_sesiones_mes };
  }
  return null;
}
