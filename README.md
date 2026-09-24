# CortexSim — Simulador de casos clínicos

Plataforma para generar y correr casos clínicos interactivos en clases de
carreras de la salud (hoy obstetricia/matronería, en Chile).

Una profesora genera un caso con IA desde `/generador`, lo activa como sesión
en vivo con un código corto (ej. `H3K7QX`) o un QR, y las y los estudiantes
entran a `/simulador/<codigo>` **sin cuenta ni datos personales obligatorios**.

Next.js 14 (Pages Router) + Supabase. La API key de Anthropic vive solo en el
servidor.

## Cómo correrlo en local

```bash
npm install
cp .env.example .env.local   # y completar las variables
npm run dev
```

Otros comandos: `npm run build`, `npm run start`, `npm run lint`.

Para la base de datos: crear un proyecto en [supabase.com](https://supabase.com)
y correr en su editor SQL, **en orden**, `sql/schema.sql` y luego las
migraciones `002` a `007`.

## Los tres modos de caso

Los elige la profesora en el formulario del generador:

- **Estándar** — caso ramificado de 4 nodos, cada uno con 3 opciones (óptima,
  subóptima, riesgosa).
- **Extendido** — igual que el estándar, pero la ficha del paciente incluye
  además examen físico segmentario y exámenes disponibles al ingreso.
- **Consulta real** — no tiene nodos: es un chat libre donde la o el estudiante
  entrevista a una paciente virtual interpretada por la IA. La paciente responde
  en lenguaje coloquial según un guion oculto, y puede entregar resultados de
  exámenes solo cuando el nivel de atención lo permite. Al cerrar, entrega
  retroalimentación sobre lo que se cubrió y lo que faltó.

## Ramificación en vivo

En los modos estándar y extendido **solo se generan por adelantado la ficha del
paciente y el nodo 1**. Los nodos 2, 3 y 4 y el desenlace se generan uno por
uno, en vivo, condicionados a la elección real que acaba de tomar esa estudiante
(`pages/api/sesiones/[codigo]/siguiente-nodo.js`).

Esto significa que dos estudiantes en la misma sesión pueden recorrer historias
distintas, y que el desenlace se escribe a la medida del camino real recorrido,
no se elige entre finales pre-escritos.

Para que eso no dispare el costo, `caso_rama_cache` guarda cada nodo y desenlace
generado por caso y por camino, donde el camino es la secuencia de *tiers*
elegidos (`optima|subóptima|riesgosa`). La primera partida que recorre un camino
nuevo lo genera; las siguientes que recorran exactamente el mismo camino en el
mismo caso lo reutilizan sin volver a llamar a la API.

## Estructura

| Archivo | Qué hace |
|---|---|
| `pages/api/generar-caso.js` | genera ficha + nodo 1 (o ficha + guion en modo consulta) y guarda el caso |
| `pages/api/sesiones/crear.js` | activa un caso como sesión en vivo con código y expiración |
| `pages/api/sesiones/[codigo]/` | endpoints públicos de estudiante: siguiente nodo, consulta, cierre, resumen, progreso |
| `pages/api/perfil/asignaturas.js` | asignaturas de la profesora, cada una con su syllabus |
| `lib/prompts.js` | todos los prompts y las reglas clínicas comunes |
| `lib/knowledge.js` | el banco de conocimiento clínico validado |
| `lib/caseUtils.js` | utilidades puras, seguras de usar en el navegador |
| `lib/anthropic.js` | llamadas a la API de Claude |
| `components/CaseSimulator.js` | el reproductor del caso ramificado |
| `components/ConsultaChat.js` | el chat del modo consulta real |
| `fuentes/` | PDFs de origen, por carrera, para trazabilidad |
| `sql/` | esquema inicial y migraciones |

`lib/caseUtils.js` está separado de `lib/prompts.js` a propósito: así las
páginas React nunca arrastran el banco de conocimiento clínico completo al
bundle del navegador.

## El banco de conocimiento

`lib/knowledge.js` es el corazón clínico del producto. Cada entrada tiene tema,
carrera, palabras clave, fuente citada con año y tipo de fuente.
`seleccionarConocimiento()` inyecta en el prompt **solo** las entradas cuyas
palabras clave calzan con el tema que escribió la profesora — así un caso de
distocia de hombros no arrastra el protocolo de hemorragia.

**Política de fuentes: MINSAL como base, con años visibles.** Como la plataforma
se vende a instituciones chilenas, cuando dos fuentes de una misma entrada
entregan información distinta, gana MINSAL. La excepción son las entradas con
una `NOTA DE VIGENCIA` explícita, que señala que evidencia posterior (OMS,
estudios más recientes) actualizó ese punto puntual — por ejemplo el ácido
tranexámico en hemorragia posparto, que la guía 2015 no recomendaba de rutina y
el manual 2026 sí.

En esos casos el prompt le pide al modelo que **lo diga explícitamente en el
feedback**, en vez de aplicar la versión actualizada en silencio. El objetivo
formativo es que la o el estudiante entienda que la evidencia cambia y por qué,
no solo que memorice la norma vigente.

### Cómo se amplía

1. Dejar el PDF o fuente en `fuentes/<carrera>/`.
2. Distilar el contenido relevante (dosis, umbrales, protocolos) en estilo
   conciso, igual que las entradas existentes.
3. Agregarlo como entrada nueva en `BANCO`, con sus palabras clave.
4. Marcar el capítulo como cubierto en el índice correspondiente
   (`fuentes/obstetricia/indice-*.md`), que es la hoja de ruta de qué falta.

Si es la primera fuente de una carrera nueva, se usa un `carrera` distinto. El
filtro por carrera ya existe en el código; falta el campo en el formulario, y se
agregará cuando se sume la segunda carrera.

## Cuentas y acceso

- **Profesoras**: login con Supabase Auth. En `/perfil` gestionan sus
  asignaturas, cada una con su propio programa/syllabus (PDF, `.doc` o `.docx`),
  del que la IA extrae un perfil de semestre que se reutiliza para calibrar la
  dificultad de cada caso de esa asignatura.
- **Estudiantes**: entran solo con el código de la sesión, sin cuenta. Pueden
  optar por guardar su progreso, y en ese caso escriben su nombre para que la
  profesora lo vea en `/progreso/<codigo>`.
- **Instituciones**: `instituciones` admite plan y topes. El tope de sesiones
  por mes es un aviso blando al crear una sesión, que nunca bloquea una clase
  en curso.

## Pendientes

1. Desplegar en Vercel: conectar el repo y cargar las variables de
   `.env.example` en Project Settings → Environment Variables.
2. Actualizar `sql/schema.sql`, que quedó atrás respecto de las migraciones
   `004`–`007` (no incluye `asignaturas` ni `caso_rama_cache`).
3. La pantalla de "generando..." no muestra el progreso paso a paso como el
   prototipo HTML, porque los llamados ocurren en el servidor dentro de una
   sola request. Se puede recuperar con Server-Sent Events o polling.
4. Definir consentimiento y retención para los nombres de estudiantes que hoy
   se guardan en `progreso_estudiante`.

Ver `CLAUDE.md` para la arquitectura en detalle y la deuda técnica conocida.
