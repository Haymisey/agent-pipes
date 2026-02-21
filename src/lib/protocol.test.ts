import { describe, it } from "node:test";
import assert from "node:assert";
import { parseLines, parseJsonLine, emitJson } from "./protocol.js";

describe("parseLines", () => {
  it("splits on newlines and trims", () => {
    assert.deepStrictEqual(parseLines("a\nb\nc"), ["a", "b", "c"]);
    assert.deepStrictEqual(parseLines(" a \n  b  \n c "), ["a", "b", "c"]);
  });
  it("handles CRLF", () => {
    assert.deepStrictEqual(parseLines("x\r\ny"), ["x", "y"]);
  });
  it("filters empty lines", () => {
    assert.deepStrictEqual(parseLines("a\n\nb\n"), ["a", "b"]);
  });
});

describe("parseJsonLine", () => {
  it("parses valid JSON object", () => {
    assert.deepStrictEqual(parseJsonLine('{"text":"hi"}'), { text: "hi" });
    assert.deepStrictEqual(parseJsonLine('{"amount":"$10"}'), { amount: "$10" });
  });
  it("returns typed object", () => {
    const out = parseJsonLine<{ x: number }>('{"x":1}');
    assert.strictEqual(out.x, 1);
  });
});

describe("emitJson", () => {
  it("stringifies and writes with newline", () => {
    const chunks: string[] = [];
    const orig = process.stdout.write;
    (process.stdout as NodeJS.WriteStream).write = (chunk: string) => {
      chunks.push(chunk);
      return true;
    };
    try {
      emitJson({ text: "hello" });
      assert.strictEqual(chunks.length, 1);
      assert.strictEqual(chunks[0], '{"text":"hello"}\n');
    } finally {
      process.stdout.write = orig;
    }
  });
});
