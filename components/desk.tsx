"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import type { CaseInput, CaseResult, SafeError, ProgressEvent as EventSchema } from "@/shared/contract";
import { changeCase, fetchEstimate, fetchReplays, lookupCase, runCase, type Estimate, type Replay } from "./api";
import { CheckForm } from "./check-form";
import { Verdict } from "./verdict";
import { Paths } from "./paths";
import { Trace } from "./trace";
import { Reply } from "./reply";
import { EvidenceDrawer } from "./evidence";
import { Notice } from "./notice";
import { pkt } from "./format";
import { announce } from "./summary";
import { Hero } from "./hero";

export type Phase = "idle" | "running" | "recovering" | "done" | "failed" | "expired";
export type Mode = CaseInput["mode"];

const POLL_MS = 2000;
const POLL_LIMIT = 75; // about 2.5 minutes, then hand control back to the salesperson

export function Desk() {
  const [estimate, setEstimate] = useState<Estimate | null | undefined>(undefined);
  const [replays, setReplays] = useState<Replay[] | undefined>(undefined);
  const [mode, setMode] = useState<Mode>("replay");
  const [phase, setPhase] = useState<Phase>("idle");
  const [runMode, setRunMode] = useState<Mode>("replay");
  const [events, setEvents] = useState<EventSchema[]>([]);
  const [result, setResult] = useState<CaseResult | null>(null);
  const [error, setError] = useState<SafeError | null>(null);
  const [caseId, setCaseId] = useState<string | null>(null);
  const [hosts, setHosts] = useState<[string | null, string | null]>([null, null]);
  const [runReplay, setRunReplay] = useState<Replay | null>(null);
  const [drawer, setDrawer] = useState<string[] | "all" | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [busyAction, setBusyAction] = useState<string | null>(null);

  const inFlight = useRef(false); // guards double taps before React re-renders
  const verdictRef = useRef<HTMLDivElement>(null);
  const pollToken = useRef(0);

  useEffect(() => {
    // The estimate call also establishes the session cookie needed for live checks.
    fetchEstimate().then(setEstimate);
    fetchReplays().then(setReplays);
    return () => {
      pollToken.current++;
    };
  }, []);

  useEffect(() => {
    if (mode === "live" && estimate && !estimate.liveEnabled) setMode("replay");
  }, [estimate, mode]);

  // Bring the display into view for the reveal once a result lands.
  const resultId = result ? result.caseId + ":" + result.resultVersion : null;
  const revealed = useRef<string | null>(null);
  useEffect(() => {
    if (!resultId || revealed.current === resultId.split(":")[0]) return;
    revealed.current = resultId.split(":")[0];
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    verdictRef.current?.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
  }, [resultId]);

  const poll = useCallback(async (by: { caseId: string } | { key: string }) => {
    const token = ++pollToken.current;
    setPhase("recovering");
    for (let i = 0; i < POLL_LIMIT; i++) {
      await new Promise((r) => setTimeout(r, POLL_MS));
      if (token !== pollToken.current) return;
      const out = await lookupCase(by);
      if (token !== pollToken.current) return;
      if (out.kind === "expired") {
        setPhase("expired");
        return;
      }
      if (out.kind === "status") {
        const s = out.status;
        setCaseId(s.caseId);
        if (s.status === "complete") {
          setResult(s.result);
          setPhase("done");
          return;
        }
        if (s.status === "failed") {
          setError(s.error);
          if (s.error.partial) setResult(s.error.partial);
          setPhase("failed");
          return;
        }
        if ("key" in by) by = { caseId: s.caseId };
      }
    }
    setError({
      code: "timeout",
      message: "The check is taking longer than expected. Its evidence is kept on the server. Start a new check only if the customer is still waiting.",
      retryable: false,
    });
    setPhase("failed");
  }, []);

  const start = useCallback(
    async (input: CaseInput) => {
      if (inFlight.current) return;
      inFlight.current = true;
      pollToken.current++;
      const key = crypto.randomUUID(); // one key per submission; a double tap reuses nothing new
      setRunMode(input.mode);
      const host = (u: string) => new URL(u).hostname.replace(/^www\./, "");
      setHosts(input.mode === "live" ? [host(input.storeUrl), host(input.competitorUrl)] : [null, null]);
      setRunReplay(input.mode === "replay" ? (replays?.find((r) => r.id === input.replayId) ?? null) : null);
      setPhase("running");
      setEvents([]);
      setResult(null);
      setError(null);
      setCaseId(null);
      setActionError(null);
      try {
        const out = await runCase(input, key, (event) => {
          setCaseId(event.caseId);
          setEvents((prev) => [...prev, event]);
        });
        if (out.kind === "result") {
          setResult(out.result);
          setPhase("done");
        } else if (out.kind === "error" || out.kind === "rejected") {
          setError(out.error);
          if (out.error.partial) setResult(out.error.partial);
          setPhase("failed");
        } else {
          // Never re-POST a paid request. Recover by case id, or by the original key.
          void poll(out.caseId ? { caseId: out.caseId } : { key });
        }
      } finally {
        inFlight.current = false;
      }
    },
    [poll, replays],
  );

  const hold = useCallback(
    async (pathId: string) => {
      if (!result || !caseId || busyAction) return;
      setBusyAction("hold:" + pathId);
      setActionError(null);
      const out = await changeCase(caseId, "review", { pathId, resultVersion: result.resultVersion, action: "hold" });
      if (out.ok) setResult(out.result);
      else setActionError(out.status === 404 ? "This session expired. Start a new check to continue." : out.error.message);
      setBusyAction(null);
    },
    [result, caseId, busyAction],
  );

  const recheck = useCallback(async () => {
    if (!result || !caseId || busyAction || result.mode !== "live") return;
    const pathId = result.paths[0]?.id;
    if (!pathId) return;
    setBusyAction("recheck");
    setActionError(null);
    const out = await changeCase(caseId, "recheck", { pathId, resultVersion: result.resultVersion });
    if (out.ok) setResult(out.result);
    else if (out.error.code === "stale_result") {
      const fresh = await lookupCase({ caseId });
      if (fresh.kind === "status" && fresh.status.status === "complete") setResult(fresh.status.result);
      setActionError("This case changed since you opened it. The latest version is shown.");
    } else setActionError(out.status === 404 ? "This session expired. Start a new check to continue." : out.error.message);
    setBusyAction(null);
  }, [result, caseId, busyAction]);

  const reset = () => {
    pollToken.current++;
    setPhase("idle");
    setEvents([]);
    setResult(null);
    setError(null);
    setCaseId(null);
    setActionError(null);
  };

  const shownMode: Mode = phase === "idle" ? mode : runMode;
  const provenance =
    result?.provenance ?? (shownMode === "replay" ? (phase === "idle" ? "illustrative" : (runReplay?.provenance ?? "illustrative")) : null);
  const capturedAt = runReplay?.capturedAt ?? null;
  const running = phase === "running" || phase === "recovering";

  return (
    <div className="shell" data-mode={shownMode}>
      <ModeBanner mode={shownMode} provenance={provenance} capturedAt={capturedAt} />
      <header className="top">
        <a className="wordmark" href="/" aria-label="MatchKaro home">
          <Mark />
          MatchKaro
        </a>
        <p className="top-note">Price-match checks for the showroom floor</p>
      </header>

      <Hero
        busy={running}
        onExample={() => {
          const id = replays?.[0]?.id;
          if (id) void start({ mode: "replay", replayId: id });
        }}
        onCheck={() => {
          const target = document.getElementById("ask");
          const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
          target?.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
          window.setTimeout(() => (document.querySelector<HTMLElement>(".check input, .check .primary"))?.focus({ preventScroll: true }), reduce ? 0 : 450);
        }}
      />

      <div className="layout">
        <main className="main" id="main">
          <section className="intro" aria-labelledby="ask">
            <h2 id="ask" className="ask">What did the customer show you?</h2>
            <p className="lede">
              Paste our listing and the customer&apos;s link. MatchKaro reads both pages with Olostep, checks whether it is
              the same TV and lays out the honest ways to keep the sale.
            </p>
            <CheckForm
              mode={mode}
              onMode={setMode}
              estimate={estimate}
              replays={replays}
              disabled={running}
              onSubmit={start}
            />
          </section>

          <div ref={verdictRef} className="verdict-anchor">
            <Notice phase={phase} error={error} onReset={reset} />
            <Verdict result={result} phase={phase} events={events} hosts={hosts} onEvidence={setDrawer} />
          </div>

          {result && result.paths.length > 0 && (
            <Paths
              result={result}
              busyAction={busyAction}
              actionError={actionError}
              maxCredits={estimate?.maxCredits ?? null}
              readOnly={phase !== "done"}
              onHold={hold}
              onRecheck={recheck}
              onEvidence={setDrawer}
            />
          )}

          {result && <Reply result={result} />}

          <p className="sr-only" role="status" aria-live="polite">
            {phase === "running" ? "Checking the two listings." : phase === "done" && result ? announce(result) : ""}
          </p>
        </main>

        <Trace
          events={events}
          result={result}
          phase={phase}
          mode={shownMode}
          provenance={provenance}
          capturedAt={capturedAt}
          onEvidence={setDrawer}
        />
      </div>

      <footer className="foot">
        <div className="foot-inner">
          <p className="foot-line">
            Check the digit before you match the price.
          </p>
          <div className="foot-meta">
            <p>
              Built by Pipore Ninjas for Olostep Agents at Work, Lahore. Product pages are read with{" "}
              <a href="https://www.olostep.com" target="_blank" rel="noopener noreferrer">Olostep</a>. An independent
              proposal built around Lahore Centre&apos;s public price-match policy, not affiliated with the store.
            </p>
            <p>
              <a href="https://github.com/kadee99/pipore-ninjas" target="_blank" rel="noopener noreferrer">
                github.com/kadee99/pipore-ninjas
              </a>
            </p>
          </div>
        </div>
      </footer>

      <EvidenceDrawer result={result} open={drawer} onClose={() => setDrawer(null)} onShowAll={() => setDrawer("all")} />
    </div>
  );
}

