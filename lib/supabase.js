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
