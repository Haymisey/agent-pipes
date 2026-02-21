/**
 * Call a local LLM via Ollama (https://ollama.com).
 * Requires Ollama to be running (e.g. ollama serve) and the model pulled (e.g. ollama pull llama3).
 */

const DEFAULT_BASE = process.env.OLLAMA_HOST ?? "http://localhost:11434";

export interface OllamaOptions {
  baseUrl?: string;
  model?: string;
}

export async function callOllama(
  systemPrompt: string,
  userContent: string,
  options: OllamaOptions = {}
): Promise<string> {
  const baseUrl = (options.baseUrl ?? DEFAULT_BASE).replace(/\/$/, "");
  const model = options.model ?? "llama3";
  const url = `${baseUrl}/api/chat`;

  const body = {
    model,
    messages: [
      { role: "system", content: systemPrompt },
      { role: "user", content: userContent },
    ],
    stream: false,
  };

  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });

  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Ollama ${res.status}: ${text || res.statusText}`);
  }

  const data = (await res.json()) as { message?: { content?: string } };
  const content = data.message?.content ?? "";
  return content;
}

/**
 * Extract NDJSON lines from LLM output (may contain markdown code blocks or extra text).
 */
export function extractNdjsonLines(raw: string): string[] {
  const lines: string[] = [];
  // Strip optional ```json ... ``` or ``` ... ```
  let text = raw;
  const codeBlock = raw.match(/```(?:json)?\s*([\s\S]*?)```/);
  if (codeBlock) text = codeBlock[1];
  for (const line of text.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    if (trimmed.startsWith("{") && trimmed.endsWith("}")) {
      try {
        JSON.parse(trimmed);
        lines.push(trimmed);
      } catch {
        // not valid JSON, skip
      }
    }
  }
  return lines;
}
