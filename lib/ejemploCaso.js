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
      "G3P2A0, ambos partos previos vaginales y sin complicaciones. Embarazo actual controlado, sin morbilidad conocida. Trabajo de parto de 14 horas, aumentado con oxitocina. Alumbramiento espontáneo, placenta aparentemente completa. Sin alergias medicamentosas conocidas.",
    antropometria: "Peso pregestacional 64 kg, talla 162 cm (IMC pregestacional 24,4), incremento de peso gestacional de 12 kg.",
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
        { label: "Administrar oxitocina en bolo IV rápido sin diluir, previa indicación médica", tier: "riesgosa", points: 4, feedback: "El uterotónico es correcto, pero el bolo rápido sin diluir puede causar hipotensión severa y arritmia; debe ir diluido y lento." },
        { label: "Iniciar masaje uterino bimanual de inmediato, vaciar la vejiga y avisar a médico de turno", tier: "optima", points: 0, feedback: "Correcto: el bimanual es más efectivo que uno unilateral, la vejiga llena impide la retracción, y el aviso oportuno permite escalar sin demora." },
        { label: "Iniciar masaje uterino con una mano sobre el abdomen", tier: "subóptima", points: 2, feedback: "El masaje unilateral es menos efectivo que el bimanual para lograr una retracción uterina adecuada." },
      ],
    },
    {
      context: "Pese al masaje, el sangrado continúa. El sangrado acumulado estimado ya es de 750 ml.",
      vitals: { pa: "104/66", fc: 98, fr: 20, temp: 36.6, sat: 97, extraLabel: "Sangrado estimado", extraValue: "750 ml" },
      options: [
        { label: "Aumentar solo la infusión de oxitocina ya iniciada, sin repetir el bolo ni reevaluar dosis", tier: "subóptima", points: 2, feedback: "Subir solo la infusión sin reforzar con un nuevo bolo puede ser insuficiente si la atonía persiste tras la dosis inicial." },
        { label: "Agregar metilergometrina IM de rutina, previa indicación médica, sin verificar la presión arterial", tier: "riesgosa", points: 4, feedback: "Es un uterotónico válido como coadyuvante, pero está contraindicada si hay hipertensión; omitir verificar la PA antes de administrarla es un error de seguridad." },
        { label: "Administrar oxitocina en bolo IV lento de 5-10 UI y continuar en infusión, previa indicación médica", tier: "optima", points: 0, feedback: "Correcto: es el uterotónico de primera línea; el bolo lento evita la hipotensión y la infusión mantiene el efecto." },
      ],
    },
    {
      context: "Se identifica salida de un fragmento placentario adicional. El sangrado se intensifica; hay signos de shock incipiente.",
      vitals: { pa: "90/60", fc: 112, fr: 24, temp: 36.4, sat: 95, extraLabel: "Sangrado estimado", extraValue: "1200 ml" },
      options: [
        { label: "Repetir la dosis de oxitocina y solicitar un control de signos vitales en 15 minutos", tier: "riesgosa", points: 4, feedback: "Frente a shock, insistir solo en el uterotónico sin escalar ni vigilancia estrecha retrasa una reposición ya necesaria." },
        { label: "Activar protocolo de hemorragia obstétrica masiva, avisar a médico de turno, instalar 2 vías IV gruesas y solicitar hemoderivados", tier: "optima", points: 0, feedback: "Correcto: el shock más una causa mixta exige escalar de inmediato con accesos y reposición asegurados, no solo aviso." },
        { label: "Instalar una vía venosa periférica y avisar a médico de turno, sin activar aún el protocolo formal de hemorragia masiva", tier: "subóptima", points: 2, feedback: "Tener vía y aviso es necesario, pero sin activar el protocolo formal no se gatillan automáticamente el banco de sangre ni los roles del equipo." },
      ],
    },
    {
      context: "El equipo médico decide escalar a manejo quirúrgico en pabellón (taponamiento con balón intrauterino como primer paso). Mientras se coordina el traslado, el fondo uterino sigue blando y el sangrado no cede.",
      vitals: { pa: "95/62", fc: 105, fr: 22, temp: 36.5, sat: 96, extraLabel: "Sangrado estimado", extraValue: "1400 ml" },
      options: [
        { label: "Mantener el masaje uterino y la vía venosa permeable durante el traslado, y confirmar con pabellón que el equipo esté listo para recibirla", tier: "optima", points: 0, feedback: "Correcto: sostener las medidas de soporte durante el traslado y confirmar que el equipo esté listo evita perder tiempo crítico al llegar a pabellón." },
        { label: "Suspender el masaje uterino durante el traslado para agilizar el movimiento de la camilla, manteniendo la vía venosa", tier: "subóptima", points: 2, feedback: "Suspender el masaje, aunque sea brevemente, permite que la atonía progrese; debe mantenerse hasta que el equipo quirúrgico tome el relevo." },
        { label: "Retrasar el traslado a pabellón para administrar antes una dosis adicional de uterotónico de refuerzo", tier: "riesgosa", points: 4, feedback: "Con el manejo médico ya escalado y el protocolo activo, retrasar el traslado por una dosis adicional pospone la intervención mecánica ya indicada." },
      ],
    },
  ],
  endings: {
    optima: { title: "Hemorragia controlada oportunamente", text: "El equipo escaló el manejo a tiempo: masaje, uterotónico en dosis correcta y activación oportuna del protocolo ante los signos de shock. La paciente se estabiliza sin secuelas." },
    "subóptima": { title: "Complicación manejada, con demora", text: "El sangrado se controló, pero las demoras en escalar obligaron a transfusión y a observación extendida en una unidad de mayor complejidad antes de estabilizarse." },
    riesgosa: { title: "Evento adverso evitable", text: "El retraso en reconocer la gravedad derivó en shock hemorrágico severo, con manejo en UCI y alto riesgo de histerectomía obstétrica de urgencia." },
  },
  bibliografia: [
    { fuente: "Manual de Obstetricia y Ginecología, Carvajal/García, 17ª ed. 2026 (Cap. 18) + Guía Perinatal MINSAL 2015 (Cap. XXXII.2)", anio: 2015 },
  ],
};
