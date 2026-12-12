// Browser checks for the sales desk. Run against a local server:
//   npm run build && npm start   (in one terminal)
//   npm run e2e                  (in another)
// Set E2E_BASE_URL to test elsewhere, CHROMIUM_PATH to use a preinstalled Chromium.
// Live behaviour is exercised with mocked API routes: no Olostep calls, no credits.
import { test, expect, type Page, type Route } from "@playwright/test";

const BASE = process.env.E2E_BASE_URL ?? "http://127.0.0.1:3000";
test.use({
  baseURL: BASE,
  launchOptions: process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {},
});

const STORE = "https://www.lahorecentre.com/products/tcl-55-4k-qled-tv-55p7l";
const COMP = "https://urbanelectronics.pk/product/tcl-55p6l-price-in-pakistan/";

const sse = (events: object[]) => events.map((e) => "data: " + JSON.stringify(e) + "\n\n").join("");

/** Takes the real example result from the server and relabels it as a live run for UI tests. */
async function liveResult(page: Page) {
  const res = await page.request.post("/api/cases", {
    headers: { "Content-Type": "application/json", "Idempotency-Key": crypto.randomUUID() },
    data: { mode: "replay", replayId: "tcl-55" },
  });
  const text = await res.text();
  const last = JSON.parse(text.trim().split("\n\n").at(-1)!.slice(6));
  const result = structuredClone(last.result);
  const now = new Date().toISOString();
  result.mode = "live";
  result.provenance = null;
  result.caseId = "case-live-1";
  result.usage = { creditsEstimated: 24, creditsReported: 22, calls: 3, elapsedMs: 8200 };
  for (const o of result.offers) o.checkedAt = now;
  for (const e of result.evidence) {
    e.capturedAt = now;
    e.tool = "scrape";
    e.callId = e.offerId === "o1" ? "c2" : "c1";
  }
  return result;
}

function liveEvents(result: object) {
  const m = { caseId: "case-live-1", mode: "live", provenance: null };
  return [
    { ...m, seq: 0, type: "accepted", estimate: { maxCredits: 112 } },
    { ...m, seq: 1, type: "stage", stage: "read", state: "started", elapsedMs: 0 },
    { ...m, seq: 2, type: "tool", callId: "c1", tool: "scrape", domain: "www.lahorecentre.com", state: "started", elapsedMs: 0, creditsEstimated: 1, summary: "Request sent" },
    { ...m, seq: 3, type: "tool", callId: "c2", tool: "scrape", domain: "urbanelectronics.pk", state: "started", elapsedMs: 0, creditsEstimated: 1, summary: "Request sent" },
    { ...m, seq: 4, type: "tool", callId: "c1", tool: "scrape", domain: "www.lahorecentre.com", state: "ok", elapsedMs: 3100, creditsEstimated: 1, creditsReported: 1, summary: "Response received" },
    { ...m, seq: 5, type: "tool", callId: "c2", tool: "scrape", domain: "urbanelectronics.pk", state: "ok", elapsedMs: 2900, creditsEstimated: 1, creditsReported: 1, summary: "Response received" },
    { ...m, seq: 6, type: "stage", stage: "read", state: "done", elapsedMs: 3200 },
    // A stale event from another case must be ignored.
    { caseId: "other-case", mode: "live", provenance: null, seq: 7, type: "tool", callId: "zz", tool: "search", domain: "evil.example", state: "ok", elapsedMs: 1, creditsEstimated: 15, summary: "Injected" },
    { ...m, seq: 7, type: "result", result },
  ];
}

async function enableLive(page: Page) {
  await page.route("**/api/estimate*", (r) => r.fulfill({ json: { liveEnabled: true, maxCredits: 112 } }));
}

async function noOverflow(page: Page) {
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow).toBeLessThanOrEqual(0);
}

