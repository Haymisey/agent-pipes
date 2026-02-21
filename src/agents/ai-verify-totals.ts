#!/usr/bin/env node
/**
 * ai-verify-totals: reads NDJSON with amount-like fields, sums them, optionally checks.
 * Output: same NDJSON lines plus total and (optional) valid flag.
 * Usage: cat invoices.ndjson | ai-extract-invoices | ai-verify-totals
 *        cat invoices.ndjson | ai-verify-totals --field=amount --expected=100.00
 */

import { handleHelpVersion } from "../lib/cli-help.js";
import { readStdin, parseLines, parseJsonLine, emitJson } from "../lib/protocol.js";

const args = process.argv.slice(2);
handleHelpVersion(
  "ai-verify-totals",
  "Sum a numeric field and optionally check against --expected. Adds 'total' (and 'valid' if --expected) to each line.",
  "cat invoices.ndjson | ai-verify-totals [--field=amount] [--expected=N]",
  "--field=NAME     Field to sum (default: amount)\n  --expected=N    If set, adds valid: true|false"
);
const fieldArg = args.find((a) => a.startsWith("--field="));
const field = fieldArg ? fieldArg.split("=")[1] : "amount";
const expectedArg = args.find((a) => a.startsWith("--expected="));
const expected = expectedArg ? parseFloat(expectedArg.split("=")[1]) : NaN;

function parseAmount(value: unknown): number {
  if (typeof value === "number" && !Number.isNaN(value)) return value;
  if (typeof value === "string") {
    const cleaned = value.replace(/[$,]/g, "");
    const n = parseFloat(cleaned);
    return Number.isNaN(n) ? 0 : n;
  }
  return 0;
}

async function main(): Promise<void> {
  const input = await readStdin();
  const lines = parseLines(input);
  const rows: Record<string, unknown>[] = [];

  for (const line of lines) {
    try {
      const obj = parseJsonLine<Record<string, unknown>>(line);
      rows.push(obj);
    } catch {
      rows.push({ text: line });
    }
  }

  const total = rows.reduce((sum, row) => sum + parseAmount(row[field]), 0);
  const valid = Number.isNaN(expected) ? undefined : Math.abs(total - expected) < 0.01;

  for (const row of rows) {
    emitJson({ ...row, total, ...(valid !== undefined && { valid }) });
  }
}

main().catch((err) => {
  console.error("ai-verify-totals:", err);
  process.exit(1);
});
