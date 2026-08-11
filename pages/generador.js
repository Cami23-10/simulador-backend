// Página para profesoras/profesores: arma el formulario del caso, llama a
// /api/generar-caso (el servidor hace los 5 llamados a Claude con la API
// key protegida) y, una vez generado, permite activar una sesión en vivo
// con código de acceso para que las/los estudiantes entren sin cuenta.
//
// Portado desde generador_casos_clinicos.html (Etapa 1), separando la
// vista previa del caso en <CaseSimulator /> para reutilizarla también en
// /simulador/[codigo].

import { useState } from "react";
import CaseSimulator from "../components/CaseSimulator";
import { normalizeCase } from "../lib/caseUtils";
import { CASO_EJEMPLO } from "../lib/ejemploCaso";

const FORM_INICIAL = { tema: "", ra: "", perfil: "", estilo: "Empático", tono: "Técnico-médico", limites: "" };

export default function Generador() {
  const [pantalla, setPantalla] = useState("form"); // form | loading | error | preview
  const [form, setForm] = useState(FORM_INICIAL);
  const [caso, setCaso] = useState(null);
  const [casoId, setCasoId] = useState(null);
  const [errorMsg, setErrorMsg] = useState("");
  const [sesion, setSesion] = useState(null); // { codigo, expiraEn }
  const [sesionError, setSesionError] = useState("");
  const [activandoSesion, setActivandoSesion] = useState(false);

  function actualizarCampo(campo, valor) {
    setForm((f) => ({ ...f, [campo]: valor }));
  }

  async function generar(e) {
    e.preventDefault();
    if (!form.tema.trim() || !form.ra.trim() || !form.perfil.trim()) {
      setErrorMsg("Completa al menos el tema clínico, el RA y el perfil de egreso.");
      setPantalla("error");
      return;
    }
    setPantalla("loading");
    setSesion(null);
    setSesionError("");
    try {
      const res = await fetch("/api/generar-caso", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Error generando el caso");
      setCaso(data.caso);
      setCasoId(data.casoId);
      setPantalla("preview");
    } catch (err) {
      setErrorMsg(err.message + ". Puedes reintentar o probar con un tema más acotado.");
      setPantalla("error");
    }
  }

  function probarEjemplo() {
    setCaso(normalizeCase(JSON.parse(JSON.stringify(CASO_EJEMPLO))));
    setCasoId(null);
    setSesion(null);
    setSesionError("");
    setPantalla("preview");
  }

  async function activarSesion() {
    if (!casoId) {
      setSesionError("Este caso es solo de ejemplo (no quedó guardado), así que no se puede activar una sesión con él. Genera un caso real para activar una sesión en vivo.");
      return;
    }
    setActivandoSesion(true);
    setSesionError("");
    try {
      const res = await fetch("/api/sesiones/crear", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ casoId }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "No se pudo activar la sesión");
      setSesion(data);
    } catch (err) {
      setSesionError(err.message);
    } finally {
      setActivandoSesion(false);
    }
  }

  function volverAlFormulario() {
    setPantalla("form");
    setCaso(null);
    setCasoId(null);
    setSesion(null);
    setSesionError("");
  }

  return (
    <div className="wrap">
      <a className="home-link" href="/">
        ← Volver al inicio
      </a>
      <p className="eyebrow">Módulo profesora/profesor · Generador de casos</p>
      <h1>Casos clínicos interactivos</h1>
      <p className="subtitle">Completa los datos de la clase y la IA arma el caso ramificado completo.</p>

      {pantalla === "form" && (
        <form onSubmit={generar}>
          <div className="card">
            <div className="field">
              <label htmlFor="f-tema">Tema clínico</label>
              <input
                id="f-tema"
                type="text"
                placeholder="Ej: distocia de hombros, sepsis neonatal..."
                value={form.tema}
                onChange={(e) => actualizarCampo("tema", e.target.value)}
              />
            </div>
            <div className="field">
              <label htmlFor="f-ra">Resultado de aprendizaje (RA)</label>
              <textarea
                id="f-ra"
                rows={2}
                placeholder="Ej: Reconoce oportunamente signos de alarma en el puerperio inmediato"
                value={form.ra}
                onChange={(e) => actualizarCampo("ra", e.target.value)}
              />
            </div>
            <div className="field">
              <label htmlFor="f-perfil">Perfil de egreso</label>
              <textarea
                id="f-perfil"
                rows={2}
                placeholder="Ej: Matrona/ón capaz de tomar decisiones autónomas en urgencias obstétricas"
                value={form.perfil}
                onChange={(e) => actualizarCampo("perfil", e.target.value)}
              />
            </div>
            <div className="row2">
              <div className="field">
                <label htmlFor="f-estilo">Estilo docente</label>
                <select id="f-estilo" value={form.estilo} onChange={(e) => actualizarCampo("estilo", e.target.value)}>
                  <option>Empático</option>
                  <option>Riguroso</option>
                  <option>Innovador</option>
                  <option>Cercano</option>
                </select>
              </div>
              <div className="field">
                <label htmlFor="f-tono">Tono</label>
                <select id="f-tono" value={form.tono} onChange={(e) => actualizarCampo("tono", e.target.value)}>
                  <option>Técnico-médico</option>
                  <option>Clínico</option>
                  <option>Cercano</option>
                  <option>Inclusivo</option>
                </select>
              </div>
            </div>
            <div className="field">
              <label htmlFor="f-limites">Límites éticos y formativos (opcional)</label>
              <input
                id="f-limites"
                type="text"
                placeholder="Ej: lenguaje inclusivo, rigurosidad basada en evidencia"
                value={form.limites}
                onChange={(e) => actualizarCampo("limites", e.target.value)}
              />
            </div>
          </div>
          <button className="primary-btn" type="submit">
            Generar caso con IA
          </button>
          <div style={{ height: 10 }} />
          <button className="secondary-btn" type="button" style={{ width: "100%" }} onClick={probarEjemplo}>
            Probar con ejemplo (sin IA)
          </button>
        </form>
      )}

      {pantalla === "loading" && (
        <div className="loading-wrap">
          <div className="spinner" />
          <p className="loading-text">Generando el caso con IA (ficha del paciente + 4 nodos + finales)... esto puede tardar entre 30 y 60 segundos.</p>
        </div>
      )}

      {pantalla === "error" && (
        <div>
          <div className="feedback-panel tier-riesgosa">
            <p className="feedback-label">No se pudo generar el caso</p>
            <p className="feedback-text">{errorMsg}</p>
          </div>
          <button className="primary-btn" onClick={generar}>
            Reintentar
          </button>
          <div style={{ height: 10 }} />
          <button className="secondary-btn" style={{ width: "100%" }} onClick={volverAlFormulario}>
            Volver al formulario
          </button>
        </div>
      )}

      {pantalla === "preview" && caso && (
        <div>
          <div className="card" style={{ marginBottom: "1.5rem" }}>
            <p className="section-label first">Activar sesión en vivo</p>
            {sesion ? (
              <div>
                <p className="section-text" style={{ marginBottom: 8 }}>
                  Dicta este código en clase. Expira el {new Date(sesion.expiraEn).toLocaleString("es-CL")}.
                </p>
                <div className="code-display">{sesion.codigo}</div>
                <p className="footnote" style={{ marginTop: 0 }}>
                  Las y los estudiantes entran en <code>/simulador/{sesion.codigo}</code>, sin cuenta.
                </p>
              </div>
            ) : (
              <div>
                <p className="section-text" style={{ marginBottom: 10 }}>
                  Genera un código corto para que la clase entre al caso sin necesidad de cuenta.
                </p>
                <button className="primary-btn" onClick={activarSesion} disabled={activandoSesion}>
                  {activandoSesion ? "Activando..." : "Activar sesión en vivo"}
                </button>
                {sesionError && (
                  <p className="feedback-text" style={{ color: "var(--danger)", marginTop: 10 }}>
                    {sesionError}
                  </p>
                )}
              </div>
            )}
          </div>
          <CaseSimulator caso={caso} onRestart={volverAlFormulario} restartLabel="Generar otro caso" />
        </div>
      )}

      <p className="footnote">Contenido generado por IA, revisar clínicamente antes de usar en clase.</p>
    </div>
  );
}
