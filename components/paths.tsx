"use client";
import { useState } from "react";
import type { CaseResult, RecoveryPath, PolicyCheck } from "@/shared/contract";
import { pkr, pkt } from "./format";
import { SourceButton } from "./evidence";
import { managerSummary } from "./summary";

type Props = {
  result: CaseResult;
  busyAction: string | null;
  actionError: string | null;
  maxCredits: number | null;
  /** Set when the server's estimate says live checks are unavailable right now. */
  liveOff?: string | null;
  /** True when the check did not finish: evidence stays visible, actions are off. */
  readOnly?: boolean;
  onHold: (pathId: string) => void;
  onRecheck: () => void;
  onEvidence: (ids: string[]) => void;
};

export function Paths({ result, busyAction, actionError, maxCredits, liveOff = null, readOnly = false, onHold, onRecheck, onEvidence }: Props) {
  const live = result.mode === "live";
  return (
    <section className="paths" aria-labelledby="paths-title">
      <div className="section-head" data-reveal="">
        <h2 id="paths-title" tabIndex={-1}>{result.paths.length > 1 ? "Two honest ways to keep the sale" : "How to keep the sale"}</h2>
        <p>
          Each option compares the same TV at two sellers. No discount is approved here. A manager decides once the open
          checks are verified.
        </p>
      </div>

      <div className="path-list">
        {result.paths.map((path) => (
          <PathView key={path.id} path={path} result={result} busy={readOnly ? "readonly" : busyAction} onHold={onHold} onEvidence={onEvidence} />
        ))}
      </div>

      {actionError && (
        <p className="action-error" role="alert">
          {actionError}
        </p>
      )}

      <div className="case-actions">
        <CopySummary result={result} />
      </div>

      <Recheck live={live && !readOnly} liveOff={liveOff} busy={busyAction === "recheck"} disabled={!!busyAction} maxCredits={maxCredits} onRecheck={onRecheck} />
    </section>
  );
}

function PathView({
  path,
  result,
  busy,
  onHold,
  onEvidence,
}: {
  path: RecoveryPath;
  result: CaseResult;
  busy: string | null;
  onHold: (id: string) => void;
  onEvidence: (ids: string[]) => void;
}) {
  const store = result.offers.find((o) => o.id === path.storeOfferId);
  const comp = path.competitorOfferId ? result.offers.find((o) => o.id === path.competitorOfferId) : undefined;
  const model = store?.modelNormalized.value ?? "this model";
  const held = result.review?.pathId === path.id && result.review.action === "hold" ? result.review : null;
  const open = path.policyChecks.filter((c) => c.status === "unknown").length;
  const failed = path.policyChecks.filter((c) => c.status === "fail");

  const title =
    path.kind === "keep_model" ? (
      <>
        Keep the <span className="chip chip-lg">{model}</span>
      </>
    ) : (
      <>
        Switch to our <span className="chip chip-lg">{model}</span>
      </>
    );
  const sub =
    path.kind === "keep_model"
      ? comp
        ? `${comp.seller} lists the same ${model}. Check whether their price qualifies for a match.`
        : `No other seller with the same ${model} was verified yet.`
      : `The customer's budget points to the ${model}. We sell it too, at our own price.`;

  return (
    <article className="path" data-kind={path.kind} data-decision={path.decision} aria-labelledby={path.id + "-t"} data-reveal="">
      <h3 id={path.id + "-t"}>{title}</h3>
      <p className="path-sub">{sub}</p>

      <dl className="ledger">
        <div>
          <dt>Our price</dt>
          <dd>{store?.pricePkr.value != null ? pkr(store.pricePkr.value) : "Not verified"}</dd>
        </div>
        <div>
          <dt>{comp ? comp.seller : "Other seller"}</dt>
          <dd>{comp?.pricePkr.value != null ? pkr(comp.pricePkr.value) : "Not verified"}</dd>
        </div>
        <div className="ledger-gap">
          <dt>Observed difference</dt>
          <dd>{path.gapPkr !== null ? pkr(path.gapPkr) : "Unknown"}</dd>
        </div>
      </dl>

      <div className="adjust" data-state={path.adjustmentPkr !== null ? "possible" : "none"}>
        {path.decision === "ineligible" ? (
          <p>
            <b>Not eligible for a price match.</b> {failed.map((c) => c.label).join(". ")}.
          </p>
        ) : path.adjustmentPkr !== null ? (
          <p>
            <b>Possible adjustment {pkr(path.adjustmentPkr)}.</b> Needs a manager&apos;s approval.
          </p>
        ) : (
          <p>
            <b>No adjustment approved.</b> {open > 0 ? `${open} ${open === 1 ? "check is" : "checks are"} still open.` : "Waiting for a manager."}
          </p>
        )}
      </div>

      <ul className="checks" aria-label="Policy checks">
        {path.policyChecks.map((c) => (
          <Check key={c.id} check={c} onEvidence={onEvidence} />
        ))}
      </ul>

      <div className="path-actions">
        {held ? (
          <p className="held" role="status">
            Held for manager review at {pkt(held.at)}.
          </p>
        ) : (
          <button type="button" className="secondary" disabled={!!busy} onClick={() => onHold(path.id)}>
            {busy === "hold:" + path.id ? "Holding…" : "Hold for manager"}
          </button>
        )}
        <button type="button" className="secondary" disabled aria-describedby={path.id + "-approve"}>
          Approve offer
        </button>
        <p className="approve-note" id={path.id + "-approve"}>
          Approval stays off until every check is verified.
        </p>
      </div>
    </article>
  );
}

