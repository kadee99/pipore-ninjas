"use client";
import type { SafeError } from "@/shared/contract";
import type { Phase } from "./desk";

const hints: Partial<Record<SafeError["code"], string>> = {
  live_disabled: "Live checks need the team's local server with Olostep enabled. The example still works.",
  unsupported_domain: "Ask the customer for a product link from a supported retailer.",
  invalid_url: "Check that both links open a single product page.",
  blocked_source: "One of the pages could not be read. Open the links yourself, or ask for a different listing.",
  quota_exhausted: "The credit budget for live checks is used up. Use the example, or ask Karem to review the budget.",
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
        <p className="notice-head">{error.message}</p>
        {hints[error.code] && <p>{hints[error.code]}</p>}
        {error.partial && <p>Facts verified before the problem are shown below. Holds and rechecks are off for this check.</p>}
        <button type="button" className="secondary" onClick={onReset}>
          Start over
        </button>
      </div>
    );
  return null;
}
