// Modo "consulta real": el/la estudiante escribe libremente y una IA
// responde en el rol de la paciente (ver /api/sesiones/[codigo]/consulta).
// Al finalizar se pide retroalimentación (ver /consulta-cierre). La
// profesora además puede revisar la conversación guardada manualmente (ver
// onProgress, mismo mecanismo de progreso opt-in que usa CaseSimulator).

import { useRef, useState } from "react";

// Tope duro: evita una consulta eterna (costo y tiempo de clase). La
// sugerencia de cierre (más abajo) es aparte y nunca fuerza nada, solo
// avisa cuando el servidor detecta que ya se cubrió lo esencial del guion.
const MAX_TURNOS_ESTUDIANTE = 15;

export default function ConsultaChat({ caso, enviarMensaje, obtenerCierre, onProgress }) {
  const { patient } = caso;
  const [mensajes, setMensajes] = useState([]);
  const [texto, setTexto] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [finalizada, setFinalizada] = useState(false);
  const [sugerirCierre, setSugerirCierre] = useState(false);
  const [resultados, setResultados] = useState([]);
  const [cierre, setCierre] = useState(null);
  const [cargandoCierre, setCargandoCierre] = useState(false);
  // Ref, no estado: React puede batchear/demorar la actualizacion de
  // "enviando" y dejar pasar un segundo envio si Enter y el clic en
  // "Enviar" llegan casi juntos. La ref se lee/escribe al toque, sin
  // esperar un render, así que bloquea el reenvío de inmediato.
  const enviandoRef = useRef(false);

  const turnosEstudiante = mensajes.filter((m) => m.role === "user").length;
  const alcanzoTope = turnosEstudiante >= MAX_TURNOS_ESTUDIANTE;

  function manejarTecla(e) {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      enviar(e);
    }
  }

  async function enviar(e) {
    e.preventDefault();
    if (enviandoRef.current || alcanzoTope) return;
    const contenido = texto.trim();
    if (!contenido) return;
    enviandoRef.current = true;
    const conPregunta = [...mensajes, { role: "user", text: contenido }];
    setMensajes(conPregunta);
    setTexto("");
    setEnviando(true);
    setErrorMsg("");
    setSugerirCierre(false);
    try {
      const data = await enviarMensaje(conPregunta);
      const conRespuesta = [...conPregunta, { role: "assistant", text: data.respuesta }];
      setMensajes(conRespuesta);
      setSugerirCierre(!!data.sugerirCierre);
      if (data.examenNuevo) setResultados((prev) => [...prev, data.examenNuevo]);
      if (onProgress) onProgress(conRespuesta);
    } catch (err) {
      setErrorMsg(err.message);
    } finally {
      enviandoRef.current = false;
      setEnviando(false);
    }
  }

  async function finalizar() {
    setFinalizada(true);
    if (!obtenerCierre) return;
    setCargandoCierre(true);
    try {
      const data = await obtenerCierre(mensajes);
      setCierre(data);
    } catch (err) {
      setErrorMsg(err.message);
    } finally {
      setCargandoCierre(false);
    }
  }

  const nombrePaciente = patient.name.split(",")[0];

  return (
    <div>
      <div className="card">
        <div className="patient-row">
          <div className="avatar">{patient.name.charAt(0)}</div>
          <div>
            <p className="patient-name">{patient.name}</p>
            <p className="patient-tags">{patient.tags}</p>
          </div>
        </div>
        <p className="section-label first">Motivo de consulta</p>
        <p className="section-text">{patient.motivo}</p>
      </div>

      {resultados.length > 0 && (
        <div className="card">
          <p className="section-label first">Resultados disponibles</p>
          {resultados.map((r, i) => (
            <p className="section-text" key={i} style={{ marginBottom: 4 }}>
              <strong>{r.nombre}:</strong> {r.resultado}
            </p>
          ))}
        </div>
      )}

      <div className="card" style={{ maxHeight: 380, overflowY: "auto", display: "flex", flexDirection: "column", gap: 12 }}>
        {mensajes.length === 0 && <p className="section-text">Empieza la consulta escribiendo tu primera pregunta a la paciente, como lo harías en box.</p>}
        {mensajes.map((m, i) => (
          <div key={i} style={{ alignSelf: m.role === "user" ? "flex-end" : "flex-start", maxWidth: "85%" }}>
            <p className="section-label first" style={{ marginBottom: 2 }}>
              {m.role === "user" ? "Tú" : nombrePaciente}
            </p>
            <p
              className="section-text"
              style={{
                background: m.role === "user" ? "var(--accent-tint)" : "var(--bg)",
                border: "1px solid var(--border)",
                padding: "8px 12px",
                borderRadius: 10,
              }}
            >
              {m.text}
            </p>
          </div>
        ))}
      </div>

      {errorMsg && (
        <p className="feedback-text" style={{ color: "var(--danger)" }}>
          {errorMsg}
        </p>
      )}

      {sugerirCierre && !finalizada && (
        <div className="feedback-panel tier-optima" style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10 }}>
          <p className="feedback-text" style={{ margin: 0 }}>
            Parece que ya cubriste lo esencial de esta consulta. Puedes seguir preguntando o finalizarla cuando quieras.
          </p>
          <button className="secondary-btn" style={{ flex: "0 0 auto" }} onClick={() => setSugerirCierre(false)}>
            Entendido
          </button>
        </div>
      )}

      {alcanzoTope && !finalizada && (
        <p className="feedback-text" style={{ color: "var(--muted)" }}>
          Llegaste al máximo de mensajes de esta consulta. Finalízala para ver el cierre.
        </p>
      )}

      {!finalizada && !alcanzoTope && (
        <form onSubmit={enviar} style={{ display: "flex", gap: 8, marginTop: 10, alignItems: "flex-end" }}>
          <textarea
            rows={2}
            placeholder="Escribe tu pregunta o indicación... (Enter para enviar, Shift+Enter para salto de línea)"
            value={texto}
            onChange={(e) => setTexto(e.target.value)}
            onKeyDown={manejarTecla}
            style={{ flex: 1, resize: "vertical" }}
            disabled={enviando}
          />
          <button className="primary-btn" type="submit" style={{ width: "auto", padding: "13px 20px" }} disabled={enviando || !texto.trim()}>
            {enviando ? "..." : "Enviar"}
          </button>
        </form>
      )}

      <div style={{ marginTop: 10 }}>
        <button className="secondary-btn" style={{ width: "100%" }} onClick={finalizar} disabled={finalizada || mensajes.length === 0}>
          {finalizada ? "Consulta finalizada, gracias" : "Finalizar consulta"}
        </button>
      </div>

      {cargandoCierre && <p className="loading-text" style={{ textAlign: "center", marginTop: 12 }}>Preparando tu retroalimentación...</p>}

      {cierre && (
        <div style={{ marginTop: 16 }}>
          <div className="feedback-panel tier-optima">
            <p className="feedback-label">Lo que hiciste bien</p>
            <p className="feedback-text">{cierre.cobertura}</p>
          </div>
          <div className="feedback-panel tier-subóptima">
            <p className="feedback-label">Lo que podrías reforzar</p>
            <p className="feedback-text">{cierre.faltante}</p>
          </div>
          <div className="card">
            <p className="section-label first">Conducta esperada de referencia</p>
            <p className="section-text">{cierre.conductaEsperada}</p>
          </div>
        </div>
      )}
    </div>
  );
}
