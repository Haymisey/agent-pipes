import { describe, it } from "node:test";
import assert from "node:assert";
import { spawn } from "node:child_process";
import path from "node:path";

const root = path.join(process.cwd(), "dist", "agents");
const node = process.execPath;

function runPipeline(input: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const p1 = spawn(node, [path.join(root, "ai-json.js")], {
      stdio: ["pipe", "pipe", "pipe"],
      cwd: process.cwd(),
    });
    const p2 = spawn(node, [path.join(root, "ai-extract-invoices.js"), "--no-llm"], {
      stdio: ["pipe", "pipe", "pipe"],
      cwd: process.cwd(),
    });
    const p3 = spawn(node, [path.join(root, "ai-verify-totals.js")], {
      stdio: ["pipe", "pipe", "pipe"],
      cwd: process.cwd(),
    });
    const p4 = spawn(node, [path.join(root, "ai-csv.js")], {
      stdio: ["pipe", "pipe", "pipe"],
      cwd: process.cwd(),
    });

    p1.stdout?.pipe(p2.stdin!);
    p2.stdout?.pipe(p3.stdin!);
    p3.stdout?.pipe(p4.stdin!);

    const chunks: Buffer[] = [];
    p4.stdout?.on("data", (chunk: Buffer) => chunks.push(chunk));
    p4.stdout?.on("end", () => resolve(Buffer.concat(chunks).toString("utf8")));
    p4.stderr?.on("data", (d: Buffer) => chunks.push(d));

    const err: Buffer[] = [];
    [p1, p2, p3, p4].forEach((p) => {
      p.stderr?.on("data", (d: Buffer) => err.push(d));
      p.on("error", reject);
    });
    p4.on("close", (code) => {
      if (code !== 0) reject(new Error(`p4 exited ${code}: ${Buffer.concat(err).toString()}`));
    });

    p1.stdin?.write(input, "utf8", () => {
      p1.stdin?.end();
    });
  });
}

describe("hero pipeline", () => {
  it("runs ai-json → ai-extract-invoices → ai-verify-totals → ai-csv and outputs CSV with header and total", async () => {
    const input = [
      '{"text":"Invoice from Acme Inc. Total: $10.50 due 2025-01-15"}',
      '{"text":"Paid $20.00 to Beta Corp on Jan 2, 2025"}',
    ].join("\n");

    const out = await runPipeline(input);

    assert.ok(out.includes("amount,"), "output should contain CSV header starting with amount");
    assert.ok(out.includes("total"), "output should contain total column");
    assert.ok(out.includes("$10.50"), "output should contain first amount");
    assert.ok(out.includes("$20.00"), "output should contain second amount");
    assert.ok(out.includes("30.5"), "output should contain sum 10.5 + 20 = 30.5");
  });
});
