/**
 * Shared --help and --version for agent CLIs.
 */

import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export function showHelp(
  name: string,
  description: string,
  usage?: string,
  options?: string
): never {
  let out = `${name}\n\n${description}\n\n`;
  if (usage) out += `Usage:\n  ${usage}\n\n`;
  if (options) out += `Options:\n  ${options}\n`;
  process.stdout.write(out);
  process.exit(0);
}

export function showVersion(): never {
  const pkgPath = path.join(__dirname, "..", "..", "package.json");
  const pkg = JSON.parse(readFileSync(pkgPath, "utf8")) as { version?: string };
  process.stdout.write(`agent-pipes ${pkg.version ?? "0.0.0"}\n`);
  process.exit(0);
}

export function handleHelpVersion(name: string, description: string, usage?: string, options?: string): void {
  const argv = process.argv.slice(2);
  if (argv.includes("--help") || argv.includes("-h")) {
    showHelp(name, description, usage, options);
  }
  if (argv.includes("--version") || argv.includes("-v")) {
    showVersion();
  }
}
