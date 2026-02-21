#!/usr/bin/env node
/**
 * ai-head: pass through only the first N NDJSON lines (like head -n).
 * Usage: cat data.ndjson | ai-head --lines=10
 */

import { handleHelpVersion } from "../lib/cli-help.js";
import { readStdin, parseLines, parseJsonLine, emitJson } from "../lib/protocol.js";

const args = process.argv.slice(2);
handleHelpVersion(
  "ai-head",
  "Pass through only the first N lines (default 10).",
  "cat data.ndjson | ai-head --lines=10",
  "--lines=N   Number of lines to keep (default: 10)"
);

const linesArg = args.find((a: string) => a.startsWith("--lines="));
const parsed = linesArg ? parseInt(linesArg.split("=")[1], 10) : 10;
const maxLines = Number.isNaN(parsed) ? 10 : Math.max(0, parsed);

async function main(): Promise<void> {
  const input = await readStdin();
  const lines = parseLines(input);
  let n = 0;

  for (const line of lines) {
    if (n >= maxLines) break;
    try {
      const obj = parseJsonLine<Record<string, unknown>>(line);
      emitJson(obj);
    } catch {
      process.stdout.write(line + "\n");
    }
    n++;
  }
}

main().catch((err) => {
  console.error("ai-head:", err);
  process.exit(1);
});
