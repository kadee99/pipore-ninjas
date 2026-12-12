import { z } from "zod";
import {
  CaseInput,
  ProgressEvent,
  type CaseStatus,
  type SafeError,
  type CaseResult,
} from "../shared/contract";
import { demoId, example } from "./example";
import { maxCredits, investigate } from "./investigate";
import { findRecorded, replayRecorded } from "./replays";

type Row = {
  owner: string;
  key: string;
  input: CaseInput;
  value: CaseStatus;
  expires: number;
  events: ProgressEvent[];
  busy: boolean;
  failedKeys: Set<string>;
  actions: Map<string, { body: string; result: CaseResult }>;
};
const globalState = globalThis as typeof globalThis & {
  matchKaro?: { cases: Map<string, Row>; spent: number };
};
const db = (globalState.matchKaro ??= {
  cases: new Map<string, Row>(),
  spent: 0,
});
const ttl = 3600000;
const cookies = (req: Request) =>
  req.headers.get("cookie")?.match(/(?:^|;\s*)mk=([\w-]+)/)?.[1];
const keyOf = (req: Request) => req.headers.get("idempotency-key") || "";
function headers(req: Request, sid?: string) {
  const h = new Headers({ "Cache-Control": "private, no-store" });
  if (sid && !cookies(req))
    h.set(
      "Set-Cookie",
      "mk=" +
        sid +
        "; HttpOnly; SameSite=Strict; Path=/; Max-Age=3600" +
        (req.url.startsWith("https:") ? "; Secure" : ""),
    );
  return h;
}
function fail(code: SafeError["code"], message: string, status = 400) {
  return Response.json(
    { code, message, retryable: false },
    { status, headers: { "Cache-Control": "no-store" } },
  );
}
// Next.js may report req.url as "localhost" even when the browser used 127.0.0.1, so compare
// the browser's own Host (and Origin, if sent) against loopback names instead of req.url.
const loopback = (h: string | null) => {
  if (!h) return false;
  try {
    return ["localhost", "127.0.0.1", "[::1]"].includes(new URL("http://" + h).hostname);
  } catch {
    return false;
  }
};
function sameLoopbackOrigin(origin: string, host: string) {
  try {
    const o = new URL(origin);
    return loopback(o.host) && o.host === host;
  } catch {
    return false;
  }
}
function configured(req: Request) {
  const u = new URL(req.url);
  const host = req.headers.get("host") || u.host;
  const origin = req.headers.get("origin");
  return (
    loopback(u.host) &&
    loopback(host) &&
    (!origin || sameLoopbackOrigin(origin, host)) &&
    !process.env.VERCEL &&
    process.env.MATCHKARO_LIVE === "1" &&
    !!process.env.OLOSTEP_API_KEY?.trim()
  );
}
// Local admission only. This is a per-process estimate, never the provider balance.
function availability(req: Request) {
  const limit = Number(process.env.MATCHKARO_CREDIT_LIMIT ?? 500);
  if (!configured(req) || !Number.isSafeInteger(limit) || limit < 0) {
    return {
      liveEnabled: false, maxCredits, code: "live_disabled" as const,
      reason: "Live checks require an enabled local server, key and valid credit limit.",
    };
  }
  const remainingEstimated = Math.max(0, limit - db.spent);
  if (remainingEstimated < maxCredits) {
    return {
      liveEnabled: false, maxCredits, remainingEstimated, code: "quota_exhausted" as const,
      reason: "This server has insufficient local budget for another check. No new Olostep calls were made.",
    };
  }
  return { liveEnabled: true, maxCredits, remainingEstimated } as const;
}

function refusal(req: Request) {
  if (!cookies(req)) return disabled();
  const status = availability(req);
  if (status.liveEnabled) return null;
  return fail(status.code, status.reason, 403);
}

export function estimate(req: Request) {
  return Response.json(availability(req), {
    headers: headers(req, cookies(req) || crypto.randomUUID()),
  });
}
function cleanup() {
  for (const [id, row] of db.cases)
    if (row.expires < Date.now() && !row.busy) db.cases.delete(id);
}
function find(req: Request, id?: string) {
  cleanup();
  const row = id
    ? db.cases.get(id)
    : [...db.cases.values()].find(
        (r) => r.key === keyOf(req) && r.owner === cookies(req),
      );
  return row && row.owner === cookies(req) ? row : undefined;
}
export function lookup(req: Request, id?: string) {
  const row = find(req, id);
  return row
    ? Response.json(row.value, { headers: headers(req) })
    : fail("not_found", "Check unavailable or expired.", 404);
}
async function run(
  id: string,
  input: CaseInput,
  emit: (e: Record<string, unknown>) => void,
) {
  if (input.mode === "replay") {
    const rec = findRecorded(input.replayId);
    return rec ? replayRecorded(id, rec, emit) : example(id);
  }
  db.spent += maxCredits;
  let accounted = 0;
  try {
    return await investigate(id, input, emit, (n) => {
      accounted += n;
    });
  } finally {
    db.spent -= maxCredits - accounted;
  }
}
const invalid = () =>
  fail("invalid_request", "Provide a UUID key and valid input.");
const disabled = () =>
  fail("live_disabled", "Fetch a local estimate and check live settings.", 403);
