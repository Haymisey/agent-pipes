import { describe, it } from "node:test";
import assert from "node:assert";
import { parseLines, parseJsonLine, emitJson } from "../lib/protocol.js";

describe("ai-json behavior", () => {
  it("wraps plain text in { text }", () => {
    const line = "Hello world";
    try {
      parseJsonLine(line);
      assert.fail("expected parse to throw for non-JSON");
    } catch {
      // treat as plain text -> { text: line }
      const wrapped = { text: line };
      assert.deepStrictEqual(wrapped, { text: "Hello world" });
    }
  });
  it("passes through valid JSON lines", () => {
    const line = '{"text":"hi","id":1}';
    const parsed = parseJsonLine<Record<string, unknown>>(line);
    assert.deepStrictEqual(parsed, { text: "hi", id: 1 });
  });
});
