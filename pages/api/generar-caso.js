import { callClaude } from "../../lib/anthropic";
import { getSupabaseAdmin, getProfesorFromRequest } from "../../lib/supabase";
import { seleccionarFuentes } from "../../lib/knowledge";
import { buildSystemPatient, buildSystemNode1, buildSystemGuionConsulta, vitalsSummary, computeVitalDisplay } from "../../lib/prompts";

export const config = { api: { bodyParser: { sizeLimit: "10mb" } } };

const MODOS_VALIDOS = ["extendido", "estandar", "consulta"];

function basePrompt(form, perfilSemestre) {
  return (
    "Tema clinico: " + form.tema +
    "\nResultado de Aprendizaje: " + form.ra +
    (perfilSemestre ? "\nContexto del semestre/curso (segun el syllabus subido): " + perfilSemestre : "") +
    "\nEstilo docente: " + form.estilo +
    "\nTono: " + form.tono +
    (form.limites ? "\nLimites eticos y formativos: " + form.limites : "")
  );
}

// Modos estandar/extendido: SOLO se genera la ficha + nodo 1 acá. Los
// nodos 2-4 y el desenlace se generan EN VIVO, uno por uno, condicionados a
// la eleccion real de cada estudiante (ver ramificación real en
// pages/api/sesiones/[codigo]/siguiente-nodo.js) — así cada partida es
// distinta según lo que se elige, no solo el desenlace final.
async function generarCasoRamificado(form, perfilSemestre, modo) {
  const base = basePrompt(form, perfilSemestre);

  const p1 = await callClaude(buildSystemPatient(form.tema, modo), "Genera la ficha/anamnesis del paciente.\n" + base);
  if (!p1.patient) throw new Error("la ficha del paciente llegó incompleta");
  const patient = p1.patient;
  patient.vitalesIngreso = computeVitalDisplay(patient.vitalesIngreso);
  const contexto =
    "Contexto ya establecido del paciente: motivo " + patient.motivo +
    ". Anamnesis: " + patient.anamnesis +
    ". Vitales de ingreso: " + vitalsSummary(patient.vitalesIngreso);

  const r1 = await callClaude(buildSystemNode1(form.tema), "Genera el nodo 1.\n" + base + "\n" + contexto);
  if (!r1.node) throw new Error("el nodo 1 llegó incompleto");
  r1.node.vitals = computeVitalDisplay(r1.node.vitals);

  return { modo, patient, node1: r1.node, bibliografia: seleccionarFuentes(form.tema) };
}

async function generarCasoConsulta(form, perfilSemestre) {
  const base = basePrompt(form, perfilSemestre);

  const p1 = await callClaude(buildSystemPatient(form.tema, "estandar"), "Genera la ficha/anamnesis del paciente.\n" + base);
  if (!p1.patient) throw new Error("la ficha del paciente llegó incompleta");

  const g1 = await callClaude(
    buildSystemGuionConsulta(form.tema),
    "Genera el guion oculto de la consulta.\n" + base + "\nFicha del paciente ya generada: " + JSON.stringify(p1.patient)
  );
  if (!g1.guion) throw new Error("el guion de la consulta llegó incompleto");

  const patient = p1.patient;
  patient.vitalesIngreso = computeVitalDisplay(patient.vitalesIngreso);
  return { modo: "consulta", patient, guion: g1.guion, bibliografia: seleccionarFuentes(form.tema) };
}

export default async function handler(req, res) {
  if (req.method !== "POST") {
    res.setHeader("Allow", ["POST"]);
    return res.status(405).json({ error: "Método no permitido" });
  }

  const profesor = await getProfesorFromRequest(req);
  if (!profesor) {
    return res.status(401).json({ error: "Sesión inválida o expirada. Vuelve a iniciar sesión." });
  }

  const form = req.body || {};
  if (!form.tema || !form.ra) {
    return res.status(400).json({ error: "Completa al menos el tema clínico y el resultado de aprendizaje." });
  }
  const modo = MODOS_VALIDOS.includes(form.modo) ? form.modo : "estandar";

  const supabase = getSupabaseAdmin();
  let perfilSemestre = "";
  if (supabase && form.asignaturaId) {
    const { data: asignatura } = await supabase
      .from("asignaturas")
      .select("perfil_semestre")
      .eq("id", form.asignaturaId)
      .eq("profesor_id", profesor.id)
      .maybeSingle();
    perfilSemestre = asignatura?.perfil_semestre || "";
  }

  try {
    const caseData =
      modo === "consulta" ? await generarCasoConsulta(form, perfilSemestre) : await generarCasoRamificado(form, perfilSemestre, modo);

    let casoId = null;
    if (supabase) {
      const { data, error } = await supabase
        .from("casos")
        .insert({ profesor_id: profesor.id, asignatura_id: form.asignaturaId || null, form, data: caseData })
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
