"use client";
import { useMemo, useState } from "react";
import type { CaseResult, ProgressEvent as EventSchema, Stage } from "@/shared/contract";
import { pkt, seconds, stages, toolText } from "./format";
import type { Mode, Phase } from "./desk";

type ToolEvent = Extract<EventSchema, { type: "tool" }>;
type Props = {
  events: EventSchema[];
  result: CaseResult | null;
  phase: Phase;
  mode: Mode;
  provenance: "illustrative" | "recorded" | null;
  capturedAt: string | null;
  onEvidence: (ids: string[]) => void;
};

export function Trace({ events, result, phase, mode, provenance, capturedAt, onEvidence }: Props) {
  const [open, setOpen] = useState(false);

  // One row per Olostep call, updated in place as its state changes.
  const calls = useMemo(() => {
    const byId = new Map<string, ToolEvent>();
    for (const e of events) if (e.type === "tool") byId.set(e.callId, e);
    return [...byId.values()];
  }, [events]);

  const stageState = useMemo(() => {
    const s = new Map<Stage, "started" | "done" | "failed">();
    for (const e of events) if (e.type === "stage") s.set(e.stage, e.state);
    return s;
  }, [events]);

  const evidenceByCall = useMemo(() => {
    const m = new Map<string, string[]>();
    for (const ev of result?.evidence ?? []) m.set(ev.callId, [...(m.get(ev.callId) ?? []), ev.id]);
    return m;
  }, [result]);

  const illustrative = mode === "replay" && (provenance ?? "illustrative") === "illustrative";
  const recorded = mode === "replay" && provenance === "recorded";
  const running = phase === "running" || phase === "recovering";
  const count = result?.usage.calls ?? calls.length;
  const estimated = calls.reduce((n, c) => n + c.creditsEstimated, 0);
  const reportedAll = calls.length > 0 && calls.every((c) => c.creditsReported !== undefined);
  const reported = calls.reduce((n, c) => n + (c.creditsReported ?? 0), 0);
  const accepted = events.find((e): e is Extract<EventSchema, { type: "accepted" }> => e.type === "accepted");
  const max = accepted?.estimate.maxCredits ?? 0;
  const billedFinal = result?.usage.creditsReported ?? null;
  const used = result ? (billedFinal ?? result.usage.creditsEstimated) : reportedAll ? reported : estimated;
  const usedIsBilled = result ? billedFinal !== null : reportedAll;

  return (
    <aside className="trace" aria-labelledby="trace-title" data-open={open || running || undefined}>
      <button type="button" className="trace-toggle" aria-expanded={open || running} onClick={() => setOpen((v) => !v)}>
        <span id="trace-title">Agent trace</span>
        <span className="trace-count">
          {illustrative
            ? "example, no calls"
            : `${recorded ? "recorded, " : ""}${count === 1 ? "1 Olostep call" : `${count} Olostep calls`}`}
        </span>
      </button>

      <div className="trace-body">
        {illustrative ? (
          <Outline />
        ) : (
          <>
            {recorded && (
              <p className="trace-empty">
                These calls happened in a real live check{capturedAt ? ` on ${pkt(capturedAt)}` : ""}. Replaying them makes no new
                Olostep calls and uses no credits.
              </p>
            )}
            {(!result || events.length > 0) && <ol className="stages" aria-label="Investigation stages">
              {stages.map((s) => (
                <li key={s.id} data-state={stageState.get(s.id) ?? "pending"}>
                  <span>{s.label}</span>
                  <span className="sr-only">{stageWord(stageState.get(s.id))}</span>
                </li>
              ))}
            </ol>}

            {max > 0 && (
              <div className="meter">
                <div
                  className="meter-bar"
                  role="meter"
                  aria-label="Olostep credits for this check"
                  aria-valuemin={0}
                  aria-valuemax={max}
                  aria-valuenow={used}
                >
                  <span style={{ width: `${Math.min(100, (used / max) * 100)}%` }} />
                </div>
                <p>
                  <b>{used}</b> of {max} credits {usedIsBilled ? (recorded ? "billed in the original run" : "billed") : "estimated so far"}
                </p>
              </div>
            )}

            {calls.length === 0 ? (
              <p className="trace-empty">
                {running ? "Waiting for the first Olostep call…" : result ? "Latest check totals only. Open evidence for source details." : "Every source the agent reads will appear here as it happens."}
              </p>
            ) : (
              <ul className="calls" aria-live="polite">
                {calls.map((c) => {
                  const ids = evidenceByCall.get(c.callId) ?? [];
                  return (
                    <li key={c.callId} data-state={c.state}>
                      <span className="call-glyph" aria-hidden />
                      <div>
                        <p className="call-what">
                          {toolText[c.tool]} <span className="call-domain">{c.domain}</span>
                        </p>
                        <p className="call-meta">{callLine(c)}</p>
                        {ids.length > 0 && (
                          <button type="button" className="link" onClick={() => onEvidence(ids)}>
                            {ids.length === 1 ? "1 fact from this call" : `${ids.length} facts from this call`}
                          </button>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}

            {(calls.length > 0 || result) && (
              <dl className="usage">
                <div>
                  <dt>{recorded ? "Calls in the original run" : "Olostep calls"}</dt>
                  <dd>{result?.usage.calls ?? calls.length}</dd>
                </div>
                {result && (
                  <div>
                    <dt>{recorded ? "Original run time" : "Time"}</dt>
                    <dd>{seconds(result.usage.elapsedMs)}</dd>
                  </div>
                )}
                <div>
                  <dt>{recorded ? "Billed then" : "Credits billed"}</dt>
                  <dd>
                    {result
                      ? result.usage.creditsReported ?? "Not reported"
                      : reportedAll
                        ? reported
                        : "Pending"}
                  </dd>
                </div>
                <div>
                  <dt>{recorded ? "Estimated then" : "Estimated"}</dt>
                  <dd>{result?.usage.creditsEstimated ?? estimated}</dd>
                </div>
                {recorded && (
                  <div className="usage-now">
                    <dt>This replay</dt>
                    <dd>0 credits</dd>
                  </div>
                )}
              </dl>
            )}
          </>
        )}
      </div>
    </aside>
  );
}

function Outline() {
  return (
    <div className="plan">
      <p className="trace-empty">
        This example has no agent run, so nothing is shown as completed. On a live check, each Olostep call appears here as
        it happens, with its source, time and credits.
      </p>
      <p className="plan-title">What a live check does</p>
      <ol>
        <li>Reads both product pages with Olostep Scrape.</li>
        <li>Compares the exact model codes.</li>
        <li>If they differ, searches other retailers for our model and scans our catalogue for theirs.</li>
        <li>Reads only the shortlisted listings.</li>
        <li>Checks each option against the store&apos;s price-match policy.</li>
      </ol>
    </div>
  );
}

const credits = (n: number) => (n === 1 ? "1 credit" : `${n} credits`);
const generic = new Set(["Request sent", "Response received"]);
function callLine(c: ToolEvent) {
  const note = c.summary && !generic.has(c.summary) ? ` ${c.summary}.` : "";
  if (c.state === "started") return `Running, up to ${credits(c.creditsEstimated)}.${note}`;
  if (c.state === "skipped") return `Skipped, nothing billed.${note}`;
  const billed = c.creditsReported !== undefined ? `${credits(c.creditsReported)} billed` : `up to ${credits(c.creditsEstimated)}, billing not reported`;
  return `${c.state === "ok" ? "Done" : "Failed"} in ${seconds(c.elapsedMs)}, ${billed}.${note}`;
}
const stageWord = (s?: string) => (s === "done" ? "done" : s === "failed" ? "failed" : s === "started" ? "in progress" : "not started");
