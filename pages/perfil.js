// "Mi perfil": lista de asignaturas de la profesora/profesor. Cada
// asignatura tiene su propio syllabus/programa (subido una sola vez) y su
// perfil de semestre extraído por IA, reutilizado en cada caso que genere
// para esa asignatura específica (ver /generador, que ahora pide elegir
// para cuál asignatura es el caso).

import { useEffect, useState } from "react";
import { useRouter } from "next/router";
import { getSupabaseBrowser } from "../lib/supabaseClient";
import BrandHeader from "../components/BrandHeader";

export default function Perfil() {
  const router = useRouter();
  const [sesion, setSesion] = useState(undefined); // undefined = cargando, null = sin sesión
  const [asignaturas, setAsignaturas] = useState(null);
  const [mostrarForm, setMostrarForm] = useState(false);
  const [reemplazandoId, setReemplazandoId] = useState(null); // id de la asignatura cuyo syllabus se está reemplazando
  const [nombreNueva, setNombreNueva] = useState("");
  const [archivo, setArchivo] = useState(null); // { nombre, mediaType, data(base64) }
  const [estado, setEstado] = useState("idle"); // idle | subiendo | error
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
      cargarAsignaturas(data.session.access_token);
    });
  }, []);

  async function cargarAsignaturas(token) {
    try {
      const res = await fetch("/api/perfil/asignaturas", { method: "GET", headers: { Authorization: "Bearer " + token } });
      if (res.ok) {
        const data = await res.json();
        setAsignaturas(data.asignaturas);
      }
    } catch {
      // sin bloquear la pantalla si esto falla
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

  function abrirFormNueva() {
    setMostrarForm(true);
    setReemplazandoId(null);
    setNombreNueva("");
    setArchivo(null);
    setErrorMsg("");
  }

  function abrirFormReemplazo(id) {
    setMostrarForm(true);
    setReemplazandoId(id);
    setNombreNueva("");
    setArchivo(null);
    setErrorMsg("");
  }

  function cerrarForm() {
    setMostrarForm(false);
    setReemplazandoId(null);
    setNombreNueva("");
    setArchivo(null);
    setErrorMsg("");
  }

  async function guardarSyllabus(e) {
    e.preventDefault();
    if (!archivo || !sesion) return;
    setEstado("subiendo");
    setErrorMsg("");
    try {
      const body = reemplazandoId ? { asignaturaId: reemplazandoId, syllabus: archivo } : { nombre: nombreNueva, syllabus: archivo };
      const res = await fetch("/api/perfil/asignaturas", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: "Bearer " + sesion.access_token },
        body: JSON.stringify(body),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "No se pudo guardar la asignatura");
      await cargarAsignaturas(sesion.access_token);
      setEstado("idle");
      cerrarForm();
    } catch (err) {
      setErrorMsg(err.message);
      setEstado("error");
    }
  }

  async function eliminarAsignatura(id) {
    if (!sesion) return;
    const { error } = await fetch("/api/perfil/asignaturas", {
      method: "DELETE",
      headers: { "Content-Type": "application/json", Authorization: "Bearer " + sesion.access_token },
      body: JSON.stringify({ asignaturaId: id }),
    }).then((r) => r.json());
    if (!error) cargarAsignaturas(sesion.access_token);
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
      <h1>Mis asignaturas</h1>
      <p className="subtitle">
        Cada asignatura tiene su propio syllabus o programa: se usa para calibrar el nivel de los casos que generes para ella.
      </p>

      {asignaturas === null && <p className="section-text">Cargando...</p>}

      {asignaturas && asignaturas.length === 0 && !mostrarForm && (
        <div className="card">
          <p className="section-text">Todavía no agregas ninguna asignatura.</p>
        </div>
      )}

      {asignaturas &&
        asignaturas.map((a) => (
          <div className="card" key={a.id}>
            <p className="section-label first">{a.nombre}</p>
            <p className="section-text">
              {a.syllabus_nombre
                ? a.syllabus_nombre + (a.syllabus_actualizado_en ? " · actualizado el " + new Date(a.syllabus_actualizado_en).toLocaleDateString("es-CL") : "")
                : "Sin syllabus subido todavía."}
            </p>
            <div className="btn-row" style={{ marginTop: 10 }}>
              <button className="secondary-btn" onClick={() => abrirFormReemplazo(a.id)}>
                {a.syllabus_nombre ? "Reemplazar syllabus" : "Subir syllabus"}
              </button>
              <button className="secondary-btn" onClick={() => eliminarAsignatura(a.id)}>
                Eliminar
              </button>
            </div>
          </div>
        ))}

      {!mostrarForm && (
        <button className="primary-btn" onClick={abrirFormNueva}>
          + Agregar asignatura
        </button>
      )}

      {mostrarForm && (
        <form onSubmit={guardarSyllabus}>
          <div className="card">
            {!reemplazandoId && (
              <div className="field">
                <label htmlFor="f-nombre-asignatura">Nombre de la asignatura</label>
                <input
                  id="f-nombre-asignatura"
                  type="text"
                  placeholder="Ej: Obstetricia y Puericultura I"
                  value={nombreNueva}
                  onChange={(e) => setNombreNueva(e.target.value)}
                />
              </div>
            )}
            <div className="field">
              <label htmlFor="f-syllabus">Syllabus o programa de asignatura (PDF, .doc o .docx)</label>
              <input
                id="f-syllabus"
                type="file"
                accept="application/pdf,.doc,.docx,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                onChange={(e) => actualizarArchivo(e.target.files[0])}
              />
            </div>
          </div>
          {errorMsg && (
            <p className="feedback-text" style={{ color: "var(--danger)", marginBottom: 10 }}>
              {errorMsg}
            </p>
          )}
          <div className="btn-row">
            <button className="primary-btn" type="submit" disabled={!archivo || (!reemplazandoId && !nombreNueva.trim()) || estado === "subiendo"}>
              {estado === "subiendo" ? "Procesando..." : "Guardar"}
            </button>
            <button className="secondary-btn" type="button" onClick={cerrarForm}>
              Cancelar
            </button>
          </div>
        </form>
      )}

      <div style={{ height: 20 }} />
      <button className="secondary-btn" style={{ width: "100%" }} onClick={cerrarSesion}>
        Cerrar sesión
      </button>
    </div>
  );
}