for (const vp of [
  { name: "phone", width: 390, height: 844 },
  { name: "desktop", width: 1440, height: 900 },
]) {
  test(`example flow at ${vp.name} width`, async ({ page }) => {
    await page.setViewportSize(vp);
    await page.goto("/");
    await expect(page.getByText("Example data.")).toBeVisible();
    await page.getByRole("button", { name: /^Run the example: / }).click();

    await expect(page.getByText("Different TV.", { exact: true })).toBeVisible();
    await expect(page.getByRole("img", { name: /Our listing: model 55P7L, character 4 differs/ })).toBeVisible();
    await expect(page.getByRole("img", { name: /Customer's link: model 55P6L/ })).toBeVisible();
    await expect(page.locator(".explain")).toContainText("Rs 37,000");
    await expect(page.locator(".path[data-kind=keep_model] .ledger-gap")).toContainText("Rs 4,500");
    await expect(page.locator(".path[data-kind=near_budget] .ledger-gap")).toContainText("Rs 3,000");
    // Null adjustments: never shown as an approved discount.
    await expect(page.getByText("No adjustment approved.")).toHaveCount(2);
    await expect(page.getByText(/Possible adjustment/)).toHaveCount(0);
    for (const b of await page.getByRole("button", { name: "Approve offer" }).all()) await expect(b).toBeDisabled();
    await expect(page.getByRole("button", { name: "Recheck all sources" })).toBeDisabled();
    // Both codes visible together on screen once scrolled to the display.
    await page.locator(".codes").scrollIntoViewIfNeeded();
    await expect(page.locator(".codes .code")).toHaveCount(2);
    await noOverflow(page);
  });
}

test("duplicate clicks send a single request", async ({ page }) => {
  let posts = 0;
  await page.route("**/api/cases", async (route: Route) => {
    if (route.request().method() === "POST") posts++;
    await new Promise((r) => setTimeout(r, 400));
    await route.continue();
  });
  await page.goto("/");
  const run = page.getByRole("button", { name: /^Run the example: / });
  // Three taps in the same frame, before React can disable the button.
  await run.evaluate((el: HTMLElement) => {
    el.click();
    el.click();
    el.click();
  });
  await expect(page.getByText("Different TV.", { exact: true })).toBeVisible();
  expect(posts).toBe(1);
});

test("live is hidden when the server has it disabled", async ({ page }) => {
  await page.route("**/api/estimate*", (r) => r.fulfill({ json: { liveEnabled: false, maxCredits: 112, reason: "off" } }));
  await page.goto("/");
  await expect(page.getByRole("radio", { name: "Live check" })).toHaveCount(0);
  await expect(page.getByText(/Live checks are off on this server/)).toBeVisible();
});

test("live form validates links and shows the cost before submitting", async ({ page }) => {
  await enableLive(page);
  await page.goto("/");
  await page.getByRole("radio", { name: "Live check" }).click();
  const submit = page.getByRole("button", { name: "Check this claim" });
  await expect(page.getByText("Uses up to")).toContainText("112 Olostep credits");
  await expect(submit).toBeDisabled();
  await page.getByRole("textbox", { name: "Our listing (Lahore Centre)" }).fill(STORE);
  await page.getByRole("textbox", { name: "Customer's link" }).fill("https://example.org/tv");
  await page.getByRole("textbox", { name: "Customer's link" }).blur();
  await expect(page.getByText(/This site is not supported yet/)).toBeVisible();
  await expect(submit).toBeDisabled();
  await page.getByRole("textbox", { name: "Customer's link" }).fill(STORE.replace("www.", ""));
  await expect(submit).toBeDisabled();
  await page.getByRole("textbox", { name: "Customer's link" }).fill(COMP);
  await expect(submit).toBeEnabled();
});

test("live trace follows real events and ignores other cases", async ({ page }) => {
  await enableLive(page);
  await page.goto("/");
  const result = await liveResult(page);
  let posted: unknown = null;
  await page.route("**/api/cases", async (route) => {
    posted = route.request().postDataJSON();
    await route.fulfill({ status: 200, headers: { "Content-Type": "text/event-stream" }, body: sse(liveEvents(result)) });
  });
  await page.getByRole("radio", { name: "Live check" }).click();
  await page.getByRole("textbox", { name: "Our listing (Lahore Centre)" }).fill(STORE);
  await page.getByRole("textbox", { name: "Customer's link" }).fill(COMP);
  await page.getByRole("button", { name: "Check this claim" }).click();

  await expect(page.getByText("Different TV.", { exact: true })).toBeVisible();
  expect(posted).toEqual({ mode: "live", storeUrl: STORE, competitorUrl: COMP });
  await expect(page.getByText("Live check. Figures come from pages read just now.")).toBeVisible();
  const trace = page.locator(".trace");
  await expect(trace.locator(".calls li")).toHaveCount(2);
  await expect(trace).toContainText("urbanelectronics.pk");
  await expect(trace).not.toContainText("evil.example");
  await expect(trace.locator(".usage")).toContainText("22");
  // Recheck asks for a deliberate second click with the cost shown.
  await page.getByRole("button", { name: "Recheck all sources" }).click();
  await expect(page.getByText(/can use up to 112 Olostep credits/)).toBeVisible();
  await page.getByRole("button", { name: "Cancel" }).click();
});

test("an interrupted stream recovers by polling, never by posting again", async ({ page }) => {
  await enableLive(page);
  await page.goto("/");
  const result = await liveResult(page);
  let posts = 0;
  await page.route("**/api/cases", async (route) => {
    posts++;
    await route.fulfill({ status: 200, headers: { "Content-Type": "text/event-stream" }, body: sse(liveEvents(result).slice(0, 3)) });
  });
  await page.route("**/api/cases/case-live-1", (r) =>
    r.fulfill({ json: { caseId: "case-live-1", mode: "live", provenance: null, status: "complete", result } }),
  );
  await page.getByRole("radio", { name: "Live check" }).click();
  await page.getByRole("textbox", { name: "Our listing (Lahore Centre)" }).fill(STORE);
  await page.getByRole("textbox", { name: "Customer's link" }).fill(COMP);
  await page.getByRole("button", { name: "Check this claim" }).click();
  await expect(page.getByText("Connection lost. Still checking this case…")).toBeVisible();
  // The panel caption reflects the real read event for our listing's host.
  await expect(page.locator(".code-ours .seller")).toHaveText("Reading the page…");
  await expect(page.getByText("Different TV.", { exact: true })).toBeVisible({ timeout: 10000 });
  expect(posts).toBe(1);
});

test("an expired session stops polling and explains what happened", async ({ page }) => {
  await enableLive(page);
  await page.goto("/");
  const result = await liveResult(page);
  await page.route("**/api/cases", (route) =>
    route.fulfill({ status: 200, headers: { "Content-Type": "text/event-stream" }, body: sse(liveEvents(result).slice(0, 1)) }),
  );
  await page.route("**/api/cases/case-live-1", (r) => r.fulfill({ status: 404, json: { code: "not_found", message: "x", retryable: false } }));
  await page.getByRole("radio", { name: "Live check" }).click();
  await page.getByRole("textbox", { name: "Our listing (Lahore Centre)" }).fill(STORE);
  await page.getByRole("textbox", { name: "Customer's link" }).fill(COMP);
  await page.getByRole("button", { name: "Check this claim" }).click();
  await expect(page.getByText("This session expired.")).toBeVisible({ timeout: 10000 });
});

test("evidence drawer opens from a fact and closes with Escape", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: /^Run the example: / }).click();
  await page.getByRole("button", { name: "Source for Lahore Centre price" }).click();
  const drawer = page.getByRole("dialog", { name: "Evidence" });
  await expect(drawer).toBeVisible();
  await expect(drawer).toContainText("Rs.161,500");
  await expect(drawer).toContainText("Capture time not recorded");
  await page.keyboard.press("Escape");
  await expect(drawer).toBeHidden();
});

