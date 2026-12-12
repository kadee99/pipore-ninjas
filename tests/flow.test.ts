import { afterEach, test, expect, vi } from "vitest";
import { submit, estimate, change, lookup } from "../server/http";
import { ProgressEvent } from "../shared/contract";
import { urls } from "../server/example";
import { policy } from "../server/decision";
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});
const local = "http://127.0.0.1:3000";
const body = { mode: "live", storeUrl: urls[0], competitorUrl: urls[1] };
function request(
  cookie = "",
  data: unknown = body,
  key: string = crypto.randomUUID(),
) {
  return new Request(local + "/api/cases", {
    method: "POST",
    headers: { cookie, "Idempotency-Key": key },
    body: JSON.stringify(data),
  });
}
function setup() {
  vi.stubEnv("OLOSTEP_API_KEY", "mock");
  vi.stubEnv("MATCHKARO_LIVE", "1");
  vi.stubEnv("MATCHKARO_CREDIT_LIMIT", "500");
  vi.stubEnv("VERCEL", "");
  const r = estimate(new Request(local + "/api/estimate"));
  return r.headers.get("set-cookie")!.split(";")[0];
}
const records = async (r: Response) =>
  (await r.text())
    .trim()
    .split("\n\n")
    .map((line) => ProgressEvent.parse(JSON.parse(line.slice(6))));
test("bounded recovery, scoped lookup, holds, idempotency, stale review and full recheck", async () => {
  const cookie = setup(),
    key = crypto.randomUUID();
  const api = vi.fn(async (endpoint: string, init: RequestInit) => {
    const { url_to_scrape: url } = JSON.parse(String(init.body));
    if (endpoint.endsWith("maps")) return Response.json({ urls: [urls[2]] });
    if (endpoint.endsWith("searches"))
      return Response.json({
        result: {
          links: [{ url: urls[3] }, { url: "https://example.com/55P7L" }],
        },
      });
    if (endpoint.endsWith("answers"))
      return Response.json({
        result: { json_content: JSON.stringify({ product_url: urls[3] }) },
      });
    const i = urls.indexOf(url);
    const model = ["55P7L", "55P6L", "55P6L", "55P7L"][i];
    const price = [161500, 124500, 127500, 157000][i];
    return Response.json({
      result: {
        markdown_content:
          url === policy
            ? "authorized retailer"
            : "# TCL " + model + " TV\nRs." + price,
        json_content: JSON.stringify({ model, price }),
      },
    });
  });
  vi.stubGlobal("fetch", api);
  const response = await submit(request(cookie, body, key));
  const events = await records(response);
  expect(events.map((x) => x.seq)).toEqual(events.map((_, i) => i));
  const last = events.at(-1)!;
  if (last.type !== "result") throw Error("missing result");
  expect(last.result.paths.map((x) => x.gapPkr)).toEqual([4500, 3000]);
  expect(last.result.usage).toMatchObject({
    creditsEstimated: 77,
    calls: 8,
    creditsReported: null,
  });
  const id = last.caseId;
  expect(lookup(request(), id).status).toBe(404);
  expect((await lookup(request(cookie, body, key)).json()).status).toBe(
    "complete",
  );
  expect(await records(await submit(request(cookie, body, key)))).toEqual(
    events,
  );
  expect(api).toHaveBeenCalledTimes(8);
  const info = { resultVersion: 1, pathId: "keep_model" };
  expect(
    (
      await change(
        request(cookie, { ...info, action: "approve" }),
        id,
        "review",
      )
    ).status,
  ).toBe(409);
  const hold = () =>
    change(request(cookie, { ...info, action: "hold" }), id, "review");
  expect((await (await hold()).json()).resultVersion).toBe(2);
  expect((await hold()).status).toBe(409);
  const next = await (
    await change(request(cookie, { ...info, resultVersion: 2 }), id, "recheck")
  ).json();
  expect(next.resultVersion).toBe(3);
  expect(next.review).toBeUndefined();
});
test("disconnected clients can retrieve terminal failure, never retry or leak provider error", async () => {
  const cookie = setup(),
    key = crypto.randomUUID();
  const api = vi.fn(async () => {
    throw Error("private diagnostic");
  });
  vi.stubGlobal("fetch", api);
  const response = await submit(request(cookie, body, key));
  await response.body!.cancel();
  await vi.waitFor(async () =>
    expect((await lookup(request(cookie, body, key)).json()).status).toBe(
      "failed",
    ),
  );
  expect(await (await submit(request(cookie, body, key))).text()).not.toContain(
    "private diagnostic",
  );
  expect(api).toHaveBeenCalledTimes(3);
});
test("hosted, cross-origin and insufficient budget are disabled", async () => {
  const cookie = setup();
  expect(
    (await estimate(new Request("https://example.org")).json()).liveEnabled,
  ).toBe(false);
  const req = request(cookie);
  req.headers.set("Origin", "https://example.org");
  expect((await submit(req)).status).toBe(403);
  vi.stubEnv("MATCHKARO_CREDIT_LIMIT", "1");
  expect((await submit(request(cookie))).status).toBe(403);
});

test("live is enabled for 127.0.0.1 and localhost, never for a foreign host", () => {
  vi.stubEnv("OLOSTEP_API_KEY", "mock");
  vi.stubEnv("MATCHKARO_LIVE", "1");
  vi.stubEnv("MATCHKARO_CREDIT_LIMIT", "500");
  vi.stubEnv("VERCEL", "");
  const live = async (url: string, headers: Record<string, string>) =>
    (await estimate(new Request(url, { headers })).json()).liveEnabled;
  // Next.js can report req.url as localhost while the browser used 127.0.0.1.
  return Promise.all([
    expect(live("http://localhost:3000/api/estimate", { host: "127.0.0.1:3000" })).resolves.toBe(true),
    expect(live("http://localhost:3000/api/estimate", { host: "localhost:3000" })).resolves.toBe(true),
    expect(live("http://localhost:3000/api/estimate", { host: "evil.example:3000" })).resolves.toBe(false),
    expect(live("http://localhost:3000/api/estimate", { host: "127.0.0.1:3000", origin: "https://evil.example" })).resolves.toBe(false),
    expect(live("http://localhost:3000/api/estimate", { host: "127.0.0.1:3000", origin: "null" })).resolves.toBe(false),
  ]);
});
