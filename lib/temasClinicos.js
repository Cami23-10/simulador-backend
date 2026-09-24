// Lista de temas ya validados en el banco de conocimiento (lib/knowledge.js),
// solo para sugerir autocompletado en /generador — SIN el contenido clínico
// (por eso vive en un archivo aparte y liviano, seguro de importar en el
// navegador). Escribir un tema que no esté en esta lista sigue funcionando
// igual: seleccionarConocimiento() simplemente no inyecta contenido validado
// y la IA usa su conocimiento general (ver comentario en knowledge.js).
export const TEMAS_CLINICOS = [
  "Diabetes gestacional",
  "Anemia en el embarazo",
  "Trombocitopenia en el embarazo",
  "Hemorragia posparto",
  "Síndrome hipertensivo del embarazo",
  "Conducción del trabajo de parto",
  "Distocia de hombros",
  "Prolapso de cordón umbilical",
  "Embolia de líquido amniótico",
  "Inversión uterina",
  "Retención de placenta",
  "Parto prematuro",
  "Rotura prematura de membranas",
  "Restricción de crecimiento fetal",
  "Paro cardiorrespiratorio en la embarazada",
  "Tormenta tiroidea",
  "Morbilidad materna extrema",
  "Feto muerto in útero",
  "Metrorragia de la segunda mitad del embarazo",
];
