#!/usr/bin/env node
/**
 * ai-sort: sort NDJSON lines by a field (numeric or string).
 * Usage: cat data.ndjson | ai-sort --field=date
 *        cat data.ndjson | ai-sort --field=amount --numeric
 */

import { handleHelpVersion } from "../lib/cli-help.js";
import { readStdin, parseLines, parseJsonLine, emitJson } from "../lib/protocol.js";

const args = process.argv.slice(2);
handleHelpVersion(
  "ai-sort",
  "Sort NDJSON lines by --field (string or --numeric). Use --reverse for descending.",
  "cat data.ndjson | ai-sort --field=date",
  "--field=NAME   Field to sort by (default: text)\n  --numeric     Compare as numbers\n  --reverse     Descending order"
);

const fieldArg = args.find((a: string) => a.startsWith("--field="));
const field = fieldArg ? fieldArg.split("=")[1] : "text";
const numeric = args.includes("--numeric");
const reverse = args.includes("--reverse");

function toNum(x: unknown): number {
  if (typeof x === "number" && !Number.isNaN(x)) return x;
  const s = String(x ?? "").replace(/[$,\s]/g, "");
  const n = parseFloat(s);
  return Number.isNaN(n) ? 0 : n;
}

function compare(a: unknown, b: unknown): number {
  if (numeric) {
    return toNum(a) - toNum(b);
  }
  const sa = String(a ?? "");
  const sb = String(b ?? "");
  return sa.localeCompare(sb);
}

async function main(): Promise<void> {
  const input = await readStdin();
  const lines = parseLines(input);
  const rows: { obj: Record<string, unknown>; line: string }[] = [];

  for (const line of lines) {
    try {
      const obj = parseJsonLine<Record<string, unknown>>(line);
      rows.push({ obj, line });
    } catch {
      rows.push({ obj: { text: line }, line });
    }
  }

  rows.sort((a, b) => {
    const va = a.obj[field];
    const vb = b.obj[field];
    const c = compare(va, vb);
    return reverse ? -c : c;
  });

  for (const { obj } of rows) {
    emitJson(obj);
  }
}

main().catch((err) => {
  console.error("ai-sort:", err);
  process.exit(1);
});
