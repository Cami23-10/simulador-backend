// Utilidades puras para armar/leer un caso clínico (sin depender del banco
// de conocimiento ni de nada server-only). Separadas de lib/prompts.js a
// propósito: las páginas React (ej. pages/generador.js) necesitan
// normalizeCase() para mostrar el caso de ejemplo, y si importaran
// prompts.js completo arrastrarían lib/knowledge.js (el banco de
// conocimiento clínico, que es texto largo) al bundle del navegador sin
// necesidad.

export function vitalsSummary(v) {
  const extra = v.extraLabel ? ", " + v.extraLabel + " " + v.extraValue : "";
  return "PA " + v.pa + ", FC " + v.fc + ", FR " + v.fr + ", Temp " + v.temp + ", Sat " + v.sat + extra + ".";
}

export function extractFirstJsonObject(text) {
  const start = text.indexOf("{");
  if (start === -1) return null;
  let depth = 0,
    inString = false,
    escape = false;
  for (let i = start; i < text.length; i++) {
    const ch = text[i];
    if (inString) {
      if (escape) {
        escape = false;
      } else if (ch === "\\") {
        escape = true;
      } else if (ch === '"') {
        inString = false;
      }
      continue;
    }
    if (ch === '"') {
      inString = true;
      continue;
    }
    if (ch === "{") depth++;
    else if (ch === "}") {
      depth--;
      if (depth === 0) return text.slice(start, i + 1);
    }
  }
  return null;
}

export function computeVitalDisplay(v) {
  const systolic = parseInt(String(v.pa).split("/")[0], 10);
  const tempNum = typeof v.temp === "number" ? v.temp : parseFloat(v.temp);
  const satNum = typeof v.sat === "number" ? v.sat : parseFloat(v.sat);
  return {
    pa: v.pa,
    paWarn: systolic < 100,
    fc: v.fc,
    fcWarn: v.fc >= 95,
    fr: v.fr,
    frWarn: v.fr > 20,
    temp: tempNum.toFixed(1) + "°C",
    tempWarn: tempNum >= 38 || tempNum < 36,
    sat: satNum + "%",
    satWarn: satNum < 96,
    extraLabel: v.extraLabel || "",
    extraValue: v.extraValue || "",
  };
}

export function normalizeCase(raw) {
  raw.patient.vitalesIngreso = computeVitalDisplay(raw.patient.vitalesIngreso);
  for (let i = 0; i < raw.nodes.length; i++) {
    raw.nodes[i].vitals = computeVitalDisplay(raw.nodes[i].vitals);
  }
  return raw;
}

// Versión del caso segura para mandar al navegador del/la estudiante: sin
// tier/feedback/points de las opciones, para que no se pueda ver la
// respuesta correcta de un nodo mirando la pestaña Network antes de jugarlo.
// El servidor resuelve cada elección (ver /api/sesiones/[codigo]/responder)
// y el resumen final (ver /api/sesiones/[codigo]/resumen).
export function sanitizeCaseForClient(caso) {
  return {
    patient: caso.patient,
    nodes: caso.nodes.map((node) => ({
      context: node.context,
      vitals: node.vitals,
      options: node.options.map((opt, i) => ({ index: i, label: opt.label })),
    })),
    endings: caso.endings,
  };
}
