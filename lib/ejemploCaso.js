// Caso de ejemplo (hemorragia posparto), portado desde
// generador_casos_clinicos.html. Sirve para probar la interfaz del
// generador sin gastar llamadas a la API de Claude. Se normaliza con
// normalizeCase() antes de mostrarse, igual que un caso real.

export const CASO_EJEMPLO = {
  patient: {
    name: "María González, 29 años",
    tags: "Multípara de 2, parto vaginal hace 25 minutos",
    motivo: "Sangrado vaginal aumentado en el puerperio inmediato",
    anamnesis:
      "Embarazo controlado, sin morbilidad conocida. Trabajo de parto de 14 horas, aumentado con oxitocina. Alumbramiento espontáneo, placenta aparentemente completa. Sin alergias medicamentosas conocidas.",
    psicosocial: "Vive con su pareja; apoyo familiar cercano limitado. Verbalizó ansiedad durante el trabajo de parto.",
    datoFicha: "Grupo sanguíneo no quedó consignado en la ficha de ingreso.",
    hallazgo: "Refiere temblor y dolor lumbar leve, hallazgos esperables en el posparto inmediato.",
    vitalesIngreso: { pa: "110/70", fc: 88, fr: 18, temp: 36.8, sat: 98, extraLabel: "Sangrado estimado", extraValue: "350 ml" },
  },
  nodes: [
    {
      context: "Al palpar el fondo uterino lo encuentras blando y mal retraído. El sangrado vaginal continúa.",
      vitals: { pa: "108/68", fc: 92, fr: 19, temp: 36.7, sat: 97, extraLabel: "Sangrado estimado", extraValue: "400 ml" },
      options: [
        { label: "Registrar el hallazgo y continuar la observación de rutina, sin intervenir aún", tier: "riesgosa", points: 4, feedback: "Frente a un útero atónico activo, postergar la intervención permite que el sangrado se acumule." },
        { label: "Iniciar masaje uterino bimanual de inmediato y avisar a médico de turno", tier: "optima", points: 0, feedback: "Correcto: el masaje bimanual actúa de inmediato y mantener informado al equipo médico es clave." },
        { label: "Administrar analgesia endovenosa, previa indicación médica, y reevaluar en 10 minutos", tier: "subóptima", points: 2, feedback: "La analgesia no corrige la atonía; posponer la reevaluación retrasa el manejo causal." },
      ],
    },
    {
      context: "Pese al masaje, el sangrado continúa. El sangrado acumulado estimado ya es de 750 ml.",
      vitals: { pa: "104/66", fc: 98, fr: 20, temp: 36.6, sat: 97, extraLabel: "Sangrado estimado", extraValue: "750 ml" },
      options: [
        { label: "Aumentar solo la frecuencia del masaje uterino y observar la respuesta", tier: "subóptima", points: 2, feedback: "El masaje solo es insuficiente si la atonía persiste tras la primera línea." },
        { label: "Administrar ácido tranexámico 1 g IV en bolo, previa indicación médica, como conducta inicial", tier: "riesgosa", points: 4, feedback: "Es coadyuvante, no reemplaza al uterotónico de primera línea en este momento." },
        { label: "Administrar oxitocina en bolo IV lento de 5-10 UI y continuar en infusión, previa indicación médica", tier: "optima", points: 0, feedback: "Correcto: es el uterotónico de primera línea; el bolo lento evita la hipotensión y la infusión mantiene el efecto." },
      ],
    },
    {
      context: "Se identifica salida de un fragmento placentario adicional. El sangrado se intensifica; hay signos de shock incipiente.",
      vitals: { pa: "90/60", fc: 112, fr: 24, temp: 36.4, sat: 95, extraLabel: "Sangrado estimado", extraValue: "1200 ml" },
      options: [
        { label: "Activar protocolo de hemorragia obstétrica masiva, avisar a médico de turno y preparar revisión y transfusión", tier: "optima", points: 0, feedback: "Correcto: el shock más una causa mixta exige escalar de inmediato con el equipo completo." },
        { label: "Repetir la dosis de oxitocina y mantener la observación estrecha", tier: "riesgosa", points: 4, feedback: "Frente a shock, insistir solo en uterotónicos sin escalar retrasa una intervención ya necesaria." },
        { label: "Solicitar traslado a pabellón sin activar aún el protocolo de urgencia", tier: "subóptima", points: 2, feedback: "El traslado sin protocolo activo pierde tiempo crítico de preparación del equipo." },
      ],
    },
    {
      context: "Pese al manejo instaurado, el fondo uterino sigue blando en zonas y el sangrado no cede del todo.",
      vitals: { pa: "95/62", fc: 105, fr: 22, temp: 36.5, sat: 96, extraLabel: "Sangrado estimado", extraValue: "1400 ml" },
      options: [
        { label: "Espaciar el control de signos vitales para reducir el estrés de la paciente", tier: "subóptima", points: 2, feedback: "La vigilancia estrecha es la que detecta el deterioro a tiempo en hemorragia activa." },
        { label: "Escalar a taponamiento con balón intrauterino y avisar a médico de turno para evaluar pabellón", tier: "optima", points: 0, feedback: "Correcto: si el manejo médico no controla el sangrado, sigue el manejo mecánico o quirúrgico." },
        { label: "Continuar solo con masaje manual de forma indefinida", tier: "riesgosa", points: 4, feedback: "Prolongar solo el masaje retrasa una solución mecánica o quirúrgica ya necesaria." },
      ],
    },
  ],
  endings: {
    optima: { title: "Hemorragia controlada oportunamente", text: "El equipo escaló el manejo a tiempo: masaje, uterotónico en dosis correcta y activación oportuna del protocolo ante los signos de shock. La paciente se estabiliza sin secuelas." },
    "subóptima": { title: "Complicación manejada, con demora", text: "El sangrado se controló, pero las demoras en escalar obligaron a transfusión y a observación extendida en una unidad de mayor complejidad antes de estabilizarse." },
    riesgosa: { title: "Evento adverso evitable", text: "El retraso en reconocer la gravedad derivó en shock hemorrágico severo, con manejo en UCI y alto riesgo de histerectomía obstétrica de urgencia." },
  },
};
