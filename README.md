# Simulador de casos clínicos — backend (Etapa 2)

Backend en Next.js que reemplaza el `fetch` directo a la API de Claude que
tenía `generador_casos_clinicos.html` (que no funcionaba porque no llevaba
la API key). Ahora la generación corre en el servidor, la key queda
protegida, y los casos se pueden guardar y compartir con un código de
acceso para que estudiantes entren sin cuenta.

## Qué hay armado

- `pages/api/generar-caso.js` — hace los mismos 5 llamados secuenciales a
  Claude que ya tenías (ficha del paciente + nodos 1-4, con finales en el
  nodo 4), usando exactamente los mismos prompts y reglas clínicas. Si
  Supabase está configurado, guarda el caso.
- `pages/api/sesiones/crear.js` — toma un `casoId` ya guardado y genera un
  código corto (ej. `H3K7QX`) con expiración, para activar una sesión de
  clase en vivo.
- `pages/api/sesiones/[codigo].js` — endpoint público (sin login) que
  entrega el caso a quien tenga el código, mientras la sesión esté activa
  y no haya expirado.
- **Interfaz React** (ya migrada desde los HTML de Etapa 0/1):
  - `pages/index.js` — landing con dos accesos: "soy profesora/profesor"
    (va al generador) y "soy estudiante" (campo de código).
  - `pages/generador.js` — formulario del caso, llama a
    `/api/generar-caso`, muestra la vista previa jugable y permite
    "Activar sesión en vivo" (llama a `/api/sesiones/crear` y muestra el
    código para dictar en clase). Incluye botón "Probar con ejemplo (sin
    IA)" para demostrar la interfaz sin gastar llamadas a Claude.
  - `pages/simulador/[codigo].js` — página pública para estudiantes:
    `/simulador/H3K7QX`, sin cuenta, consume `/api/sesiones/[codigo]`.
  - `components/CaseSimulator.js` — el reproductor del caso (ficha del
    paciente → nodos → feedback → cierre → resumen de respuestas
    correctas), compartido entre la vista previa del generador y la
    página de estudiantes.
  - `styles/globals.css` + `pages/_document.js` — mismo sistema visual y
    tipografías (Source Serif 4 / Inter / IBM Plex Mono) que los
    prototipos HTML.
  - `lib/caseUtils.js` — funciones puras (normalizar signos vitales,
    parsear JSON de Claude) separadas de `lib/prompts.js` a propósito:
    así el navegador nunca descarga el banco de conocimiento clínico
    completo (`lib/knowledge.js`), que solo debe vivir en el servidor.
- `lib/prompts.js` — todos tus prompts, ahora recibiendo el tema clínico
  del caso para poder seleccionar conocimiento relevante.
- `lib/knowledge.js` — **el banco de conocimiento clínico validado**, ahora
  organizado por tema (no un solo texto fijo). Cada entrada tiene tema,
  carrera, palabras clave y fuente citada. `seleccionarConocimiento()`
  solo inyecta en el prompt las entradas cuyo tema calza con lo que la
  profesora escribió — así un caso de "distocia de hombros" no arrastra
  el protocolo de hemorragia. **Acá es donde se agrega cada fuente nueva**
  que revises.
- `fuentes/` — PDFs de origen guardados para trazabilidad, organizados por
  carrera. `fuentes/obstetricia/indice-manual-2026.md` es la hoja de ruta
  con los 81 capítulos del Manual Carvajal/García 2026, y
  `fuentes/obstetricia/indice-guia-perinatal-2015.md` es la hoja de ruta
  con los 37 capítulos de la Guía Clínica Perinatal MINSAL 2015 — ambas
  marcan qué está ya distilado en `lib/knowledge.js`.
- **Política de fuentes (MINSAL como base, con años visibles):** cada
  entrada de `lib/knowledge.js` tiene `anio` y `fuenteTipo`
  (`"minsal"` | `"academica"`). Como la plataforma se vende a
  instituciones chilenas, cuando dos fuentes de una misma entrada
  entregan info distinta, gana MINSAL — salvo que la entrada tenga una
  `NOTA DE VIGENCIA` explícita señalando que evidencia posterior (OMS,
  estudios más recientes) actualizó ese punto puntual (ej. ácido
  tranexámico en hemorragia posparto: la guía 2015 no lo recomendaba de
  rutina, el manual 2026 sí). En esos casos el prompt (`lib/prompts.js`,
  `commonRules`) le pide al modelo que lo diga explícitamente en el
  feedback de la opción — no que aplique la versión actualizada en
  silencio, para que la o el estudiante entienda que la evidencia
  cambió y por qué.
- `sql/schema.sql` — esquema de base de datos para Supabase: instituciones,
  profesores, casos, sesiones en vivo, progreso de estudiante (opcional).

### Cómo se amplía el banco de conocimiento

1. Deja el PDF/fuente en `fuentes/<carrera>/`.
2. Se extrae y distila el contenido relevante (dosis, umbrales, protocolos)
   en un estilo conciso, igual que las entradas ya existentes.
3. Se agrega como una nueva entrada en `lib/knowledge.js`, con sus propias
   palabras clave para que el sistema sepa cuándo aplicarla.
4. Si es la primera fuente de una carrera nueva (ej. enfermería, kinesiología),
   se usa un `carrera` distinto — el resto del sistema ya está preparado
   para filtrar por carrera cuando el formulario lo incluya (hoy el
   formulario todavía no tiene ese campo; es un paso pendiente para cuando
   se sume la segunda carrera).

## Qué falta (próximos pasos, no de hoy)

1. Correr `npm install` (el sandbox donde armamos esto no tenía acceso al
   registro de npm, así que instala las dependencias desde tu computador).
2. Crear un proyecto en [supabase.com](https://supabase.com), correr
   `sql/schema.sql` en su editor SQL, y copiar las credenciales a un
   archivo `.env.local` (usa `.env.example` como plantilla).
3. Confirmar el nombre exacto del modelo de Claude a usar — el prototipo
   original decía `claude-sonnet-4-6`, que no coincide con ningún modelo
   vigente conocido (probable error de tipeo). Revisar en la consola de
   Anthropic y ajustar `ANTHROPIC_MODEL` en `.env.local`.
4. Autenticación de profesores con Supabase Auth (login por institución) —
   hoy cualquiera que entre a `/generador` puede generar y activar
   sesiones; falta relacionar cada caso guardado con quién lo creó.
5. Desplegar en Vercel: conectar el repo, cargar las variables de entorno
   de `.env.example` en Vercel → Project Settings → Environment Variables.
6. La pantalla de "generando..." en `/generador` ya no muestra el progreso
   paso a paso (ficha → nodo 1 → nodo 2...) como en el prototipo HTML,
   porque ahora los 5 llamados a Claude ocurren en el servidor dentro de
   una sola request. Si quieres recuperar ese detalle visual, se puede
   agregar con Server-Sent Events o polling — quedó pendiente por no ser
   parte de hoy.

## Cómo probar en local (una vez instaladas las dependencias)

```bash
npm install
cp .env.example .env.local   # y completar las variables
npm run dev
```

Luego `POST http://localhost:3000/api/generar-caso` con un body como:

```json
{
  "tema": "distocia de hombros",
  "ra": "Reconoce oportunamente signos de alarma en el parto",
  "perfil": "Matrona/ón capaz de tomar decisiones autónomas en urgencias obstétricas",
  "estilo": "Empático",
  "tono": "Clínico"
}
```
