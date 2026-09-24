// Página para profesoras/profesores: arma el formulario del caso, llama a
// /api/generar-caso (el servidor hace los llamados a Claude con la API
// key protegida) y, una vez generado, permite activar una sesión en vivo
// con código de acceso para que las/los estudiantes entren sin cuenta.
//
// Requiere sesión (ver /login): el syllabus se sube una sola vez en
// /perfil, no acá — /api/generar-caso reutiliza el perfil_semestre guardado
// según quién esté autenticada/o.

import { useEffect, useState } from "react";
import { useRouter } from "next/router";
import QRCode from "qrcode";
import CaseSimulator from "../components/CaseSimulator";
import ConsultaChat from "../components/ConsultaChat";
import BrandHeader from "../components/BrandHeader";
import { normalizeCase } from "../lib/caseUtils";
import { CASO_EJEMPLO } from "../lib/ejemploCaso";
import { TEMAS_CLINICOS } from "../lib/temasClinicos";
import { getSupabaseBrowser } from "../lib/supabaseClient";

// Id anónimo por navegador, para que la profesora también pueda probar la
// ramificación real de un caso recién generado (necesita sesión activa,
// igual que el modo consulta — ver siguienteNodoPreview más abajo).
function obtenerDeviceToken() {
  if (typeof window === "undefined") return null;
  let token = localStorage.getItem("simulador_device_token");
  if (!token) {
    token = crypto.randomUUID();
    localStorage.setItem("simulador_device_token", token);
  }
  return token;
}

const FORM_INICIAL = { tema: "", ra: "", modo: "estandar", estilo: "Empático", tono: "Técnico-médico", limites: "", asignaturaId: "" };

const MODOS = [
  { id: "extendido", label: "Ficha clínica completa (extensa)", desc: "Anamnesis, examen físico y exámenes completos, visibles desde el inicio." },
  { id: "estandar", label: "Caso clínico estándar", desc: "La versión actual: expone algunos datos de la paciente, el resto se descubre jugando." },
  { id: "consulta", label: "Consulta real (chat libre)", desc: "El/la estudiante escribe preguntas y una IA responde en el rol de la paciente." },
];

