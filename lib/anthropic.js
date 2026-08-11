import { extractFirstJsonObject } from "./prompts";

// Esta funcion corre SOLO en el servidor (API routes), nunca en el navegador.
// Por eso la API key puede leerse de una variable de entorno sin exponerla.
export async function callClaude(system, userPrompt) {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) {
    throw new Error(
      "Falta ANTHROPIC_API_KEY en las variables de entorno del servidor."
    );
  }

  const response = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-api-key": apiKey,
      "anthropic-version": "2023-06-01",
    },
    body: JSON.stringify({
      model: process.env.ANTHROPIC_MODEL || "claude-sonnet-5",
      max_tokens: 1000,
      system: system,
      messages: [{ role: "user", content: userPrompt }],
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
  const jsonStr = extractFirstJsonObject(text);
  if (!jsonStr) {
    throw new Error("la respuesta no traía un JSON completo (probable corte por extensión)");
  }
  try {
    return JSON.parse(jsonStr);
  } catch (e) {
    throw new Error("JSON invalido pese a llaves balanceadas (" + e.message + ")");
  }
}
