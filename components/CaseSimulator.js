// Portado desde el estado "intro/node/feedback/end/summary" de
// generador_casos_clinicos.html y simulador_hpp_prototipo.html (Etapa 0/1).
// Recibe un caso ya generado y reproduce toda la experiencia de la o el
// estudiante: no sabe nada de cómo se generó el caso, así que lo usan tanto
// la vista previa del generador como la página pública /simulador/[codigo].
//
// Dos modos de operación:
// - Local (sin prop `siguienteNodo`): el caso ya trae los 4 nodos y los 3
//   finales completos (`caso.nodes`/`caso.endings`, con tier/feedback ya
//   incluidos) — así funciona SIEMPRE el caso de ejemplo estático
//   (lib/ejemploCaso.js), 100% sin red.
// - Dinámico (con prop `siguienteNodo`): el caso solo trae `caso.node1`
//   sanitizado; cada elección real llama a `siguienteNodo(nodeIndex,
//   optionIndex)`, que resuelve la elección Y genera (o cierra, si era la
//   última) el paso siguiente en el servidor — así cada partida se
//   ramifica de verdad según lo que se elige (ver
//   pages/api/sesiones/[codigo]/siguiente-nodo.js).

import { useEffect, useState } from "react";

const TOTAL_NODOS = 4;

const TIER = {
  optima: { label: "Decisión óptima", className: "tier-optima" },
  "subóptima": { label: "Decisión subóptima", className: "tier-subóptima" },
  riesgosa: { label: "Decisión riesgosa", className: "tier-riesgosa" },
};

function Metric({ label, value, unit, warn, channel, pulse }) {
  return (
    <div className="monitor-metric">
      <div className="monitor-label">
        <span className={"monitor-dot" + (warn ? " warn" : "")} />
        {label}
      </div>
      <div className={"monitor-value " + channel + (warn ? " warn" : "")}>
        <span className={(warn ? "monitor-blink" : "") + (pulse && !warn ? " fc-pulse" : "")}>{value}</span>
        {unit ? " " + unit : ""}
      </div>
    </div>
  );
}

// La FC real de un nodo es un numero fijo (viene del caso generado), pero
// en un monitor de verdad el numero se mueve latido a latido: simulamos esa
// variabilidad con un jitter local que no afecta fcWarn (esa evaluacion
// clinica sigue siendo sobre el valor real del caso, no sobre el jitter).
function useFcConJitter(base) {
  const [offset, setOffset] = useState(0);
  useEffect(() => {
    setOffset(0);
    const id = setInterval(() => {
      const magnitud = 3 + Math.floor(Math.random() * 5); // 3 a 7
      const signo = Math.random() < 0.5 ? -1 : 1;
      setOffset(magnitud * signo);
    }, 1150);
    return () => clearInterval(id);
  }, [base]);
  return Math.max(0, base + offset);
}

function Monitor({ v }) {
  const fcMostrada = useFcConJitter(v.fc);
  return (
    <div className="monitor">
      <Metric label="PA" value={v.pa} unit="mmHg" warn={v.paWarn} channel="ch-pa" />
      <Metric label="FC" value={fcMostrada} unit="lpm" warn={v.fcWarn} channel="ch-fc" pulse />
      <Metric label="FR" value={v.fr} unit="rpm" warn={v.frWarn} channel="ch-fr" />
      <Metric label="Temp" value={v.temp} warn={v.tempWarn} channel="ch-temp" />
      <Metric label="SpO2" value={v.sat} warn={v.satWarn} channel="ch-sat" />
      {v.extraLabel ? <Metric label={v.extraLabel} value={v.extraValue} warn={false} channel="ch-extra" /> : null}
    </div>
  );
}

function formatoTiempo(ms) {
  const totalSeg = Math.max(0, Math.floor(ms / 1000));
  const min = Math.floor(totalSeg / 60);
  const seg = totalSeg % 60;
  return String(min).padStart(2, "0") + ":" + String(seg).padStart(2, "0");
}

function Cronometro({ ms }) {
  return (
    <p className="timer-chip">
      <span className="monitor-dot" />
      {formatoTiempo(ms)}
    </p>
  );
}

function RiskMeter({ score }) {
  const max = 16;
  const pct = Math.round((score / max) * 100);
  let fill = "#2F7D5D";
  if (score > 8) fill = "#B4362A";
  else if (score > 2) fill = "#B4711F";
  return (
    <div className="risk-wrap">
      <div className="risk-head">
        <span>Riesgo clínico acumulado</span>
        <span>
          {score} / {max}
        </span>
      </div>
      <div className="risk-track">
        <div className="risk-fill" style={{ width: pct + "%", background: fill }} />
      </div>
    </div>
  );
}

