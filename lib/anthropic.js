import { extractFirstJsonObject } from "./prompts";

const apiKeyOrThrow = () => {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) {
    throw new Error("Falta ANTHROPIC_API_KEY en las variables de entorno del servidor.");
  }
  return apiKey;
};

async function callMessagesApi(system, messages) {
  const response = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-api-key": apiKeyOrThrow(),
      "anthropic-version": "2023-06-01",
    },
    body: JSON.stringify({
      model: process.env.ANTHROPIC_MODEL || "claude-sonnet-5",
      max_tokens: 4000,
      system: system,
      messages,
    }),
  });

  const data = await response.json();

  if (!response.ok) {
    const apiMsg = data && data.error && data.error.message ? data.error.message : "HTTP " + response.status;
    throw new Error("Error de API: " + apiMsg);
  }
  if (!data.content || !Array.isArray(data.content)) {
    throw new Error("la respuesta no trajo contenido utilizable");
  }
  const text = data.content.map((b) => b.text || "").join("\n");
  return { text, stopReason: data.stop_reason };
}

// Esta funcion corre SOLO en el servidor (API routes), nunca en el navegador.
// Por eso la API key puede leerse de una variable de entorno sin exponerla.
// document (opcional): { mediaType, data } con data en base64, para adjuntar
// un PDF (ej. syllabus) al turno del usuario.
export async function callClaude(system, userPrompt, document) {
  const content = document
    ? [
        { type: "document", source: { type: "base64", media_type: document.mediaType, data: document.data } },
        { type: "text", text: userPrompt },
      ]
    : userPrompt;

  const { text, stopReason } = await callMessagesApi(system, [{ role: "user", content }]);
  const jsonStr = extractFirstJsonObject(text);
  if (!jsonStr) {
    const motivo = stopReason === "max_tokens" ? "se cortó por longitud (max_tokens)" : "terminó sola pero sin JSON balanceado (stop_reason: " + stopReason + ")";
    console.error("callClaude: JSON incompleto, " + motivo + ". Texto crudo:\n" + text);
    throw new Error("la respuesta no traía un JSON completo (" + motivo + ")");
  }
  try {
    return JSON.parse(jsonStr);
  } catch (e) {
    throw new Error("JSON invalido pese a llaves balanceadas (" + e.message + ")");
  }
}

// Para respuestas de texto libre (ej. la "paciente virtual" del modo
// consulta real): no se espera JSON, solo el texto tal cual responde Claude.
export async function callClaudeTexto(system, mensajes) {
  const { text } = await callMessagesApi(system, mensajes);
  return text.trim();
}
