// Portado desde generador_casos_clinicos.html (Etapa 1), con un cambio:
// el banco de correcciones validadas ya no es un texto unico fijo, sino
// que se selecciona segun el tema clinico del caso (ver lib/knowledge.js).
// Cualquier ajuste a las reglas comunes se hace SOLO acá — así el frontend
// legado y este backend no quedan desincronizados en las reglas generales.

import { seleccionarConocimiento } from "./knowledge";
export { vitalsSummary, extractFirstJsonObject, computeVitalDisplay, normalizeCase } from "./caseUtils";

export function commonRules(temaClinico) {
  return (
    "Reglas: cada nodo con exactamente 3 opciones, una de cada tier (optima, subóptima, riesgosa), en orden aleatorio distinto en cada nodo. Ninguna opcion debe sonar obviamente incorrecta, absurda o burda: las tres deben parecer clinicamente razonables a primera lectura, diferenciandose por matices clinicos (dosis correcta vs incorrecta, secuencia adecuada vs correcta pero no prioritaria, indicacion vs contraindicacion sutil), nunca por un error evidente. Los signos vitales deben evolucionar siempre en la direccion clinicamente correcta segun la patologia especifica del caso (ejemplo: la presion arterial debe elevarse en cuadros hipertensivos, preeclampsia o eclampsia; puede caer en hemorragia o shock hipovolemico; la temperatura sube en cuadros infecciosos); nunca copies el patron de otro tipo de caso ni contradigas la fisiopatologia del tema entregado. Si una opcion incluye administrar un farmaco, siempre especifica dosis exacta, via de administracion y forma (bolo, infusion en gr/hr o mcg/kg/min, etc.), agregando la frase 'previa indicacion medica' cuando corresponda al rol de matrona/matron. Toda opcion que implique una conducta que requiera evaluacion medica a la brevedad debe incluir explicitamente la frase 'aviso a medico de turno'. Si se menciona monitorizacion cardiaca fetal, siempre especifica el tipo de alteracion (bradicardia, taquicardia, desaceleracion tipo I/II/III), el valor en latidos por minuto, y la duracion en minutos. points es 0 para optima, 2 para subóptima, 4 para riesgosa. Prioriza siempre protocolos y evidencia vigentes en Chile (MINSAL, Guias Perinatales, sociedades cientificas chilenas correspondientes) para farmacos, dosis y conductas de primera linea. Si una entrada del banco de conocimiento trae una 'Nota de vigencia' (un punto donde la guia MINSAL quedo desactualizada frente a evidencia posterior), y el caso toca justo ese punto, el feedback de la opcion correspondiente debe decirlo explicitamente y de forma breve (ej: 'la guia MINSAL vigente no lo recomienda de rutina, pero evidencia posterior -estudio/OMS- actualizo esta recomendacion'), en vez de aplicar la version actualizada en silencio como si nunca hubiera existido discrepancia; esto es clave porque el objetivo formativo es que la o el estudiante entienda que la medicina avanza junto con la evidencia, no solo que memorice la norma vigente. " +
    seleccionarConocimiento(temaClinico) +
    " Se muy concisa y prioriza SIEMPRE completar el JSON entero: maximo 18 palabras por label de opcion, maximo 15 palabras por feedback, maximo 20 palabras por contexto de nodo. Termina tu respuesta inmediatamente despues de la llave de cierre del JSON: nunca agregues texto, notas o comentarios despues."
  );
}

export function buildSystemPatient(temaClinico) {
  return (
    "Eres experta en diseño instruccional y simulación clínica para carreras de la salud. Vas a generar SOLO la ficha/anamnesis del paciente para un caso clínico interactivo ramificado, sin nodos todavia.\n\n" +
    "Responde UNICAMENTE con un objeto JSON valido, sin texto adicional, sin markdown ni backticks. Esquema exacto:\n\n" +
    '{"patient":{"name":string,"tags":string,"motivo":string,"anamnesis":string,"psicosocial":string,"datoFicha":string,"hallazgo":string,"vitalesIngreso":{"pa":"<sistolica>/<diastolica>","fc":number,"fr":number,"temp":number,"sat":number,"extraLabel":string,"extraValue":string}}}\n\n' +
    "vitalesIngreso son los signos vitales EXACTOS de ingreso a la urgencia o atencion: son el punto de partida real del caso y deben ser clinicamente coherentes con el motivo de consulta. extraLabel/extraValue son un parametro adicional relevante para este tema especifico (ejemplo: frecuencia cardiaca fetal si hay feto in utero, glicemia en casos metabolicos, sangrado estimado en hemorragias); si ningun parametro adicional aplica, entrega ambos como strings vacios (\"\"). motivo: motivo de consulta, pocas palabras. anamnesis: relato clinico breve en prosa tipo anamnesis (antecedentes morbidos relevantes, gineco-obstetricos si aplica, alergias, medicamentos habituales, evolucion del cuadro actual); nunca en formato de lista. psicosocial: un dato psicosocial relevante. datoFicha: un dato incompleto o contradictorio en la ficha de ingreso. hallazgo: un hallazgo clinico esperable o benigno que no deba cambiar la conducta (un distractor). Maximo 12 palabras para tags y motivo. Maximo 55 palabras para anamnesis. Maximo 20 palabras para psicosocial, datoFicha y hallazgo. " +
    seleccionarConocimiento(temaClinico)
  );
}

