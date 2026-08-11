// Portado desde el estado "intro/node/feedback/end/summary" de
// generador_casos_clinicos.html y simulador_hpp_prototipo.html (Etapa 0/1).
// Recibe un caso ya generado y normalizado (patient, nodes, endings) y
// reproduce toda la experiencia de la o el estudiante: no sabe nada de
// cómo se generó el caso, así que lo usan tanto la vista previa del
// generador como la página pública /simulador/[codigo].

import { useEffect, useState } from "react";

const TIER = {
  optima: { label: "Decisión óptima", className: "tier-optima" },
  "subóptima": { label: "Decisión subóptima", className: "tier-subóptima" },
  riesgosa: { label: "Decisión riesgosa", className: "tier-riesgosa" },
};

function Metric({ label, value, warn }) {
  return (
    <div>
      <div className="monitor-label">{label}</div>
      <div className={"monitor-value" + (warn ? " warn" : "")}>{value}</div>
    </div>
  );
}

function Monitor({ v }) {
  return (
    <div className="monitor">
      <Metric label="PA" value={v.pa} warn={v.paWarn} />
      <Metric label="FC" value={v.fc + " lpm"} warn={v.fcWarn} />
      <Metric label="FR" value={v.fr + " rpm"} warn={v.frWarn} />
      <Metric label="Temp" value={v.temp} warn={v.tempWarn} />
      <Metric label="SpO2" value={v.sat} warn={v.satWarn} />
      {v.extraLabel ? <Metric label={v.extraLabel} value={v.extraValue} warn={false} /> : null}
    </div>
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

// caso: si trae options completas (tier/feedback/points), se resuelve
// localmente (vista previa de la profesora en /generador). Si viene
// sanitizado (solo label), hay que pasar resolveOption/getResumen que
// consulten al servidor (sesión en vivo del/la estudiante en
// /simulador/[codigo], ver ese archivo para el wiring).
export default function CaseSimulator({ caso, onRestart, restartLabel, resolveOption, getResumen, onProgress }) {
  const { patient, nodes, endings } = caso;
  const [screen, setScreen] = useState("intro"); // intro | node | feedback | end | summary
  const [nodeIndex, setNodeIndex] = useState(0);
  const [score, setScore] = useState(0);
  const [lastChoice, setLastChoice] = useState(null);
  const [respuestas, setRespuestas] = useState([]);
  const [resumen, setResumen] = useState(null);

  async function elegirOpcion(idxNodo, idxOpcion) {
    const resolver = resolveOption || ((ni, oi) => Promise.resolve(nodes[ni].options[oi]));
    const resuelto = await resolver(idxNodo, idxOpcion);
    const nuevoPuntaje = score + resuelto.points;
    const nuevasRespuestas = [...respuestas, { nodeIndex: idxNodo, optionIndex: idxOpcion, tier: resuelto.tier, points: resuelto.points }];
    setScore(nuevoPuntaje);
    setRespuestas(nuevasRespuestas);
    setLastChoice(resuelto);
    setScreen("feedback");
    if (onProgress) onProgress({ nodeIndex: idxNodo, puntaje: nuevoPuntaje, respuestas: nuevasRespuestas });
  }

  function goNext() {
    if (nodeIndex < nodes.length - 1) {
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
          nodes.map((node, i) => {
            const correcta = node.options.find((o) => o.tier === "optima");
            return { nodeIndex: i, context: node.context, label: correcta ? correcta.label : null, feedback: correcta ? correcta.feedback : null };
          })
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
          <SectionNote label="Antecedente psicosocial" text={p.psicosocial} />
          <SectionNote label="Dato de la ficha" text={p.datoFicha} />
          <SectionNote label="Al examen" text={p.hallazgo} />
        </div>
        <Monitor v={p.vitalesIngreso} />
        <button className="primary-btn" onClick={() => setScreen("node")}>
          Comenzar evaluación
        </button>
      </div>
    );
  }

  if (screen === "node") {
    const node = nodes[nodeIndex];
    return (
      <div>
        <ProgressDots total={nodes.length} current={nodeIndex} />
        <RiskMeter score={score} />
        <Monitor v={node.vitals} />
        <p className="node-text">{node.context}</p>
        {node.options.map((opt, i) => (
          <button key={i} className="choice-btn" onClick={() => elegirOpcion(nodeIndex, i)}>
            {opt.label}
          </button>
        ))}
      </div>
    );
  }

  if (screen === "feedback") {
    const node = nodes[nodeIndex];
    const t = TIER[lastChoice.tier];
    return (
      <div>
        <ProgressDots total={nodes.length} current={nodeIndex} />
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
    const e = endings[tierKey];
    const t = TIER[tierKey];
    return (
      <div>
        <RiskMeter score={score} />
        <div className={"feedback-panel " + t.className}>
          <p className="feedback-label">{e.title}</p>
          <p className="feedback-text">{e.text}</p>
        </div>
        <div className="btn-row">
          <button className="secondary-btn" onClick={() => setScreen("summary")}>
            Ver respuestas correctas
          </button>
          {onRestart ? (
            <button className="secondary-btn" onClick={onRestart}>
              {restartLabel || "Generar otro caso"}
            </button>
          ) : null}
        </div>
      </div>
    );
  }

  if (screen === "summary") {
    if (!resumen) {
      return <p className="loading-text">Cargando respuestas correctas...</p>;
    }
    return (
      <div>
        {resumen.map((item) => (
          <div className="card" key={item.nodeIndex}>
            <p className="section-label first">Nodo {item.nodeIndex + 1}</p>
            <p className="section-text" style={{ marginBottom: 10 }}>
              {item.context}
            </p>
            <p className="feedback-label" style={{ color: "var(--success)", marginBottom: 2 }}>
              Respuesta correcta
            </p>
            <p className="section-text" style={{ marginBottom: 8 }}>
              {item.label || "—"}
            </p>
            <p className="feedback-label" style={{ color: "var(--success)", marginBottom: 2 }}>
              Justificación
            </p>
            <p className="section-text">{item.feedback || "—"}</p>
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
