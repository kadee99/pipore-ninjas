import { readdirSync, readFileSync } from "node:fs";
import { expect, test, vi } from "vitest";
import { recorded } from "../fixtures/replay";
import { recordedReplays, replayList, replayRecorded } from "../server/replays";

// Check the actual bundle, including files that the picker could silently omit.
test("every recorded file is indexed once and visible in the picker", () => {
  const files = readdirSync("fixtures/replay").filter(name => name.endsWith(".json")).sort();
  const ids = files.map(name => name.slice(0, -5));
  expect(recorded).toHaveLength(files.length);
  expect(recordedReplays().map(r => r.id).sort()).toEqual(ids);
  expect(replayList().filter(r => r.provenance === "recorded").map(r => r.id).sort()).toEqual(ids);
  for (const file of files) {
    const raw = JSON.parse(readFileSync("fixtures/replay/" + file, "utf8"));
    expect(raw.id + ".json").toBe(file);
    // Avoid printing an unreviewed capture in test output.
    expect(recorded.some(entry => JSON.stringify(entry) === JSON.stringify(raw))).toBe(true);
  }
});

for (const rec of recordedReplays()) {
  test("recording " + rec.id + " reconciles usage and replays offline", async () => {
    const first = rec.events[0], last = rec.events.at(-1)!;
    if (first.type !== "accepted" || last.type !== "result") throw Error("Incomplete stream");
    const original = last.result;
    expect(original.caseId).toBe(first.caseId);
    expect(original.finishedAt).toBe(rec.capturedAt);
    const started = new Set<string>(), finished = new Set<string>();
    let estimated = 0, billed = 0, allReported = true;
    for (const [seq, e] of rec.events.entries()) {
      expect(e.seq).toBe(seq);
      expect(e.caseId).toBe(first.caseId);
      expect(e.mode).toBe("live");
      expect(e.provenance).toBeNull();
      if (e !== first && e !== last) expect(["stage", "tool"]).toContain(e.type);
      if (e.type !== "tool" || e.state === "skipped") continue;
      if (e.state === "started") {
        expect(started.has(e.callId)).toBe(false);
        started.add(e.callId);
        estimated += e.creditsEstimated;
      } else {
        expect(started.has(e.callId)).toBe(true);
        expect(finished.has(e.callId)).toBe(false);
        finished.add(e.callId);
        if (e.creditsReported === undefined) allReported = false;
        else billed += e.creditsReported;
      }
    }
    expect(started.size).toBeGreaterThan(0);
    expect(finished).toEqual(started);
    expect(original.usage.calls).toBe(started.size);
    expect(original.usage.creditsEstimated).toBe(estimated);
    expect(original.usage.creditsReported).toBe(allReported ? billed : null);
    for (const fact of original.evidence) expect(finished.has(fact.callId)).toBe(true);
    const fetchSpy = vi.spyOn(globalThis, "fetch").mockRejectedValue(new Error("Unexpected network call"));
    try {
      const replay = await replayRecorded("offline-test", rec, () => {}, 0);
      expect(fetchSpy).not.toHaveBeenCalled();
      expect(replay.provenance).toBe("recorded");
      expect(replay.mode).toBe("replay");
      expect(replay.usage).toEqual(original.usage);
      expect(replay.review).toBeUndefined();
    } finally {
      fetchSpy.mockRestore();
    }
  });
}