const statusWord: Record<PolicyCheck["status"], string> = { pass: "Verified", fail: "Failed", unknown: "Not verified yet" };

function Check({ check, onEvidence }: { check: PolicyCheck; onEvidence: (ids: string[]) => void }) {
  return (
    <li className="check-item" data-status={check.status}>
      <span className="glyph" aria-hidden>
        {check.status === "pass" ? "✓" : check.status === "fail" ? "✕" : "?"}
      </span>
      <div className="check-body">
        <p>
          <span className="check-label">{check.label}</span>
          <span className="check-status">{statusWord[check.status]}</span>
          <SourceButton ids={check.evidenceIds} onOpen={onEvidence} what={check.label.toLowerCase()} />
        </p>
        {check.clauseExcerpt && <q className="clause">{check.clauseExcerpt}</q>}
      </div>
    </li>
  );
}

function Recheck({
  live,
  liveOff,
  busy,
  disabled,
  maxCredits,
  onRecheck,
}: {
  live: boolean;
  liveOff: string | null;
  busy: boolean;
  disabled: boolean;
  maxCredits: number | null;
  onRecheck: () => void;
}) {
  const [confirming, setConfirming] = useState(false);
  if (!live || liveOff)
    return (
      <div className="recheck">
        <button type="button" className="secondary" disabled>
          Recheck all sources
        </button>
        <p className="hint">{live && liveOff ? liveOff : "Rechecks read every page again with Olostep, so they only run on live checks."}</p>
      </div>
    );
  return (
    <div className="recheck" data-confirming={confirming || undefined}>
      {!confirming ? (
        <button type="button" className="secondary" disabled={disabled} onClick={() => setConfirming(true)}>
          {busy ? "Rechecking…" : "Recheck all sources"}
        </button>
      ) : (
        <div className="confirm" role="group" aria-label="Confirm recheck">
          <p>
            This reads every page again and can use up to <b>{maxCredits ?? "the estimated"} Olostep credits</b>. Any
            earlier hold is cleared.
          </p>
          <button
            type="button"
            className="primary"
            onClick={() => {
              setConfirming(false);
              onRecheck();
            }}
          >
            Recheck now
          </button>
          <button type="button" className="ghost" onClick={() => setConfirming(false)}>
            Cancel
          </button>
        </div>
      )}
    </div>
  );
}

function CopySummary({ result }: { result: CaseResult }) {
  const [state, setState] = useState<"idle" | "copied" | "failed">("idle");
  return (
    <div className="copy-summary">
      <button
        type="button"
        className="secondary"
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(managerSummary(result));
            setState("copied");
          } catch {
            setState("failed");
          }
          setTimeout(() => setState("idle"), 2400);
        }}
      >
        {state === "copied" ? "Summary copied" : "Copy summary for manager"}
      </button>
      <p className="hint" role="status">
        {state === "failed"
          ? "Copying was blocked by the browser. Select the details above instead."
          : "Internal note with prices, open checks and sources. Not for the customer."}
      </p>
    </div>
  );
}
