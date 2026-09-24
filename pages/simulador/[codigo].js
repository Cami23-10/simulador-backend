// Página pública, sin login: la o el estudiante entra con el código que
// dictó la profesora en clase (ej. /simulador/H3K7QX) y juega el caso.
// Consume GET /api/sesiones/[codigo], que ya valida que la sesión esté
// activa y no haya expirado.

import { useEffect, useState } from "react";
import { useRouter } from "next/router";
import CaseSimulator from "../../components/CaseSimulator";
import ConsultaChat from "../../components/ConsultaChat";
import BrandHeader from "../../components/BrandHeader";

// Id anónimo por navegador, solo se usa si el/la estudiante elige guardar
// su progreso. No requiere cuenta ni datos personales.
function obtenerDeviceToken() {
  if (typeof window === "undefined") return null;
  let token = localStorage.getItem("simulador_device_token");
  if (!token) {
    token = crypto.randomUUID();
    localStorage.setItem("simulador_device_token", token);
  }
  return token;
}

export default function SimuladorPorCodigo() {
  const router = useRouter();
  const { codigo } = router.query;
  const [estado, setEstado] = useState("cargando"); // cargando | error | listo
  const [caso, setCaso] = useState(null);
  const [sesionId, setSesionId] = useState(null);
  const [errorMsg, setErrorMsg] = useState("");
  const [guardarProgreso, setGuardarProgreso] = useState(false);
  const [nombreEstudiante, setNombreEstudiante] = useState("");

  useEffect(() => {
    if (!codigo) return;
    let cancelado = false;
    setEstado("cargando");
    fetch("/api/sesiones/" + encodeURIComponent(codigo))
      .then(async (res) => {
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "No se pudo cargar la sesión");
        if (!cancelado) {
          setCaso(data.caso);
          setSesionId(data.sesionId);
          setEstado("listo");
        }
      })
      .catch((err) => {
        if (!cancelado) {
          setErrorMsg(err.message);
          setEstado("error");
        }
      });
    return () => {
      cancelado = true;
    };
  }, [codigo]);

  // Modo consulta: sin guardar no queda ningún registro de la conversación
  // para que la profesora la revise, así que arranca marcado por defecto
  // (sigue siendo opcional, la o el estudiante puede destildarlo).
  useEffect(() => {
    if (caso) setGuardarProgreso(caso.modo === "consulta");
  }, [caso]);

  function siguienteNodo(nodeIndex, optionIndex) {
    return fetch("/api/sesiones/" + encodeURIComponent(codigo) + "/siguiente-nodo", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ deviceToken: obtenerDeviceToken(), nodeIndex, optionIndex }),
    }).then(async (res) => {
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "No se pudo generar el siguiente paso del caso");
      return data;
    });
  }

  function getResumen() {
    const url = "/api/sesiones/" + encodeURIComponent(codigo) + "/resumen?deviceToken=" + encodeURIComponent(obtenerDeviceToken());
    return fetch(url).then(async (res) => {
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "No se pudo cargar el resumen");
      return data.resumen;
    });
  }

  function onProgress({ nodeIndex, puntaje, respuestas }) {
    if (!guardarProgreso || !nombreEstudiante.trim()) return;
    fetch("/api/progreso", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ sesionId, deviceToken: obtenerDeviceToken(), nombreEstudiante, nodoActual: nodeIndex, puntaje, respuestas }),
    }).catch(() => {});
  }

  function enviarMensajeConsulta(mensajes) {
    return fetch("/api/sesiones/" + encodeURIComponent(codigo) + "/consulta", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ mensajes }),
    }).then(async (res) => {
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "No se pudo obtener respuesta de la paciente virtual");
      return data;
    });
  }

  function obtenerCierreConsulta(mensajes) {
    return fetch("/api/sesiones/" + encodeURIComponent(codigo) + "/consulta-cierre", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ mensajes }),
    }).then(async (res) => {
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "No se pudo generar la retroalimentación");
      return data;
    });
  }

  function onProgressConsulta(mensajes) {
    if (!guardarProgreso || !nombreEstudiante.trim()) return;
    fetch("/api/progreso", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ sesionId, deviceToken: obtenerDeviceToken(), nombreEstudiante, nodoActual: mensajes.length, puntaje: 0, respuestas: mensajes }),
    }).catch(() => {});
  }

  return (
    <div className="wrap">
      <BrandHeader compact />
      <p className="eyebrow">Sesión en vivo · {codigo ? String(codigo).toUpperCase() : ""}</p>
      <h1>Caso clínico interactivo</h1>

      {estado === "cargando" && (
        <div className="loading-wrap">
          <div className="spinner" />
          <p className="loading-text">Cargando el caso...</p>
        </div>
      )}

      {estado === "error" && (
        <div className="feedback-panel tier-riesgosa">
          <p className="feedback-label">No se pudo abrir esta sesión</p>
          <p className="feedback-text">{errorMsg}</p>
        </div>
      )}

      {estado === "listo" && caso && (
        <>
          <label style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: guardarProgreso ? 8 : 16, fontSize: 14 }}>
            <input type="checkbox" checked={guardarProgreso} onChange={(e) => setGuardarProgreso(e.target.checked)} />
            {caso.modo === "consulta"
              ? "Guardar esta conversación para que tu profesora/profesor la revise (recomendado)"
              : "Guardar mi progreso para que mi profesora/profesor lo revise (opcional)"}
          </label>
          {guardarProgreso && (
            <div className="field">
              <label htmlFor="f-nombre-estudiante">Tu nombre y apellido</label>
              <input
                id="f-nombre-estudiante"
                type="text"
                placeholder="Ej: María Pérez"
                value={nombreEstudiante}
                onChange={(e) => setNombreEstudiante(e.target.value)}
              />
              {!nombreEstudiante.trim() && <p className="footnote" style={{ margin: "4px 0 0", textAlign: "left" }}>Escribe tu nombre para que tu progreso quede guardado.</p>}
            </div>
          )}
          {caso.modo === "consulta" ? (
            <ConsultaChat caso={caso} enviarMensaje={enviarMensajeConsulta} obtenerCierre={obtenerCierreConsulta} onProgress={onProgressConsulta} />
          ) : (
            <CaseSimulator caso={caso} siguienteNodo={siguienteNodo} getResumen={getResumen} onProgress={onProgress} />
          )}
        </>
      )}

      <p className="footnote">Contenido generado por IA, revisado por tu profesora/profesor antes de la clase.</p>
    </div>
  );
}