export default function Generador() {
  const router = useRouter();
  const [sesionAuth, setSesionAuth] = useState(undefined); // undefined = cargando, null = sin sesión
  const [pantalla, setPantalla] = useState("form"); // form | loading | error | preview
  const [form, setForm] = useState(FORM_INICIAL);
  const [caso, setCaso] = useState(null);
  const [casoId, setCasoId] = useState(null);
  const [errorMsg, setErrorMsg] = useState("");
  const [sesion, setSesion] = useState(null); // { codigo, expiraEn }
  const [sesionError, setSesionError] = useState("");
  const [activandoSesion, setActivandoSesion] = useState(false);
  const [qrDataUrl, setQrDataUrl] = useState("");
  const [qrAmpliado, setQrAmpliado] = useState(false);
  const [asignaturas, setAsignaturas] = useState(null);

  useEffect(() => {
    if (!sesionAuth) return;
    fetch("/api/perfil/asignaturas", { headers: { Authorization: "Bearer " + sesionAuth.access_token } })
      .then((r) => r.json())
      .then((data) => setAsignaturas(data.asignaturas || []))
      .catch(() => setAsignaturas([]));
  }, [sesionAuth]);

  useEffect(() => {
    setQrAmpliado(false);
    if (!sesion) {
      setQrDataUrl("");
      return;
    }
    const url = window.location.origin + "/simulador/" + sesion.codigo;
    QRCode.toDataURL(url, { margin: 1, width: 600 })
      .then(setQrDataUrl)
      .catch(() => setQrDataUrl(""));
  }, [sesion]);

  useEffect(() => {
    const supabase = getSupabaseBrowser();
    if (!supabase) return;
    supabase.auth.getSession().then(({ data }) => {
      if (!data.session) {
        router.push("/login");
        return;
      }
      setSesionAuth(data.session);
    });
  }, []);

  function actualizarCampo(campo, valor) {
    setForm((f) => ({ ...f, [campo]: valor }));
  }

  async function generar(e) {
    e.preventDefault();
    if (!form.tema.trim() || !form.ra.trim()) {
      setErrorMsg("Completa al menos el tema clínico y el resultado de aprendizaje.");
      setPantalla("error");
      return;
    }
    setPantalla("loading");
    setSesion(null);
    setSesionError("");
    try {
      const res = await fetch("/api/generar-caso", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: "Bearer " + sesionAuth.access_token },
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

  function enviarMensajeConsultaPreview(mensajes) {
    return fetch("/api/sesiones/" + encodeURIComponent(sesion.codigo) + "/consulta", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ mensajes }),
    }).then(async (res) => {
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "No se pudo obtener respuesta de la paciente virtual");
      return data;
    });
  }

  function obtenerCierreConsultaPreview(mensajes) {
    return fetch("/api/sesiones/" + encodeURIComponent(sesion.codigo) + "/consulta-cierre", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ mensajes }),
    }).then(async (res) => {
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "No se pudo generar la retroalimentación");
      return data;
    });
  }

  function siguienteNodoPreview(nodeIndex, optionIndex) {
    return fetch("/api/sesiones/" + encodeURIComponent(sesion.codigo) + "/siguiente-nodo", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ deviceToken: obtenerDeviceToken(), nodeIndex, optionIndex }),
    }).then(async (res) => {
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "No se pudo generar el siguiente paso del caso");
      return data;
    });
  }

  function getResumenPreview() {
    const url = "/api/sesiones/" + encodeURIComponent(sesion.codigo) + "/resumen?deviceToken=" + encodeURIComponent(obtenerDeviceToken());
    return fetch(url).then(async (res) => {
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "No se pudo cargar el resumen");
      return data.resumen;
    });
  }

  function volverAlFormulario() {
    setPantalla("form");
    setCaso(null);
    setCasoId(null);
    setSesion(null);
    setSesionError("");
  }

  if (sesionAuth === undefined) return null;

  return (
    <div className="wrap">
      <a className="home-link" href="/">
        ← Volver al inicio
      </a>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <BrandHeader compact />
        <a href="/perfil" className="footnote" style={{ marginTop: 0 }}>
          Mi perfil
        </a>
      </div>
      <p className="eyebrow">Módulo profesora/profesor · Generador de casos</p>
      <h1>Casos clínicos interactivos</h1>
      <p className="subtitle">Completa los datos del caso y la IA lo arma completo (usa el syllabus que guardaste en tu perfil).</p>

      {pantalla === "form" && (
        <form onSubmit={generar}>
          <div className="card">
            {asignaturas && asignaturas.length > 0 ? (
              <div className="field">
                <label htmlFor="f-asignatura">Asignatura</label>
                <select id="f-asignatura" value={form.asignaturaId} onChange={(e) => actualizarCampo("asignaturaId", e.target.value)}>
                  <option value="">Sin asignatura específica</option>
                  {asignaturas.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.nombre}
                    </option>
                  ))}
                </select>
              </div>
            ) : asignaturas && asignaturas.length === 0 ? (
              <p className="footnote" style={{ marginTop: 0, textAlign: "left" }}>
                Todavía no tienes asignaturas con syllabus. <a href="/perfil">Agrega una en tu perfil</a> para calibrar mejor tus casos.
              </p>
            ) : null}
            <div className="field">
              <label htmlFor="f-tema">Tema clínico</label>
              <input
                id="f-tema"
                type="text"
                list="temas-clinicos"
                placeholder="Ej: distocia de hombros, sepsis neonatal..."
                value={form.tema}
                onChange={(e) => actualizarCampo("tema", e.target.value)}
              />
              <datalist id="temas-clinicos">
                {TEMAS_CLINICOS.map((t) => (
                  <option key={t} value={t} />
                ))}
              </datalist>
            </div>
            <div className="field">
              <label htmlFor="f-ra">Resultado de aprendizaje esperado (RA)</label>
              <textarea
                id="f-ra"
                rows={2}
                placeholder="Ej: Reconoce oportunamente signos de alarma en el puerperio inmediato"
                value={form.ra}
                onChange={(e) => actualizarCampo("ra", e.target.value)}
              />
            </div>
            <div className="field">
              <label>Modo del simulador</label>
              {MODOS.map((m) => (
                <label key={m.id} style={{ display: "flex", alignItems: "flex-start", gap: 8, marginTop: 8, fontWeight: "normal" }}>
                  <input type="radio" name="modo" checked={form.modo === m.id} onChange={() => actualizarCampo("modo", m.id)} style={{ marginTop: 3 }} />
                  <span>
                    <strong>{m.label}</strong>
                    <br />
                    <span className="footnote" style={{ margin: 0 }}>
                      {m.desc}
                    </span>
                  </span>
                </label>
              ))}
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
          <p className="loading-text">Generando el caso con IA (ficha del paciente y el resto del caso)... esto puede tardar entre 30 y 90 segundos.</p>
        </div>
      )}

      {pantalla === "error" && (
        <div>
          <div className="feedback-panel tier-riesgosa">
            <p className="feedback-label">No se pudo generar el caso</p>
            <p className="feedback-text">{errorMsg}</p>
          </div>
          <button className="primary-btn" onClick={() => setPantalla("form")}>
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
                  Dicta este código en clase o que lo escaneen con el QR.
                </p>
                <div className="sesion-row">
                  <div className="code-display">{sesion.codigo}</div>
                  {qrDataUrl && (
                    <button type="button" className="sesion-qr-btn" onClick={() => setQrAmpliado(true)} aria-label="Ampliar código QR">
                      <img className="sesion-qr" src={qrDataUrl} alt={"Código QR para entrar al simulador con el código " + sesion.codigo} />
                    </button>
                  )}
                </div>
                <p className="footnote" style={{ marginTop: 0 }}>
                  Las y los estudiantes entran en <code>/simulador/{sesion.codigo}</code> o escaneando el QR, sin cuenta.
                </p>
                <a href={"/progreso/" + sesion.codigo} className="footnote" style={{ display: "block", marginTop: 4 }}>
                  Ver progreso de mis estudiantes →
                </a>
                {sesion.avisoTope && (
                  <p className="feedback-text" style={{ color: "var(--danger)", marginTop: 10 }}>
                    {sesion.avisoTope.institucion} ya activó {sesion.avisoTope.sesionesEsteMes} sesiones este mes (tope del plan: {sesion.avisoTope.tope}).
                    Conviene conversar un cambio de plan.
                  </p>
                )}
                {qrAmpliado && (
                  <div className="qr-modal-backdrop" onClick={() => setQrAmpliado(false)}>
                    <div className="qr-modal" onClick={(e) => e.stopPropagation()}>
                      <img src={qrDataUrl} alt={"Código QR ampliado para entrar al simulador con el código " + sesion.codigo} />
                      <div className="code-display" style={{ marginTop: 14 }}>
                        {sesion.codigo}
                      </div>
                      <button type="button" className="secondary-btn" style={{ marginTop: 14 }} onClick={() => setQrAmpliado(false)}>
                        Cerrar
                      </button>
                    </div>
                  </div>
                )}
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
          {caso.modo === "consulta" ? (
            <>
              {caso.guion && (
                <div className="card">
                  <p className="section-label first">Qué se espera evaluar en esta consulta (solo tú la ves)</p>
                  <p className="section-text">{caso.guion.conductaEsperada}</p>
                </div>
              )}
              {sesion ? (
                <ConsultaChat caso={caso} enviarMensaje={enviarMensajeConsultaPreview} obtenerCierre={obtenerCierreConsultaPreview} />
              ) : (
                <div className="card">
                  <p className="section-text">Activa una sesión en vivo para poder probar la conversación con la paciente virtual (corre contra el servidor, no localmente).</p>
                </div>
              )}
            </>
          ) : casoId ? (
            sesion ? (
              <CaseSimulator
                caso={caso}
                siguienteNodo={siguienteNodoPreview}
                getResumen={getResumenPreview}
                onRestart={volverAlFormulario}
                restartLabel="Generar otro caso"
              />
            ) : (
              <div className="card">
                <p className="section-text">
                  Cada elección se ramifica en vivo (se genera con IA en el momento a partir de lo que se elige), así que para probarlo de punta a punta
                  activa primero una sesión en vivo.
                </p>
              </div>
            )
          ) : (
            <CaseSimulator caso={caso} onRestart={volverAlFormulario} restartLabel="Generar otro caso" />
          )}
        </div>
      )}

      <p className="footnote">Contenido generado por IA, revisar clínicamente antes de usar en clase.</p>
    </div>
  );
}