/** Brand mark: a single seven-segment cell showing a 7 with its middle bar marked, the digit that started this. */
function Mark() {
  return (
    <svg className="mark" viewBox="0 0 28 36" aria-hidden="true">
      <rect width="28" height="36" rx="7" />
      <g transform="translate(9 6) skewX(-7)">
        <polygon points="1,1 3,-1 9,-1 11,1 9,3 3,3" />
        <polygon points="12,2 14,4 14,10 12,12 10,10 10,4" />
        <polygon points="12,14 14,16 14,22 12,24 10,22 10,16" />
        <polygon className="mark-diff" points="1,13 3,11 9,11 11,13 9,15 3,15" />
      </g>
    </svg>
  );
}

function ModeBanner({ mode, provenance, capturedAt }: { mode: Mode; provenance: string | null; capturedAt: string | null }) {
  if (mode === "live")
    return (
      <div className="banner banner-live" role="status">
        <span className="dot" aria-hidden /> Live check. Figures come from pages read just now.
      </div>
    );
  return (
    <div className="banner banner-example" role="status">
      {provenance === "recorded"
        ? `Recorded run${capturedAt ? ` from ${pkt(capturedAt)}` : ""}, replayed. Real Olostep results, but not a live check. No new calls are made.`
        : "Example data. Saved page observations, not a live check. No Olostep calls are made."}
    </div>
  );
}