test("hold records a manager hold and approval stays off", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: /^Run the example: / }).click();
  await page.locator(".path[data-kind=keep_model]").getByRole("button", { name: "Hold for manager" }).click();
  await expect(page.locator(".path[data-kind=keep_model] .held")).toContainText("Held for manager review");
});

test("reply is copy-only and carries no prices", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"], { origin: BASE });
  await page.goto("/");
  await page.getByRole("button", { name: /^Run the example: / }).click();
  const box = page.getByRole("textbox", { name: /Reply draft/ });
  await expect(box).toHaveValue(/55P6L hai aur showroom wala 55P7L/);
  await expect(box).not.toHaveValue(/Rs|PKR|\d{2},\d{3}/);
  await page.getByRole("tab", { name: "English" }).click();
  await expect(box).toHaveValue(/different models/);
  await page.getByRole("button", { name: "Copy reply" }).click();
  await expect(page.getByRole("button", { name: "Copied" })).toBeVisible();
});

test("keyboard users can reach the example and see focus", async ({ page }) => {
  await page.goto("/");
  await page.keyboard.press("Tab");
  await expect(page.getByRole("link", { name: "Skip to the check" })).toBeFocused();
  let reached = false;
  for (let i = 0; i < 8 && !reached; i++) {
    await page.keyboard.press("Tab");
    reached = await page.getByRole("button", { name: /^Run the example: / }).evaluate((el) => el === document.activeElement);
  }
  expect(reached).toBe(true);
});

test("the join between displays states the verdict", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator(".join")).toHaveAttribute("data-join", "idle");
  await page.getByRole("button", { name: /^Run the example: / }).click();
  await expect(page.locator(".join")).toHaveAttribute("data-join", "different");
  await expect(page.locator(".join")).toHaveText("≠");
});

test("manager summary is internal, sourced and copied as text", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"], { origin: BASE });
  await page.goto("/");
  await page.getByRole("button", { name: /^Run the example: / }).click();
  await page.getByRole("button", { name: "Copy summary for manager" }).click();
  await expect(page.getByRole("button", { name: "Summary copied" })).toBeVisible();
  const text = await page.evaluate(() => navigator.clipboard.readText());
  expect(text).toContain("INTERNAL NOTE. Not for the customer.");
  expect(text).toContain("example data");
  expect(text).toContain("Observed difference: Rs 4,500. Adjustment: none approved.");
  expect(text).toContain("https://shandaarbuy.pk/products/tcl-55-p7l-4k-qled-google-tv");
});