function ProgressDots({ total, current }) {
  const dots = [];
  for (let i = 0; i < total; i++) {
    dots.push(<div key={i} className={"dot" + (i <= current ? " on" : "")} />);
  }
  return (
    <div className="progress">
      {dots}
      <span>
        Nodo {current + 1} de {total}
      </span>
    </div>
  );
}

function SectionNote({ label, text, first }) {
  return (
    <>
      <p className={"section-label" + (first ? " first" : "")}>{label}</p>
      <p className="section-text">{text}</p>
    </>
  );
}

export default function CaseSimulator({ caso, onRestart, restartLabel, siguienteNodo, getResumen, onProgress }) {
  const { patient, endings, bibliografia } = caso;
  const dinamico = !!siguienteNodo;

  const [nodosConocidos, setNodosConocidos] = useState(() => (dinamico ? [caso.node1] : caso.nodes));
  const [desenlaceDinamico, setDesenlaceDinamico] = useState(null);
  const [screen, setScreen] = useState("intro"); // intro | node | feedback | end | summary
  const [nodeIndex, setNodeIndex] = useState(0);
  const [score, setScore] = useState(0);
  const [lastChoice, setLastChoice] = useState(null);
  const [respuestas, setRespuestas] = useState([]);
  const [resumen, setResumen] = useState(null);
  const [resolviendo, setResolviendo] = useState(false);
  const [optionSeleccionada, setOptionSeleccionada] = useState(null);
  const [errorResolviendo, setErrorResolviendo] = useState("");
  const [inicio] = useState(() => Date.now());
  const [ahora, setAhora] = useState(() => Date.now());
  const [tiempoFinal, setTiempoFinal] = useState(null);

  useEffect(() => {
    if (screen === "end" || screen === "summary") return;
    const id = setInterval(() => setAhora(Date.now()), 1000);
    return () => clearInterval(id);
  }, [screen]);

  useEffect(() => {
    if (screen === "end" && tiempoFinal === null) {
      setTiempoFinal(Date.now() - inicio);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [screen]);

  async function elegirOpcion(idxNodo, idxOpcion) {
    setErrorResolviendo("");
    setOptionSeleccionada(idxOpcion);
    if (dinamico) {
      setResolviendo(true);
      try {
        const r = await siguienteNodo(idxNodo, idxOpcion);
        const nuevoPuntaje = score + r.points;
        const nuevasRespuestas = [...respuestas, { nodeIndex: idxNodo, optionIndex: idxOpcion, tier: r.tier, points: r.points }];
        setScore(nuevoPuntaje);
        setRespuestas(nuevasRespuestas);
        setLastChoice({ tier: r.tier, feedback: r.feedback, label: r.label });
        if (r.terminado) {
          setDesenlaceDinamico(r.desenlace);
        } else {
          setNodosConocidos((prev) => [...prev, r.siguienteNodo]);
        }
        setScreen("feedback");
        if (onProgress) onProgress({ nodeIndex: idxNodo, puntaje: nuevoPuntaje, respuestas: nuevasRespuestas });
      } catch (err) {
        setErrorResolviendo(err.message || "No se pudo generar el siguiente paso del caso.");
      } finally {
        setResolviendo(false);
      }
      return;
    }
    const resuelto = nodosConocidos[idxNodo].options[idxOpcion];
    const nuevoPuntaje = score + resuelto.points;
    const nuevasRespuestas = [...respuestas, { nodeIndex: idxNodo, optionIndex: idxOpcion, tier: resuelto.tier, points: resuelto.points }];
    setScore(nuevoPuntaje);
    setRespuestas(nuevasRespuestas);
    setLastChoice(resuelto);
    setScreen("feedback");
    if (onProgress) onProgress({ nodeIndex: idxNodo, puntaje: nuevoPuntaje, respuestas: nuevasRespuestas });
  }

  function goNext() {
    setOptionSeleccionada(null);
    if (nodeIndex < TOTAL_NODOS - 1) {
      setNodeIndex((i) => i + 1);
      setScreen("node");
    } else {
      setScreen("end");
    }
  }

  useEffect(() => {
    if (screen !== "end" || resumen) return;
    const cargar =
      getResumen ||
      (() =>
        Promise.resolve(
          nodosConocidos.map((node, i) => ({
            nodeIndex: i,
            context: node.context,
            opciones: node.options.map((o) => ({ label: o.label, tier: o.tier, feedback: o.feedback })),
          }))
        ));
    cargar().then(setResumen);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [screen]);

  if (screen === "intro") {
    const p = patient;
    return (
      <div>
        <div className="card">
          <div className="patient-row">
            <div className="avatar">{p.name.charAt(0)}</div>
            <div>
              <p className="patient-name">{p.name}</p>
              <p className="patient-tags">{p.tags}</p>
            </div>
          </div>
          <SectionNote label="Motivo de consulta" text={p.motivo} first />
          <SectionNote label="Anamnesis" text={p.anamnesis} />
          {p.antropometria ? <SectionNote label="Antropometría" text={p.antropometria} /> : null}
          <SectionNote label="Antecedente psicosocial" text={p.psicosocial} />
          <SectionNote label="Dato de la ficha" text={p.datoFicha} />
          <SectionNote label="Al examen" text={p.hallazgo} />
          {p.examenFisico ? <SectionNote label="Examen físico" text={p.examenFisico} /> : null}
          {p.examenes ? <SectionNote label="Exámenes disponibles" text={p.examenes} /> : null}
        </div>
        <Monitor v={p.vitalesIngreso} />
        <button className="primary-btn" onClick={() => setScreen("node")}>
          Comenzar evaluación
        </button>
      </div>
    );
  }

  if (screen === "node") {
    const node = nodosConocidos[nodeIndex];
    return (
      <div>
        <Cronometro ms={ahora - inicio} />
        <ProgressDots total={TOTAL_NODOS} current={nodeIndex} />
        <RiskMeter score={score} />
        <Monitor v={node.vitals} />
        <p className="node-text">{node.context}</p>
        {node.options.map((opt, i) => {
          const seleccionada = optionSeleccionada === i;
          const claseExtra = seleccionada ? " selected" : resolviendo ? " dimmed" : "";
          return (
            <button key={i} className={"choice-btn" + claseExtra} onClick={() => elegirOpcion(nodeIndex, i)} disabled={resolviendo}>
              {opt.label}
            </button>
          );
        })}
        {resolviendo && <p className="loading-text">Generando la evolución del caso...</p>}
        {errorResolviendo && (
          <p className="feedback-text" style={{ color: "var(--danger)" }}>
            {errorResolviendo}
          </p>
        )}
      </div>
    );
  }

  if (screen === "feedback") {
    const node = nodosConocidos[nodeIndex];
    const t = TIER[lastChoice.tier];
    return (
      <div>
        <Cronometro ms={ahora - inicio} />
        <ProgressDots total={TOTAL_NODOS} current={nodeIndex} />
        <RiskMeter score={score} />
        <Monitor v={node.vitals} />
        <div className={"feedback-panel " + t.className}>
          <p className="feedback-label">{t.label}</p>
          <p className="feedback-text">{lastChoice.feedback}</p>
        </div>
        <button className="primary-btn" onClick={goNext}>
          Continuar
        </button>
      </div>
    );
  }

  if (screen === "end") {
    let tierKey = "optima";
    if (score > 8) tierKey = "riesgosa";
    else if (score > 2) tierKey = "subóptima";
    const e = dinamico ? desenlaceDinamico : endings[tierKey];
    const t = TIER[tierKey];
    return (
      <div>
        <p className="timer-chip">Resolviste el caso en {formatoTiempo(tiempoFinal ?? ahora - inicio)}</p>
        <RiskMeter score={score} />
        <div className={"feedback-panel " + t.className}>
          <p className="feedback-label">{e.title}</p>
          <p className="feedback-text">{e.text}</p>
        </div>
        <div className="btn-row">
          <button className="secondary-btn" onClick={() => setScreen("summary")}>
            Ver alternativas y justificación
          </button>
          {onRestart ? (
            <button className="secondary-btn" onClick={onRestart}>
              {restartLabel || "Generar otro caso"}
            </button>
          ) : null}
        </div>
        {bibliografia && bibliografia.length > 0 && (
          <div className="card" style={{ marginTop: 16 }}>
            <p className="section-label first">Para seguir estudiando</p>
            <ul style={{ margin: 0, paddingLeft: 18 }}>
              {bibliografia.map((b, i) => (
                <li key={i} className="section-text" style={{ marginBottom: 4 }}>
                  {b.fuente} ({b.anio})
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    );
  }

  if (screen === "summary") {
    if (!resumen) {
      return <p className="loading-text">Cargando alternativas...</p>;
    }
    return (
      <div>
        {resumen.map((item) => (
          <div className="card" key={item.nodeIndex}>
            <p className="section-label first">Nodo {item.nodeIndex + 1}</p>
            <p className="section-text" style={{ marginBottom: 12 }}>
              {item.context}
            </p>
            {item.opciones.map((opt, i) => {
              const t = TIER[opt.tier];
              return (
                <div className={"feedback-panel " + t.className} style={{ marginBottom: 8 }} key={i}>
                  <p className="feedback-label">
                    {t.label}
                    {opt.tier === "optima" ? " (correcta)" : ""}: {opt.label}
                  </p>
                  <p className="feedback-text">{opt.feedback}</p>
                </div>
              );
            })}
          </div>
        ))}
        <button className="secondary-btn" style={{ width: "100%" }} onClick={() => setScreen("end")}>
          Volver al cierre
        </button>
      </div>
    );
  }

  return null;
}
