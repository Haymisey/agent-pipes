#!/usr/bin/env node
/**
 * ai-extract: extracts structured fields from text (one JSON object per input line).
 * Input: line-delimited JSON with a "text" field (e.g. from ai-json).
 * Output: line-delimited JSON with extracted fields (e.g. amounts, dates).
 * Placeholder: uses simple regex; swap in a small local model later.
 * Usage: cat emails.ndjson | ai-json | ai-extract --field amount
 */

import { handleHelpVersion } from "../lib/cli-help.js";
import { readStdin, parseLines, parseJsonLine, emitJson } from "../lib/protocol.js";

const args = process.argv.slice(2);
handleHelpVersion(
  "ai-extract",
  "Extract a field from text (amount, date, email). Input: NDJSON with 'text' field.",
  "cat data.ndjson | ai-extract --field=amount",
  "--field=amount|date|email  Field to extract (default: amount)"
);
const fieldArg = args.find((a) => a.startsWith("--field="));
const field = fieldArg ? fieldArg.split("=")[1] : "amount";

// Simple extractors (no model yet)
const EXTRACTORS: Record<string, (text: string) => unknown> = {
  amount: (text) => {
    const m = text.match(/\$[\d,]+(?:\.\d{2})?/);
    return m ? m[0] : null;
  },
  date: (text) => {
    const m = text.match(/\d{4}-\d{2}-\d{2}/) ?? text.match(/(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]* \d{1,2},? \d{4}/);
    return m ? m[0] : null;
  },
  email: (text) => {
    const m = text.match(/[\w.+%-]+@[\w.-]+\.[a-z]{2,}/i);
    return m ? m[0] : null;
  },
};

const extract = EXTRACTORS[field] ?? ((t: string) => t);

async function main(): Promise<void> {
  const input = await readStdin();
  const lines = parseLines(input);

  for (const line of lines) {
    try {
      const obj = parseJsonLine<{ text?: string; [k: string]: unknown }>(line);
      const text = typeof obj.text === "string" ? obj.text : JSON.stringify(obj);
      const value = extract(text);
      emitJson({ ...obj, [field]: value });
    } catch {
      emitJson({ text: line, [field]: extract(line) });
    }
  }
}

main().catch((err) => {
  console.error("ai-extract:", err);
  process.exit(1);
});
