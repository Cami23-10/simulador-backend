// Modo "consulta real": el/la estudiante escribe libremente y una IA
// responde en el rol de la paciente (ver /api/sesiones/[codigo]/consulta).
// Sin evaluación automática por ahora: la profesora revisa la conversación
// guardada manualmente (ver onProgress, mismo mecanismo de progreso opt-in
// que usa CaseSimulator).

import { useState } from "react";

export default function ConsultaChat({ caso, enviarMensaje, onProgress }) {
  const { patient } = caso;
  const [mensajes, setMensajes] = useState([]);
  const [texto, setTexto] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [finalizada, setFinalizada] = useState(false);

  async function enviar(e) {
    e.preventDefault();
    const contenido = texto.trim();
    if (!contenido || enviando) return;
    const conPregunta = [...mensajes, { role: "user", text: contenido }];
    setMensajes(conPregunta);
    setTexto("");
    setEnviando(true);
    setErrorMsg("");
    try {
      const respuesta = await enviarMensaje(conPregunta);
      const conRespuesta = [...conPregunta, { role: "assistant", text: respuesta }];
      setMensajes(conRespuesta);
      if (onProgress) onProgress(conRespuesta);
    } catch (err) {
      setErrorMsg(err.message);
    } finally {
      setEnviando(false);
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

      {!finalizada && (
        <form onSubmit={enviar} style={{ display: "flex", gap: 8, marginTop: 10 }}>
          <input
            type="text"
            placeholder="Escribe tu pregunta o indicación..."
            value={texto}
            onChange={(e) => setTexto(e.target.value)}
            style={{ flex: 1 }}
            disabled={enviando}
          />
          <button className="primary-btn" type="submit" disabled={enviando || !texto.trim()}>
            {enviando ? "..." : "Enviar"}
          </button>
        </form>
      )}

      <div style={{ marginTop: 10 }}>
        <button
          className="secondary-btn"
          style={{ width: "100%" }}
          onClick={() => setFinalizada(true)}
          disabled={finalizada || mensajes.length === 0}
        >
          {finalizada ? "Consulta finalizada, gracias" : "Finalizar consulta"}
        </button>
      </div>
    </div>
  );
}
