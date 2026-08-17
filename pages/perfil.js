// "Mi perfil": la profesora sube su syllabus UNA vez acá (no en cada caso).
// /api/generar-caso reutiliza el perfil_semestre guardado en su fila de
// profesores en cada caso que genera después.

import { useEffect, useState } from "react";
import { useRouter } from "next/router";
import { getSupabaseBrowser } from "../lib/supabaseClient";
import BrandHeader from "../components/BrandHeader";

export default function Perfil() {
  const router = useRouter();
  const [sesion, setSesion] = useState(undefined); // undefined = cargando, null = sin sesión
  const [perfil, setPerfil] = useState(null); // { syllabusNombre, syllabusActualizadoEn, perfilSemestre }
  const [archivo, setArchivo] = useState(null); // { nombre, mediaType, data(base64) }
  const [estado, setEstado] = useState("idle"); // idle | subiendo | ok | error
  const [errorMsg, setErrorMsg] = useState("");

  useEffect(() => {
    const supabase = getSupabaseBrowser();
    if (!supabase) return;
    supabase.auth.getSession().then(({ data }) => {
      if (!data.session) {
        router.push("/login");
        return;
      }
      setSesion(data.session);
      cargarPerfilActual(data.session.access_token);
    });
  }, []);

  async function cargarPerfilActual(token) {
    try {
      const res = await fetch("/api/perfil/syllabus", { method: "GET", headers: { Authorization: "Bearer " + token } });
      if (res.ok) {
        const data = await res.json();
        setPerfil(data);
      }
    } catch {
      // sin bloquear la pantalla si esto falla; el formulario para subir sigue disponible
    }
  }

  function actualizarArchivo(file) {
    if (!file) {
      setArchivo(null);
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const base64 = String(reader.result).split(",")[1] || "";
      setArchivo({ nombre: file.name, mediaType: file.type || "application/pdf", data: base64 });
    };
    reader.readAsDataURL(file);
  }

  async function subirSyllabus(e) {
    e.preventDefault();
    if (!archivo || !sesion) return;
    setEstado("subiendo");
    setErrorMsg("");
    try {
      const res = await fetch("/api/perfil/syllabus", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: "Bearer " + sesion.access_token },
        body: JSON.stringify({ syllabus: archivo }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "No se pudo guardar el syllabus");
      setPerfil({ syllabusNombre: data.syllabusNombre, syllabusActualizadoEn: new Date().toISOString(), perfilSemestre: data.perfilSemestre });
      setArchivo(null);
      setEstado("ok");
    } catch (err) {
      setErrorMsg(err.message);
      setEstado("error");
    }
  }

  async function cerrarSesion() {
    const supabase = getSupabaseBrowser();
    if (supabase) await supabase.auth.signOut();
    router.push("/login");
  }

  if (sesion === undefined) return null;

  return (
    <div className="wrap">
      <a className="home-link" href="/generador">
        ← Volver al generador
      </a>
      <BrandHeader compact />
      <p className="eyebrow">Módulo profesora/profesor</p>
      <h1>Mi perfil</h1>
      <p className="subtitle">Sube tu programa de asignatura (syllabus) acá una sola vez: se reutiliza en todos los casos que generes.</p>

      <div className="card">
        <p className="section-label first">Syllabus actual</p>
        {perfil && perfil.syllabusNombre ? (
          <p className="section-text">
            {perfil.syllabusNombre}
            {perfil.syllabusActualizadoEn ? " · actualizado el " + new Date(perfil.syllabusActualizadoEn).toLocaleDateString("es-CL") : ""}
          </p>
        ) : (
          <p className="section-text">Todavía no subes ninguno.</p>
        )}
      </div>

      <form onSubmit={subirSyllabus}>
        <div className="card">
          <div className="field">
            <label htmlFor="f-syllabus">{perfil && perfil.syllabusNombre ? "Reemplazar syllabus (PDF)" : "Subir syllabus (PDF)"}</label>
            <input id="f-syllabus" type="file" accept="application/pdf" onChange={(e) => actualizarArchivo(e.target.files[0])} />
          </div>
        </div>
        {errorMsg && (
          <p className="feedback-text" style={{ color: "var(--danger)", marginBottom: 10 }}>
            {errorMsg}
          </p>
        )}
        <button className="primary-btn" type="submit" disabled={!archivo || estado === "subiendo"}>
          {estado === "subiendo" ? "Procesando..." : "Guardar syllabus"}
        </button>
      </form>

      <div style={{ height: 20 }} />
      <button className="secondary-btn" style={{ width: "100%" }} onClick={cerrarSesion}>
        Cerrar sesión
      </button>
    </div>
  );
}
