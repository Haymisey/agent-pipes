#!/usr/bin/env node
/**
 * ai-dedup: deduplicate NDJSON lines by a key field (keep first occurrence).
 * Usage: cat data.ndjson | ai-dedup --field=email
 */

import { handleHelpVersion } from "../lib/cli-help.js";
import { readStdin, parseLines, parseJsonLine, emitJson } from "../lib/protocol.js";

const args = process.argv.slice(2);
handleHelpVersion(
  "ai-dedup",
  "Deduplicate NDJSON lines by --field (keep first occurrence per value).",
  "cat data.ndjson | ai-dedup --field=email",
  "--field=NAME   Field to use as key (default: text)"
);

const fieldArg = args.find((a: string) => a.startsWith("--field="));
const field = fieldArg ? fieldArg.split("=")[1] : "text";

async function main(): Promise<void> {
  const input = await readStdin();
  const lines = parseLines(input);
  const seen = new Set<string>();

  for (const line of lines) {
    try {
      const obj = parseJsonLine<Record<string, unknown>>(line);
      const key = field in obj && obj[field] != null ? String(obj[field]) : line;
      if (seen.has(key)) continue;
      seen.add(key);
      emitJson(obj);
    } catch {
      const key = line;
      if (seen.has(key)) continue;
      seen.add(key);
      process.stdout.write(line + "\n");
    }
  }
}

main().catch((err) => {
  console.error("ai-dedup:", err);
  process.exit(1);
});
