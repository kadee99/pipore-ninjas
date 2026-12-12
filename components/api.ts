"use client";
// Browser-side calls to our own Next.js routes. No provider keys, no direct Olostep calls.
import {
  ProgressEvent as EventSchema,
  SafeError as ErrorSchema,
  CaseResult as ResultSchema,
  type CaseInput,
  type CaseResult,
  type CaseStatus,
  type SafeError,
} from "@/shared/contract";
import { createSseParser } from "./stream";

export type Estimate = {
  liveEnabled: boolean;
  maxCredits: number;
  /** Why live is off: configuration/session, or not enough local budget for another check. */
  code?: "live_disabled" | "quota_exhausted";
  reason?: string;
  /** Local headroom on this server process, never the Olostep account balance. */
  remainingEstimated?: number;
};
export type Replay = {
  id: string;
  title: string;
  capturedAt: string | null;
  provenance: "illustrative" | "recorded";
};

const json = { "Content-Type": "application/json" };

export async function fetchEstimate(): Promise<Estimate | null> {
  try {
    const res = await fetch("/api/estimate?mode=live", { cache: "no-store" });
    if (!res.ok) return null;
    const data = (await res.json()) as Estimate;
    return typeof data.liveEnabled === "boolean" && Number.isInteger(data.maxCredits) ? data : null;
  } catch {
    return null;
  }
}

export async function fetchReplays(): Promise<Replay[]> {
  try {
    const res = await fetch("/api/replays", { cache: "no-store" });
    if (!res.ok) return [];
    const data = await res.json();
    return Array.isArray(data) ? (data as Replay[]) : [];
  } catch {
    return [];
  }
}

function readError(data: unknown, fallback: SafeError): SafeError {
  const parsed = ErrorSchema.safeParse(data);
  return parsed.success ? parsed.data : fallback;
}

export type RunOutcome =
  | { kind: "result"; caseId: string; result: CaseResult }
  | { kind: "error"; caseId: string | null; error: SafeError }
  | { kind: "rejected"; error: SafeError }
  // The stream ended (or broke) before a terminal record. Never re-POST; poll instead.
  | { kind: "interrupted"; caseId: string | null };

/**
 * Starts a case and follows its event stream. Events from other cases or
 * out-of-order sequence numbers are ignored.
 */
export async function runCase(
  input: CaseInput,
  key: string,
  onEvent: (event: EventSchema) => void,
  signal?: AbortSignal,
): Promise<RunOutcome> {
  let res: Response;
  try {
    res = await fetch("/api/cases", {
      method: "POST",
      headers: { ...json, "Idempotency-Key": key },
      body: JSON.stringify(input),
      signal,
    });
  } catch {
    return { kind: "interrupted", caseId: null };
  }
  if (!res.ok) {
    const data = await res.json().catch(() => null);
    return {
      kind: "rejected",
      error: readError(data, {
        code: "upstream_error",
        message: "The check could not start. Try again in a moment.",
        retryable: true,
      }),
    };
  }
  if (!res.body) return { kind: "interrupted", caseId: null };

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  const parser = createSseParser();
  let caseId: string | null = null;
  let lastSeq = -1;
  let terminal: RunOutcome | null = null;

  const handle = (raw: string) => {
    if (terminal) return;
    let event: EventSchema;
    try {
      event = EventSchema.parse(JSON.parse(raw));
    } catch {
      return; // malformed record: skip it rather than inventing state
    }
    if (caseId === null) caseId = event.caseId;
    if (event.caseId !== caseId || event.seq <= lastSeq) return;
    lastSeq = event.seq;
    onEvent(event);
    if (event.type === "result") terminal = { kind: "result", caseId, result: event.result };
    if (event.type === "error") terminal = { kind: "error", caseId, error: event.error };
  };

  try {
    while (!terminal) {
      const { done, value } = await reader.read();
      if (done) break;
      parser.push(decoder.decode(value, { stream: true })).forEach(handle);
    }
    if (!terminal) {
      parser.push(decoder.decode());
      parser.flush().forEach(handle);
    }
  } catch {
    /* connection dropped mid-stream */
  } finally {
    if (terminal) reader.cancel().catch(() => {});
  }
  return terminal ?? { kind: "interrupted", caseId };
}

export type StatusOutcome =
  | { kind: "status"; status: CaseStatus }
  | { kind: "expired" }
  | { kind: "unreachable" };

/** Same-session recovery: by case id, or by the original Idempotency-Key if no accepted event arrived. */
export async function lookupCase(by: { caseId: string } | { key: string }): Promise<StatusOutcome> {
  try {
    const res =
      "caseId" in by
        ? await fetch("/api/cases/" + encodeURIComponent(by.caseId), { cache: "no-store" })
        : await fetch("/api/cases/lookup", { cache: "no-store", headers: { "Idempotency-Key": by.key } });
    if (res.status === 404) return { kind: "expired" };
    if (!res.ok) return { kind: "unreachable" };
    return { kind: "status", status: (await res.json()) as CaseStatus };
  } catch {
    return { kind: "unreachable" };
  }
}

export type ChangeOutcome = { ok: true; result: CaseResult } | { ok: false; error: SafeError; status: number };

export async function changeCase(
  caseId: string,
  kind: "review" | "recheck",
  body: { pathId: string; resultVersion: number; action?: "hold" | "approve" },
): Promise<ChangeOutcome> {
  try {
    const res = await fetch(`/api/cases/${encodeURIComponent(caseId)}/${kind}`, {
      method: "POST",
      headers: { ...json, "Idempotency-Key": crypto.randomUUID() },
      body: JSON.stringify(body),
    });
    const data = await res.json().catch(() => null);
    if (res.ok) {
      const parsed = ResultSchema.safeParse(data);
      if (parsed.success) return { ok: true, result: parsed.data };
    }
    return {
      ok: false,
      status: res.status,
      error: readError(data, {
        code: "upstream_error",
        message: "That action did not go through. The previous evidence is unchanged.",
        retryable: false,
      }),
    };
  } catch {
    return {
      ok: false,
      status: 0,
      error: { code: "upstream_error", message: "No connection. The previous evidence is unchanged.", retryable: true },
    };
  }
}
