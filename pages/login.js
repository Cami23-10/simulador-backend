// Login de profesora. Sin registro público por ahora (una sola cuenta,
// creada manualmente); /generador y /perfil exigen sesión activa.

import { useState } from "react";
import { useRouter } from "next/router";
import { getSupabaseBrowser } from "../lib/supabaseClient";
import BrandHeader from "../components/BrandHeader";

export default function Login() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [clave, setClave] = useState("");
  const [errorMsg, setErrorMsg] = useState("");
  const [enviando, setEnviando] = useState(false);

  async function entrar(e) {
    e.preventDefault();
    setEnviando(true);
    setErrorMsg("");
    const supabase = getSupabaseBrowser();
    if (!supabase) {
      setErrorMsg("Supabase todavía no está configurado en este entorno.");
      setEnviando(false);
      return;
    }
    const { error } = await supabase.auth.signInWithPassword({ email, password: clave });
    if (error) {
      setErrorMsg("No se pudo iniciar sesión: " + error.message);
      setEnviando(false);
      return;
    }
    router.push("/generador");
  }

  return (
    <div className="wrap">
      <a className="home-link" href="/">
        ← Volver al inicio
      </a>
      <BrandHeader />
      <p className="eyebrow" style={{ textAlign: "center" }}>
        Módulo profesora/profesor
      </p>
      <h1 style={{ textAlign: "center" }}>Iniciar sesión</h1>
      <form onSubmit={entrar}>
        <div className="card">
          <div className="field">
            <label htmlFor="f-email">Correo</label>
            <input id="f-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="username" required />
          </div>
          <div className="field">
            <label htmlFor="f-clave">Contraseña</label>
            <input id="f-clave" type="password" value={clave} onChange={(e) => setClave(e.target.value)} autoComplete="current-password" required />
          </div>
        </div>
        {errorMsg && (
          <p className="feedback-text" style={{ color: "var(--danger)", marginBottom: 10 }}>
            {errorMsg}
          </p>
        )}
        <button className="primary-btn" type="submit" disabled={enviando}>
          {enviando ? "Entrando..." : "Entrar"}
        </button>
      </form>
    </div>
  );
}
