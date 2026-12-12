// Node-only checks for the streaming POST parser. No browser needed.
import { test, expect } from "@playwright/test";
import { createSseParser } from "../components/stream";

const records = [
  { type: "accepted", seq: 0 },
  { type: "tool", seq: 1, summary: "Read page — 55P7L" },
  { type: "result", seq: 2, nested: { text: "a\nb" } },
];
const wire = records.map((r) => "data: " + JSON.stringify(r) + "\n\n").join("");

function feed(chunks: string[]) {
  const p = createSseParser();
  const out = chunks.flatMap((c) => p.push(c));
  return [...out, ...p.flush()].map((s) => JSON.parse(s));
}

test("decodes records split at every possible byte position", () => {
  for (let cut = 1; cut < wire.length; cut++) {
    expect(feed([wire.slice(0, cut), wire.slice(cut)])).toEqual(records);
  }
});

test("decodes one character at a time", () => {
  expect(feed([...wire])).toEqual(records);
});

test("handles CRLF line endings split across chunks", () => {
  const crlf = wire.replace(/\n/g, "\r\n");
  for (let cut = 1; cut < crlf.length; cut += 3) {
    expect(feed([crlf.slice(0, cut), crlf.slice(cut)])).toEqual(records);
  }
});

test("keeps a trailing record without a final blank line", () => {
  expect(feed([wire.trimEnd()])).toEqual(records);
});

test("ignores comments and non-data fields", () => {
  const mixed = ": keep-alive\n\nevent: progress\n" + wire;
  expect(feed([mixed])).toEqual(records);
});
