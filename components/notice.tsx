"use client";
import type { SafeError } from "@/shared/contract";
import type { Phase } from "./desk";

// Our own headline for codes whose server message is written for developers.
const headlines: Partial<Record<SafeError["code"], string>> = {
  live_disabled: "Live check refused. No Olostep credits were used.",
  quota_exhausted: "Credit limit reached for this session. No Olostep credits were used.",
};

const hints: Partial<Record<SafeError["code"], string>> = {
  live_disabled:
    "Either live checks are off on this server, or this session's credit limit (MATCHKARO_CREDIT_LIMIT) is used up. Restart the server or raise the limit, then try again. The example still works.",
  unsupported_domain: "Ask the customer for a product link from a supported retailer.",
  invalid_url: "Check that both links open a single product page.",
  blocked_source: "One of the pages could not be read. Open the links yourself, or ask for a different listing.",
  quota_exhausted: "Restart the server or raise MATCHKARO_CREDIT_LIMIT, then try again. The example still works.",
  rate_limited: "Too many checks at once. Wait a minute before starting another.",
  timeout: "The sources were slow to respond. Verified facts so far are kept below.",
  duplicate_request: "This check is already running. Its result will appear here.",
  not_found: "This check is no longer available. Start a new one.",
};

export function Notice({ phase, error, onReset }: { phase: Phase; error: SafeError | null; onReset: () => void }) {
  if (phase === "recovering")
    return (
      <div className="notice" data-tone="wait" role="status">
        <p className="notice-head">Connection lost. Still checking this case…</p>
        <p>The check keeps running on the server. Nothing is sent again, so no extra credits are used.</p>
      </div>
    );
  if (phase === "expired")
    return (
      <div className="notice" data-tone="stop" role="alert">
        <p className="notice-head">This session expired.</p>
        <p>The earlier check can no longer be opened from this tab. Start a new check if the customer is still waiting.</p>
        <button type="button" className="secondary" onClick={onReset}>
          Start a new check
        </button>
      </div>
    );
  if (phase === "failed" && error)
    return (
      <div className="notice" data-tone="stop" role="alert">
        <p className="notice-head">{headlines[error.code] ?? error.message}</p>
        {hints[error.code] && <p>{hints[error.code]}</p>}
        {error.partial && <p>Facts verified before the problem are shown below. Holds and rechecks are off for this check.</p>}
        <button type="button" className="secondary" onClick={onReset}>
          Start over
        </button>
      </div>
    );
  return null;
}
