// Página pública, sin login: la o el estudiante entra con el código que
// dictó la profesora en clase (ej. /simulador/H3K7QX) y juega el caso.
// Consume GET /api/sesiones/[codigo], que ya valida que la sesión esté
// activa y no haya expirado.

import { useEffect, useState } from "react";
import { useRouter } from "next/router";
import CaseSimulator from "../../components/CaseSimulator";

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

  function resolveOption(nodeIndex, optionIndex) {
    return fetch("/api/sesiones/" + encodeURIComponent(codigo) + "/responder", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ nodeIndex, optionIndex }),
    }).then(async (res) => {
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "No se pudo registrar la respuesta");
      return data;
    });
  }

  function getResumen() {
    return fetch("/api/sesiones/" + encodeURIComponent(codigo) + "/resumen").then(async (res) => {
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "No se pudo cargar el resumen");
      return data.resumen;
    });
  }

  function onProgress({ nodeIndex, puntaje, respuestas }) {
    if (!guardarProgreso) return;
    fetch("/api/progreso", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ sesionId, deviceToken: obtenerDeviceToken(), nodoActual: nodeIndex, puntaje, respuestas }),
    }).catch(() => {});
  }

  return (
    <div className="wrap">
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
          <label style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 16, fontSize: 14 }}>
            <input type="checkbox" checked={guardarProgreso} onChange={(e) => setGuardarProgreso(e.target.checked)} />
            Guardar mi progreso para que mi profesora/profesor lo vea (opcional, anónimo)
          </label>
          <CaseSimulator caso={caso} resolveOption={resolveOption} getResumen={getResumen} onProgress={onProgress} />
        </>
      )}

      <p className="footnote">Contenido generado por IA, revisado por tu profesora/profesor antes de la clase.</p>
    </div>
  );
}
