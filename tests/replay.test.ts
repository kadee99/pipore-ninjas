import { expect, test } from "vitest";
import { recordedReplays, replayRecorded, replayList } from "../server/replays";
import { example } from "../server/example";
import { ProgressEvent } from "../shared/contract";

// A synthetic capture used only to exercise the code path. It is never shipped as a replay.
function capture(id = "tcl-55-recorded", mode: "live" | "replay" = "live") {
  const result = { ...example("orig"), mode, provenance: mode === "live" ? null : "illustrative" };
  const m = { caseId: "orig", mode, provenance: result.provenance };
  return {
    id,
    title: "TCL 55P7L vs 55P6L, recorded",
    capturedAt: "2026-12-12T12:00:00.000Z",
    events: [
      { ...m, seq: 0, type: "accepted", estimate: { maxCredits: 112 } },
      { ...m, seq: 1, type: "stage", stage: "read", state: "started", elapsedMs: 0 },
      { ...m, seq: 2, type: "tool", callId: "c1", tool: "scrape", domain: "www.lahorecentre.com", state: "ok", elapsedMs: 3100, creditsEstimated: 10, creditsReported: 10, summary: "Response received" },
      { ...m, seq: 3, type: "result", result },
    ],
  };
}

test("only complete live captures with valid ids are accepted", () => {
  const list = recordedReplays([capture(), capture("tcl-55"), capture("bad id"), capture("other-run", "replay"), { nope: 1 }]);
  expect(list.map((r) => r.id)).toEqual(["tcl-55-recorded"]);
});

test("replaying re-emits original events and relabels the result as recorded", async () => {
  const [rec] = recordedReplays([capture()]);
  const emitted: Record<string, unknown>[] = [];
  const result = await replayRecorded("new-case", rec, (e) => emitted.push(e), 0);
  expect(emitted.map((e) => e.type)).toEqual(["stage", "tool"]);
  expect(emitted.every((e) => !("caseId" in e) && !("seq" in e))).toBe(true);
  expect(result.caseId).toBe("new-case");
  expect(result.mode).toBe("replay");
  expect(result.provenance).toBe("recorded");
  expect(result.paths.map((p) => p.adjustmentPkr)).toEqual([null, null]);
  // Re-emitted events still satisfy the wire schema once the server adds its own meta.
  for (const [i, e] of emitted.entries())
    ProgressEvent.parse({ ...e, caseId: "new-case", mode: "replay", provenance: "recorded", seq: i + 1 });
});

test("the illustrative entry stays first when recordings are added", () => {
  expect(replayList().slice(0,1)).toEqual([{ id: "tcl-55", title: "TCL 55P7L vs 55P6L", capturedAt: null, provenance: "illustrative" }]);
});

import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, rmSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

test("converter accepts seller authorization and rejects headers, private text and mixed streams", () => {
  const cwd = mkdtempSync(join(tmpdir(), "matchkaro-"));
  try {
    mkdirSync(join(cwd, "fixtures/replay"), {recursive:true});
    const data = capture();
    const last = data.events.at(-1)!;
    if (!("result" in last)) throw Error("Missing result");
    const result = last.result;
    result.finishedAt = data.capturedAt;
    result.usage.calls = 1;
    const run = (events: unknown[]) => {
      writeFileSync(join(cwd, "in.json"), JSON.stringify({events,capturedAt:data.capturedAt}));
      return spawnSync(process.execPath,[resolve("scripts/make-replay.mjs"),"in.json","--id","cli-test","--title","Offline test"],{cwd,encoding:"utf8"});
    };
    for (const extra of [{Authorization:"Bearer fake"}, {summary:"Bearer test"}, {caseId:"other"}, {seq:99}]) {
      const events = structuredClone(data.events);
      Object.assign(events[2],extra);
      expect(run(events).status).toBe(1);
    }
    const ok = run(data.events);
    expect(ok.status,ok.stderr).toBe(0);
    expect(recordedReplays([JSON.parse(readFileSync(join(cwd,"fixtures/replay/cli-test.json"),"utf8"))])).toHaveLength(1);
  } finally { rmSync(cwd,{recursive:true,force:true}); }
});
