#!/usr/bin/env node
/**
 * ai-csv: turns line-delimited JSON into CSV (one line header + data rows).
 * Input: line-delimited JSON with consistent keys.
 * Usage: cat data.ndjson | ai-csv
 */

import { readStdin, parseLines, parseJsonLine, writeStdout } from "../protocol.js";

function escapeCsvCell(value: unknown): string {
  const s = String(value ?? "");
  if (/[",\n\r]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
  return s;
}

async function main(): Promise<void> {
  const input = await readStdin();
  const lines = parseLines(input);
  if (lines.length === 0) return;

  const rows = lines.map((line) => {
    try {
      return parseJsonLine<Record<string, unknown>>(line);
    } catch {
      return { text: line };
    }
  });

  const keys = [...new Set(rows.flatMap((r) => Object.keys(r)))];
  writeStdout(keys.map(escapeCsvCell).join(","));
  for (const row of rows) {
    writeStdout(keys.map((k) => escapeCsvCell(row[k])).join(","));
  }
}

main().catch((err) => {
  console.error("ai-csv:", err);
  process.exit(1);
});
