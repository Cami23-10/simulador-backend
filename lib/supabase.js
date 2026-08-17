import { createClient } from "@supabase/supabase-js";

// Cliente server-side, con permisos completos (service role).
// Nunca importar este archivo desde codigo que corra en el navegador.
// Si las variables de entorno de Supabase todavia no estan configuradas,
// devuelve null: asi el generador de casos funciona igual en local
// mientras se conecta la base de datos (Task pendiente: esquema Supabase).
export function getSupabaseAdmin() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return null;
  return createClient(url, key, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}

// Valida el token de sesión que manda el navegador (header
// "Authorization: Bearer <token>", ver lib/supabaseClient.js del lado
// cliente) y devuelve la fila de profesores correspondiente, creándola si
// es la primera vez que esa cuenta de auth.users llega hasta acá.
// Devuelve null si no hay token válido (401 desde quien llame esto).
export async function getProfesorFromRequest(req) {
  const supabase = getSupabaseAdmin();
  if (!supabase) return null;

  const header = req.headers.authorization || "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : null;
  if (!token) return null;

  const { data: userData, error: userError } = await supabase.auth.getUser(token);
  if (userError || !userData || !userData.user) return null;

  const { data: existente, error: buscarError } = await supabase
    .from("profesores")
    .select("id, nombre, perfil_semestre, syllabus_nombre, syllabus_actualizado_en")
    .eq("id", userData.user.id)
    .maybeSingle();
  if (buscarError) return null;
  if (existente) return existente;

  const { data: creado, error: crearError } = await supabase
    .from("profesores")
    .insert({ id: userData.user.id })
    .select("id, nombre, perfil_semestre, syllabus_nombre, syllabus_actualizado_en")
    .single();
  if (crearError) return null;
  return creado;
}
