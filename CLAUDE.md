# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Idioma

Todo el proyecto está en español (código, comentarios, prompts, UI, mensajes de error). Mantenerlo así.
La usuaria prefiere **español de Chile** ("tú", nunca voseo rioplatense).

## Comandos

```bash
npm run dev     # servidor de desarrollo (localhost:3000)
npm run build   # build de producción
npm run start   # servir el build
npm run lint    # eslint-config-next
```

No hay framework de tests ni tests en el repo. Si se agregan, no hay convención previa que respetar.

Variables de entorno en `.env.local` (plantilla en `.env.example`): `ANTHROPIC_API_KEY`,
`ANTHROPIC_MODEL`, `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`,
`SUPABASE_SERVICE_ROLE_KEY`.

## Qué es esto

Simulador de casos clínicos para carreras de la salud (hoy obstetricia/matronería, en Chile).
Una profesora genera un caso con IA desde `/generador`, lo activa como sesión en vivo con un
código corto (ej. `H3K7QX`), y las y los estudiantes entran a `/simulador/<codigo>` **sin cuenta**.
Next.js 14 (Pages Router), JavaScript sin TypeScript, Supabase como base de datos y auth.

## Arquitectura

### Tres modos de caso

`form.modo` define todo el flujo (`MODOS_VALIDOS` en `pages/api/generar-caso.js`):

- **`estandar`** — ramificado, 4 nodos de 3 opciones cada uno.
- **`extendido`** — igual que estándar, pero la ficha del paciente incluye `examenFisico` y `examenes`.
- **`consulta`** — "consulta real": chat libre contra una paciente virtual interpretada por la IA,
  guiada por un guion oculto. No tiene nodos.

### Ramificación en vivo (lo más importante de entender)

`generar-caso.js` **solo genera ficha del paciente + nodo 1**. Los nodos 2-4 y el desenlace se
generan uno por uno, en vivo, en `pages/api/sesiones/[codigo]/siguiente-nodo.js`, condicionados a
la elección real que acaba de tomar esa estudiante. Cada partida es distinta.

- El estado por partida vive en `sesion_estado`, con llave `(sesion_id, device_token)`.
- `caso_rama_cache` cachea nodos y desenlaces por `(caso_id, camino)`, donde `camino` es la
  secuencia de **tiers** elegidos (`"optima|subóptima|riesgosa"`), no los índices de opción —
  las opciones se barajan en cada generación. Así las partidas que toman el mismo camino no
  vuelven a gastar llamadas a Claude.
- El desenlace se genera **después** de conocer las 4 elecciones, a medida del camino real;
  no se elige entre finales pre-escritos.

### Frontera de seguridad: qué NO puede llegar al navegador

Dos cosas se filtran siempre en el servidor, y romper esto rompe el producto:

1. **`tier`, `feedback` y `points` de las opciones** — `sanitizeNode()` en `lib/caseUtils.js`.
   Si viajaran al cliente, la respuesta correcta se ve en la pestaña Network antes de jugar.
   El servidor resuelve cada elección (`siguiente-nodo.js`) y arma el resumen final (`resumen.js`).
2. **El `guion` del modo consulta** — `sanitizeCaseForClient()` filtra diagnóstico, hallazgos
   clave y conducta esperada. Equivale a mandar las respuestas correctas.

Ese filtrado solo sirve si la base de datos no se puede consultar por otra vía. Por eso
`sql/008_rls.sql` activa RLS en todas las tablas, sin políticas: con la clave anon no se lee
ni se escribe nada. **El navegador no consulta tablas** — solo usa `supabase.auth.*` para login
y sesión; todo el acceso a datos pasa por las API routes con la clave `service_role`, que salta
RLS. Si alguna pantalla nueva necesita leer datos, mueve esa lectura a una API route en vez de
agregar una política o desactivar RLS.

### Separación `lib/prompts.js` ↔ `lib/caseUtils.js`

Deliberada, por tamaño de bundle. Las páginas React necesitan `normalizeCase()` /
`computeVitalDisplay()`; si importaran `prompts.js` arrastrarían `lib/knowledge.js` (el banco
clínico completo, cientos de KB de texto) al navegador. **Cualquier utilidad que necesite el
cliente va en `caseUtils.js`, nunca en `prompts.js`.** Mismo criterio para `lib/temasClinicos.js`
(solo los nombres de tema, sin contenido) frente a `lib/knowledge.js`.

Paralelo en Supabase: `lib/supabase.js` es service role, **solo servidor**;
`lib/supabaseClient.js` es la clave anon para el navegador.

### Banco de conocimiento (`lib/knowledge.js`)

