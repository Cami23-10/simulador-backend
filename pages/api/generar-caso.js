import { callClaude } from "../../lib/anthropic";
import { getSupabaseAdmin } from "../../lib/supabase";
import {
  buildSystemPatient,
  buildSystemNode1,
  buildSystemNode2,
  buildSystemNode3,
  buildSystemNode4Endings,
  vitalsSummary,
  normalizeCase,
} from "../../lib/prompts";

async function generarCaso(form) {
  const basePrompt =
    "Tema clinico: " + form.tema +
    "\nResultado de Aprendizaje: " + form.ra +
    "\nPerfil de egreso: " + form.perfil +
    "\nEstilo docente: " + form.estilo +
    "\nTono: " + form.tono +
    (form.limites ? "\nLimites eticos y formativos: " + form.limites : "");

  const p1 = await callClaude(buildSystemPatient(form.tema), "Genera la ficha/anamnesis del paciente.\n" + basePrompt);
  if (!p1.patient) throw new Error("la ficha del paciente llegó incompleta");
  const patient = p1.patient;
  let contexto =
    "Contexto ya establecido del paciente: motivo " + patient.motivo +
    ". Anamnesis: " + patient.anamnesis +
    ". Vitales de ingreso: " + vitalsSummary(patient.vitalesIngreso);

  const r1 = await callClaude(buildSystemNode1(form.tema), "Genera el nodo 1.\n" + basePrompt + "\n" + contexto);
  if (!r1.node) throw new Error("el nodo 1 llegó incompleto");
  contexto += "\nNodo 1 ya ocurrido: " + r1.node.context + "\nUltimos vitales: " + vitalsSummary(r1.node.vitals);

  const r2 = await callClaude(buildSystemNode2(form.tema), "Genera el nodo 2, no repitas el nodo 1.\n" + basePrompt + "\n" + contexto);
  if (!r2.node) throw new Error("el nodo 2 llegó incompleto");
  contexto += "\nNodo 2 ya ocurrido: " + r2.node.context + "\nUltimos vitales: " + vitalsSummary(r2.node.vitals);

  const r3 = await callClaude(buildSystemNode3(form.tema), "Genera el nodo 3, con el giro inesperado.\n" + basePrompt + "\n" + contexto);
  if (!r3.node) throw new Error("el nodo 3 llegó incompleto");
  contexto += "\nNodo 3 ya ocurrido: " + r3.node.context + "\nUltimos vitales: " + vitalsSummary(r3.node.vitals);

  const r4 = await callClaude(buildSystemNode4Endings(form.tema), "Genera el nodo 4 y los finales.\n" + basePrompt + "\n" + contexto);
  if (!r4.node || !r4.endings) throw new Error("el nodo 4 o los finales llegaron incompletos");

  const merged = { patient, nodes: [r1.node, r2.node, r3.node, r4.node], endings: r4.endings };
  return normalizeCase(merged);
}

export default async function handler(req, res) {
  if (req.method !== "POST") {
    res.setHeader("Allow", ["POST"]);
    return res.status(405).json({ error: "Método no permitido" });
  }

  const form = req.body || {};
  if (!form.tema || !form.ra || !form.perfil) {
    return res.status(400).json({ error: "Completa al menos el tema clínico, el RA y el perfil de egreso." });
  }

  try {
    const caseData = await generarCaso(form);

    // Si Supabase ya está configurado, guarda el caso. Si no, igual devuelve
    // el resultado (útil mientras se conecta la base de datos).
    const supabase = getSupabaseAdmin();
    let casoId = null;
    if (supabase) {
      const { data, error } = await supabase
        .from("casos")
        .insert({ form, data: caseData })
        .select("id")
        .single();
      if (error) {
        console.error("Error guardando caso en Supabase:", error.message);
      } else {
        casoId = data.id;
      }
    }

    return res.status(200).json({ caso: caseData, casoId });
  } catch (err) {
    return res.status(502).json({ error: err.message || "Error generando el caso" });
  }
}
