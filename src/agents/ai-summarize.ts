#!/usr/bin/env node
/**
 * ai-summarize: add a summary field to each NDJSON line (truncate or first sentence).
 * Usage: cat data.ndjson | ai-summarize --max=80
 */

import { handleHelpVersion } from "../lib/cli-help.js";
import { readStdin, parseLines, parseJsonLine, emitJson } from "../lib/protocol.js";

const args = process.argv.slice(2);
handleHelpVersion(
  "ai-summarize",
  "Add a 'summary' field to each line (truncate text to --max chars, or first sentence).",
  "cat data.ndjson | ai-summarize --max=80",
  "--max=N   Max length for summary (default: 80)"
);

const maxArg = args.find((a: string) => a.startsWith("--max="));
const parsed = maxArg ? parseInt(maxArg.split("=")[1], 10) : 80;
const maxLen = Number.isNaN(parsed) ? 80 : Math.max(1, parsed);

function summarize(text: string): string {
  const trimmed = text.replace(/\s+/g, " ").trim();
  if (trimmed.length <= maxLen) return trimmed;
  const firstSentence = trimmed.match(/^[^.!?]+[.!?]?/);
  if (firstSentence && firstSentence[0].length <= maxLen) return firstSentence[0].trim();
  return trimmed.slice(0, maxLen).trim() + (trimmed.length > maxLen ? "…" : "");
}

async function main(): Promise<void> {
  const input = await readStdin();
  const lines = parseLines(input);

  for (const line of lines) {
    try {
      const obj = parseJsonLine<Record<string, unknown>>(line);
      const text = typeof obj.text === "string" ? obj.text : JSON.stringify(obj);
      emitJson({ ...obj, summary: summarize(text) });
    } catch {
      emitJson({ text: line, summary: summarize(line) });
    }
  }
}

main().catch((err) => {
  console.error("ai-summarize:", err);
  process.exit(1);
});
