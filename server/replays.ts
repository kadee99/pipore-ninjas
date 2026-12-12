import { z } from "zod";
import { CaseResult, ProgressEvent } from "../shared/contract";
import { recorded as raw } from "../fixtures/replay";
import { demoId } from "./example";

/** A sanitized capture of one real live check, replayed without new provider calls. */
const Recorded = z
  .object({
    id: z.string().regex(/^[a-z0-9-]{3,60}$/),
    title: z.string().min(3).max(80),
    capturedAt: z.iso.datetime(),
    events: z.array(ProgressEvent).min(2),
  })
  .refine((r) => {
    const last = r.events.at(-1);
    return last?.type === "result" && last.mode === "live" && last.result.mode === "live";
  }, "A recorded replay must end with a live result");
export type Recorded = z.infer<typeof Recorded>;

let cache: Recorded[] | null = null;
export function recordedReplays(source: unknown[] = raw): Recorded[] {
  if (source === raw && cache) return cache;
  const out: Recorded[] = [];
  for (const entry of source) {
    const parsed = Recorded.safeParse(entry);
    if (parsed.success && parsed.data.id !== demoId && !out.some((r) => r.id === parsed.data.id)) out.push(parsed.data);
  }
  if (source === raw) cache = out;
  return out;
}

export function replayList() {
  return [
    { id: demoId, title: "TCL 55P7L vs 55P6L", capturedAt: null, provenance: "illustrative" as const },
    ...recordedReplays().map((r) => ({ id: r.id, title: r.title, capturedAt: r.capturedAt, provenance: "recorded" as const })),
  ];
}

export const findRecorded = (id: string) => recordedReplays().find((r) => r.id === id);

const strip = ({ caseId: _c, mode: _m, provenance: _p, seq: _s, ...rest }: ProgressEvent) => rest;
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/**
 * Re-emits the original stage and tool events at a steady pace, then returns the original
 * result relabelled as a recorded replay. Original usage is kept as history: replaying makes
 * no provider calls and bills nothing.
 */
export async function replayRecorded(
  caseId: string,
  rec: Recorded,
  emit: (e: Record<string, unknown>) => void,
  pace = 260,
): Promise<CaseResult> {
  let result: CaseResult | null = null;
  for (const event of rec.events) {
    if (event.type === "accepted" || event.type === "error") continue;
    if (event.type === "result") {
      result = event.result;
      continue;
    }
    if (pace > 0) await sleep(pace);
    emit(strip(event));
  }
  if (!result) throw Error("recorded replay has no result");
  const { review: _review, ...rest } = result;
  return CaseResult.parse({ ...rest, caseId, mode: "replay", provenance: "recorded", resultVersion: 1 });
}
