/**
 * AgentPipes protocol: line-delimited JSON over stdin/stdout.
 * Each line is one JSON object. Agents read lines from stdin, write lines to stdout.
 * No memory, no shared state—just transform the stream.
 */

export interface PipeMessage {
  /** Optional id for tracing across a pipeline */
  id?: string;
  /** Payload; structure is agent-specific */
  [key: string]: unknown;
}

export function readStdin(): Promise<string> {
  const chunks: Buffer[] = [];
  return new Promise((resolve, reject) => {
    process.stdin.on("data", (chunk: Buffer) => chunks.push(chunk));
    process.stdin.on("end", () => resolve(Buffer.concat(chunks).toString("utf8")));
    process.stdin.on("error", reject);
  });
}

export function writeStdout(line: string): void {
  process.stdout.write(line + "\n");
}

export function parseLines(input: string): string[] {
  return input
    .split(/\r?\n/)
    .map((s) => s.trim())
    .filter(Boolean);
}

export function parseJsonLine<T = PipeMessage>(line: string): T {
  return JSON.parse(line) as T;
}

export function emitJson(obj: PipeMessage): void {
  writeStdout(JSON.stringify(obj));
}
