#!/usr/bin/env node
/**
 * ai-extract-invoices: extracts invoice-like records from unstructured text using a local LLM.
 * Input: raw text or NDJSON lines with "text" (e.g. from ai-json). Output: NDJSON (amount, date, vendor, description).
 * Requires Ollama running with a model (e.g. ollama pull llama3). The tool uses a built-in system prompt.
 * Usage: cat messy_receipts.txt | ai-json | ai-extract-invoices
 *        cat transcript.txt | ai-extract-invoices --model=deepseek-r1-distill
 */

import { handleHelpVersion } from "../lib/cli-help.js";
import { readStdin, parseLines, parseJsonLine, emitJson } from "../lib/protocol.js";
import { callOllama, extractNdjsonLines } from "../lib/ollama.js";

const EXTRACT_SYSTEM_PROMPT = `You are a JSON data extractor. Your only job is to find invoice, receipt, or payment information in text and output structured data.

Rules:
- For each distinct invoice/receipt/payment in the input, output exactly one JSON object.
- Each object must have these fields only: amount, date, vendor, description.
- amount: the monetary value (include currency symbol if present, e.g. "$10.50" or "€20").
- date: the date of the transaction (any clear date format).
- vendor: the payee or company name, or null if unknown.
- description: a very short summary (max 80 chars), or null.
- Output ONLY valid NDJSON: one JSON object per line. No markdown, no code fences, no explanation.`;

const args = process.argv.slice(2);
const modelArg = args.find((a: string) => a.startsWith("--model="));
const model = modelArg ? modelArg.split("=")[1] : "llama3";

const noLlm = args.includes("--no-llm");

handleHelpVersion(
  "ai-extract-invoices",
  "Extract invoice/receipt records from unstructured text using a local LLM (Ollama). Requires: ollama serve, ollama pull <model>.",
  "cat receipts.txt | ai-json | ai-extract-invoices [--model=llama3]",
  "--model=NAME   Ollama model (default: llama3). Use OLLAMA_HOST for custom server.\n  --no-llm       Use rule-based extraction (no LLM; for CI or when Ollama is unavailable)"
);

function extractAmount(text: string): string | null {
  const m = text.match(/\$[\d,]+(?:\.\d{2})?/);
  return m ? m[0] : null;
}
function extractDate(text: string): string | null {
  const iso = text.match(/\d{4}-\d{2}-\d{2}/);
  if (iso) return iso[0];
  const long = text.match(/(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]* \d{1,2},? \d{4}/i);
  return long ? long[0] : null;
}
function extractVendor(text: string): string | null {
  const from = text.match(/(?:from|vendor|to):\s*([^\n,]+)/i);
  if (from) return from[1].trim();
  const company = text.match(/(?:invoice from|paid to)\s+([A-Za-z0-9\s&.-]+?)(?:\s+|$|,)/i);
  return company ? company[1].trim() : null;
}
function extractDescription(text: string): string {
  const short = text.slice(0, 120).replace(/\s+/g, " ").trim();
  return short || text.slice(0, 80);
}

async function main(): Promise<void> {
  const input = await readStdin();
  const lines = parseLines(input);
  if (lines.length === 0) return;

  if (noLlm) {
    for (const line of lines) {
      try {
        const obj = parseJsonLine<{ text?: string; id?: string }>(line);
        const text = typeof obj.text === "string" ? obj.text : JSON.stringify(obj);
        emitJson({
          ...(obj.id != null && { id: obj.id }),
          amount: extractAmount(text) ?? null,
          date: extractDate(text) ?? null,
          vendor: extractVendor(text) ?? null,
          description: extractDescription(text),
        });
      } catch {
        emitJson({
          amount: extractAmount(line) ?? null,
          date: extractDate(line) ?? null,
          vendor: null,
          description: extractDescription(line),
        });
      }
    }
    return;
  }

  const textParts: string[] = [];
  for (const line of lines) {
    try {
      const obj = parseJsonLine<{ text?: string }>(line);
      textParts.push(typeof obj.text === "string" ? obj.text : JSON.stringify(obj));
    } catch {
      textParts.push(line);
    }
  }
  const userContent = textParts.join("\n\n");

  const raw = await callOllama(EXTRACT_SYSTEM_PROMPT, userContent, { model });
  const ndjsonLines = extractNdjsonLines(raw);

  for (const line of ndjsonLines) {
    try {
      const obj = JSON.parse(line) as Record<string, unknown>;
      emitJson({
        amount: obj.amount ?? null,
        date: obj.date ?? null,
        vendor: obj.vendor ?? null,
        description: obj.description ?? null,
      });
    } catch {
      // skip malformed lines
    }
  }
}

main().catch((err) => {
  console.error("ai-extract-invoices:", err.message || err);
  if (String(err).includes("fetch") || String(err).includes("ECONNREFUSED")) {
    console.error("Hint: ensure Ollama is running (ollama serve) and the model is pulled (ollama pull " + model + ")");
  }
  process.exit(1);
});