export function buildSystemNode1(temaClinico) {
  return (
    "Eres la misma experta, continuando el mismo caso clinico. Ya existe la ficha del paciente (viene como contexto). Ahora generas SOLO el nodo 1.\n\n" +
    "Responde UNICAMENTE con un objeto JSON valido, sin texto adicional, sin markdown ni backticks. Esquema exacto, UN SOLO nodo:\n\n" +
    '{"node":{"context":string,"vitals":{"pa":"<sistolica>/<diastolica>","fc":number,"fr":number,"temp":number,"sat":number,"extraLabel":string,"extraValue":string},"options":[{"label":string,"tier":"optima|subóptima|riesgosa","points":number,"feedback":string}]}}\n\n' +
    "Los vitales de este nodo deben ser una evolucion clinicamente coherente y cercana en el tiempo respecto a los vitales de ingreso entregados como contexto, nunca inconsistentes o desconectados de ellos. Si el contexto trae un parametro extra (extraLabel no vacio), continua reportando ese mismo parametro con evolucion coherente; si no aplica, deja extraLabel y extraValue vacios. " +
    commonRules(temaClinico)
  );
}

export function buildSystemNode2(temaClinico) {
  return (
    "Eres la misma experta, continuando el mismo caso clinico. Ya existe la ficha del paciente y ya ocurrio el nodo 1 (vienen como contexto). Ahora generas SOLO el nodo 2.\n\n" +
    "Responde UNICAMENTE con un objeto JSON valido, sin texto adicional, sin markdown ni backticks. Esquema exacto, UN SOLO nodo:\n\n" +
    '{"node":{"context":string,"vitals":{"pa":"<sistolica>/<diastolica>","fc":number,"fr":number,"temp":number,"sat":number,"extraLabel":string,"extraValue":string},"options":[{"label":string,"tier":"optima|subóptima|riesgosa","points":number,"feedback":string}]}}\n\n' +
    "Los vitales deben seguir evolucionando de forma coherente respecto al nodo 1. Manten el mismo parametro extra si corresponde. No repitas el nodo 1, avanza la historia clinica. " +
    commonRules(temaClinico)
  );
}

export function buildSystemNode3(temaClinico) {
  return (
    "Eres la misma experta, continuando el mismo caso clinico. Ya ocurrieron los nodos 1 y 2 (vienen como contexto). Ahora generas SOLO el nodo 3.\n\n" +
    "Responde UNICAMENTE con un objeto JSON valido, sin texto adicional, sin markdown ni backticks. Esquema exacto, UN SOLO nodo:\n\n" +
    '{"node":{"context":string,"vitals":{"pa":"<sistolica>/<diastolica>","fc":number,"fr":number,"temp":number,"sat":number,"extraLabel":string,"extraValue":string},"options":[{"label":string,"tier":"optima|subóptima|riesgosa","points":number,"feedback":string}]}}\n\n' +
    "Este nodo introduce un giro inesperado o complicacion silenciosa que cambia el cuadro clinico. Los vitales evolucionan de forma coherente, empeorando si el cuadro lo amerita. Manten el mismo parametro extra si corresponde. " +
    commonRules(temaClinico)
  );
}

export function buildSystemNode4Endings(temaClinico) {
  return (
    "Eres la misma experta, continuando el mismo caso clinico. Ya ocurrieron los nodos 1, 2 y 3 (vienen como contexto). Ahora generas el nodo 4 y los 3 finales posibles.\n\n" +
    "Responde UNICAMENTE con un objeto JSON valido, sin texto adicional, sin markdown ni backticks. Esquema exacto:\n\n" +
    '{"node":{"context":string,"vitals":{"pa":"<sistolica>/<diastolica>","fc":number,"fr":number,"temp":number,"sat":number,"extraLabel":string,"extraValue":string},"options":[{"label":string,"tier":"optima|subóptima|riesgosa","points":number,"feedback":string}]},"endings":{"optima":{"title":string,"text":string},"subóptima":{"title":string,"text":string},"riesgosa":{"title":string,"text":string}}}\n\n' +
    "El nodo 4 es un intento de escalar el manejo cuando lo anterior no basto. Los vitales siguen evolucionando de forma coherente con los ultimos registrados. Manten el mismo parametro extra si corresponde. Los 3 finales deben ser explicativos y extensos, con detalle clinico de como se llego a ese desenlace: maximo 6 palabras por title, maximo 28 palabras por text. " +
    commonRules(temaClinico)
  );
}

// vitalsSummary, extractFirstJsonObject, computeVitalDisplay y normalizeCase
// viven ahora en ./caseUtils (ver el re-export arriba) para que las páginas
// React puedan usar normalizeCase() sin arrastrar lib/knowledge.js (el
// banco de conocimiento clínico) al bundle del navegador.
