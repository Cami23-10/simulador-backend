import { createClient } from "@supabase/supabase-js";

// Cliente de navegador (clave anon, pública) para el login de profesora.
// Persiste la sesión en localStorage — a diferencia de lib/supabase.js
// (clave service_role, SOLO server-side, sin persistencia de sesión).
let cliente = null;

export function getSupabaseBrowser() {
  if (cliente) return cliente;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anonKey) return null;
  cliente = createClient(url, anonKey);
  return cliente;
}
