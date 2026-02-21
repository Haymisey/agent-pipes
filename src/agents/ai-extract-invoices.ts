#!/usr/bin/env node
/**
 * ai-extract-invoices: extracts invoice-like records from text (NDJSON in, NDJSON out).
 * Input: line-delimited JSON with "text" (e.g. from ai-json or parsed mbox lines).
 * Output: one NDJSON object per detected invoice with amount, date, vendor, description.
 * Heuristic/regex-based; swap in a small local model later for smarter extraction.
 * Usage: cat emails.ndjson | ai-json | ai-extract-invoices
 */

import { handleHelpVersion } from "../lib/cli-help.js";
import { readStdin, parseLines, parseJsonLine, emitJson } from "../lib/protocol.js";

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
  handleHelpVersion(
    "ai-extract-invoices",
    "Extract invoice-like records (amount, date, vendor, description) from NDJSON lines.",
    "cat emails.ndjson | ai-json | ai-extract-invoices"
  );
  const input = await readStdin();
  const lines = parseLines(input);

  for (const line of lines) {
    try {
      const obj = parseJsonLine<{ text?: string; id?: string; [k: string]: unknown }>(line);
      const text = typeof obj.text === "string" ? obj.text : JSON.stringify(obj);
      const amount = extractAmount(text);
      const date = extractDate(text);
      const vendor = extractVendor(text);
      const description = extractDescription(text);
      emitJson({
        ...(obj.id != null && { id: obj.id }),
        amount: amount ?? null,
        date: date ?? null,
        vendor: vendor ?? null,
        description,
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
}

main().catch((err) => {
  console.error("ai-extract-invoices:", err);
  process.exit(1);
});
