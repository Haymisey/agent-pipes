#!/usr/bin/env node
/**
 * ai-filter: pass through only NDJSON lines that match a pattern (or invert).
 * Generic filter for any pipeline. Use --pattern to keep/drop lines by field or whole line.
 * Usage: cat data.ndjson | ai-filter --pattern=error
 *        cat data.ndjson | ai-filter --field=amount --pattern=\\$[0-9]+
 */

import { handleHelpVersion } from "../lib/cli-help.js";
import { readStdin, parseLines, parseJsonLine, emitJson } from "../lib/protocol.js";

const args = process.argv.slice(2);
handleHelpVersion(
  "ai-filter",
  "Pass through only NDJSON lines that match --pattern (optional --field). Use --invert to drop matches.",
  "cat data.ndjson | ai-filter --pattern=error",
  "--pattern=REGEX   Keep lines where field (or whole line) matches regex\n  --field=NAME     Field to match (default: text)\n  --invert         Drop lines that match instead of keep"
);

const patternArg = args.find((a: string) => a.startsWith("--pattern="));
const fieldArg = args.find((a: string) => a.startsWith("--field="));
const field = fieldArg ? fieldArg.split("=")[1] : "text";
const invert = args.includes("--invert");

const regex = patternArg ? new RegExp(patternArg.split("=")[1]) : null;

function matches(obj: Record<string, unknown>, line: string): boolean {
  if (!regex) return true;
  const value = field in obj && obj[field] != null ? String(obj[field]) : line;
  const match = regex.test(value);
  return invert ? !match : match;
}

async function main(): Promise<void> {
  const input = await readStdin();
  const lines = parseLines(input);

  for (const line of lines) {
    try {
      const obj = parseJsonLine<Record<string, unknown>>(line);
      if (matches(obj, line)) emitJson(obj);
    } catch {
      if (regex) {
        const match = regex.test(line);
        if (invert ? !match : match) process.stdout.write(line + "\n");
      } else {
        process.stdout.write(line + "\n");
      }
    }
  }
}

main().catch((err) => {
  console.error("ai-filter:", err);
  process.exit(1);
});
