import { getSupabaseAdmin } from "../../../../lib/supabase";
import { callClaude } from "../../../../lib/anthropic";
import { buildSystemNodeSiguiente, buildSystemDesenlace, vitalsSummary, computeVitalDisplay } from "../../../../lib/prompts";
import { sanitizeNode } from "../../../../lib/caseUtils";

const TOTAL_NODOS = 4;

function basePrompt(form) {
  return (
    "Tema clinico: " + form.tema +
    "\nResultado de Aprendizaje: " + form.ra +
    "\nEstilo docente: " + form.estilo +
    "\nTono: " + form.tono +
    (form.limites ? "\nLimites eticos y formativos: " + form.limites : "")
  );
}

// Reconstruye el texto de contexto acumulado (paciente + nodos ya jugados
// con la eleccion real que se tomo en cada uno), igual que hacía
// generar-caso.js antes de que la ramificación fuera en vivo.
function construirContexto(patient, nodos) {
  let contexto =
    "Contexto ya establecido del paciente: motivo " + patient.motivo + ". Anamnesis: " + patient.anamnesis + ". Vitales de ingreso: " + vitalsSummary(patient.vitalesIngreso);
  nodos.forEach((n, i) => {
    contexto += "\nNodo " + (i + 1) + " ya ocurrido: " + n.context + "\nUltimos vitales: " + vitalsSummary(n.vitals);
    if (n.elegida) {
      contexto += "\nEleccion real del/la estudiante en el nodo " + (i + 1) + ": '" + n.elegida.label + "' (nivel " + n.elegida.tier + ").";
    }
  });
  return contexto;
}

export default async function handler(req, res) {
  if (req.method !== "POST") {
    res.setHeader("Allow", ["POST"]);
    return res.status(405).json({ error: "Método no permitido" });
  }

  const { codigo } = req.query;
  const { deviceToken, nodeIndex, optionIndex } = req.body || {};
  if (!deviceToken || !Number.isInteger(nodeIndex) || !Number.isInteger(optionIndex)) {
    return res.status(400).json({ error: "Falta deviceToken, nodeIndex u optionIndex." });
  }

  const supabase = getSupabaseAdmin();
  if (!supabase) {
    return res.status(501).json({ error: "Supabase todavía no está configurado en este entorno." });
  }

  const { data: sesion, error } = await supabase
    .from("sesiones_vivo")
    .select("id, caso_id, estado, expira_en, casos ( form, data )")
    .eq("codigo", String(codigo).toUpperCase())
    .single();

  if (error || !sesion) {
    return res.status(404).json({ error: "Código no encontrado." });
  }
  if (sesion.estado !== "activa") {
    return res.status(410).json({ error: "Esta sesión ya fue cerrada por el/la profesor/a." });
  }
  if (new Date(sesion.expira_en) < new Date()) {
    return res.status(410).json({ error: "Esta sesión expiró." });
  }

  const caso = sesion.casos.data;
  if (caso.modo === "consulta") {
    return res.status(400).json({ error: "Esta sesión no es de modo ramificado." });
  }

  // Cargar (o sembrar, si es la primera eleccion de esta partida) el
  // estado de esta partida puntual (sesion_id + device_token).
  const { data: estadoExistente } = await supabase
    .from("sesion_estado")
    .select("id, nodos")
    .eq("sesion_id", sesion.id)
    .eq("device_token", deviceToken)
    .maybeSingle();

  let nodos = estadoExistente ? estadoExistente.nodos : [{ ...caso.node1, elegida: null }];

  if (nodeIndex !== nodos.length - 1 || nodos[nodeIndex].elegida) {
    return res.status(400).json({ error: "Ese nodo ya fue respondido o no corresponde al siguiente paso de tu partida." });
  }
  const nodoActual = nodos[nodeIndex];
  const opt = nodoActual.options[optionIndex];
  if (!opt) {
    return res.status(400).json({ error: "Opción inválida." });
  }

  nodos[nodeIndex] = { ...nodoActual, elegida: { label: opt.label, tier: opt.tier, points: opt.points } };

  const form = sesion.casos.form;
  const base = basePrompt(form);
  const contexto = construirContexto(caso.patient, nodos);
  const eleccion = { label: opt.label, tier: opt.tier, feedback: opt.feedback };
  // Camino = secuencia de tiers elegidos hasta este punto (incluida esta
  // eleccion) — es la llave del cache compartido entre TODAS las partidas de
  // este mismo caso, ver sql/005_cache_ramas.sql. Se usa el tier, no el
  // indice crudo de la opcion, porque las opciones se mezclan en orden
  // aleatorio en cada generacion (ver commonRules).
  const camino = nodos
    .slice(0, nodeIndex + 1)
    .map((n) => n.elegida.tier)
    .join("|");

  let respuesta;
  try {
    const { data: cacheado } = await supabase
      .from("caso_rama_cache")
      .select("contenido")
      .eq("caso_id", sesion.caso_id)
      .eq("camino", camino)
      .maybeSingle();

    if (nodeIndex + 1 < TOTAL_NODOS) {
      let nodoSiguiente = cacheado?.contenido?.node;
      if (!nodoSiguiente) {
        const numeroNodo = nodeIndex + 2;
        const r = await callClaude(buildSystemNodeSiguiente(form.tema, numeroNodo, eleccion), "Genera el nodo " + numeroNodo + ".\n" + base + "\n" + contexto);
        if (!r.node) throw new Error("el nodo " + numeroNodo + " llegó incompleto");
        r.node.vitals = computeVitalDisplay(r.node.vitals);
        nodoSiguiente = r.node;
        await supabase.from("caso_rama_cache").upsert({ caso_id: sesion.caso_id, camino, contenido: { node: nodoSiguiente } }, { onConflict: "caso_id,camino" });
      }
      nodos = [...nodos, { ...nodoSiguiente, elegida: null }];
      respuesta = {
        tier: opt.tier,
        feedback: opt.feedback,
        points: opt.points,
        label: opt.label,
        terminado: false,
        siguienteNodo: sanitizeNode(nodoSiguiente),
      };
    } else {
      const caminoReal = nodos.map((n) => n.elegida);
      const puntajeTotal = caminoReal.reduce((s, c) => s + c.points, 0);
      let ending = cacheado?.contenido?.ending;
      if (!ending) {
        const r = await callClaude(buildSystemDesenlace(form.tema, caminoReal), "Genera el desenlace de esta partida.\n" + base + "\n" + contexto);
        if (!r.ending) throw new Error("el desenlace llegó incompleto");
        ending = r.ending;
        await supabase.from("caso_rama_cache").upsert({ caso_id: sesion.caso_id, camino, contenido: { ending } }, { onConflict: "caso_id,camino" });
      }
      respuesta = {
        tier: opt.tier,
        feedback: opt.feedback,
        points: opt.points,
        label: opt.label,
        terminado: true,
        desenlace: ending,
        puntajeTotal,
      };
    }
  } catch (err) {
    return res.status(502).json({ error: err.message || "Error generando el siguiente paso del caso." });
  }

  const { error: guardarError } = await supabase
    .from("sesion_estado")
    .upsert({ sesion_id: sesion.id, device_token: deviceToken, nodos, actualizado_en: new Date().toISOString() }, { onConflict: "sesion_id,device_token" });
  if (guardarError) {
    return res.status(500).json({ error: "No se pudo guardar el estado de la partida: " + guardarError.message });
  }

  return res.status(200).json(respuesta);
}