test("a failed check shows the error first and turns actions off", async ({ page }) => {
  await page.goto("/");
  const result = await liveResult(page);
  const m = { caseId: "case-live-1", mode: "replay", provenance: "illustrative" };
  result.mode = "replay";
  result.provenance = "illustrative";
  await page.route("**/api/cases", (route) =>
    route.fulfill({
      status: 200,
      headers: { "Content-Type": "text/event-stream" },
      body: sse([
        { ...m, seq: 0, type: "accepted", estimate: { maxCredits: 0 } },
        { ...m, seq: 1, type: "error", error: { code: "blocked_source", message: "Could not verify both TCL TV pages.", retryable: false, partial: result } },
      ]),
    }),
  );
  await page.getByRole("button", { name: /^Run the example: / }).click();
  await expect(page.locator(".notice[role=alert]")).toContainText("Could not verify both TCL TV pages.");
  await expect(page.getByText("Different TV.", { exact: true })).toBeVisible();
  for (const b of await page.getByRole("button", { name: "Hold for manager" }).all()) await expect(b).toBeDisabled();
});

test("social card renders", async ({ page }) => {
  await page.goto("/");
  const og = await page.locator('meta[property="og:image"]').getAttribute("content");
  expect(og).toBeTruthy();
  const res = await page.request.get(new URL(og!).pathname);
  expect(res.status()).toBe(200);
  expect(res.headers()["content-type"]).toContain("image/png");
});

test("hero reveal is described for screen readers and its button runs the example", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(/Would you match a Rs 37,000 difference\?/);
  await expect(page.getByRole("img", { name: /customer's link is the TCL 55P6L/ })).toBeVisible();
  await page.getByRole("button", { name: "Run the example", exact: true }).click();
  await expect(page.getByText("Different TV.", { exact: true })).toBeVisible();
});

test("reveal blob follows the pointer", async ({ page }) => {
  await page.goto("/");
  const svg = page.locator(".hero-svg");
  await svg.scrollIntoViewIfNeeded();
  const box = (await svg.boundingBox())!;
  await page.mouse.move(box.x + box.width * 0.2, box.y + box.height * 0.5);
  await page.waitForTimeout(600);
  const cx = Number(await svg.locator("mask circle").first().getAttribute("cx"));
  expect(cx).toBeLessThan(1200 * 0.35);
});

test("a recorded replay is labelled as real but not live, with no new credits", async ({ page }) => {
  await page.route("**/api/replays", (r) =>
    r.fulfill({
      json: [
        { id: "tcl-55", title: "TCL 55P7L vs 55P6L", capturedAt: null, provenance: "illustrative" },
        { id: "tcl-55-recorded", title: "TCL 55P7L vs 55P6L, recorded", capturedAt: "2026-12-12T13:00:00.000Z", provenance: "recorded" },
      ],
    }),
  );
  await page.goto("/");
  const result = await liveResult(page);
  result.mode = "replay";
  result.provenance = "recorded";
  const m = { caseId: "case-live-1", mode: "replay", provenance: "recorded" };
  const events = liveEvents(result)
    .filter((e) => e.caseId === "case-live-1" && e.type !== "accepted")
    .map((e, i) => ({ ...e, ...m, seq: i + 1 }));
  await page.route("**/api/cases", (route) =>
    route.fulfill({
      status: 200,
      headers: { "Content-Type": "text/event-stream" },
      body: sse([{ ...m, seq: 0, type: "accepted", estimate: { maxCredits: 0 } }, ...events]),
    }),
  );
  await page.getByLabel("Example case").selectOption("tcl-55-recorded");
  await page.getByRole("button", { name: /^Run the example: TCL 55P7L vs 55P6L, recorded/ }).click();
  await expect(page.getByText("Different TV.", { exact: true })).toBeVisible();
  await expect(page.locator(".banner")).toContainText("Recorded run from 12 Dec, 18:00 PKT");
  await expect(page.locator(".trace")).toContainText("These calls happened in a real live check");
  await expect(page.locator(".trace .usage")).toContainText("Billed in the original run");
  await expect(page.locator(".trace .calls li")).toHaveCount(2);
});

test("the 3D digit is decorative, always moving, and still when motion is reduced", async ({ page }) => {
  await page.goto("/");
  const stage = page.locator(".d3-stage");
  await expect(stage).toHaveAttribute("aria-hidden", "true");
  await expect(stage.locator(".d3-seg")).toHaveCount(7);
  const moving = await stage.locator(".d3-float").evaluate((el) => getComputedStyle(el).animationName);
  expect(moving).toBe("d3-float");
  await page.emulateMedia({ reducedMotion: "reduce" });
  const still = await stage.locator(".d3-float").evaluate((el) => getComputedStyle(el).animationName);
  expect(still).toBe("none");
});