Array `BANCO` de entradas con `id`, `carrera`, `keywords`, `fuente`, `fuenteTipo`
(`minsal` | `academica` | `mixta`), `anio` y `contenido` distilado.
`seleccionarConocimiento(tema)` inyecta en el prompt **solo** las entradas cuyas keywords calzan
con el tema que escribió la profesora — un caso de distocia de hombros no arrastra el protocolo
de hemorragia.

**Política de precedencia de fuentes:** MINSAL es la base normativa (la plataforma se vende a
instituciones chilenas). Cuando una fuente académica contradice a MINSAL, gana MINSAL, *salvo*
que la entrada traiga una `NOTA DE VIGENCIA` explícita señalando que evidencia posterior
actualizó ese punto. En esos casos `commonRules` le pide al modelo que lo diga en el feedback
en vez de aplicar la versión nueva en silencio — el objetivo formativo es que se entienda que
la evidencia cambia.

Para agregar una fuente: PDF a `fuentes/<carrera>/`, distilar, nueva entrada en `BANCO` con sus
keywords, y marcarla en el índice correspondiente (`fuentes/obstetricia/indice-*.md`).

### Prompts (`lib/prompts.js`)

Es el archivo más delicado del proyecto. `commonRules()` es un bloque enorme de reglas clínicas
que codifica restricciones reales y muy específicas:

- El **nivel de atención** (primario/APS/CESFAM vs secundario/terciario) se fija en el motivo de
  consulta y rige todos los nodos: en primario no hay fármacos endovenosos, no se usa la palabra
  "alta", los signos vitales no cambian entre nodos, y los 4 nodos ocurren en la misma atención.
- El **alcance del rol de matrona** — no prescribe regímenes, no define metas de autocontrol,
  no ejecuta procedimientos quirúrgicos; derivar por sospecha clínica sí es autónomo.
- Cómo deben construirse las 3 opciones: misma familia clínica, un solo detalle distintivo,
  nunca negaciones literales de la conducta correcta, nunca una opción obviamente pasiva.

Estas reglas son el resultado de muchas iteraciones contra casos generados que salían mal.
**No las resumas, reordenes ni "limpies" sin que te lo pidan explícitamente**, y si agregas una,
agrégala acá y no en un prompt suelto — este archivo es la única fuente de las reglas comunes.

### Llamadas a Claude (`lib/anthropic.js`)

`callClaude(system, userPrompt, document?)` para un turno; `callClaudeJson(system, mensajes)`
para conversaciones multi-turno (la paciente virtual). Ambas exigen JSON y usan
`extractFirstJsonObject()` para tolerar texto alrededor. `callClaudeJson` adjunta el texto crudo
en `err.rawText` para poder degradar con gracia en vez de cortar el chat.
`document` permite adjuntar un PDF en base64 (el syllabus).

### Rutas

| Ruta | Qué hace |
|---|---|
| `/` | landing con dos accesos (profesora / estudiante) |
| `/login`, `/perfil` | auth de profesora y gestión de asignaturas + syllabus |
| `/generador` | formulario, vista previa jugable, activar sesión en vivo |
| `/simulador/[codigo]` | acceso público de estudiantes, sin cuenta |
| `/progreso/[codigo]` | seguimiento |

Las API routes de estudiante (`/api/sesiones/[codigo]/*`) son públicas y se validan solo por
código + estado `activa` + expiración. Las de profesora exigen
`Authorization: Bearer <token>` → `getProfesorFromRequest()`, que además crea la fila en
`profesores` la primera vez.

## Deuda conocida (verificar antes de confiar)

- **`sql/schema.sql` está desactualizado.** No incluye `asignaturas` ni `caso_rama_cache`, y
  `profesores.perfil_semestre` quedó superado por el perfil por asignatura. El estado real del
  esquema es `schema.sql` + las migraciones `002`–`007` aplicadas en orden.
- **`sql/004`–`007` no están versionadas en git** (junto con `lib/temasClinicos.js`,
  `pages/api/perfil/asignaturas.js`, `pages/api/sesiones/[codigo]/progreso.js`,
  `consulta-cierre.js` y `pages/progreso/`). Hay bastante trabajo sin commitear.
- **`pages/api/perfil/syllabus.js` quedó sin uso**, reemplazado por `asignaturas.js`
  (syllabus único por profesora → uno por asignatura).
- **`lib/testwrite.txt`** es un archivo vacío suelto, sin uso.
- **El `README.md` está parcialmente desactualizado**: describe la generación de los 4 nodos por
  adelantado, que ya no es como funciona, y lista como pendientes cosas ya hechas (login de
  profesora, modelo de Claude confirmado).
- El filtro por `carrera` existe en `seleccionarConocimiento()` pero el formulario todavía no
  tiene ese campo; queda listo para cuando se sume una segunda carrera.