const duplicate = () =>
  fail(
    "duplicate_request",
    "Use the original check or retrieve its status.",
    409,
  );
const wire = (e: ProgressEvent) => "data: " + JSON.stringify(e) + "\n\n";
export async function submit(req: Request) {
  const key = keyOf(req),
    parsed = CaseInput.safeParse(await req.json().catch(() => null));
  if (!parsed.success || !z.uuid().safeParse(key).success) return invalid();
  const input = parsed.data;
  const owner = cookies(req) || crypto.randomUUID();
  const h = headers(req, owner);
  h.set("Content-Type", "text/event-stream");
  h.set("Cache-Control", "no-cache, no-transform");
  h.set("X-Accel-Buffering", "no");
  const existing = find(req);
  if (existing) {
    if (JSON.stringify(existing.input) !== JSON.stringify(input))
      return duplicate();
    return new Response(existing.events.map(wire).join(""), { headers: h });
  }
  if (input.mode === "live") {
    const rejected = refusal(req);
    if (rejected) return rejected;
  }
  if (input.mode === "replay" && input.replayId !== demoId && !findRecorded(input.replayId))
    return fail("not_found", "Unknown example.", 404);
  if (db.cases.size >= 500)
    return fail("rate_limited", "Local session capacity reached.", 429);
  const meta = {
    caseId: crypto.randomUUID(),
    mode: input.mode,
    provenance:
      input.mode === "live"
        ? null
        : findRecorded(input.replayId)
          ? ("recorded" as const)
          : ("illustrative" as const),
  };
  const row: Row = {
    owner,
    key,
    input,
    events: [],
    value: { ...meta, status: "running" },
    expires: Date.now() + ttl,
    busy: true,
    failedKeys: new Set(),
    actions: new Map(),
  };
  db.cases.set(meta.caseId, row);
  const stream = new ReadableStream({
    start(controller) {
      function emit(data: Record<string, unknown>) {
        const event = ProgressEvent.parse({
          ...meta,
          ...data,
          seq: row.events.length,
        });
        row.events.push(event);
        try {
          controller.enqueue(new TextEncoder().encode(wire(event)));
        } catch {
          /* client will poll */
        }
      }
      emit({
        type: "accepted",
        estimate: { maxCredits: input.mode === "live" ? maxCredits : 0 },
      });
      void run(meta.caseId, input, emit)
        .then((result) => {
          row.value = { ...meta, status: "complete", result };
          emit({ type: "result", result });
        })
        .catch(() => {
          const error: SafeError = {
            code: "blocked_source",
            message:
              "Could not verify both TCL TV pages. Check the source links and provider status.",
            retryable: false,
          };
          row.value = { ...meta, status: "failed", error };
          emit({ type: "error", error });
        })
        .finally(() => {
          row.busy = false;
          try {
            controller.close();
          } catch {
            /* disconnected */
          }
        });
    },
  });
  return new Response(stream, { headers: h });
}
const base = z.strictObject({
  pathId: z.string(),
  resultVersion: z.int().positive(),
});
export async function change(
  req: Request,
  id: string,
  kind: "review" | "recheck",
) {
  const key = keyOf(req),
    raw = await req.json().catch(() => null);
  const parsed = (
    kind === "review"
      ? base.extend({ action: z.enum(["approve", "hold"]) })
      : base
  ).safeParse(raw);
  if (!parsed.success || !z.uuid().safeParse(key).success) return invalid();
  const row = find(req, id);
  if (!row) return fail("not_found", "Case unavailable.", 404);
  const body = kind + JSON.stringify(parsed.data),
    previous = row.actions.get(key);
  if (previous)
    return previous.body === body
      ? Response.json(previous.result, { headers: headers(req) })
      : duplicate();
  if (row.busy || key === row.key || row.failedKeys.has(key)) return duplicate();
  if (
    row.value.status !== "complete" ||
    row.value.result.resultVersion !== parsed.data.resultVersion
  )
    return fail("stale_result", "Refresh this case.", 409);
  const result = row.value.result,
    path = result.paths.find((x) => x.id === parsed.data.pathId);
  if (!path) return invalid();
  let next: CaseResult;
  if (kind === "review") {
    if (raw.action !== "hold")
      return fail(
        "ineligible",
        "Only a hold is available until all policy checks are verified.",
        409,
      );
    next = {
      ...result,
      resultVersion: result.resultVersion + 1,
      review: {
        action: "hold",
        at: new Date().toISOString(),
        resultVersion: result.resultVersion,
        pathId: path.id,
      },
    };
  } else {
    if (row.input.mode !== "live") return disabled();
    const rejected = refusal(req);
    if (rejected) return rejected;
    row.busy = true;
    try {
      next = {
        ...(await run(id, row.input, () => {})),
        resultVersion: result.resultVersion + 1,
      };
    } catch {
      row.failedKeys.add(key);
      return fail(
        "upstream_error",
        "Recheck unavailable. Previous evidence retained.",
        502,
      );
    } finally {
      row.busy = false;
    }
  }
  row.value = { ...row.value, result: next };
  row.actions.set(key, { body, result: next });
  return Response.json(next, { headers: headers(req) });
}
