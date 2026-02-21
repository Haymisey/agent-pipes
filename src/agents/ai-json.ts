#!/usr/bin/env node
/**
 * ai-json: normalizes input to line-delimited JSON.
 * Reads raw text or JSON lines from stdin, outputs one JSON object per line to stdout.
 * Usage: cat file.txt | ai-json
 *        echo '{"text":"hi"}' | ai-json
 */

import { readStdin, parseLines, parseJsonLine, emitJson } from "../protocol.js";

async function main(): Promise<void> {
  const input = await readStdin();
  const lines = parseLines(input);

  for (const line of lines) {
    try {
      const parsed = parseJsonLine<Record<string, unknown>>(line);
      emitJson(parsed);
    } catch {
      // Not JSON — treat as plain text and wrap
      emitJson({ text: line });
    }
  }
}

main().catch((err) => {
  console.error("ai-json:", err);
  process.exit(1);
});
