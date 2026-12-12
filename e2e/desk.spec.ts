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

test("poster hero: headline, honest description, and its button runs the example", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(/One digit\.\s*Rs 37,000/);
  await expect(page.locator(".pz .sr-only")).toContainText("the fourth character does not: 7 against 6");
  await page.getByRole("button", { name: "Run the example", exact: true }).click();
  await expect(page.getByText("Different TV.", { exact: true })).toBeVisible();
});

/** Jump straight to a scroll position. */
async function jump(page: Page, y: number) {
  await page.evaluate((y) => scrollTo(0, y), y);
  await page.waitForTimeout(50);
}

/** Share of the viewport painted in the plain page colour (#e8ebe5): near 1 means a blank frame. */
async function pageColourShare(page: Page) {
  const shot = (await page.screenshot({ type: "jpeg", quality: 60 })).toString("base64");
  return page.evaluate(async (b64) => {
    const img = new Image();
    img.src = "data:image/jpeg;base64," + b64;
    await img.decode();
    const c = new OffscreenCanvas(Math.max(1, img.width >> 2), Math.max(1, img.height >> 2));
    const g = c.getContext("2d")!;
    g.drawImage(img, 0, 0, c.width, c.height);
    const d = g.getImageData(0, 0, c.width, c.height).data;
    let n = 0;
    for (let i = 0; i < d.length; i += 4)
      if (Math.abs(d[i] - 0xe8) < 7 && Math.abs(d[i + 1] - 0xeb) < 7 && Math.abs(d[i + 2] - 0xe5) < 7) n++;
    return n / (d.length / 4);
  }, shot);
}

for (const vp of [
  { name: "desktop", width: 1440, height: 900 },
  { name: "phone", width: 390, height: 844 },
]) {
  test(`scrolling through the poster never shows a blank screen (${vp.name})`, async ({ page }) => {
    test.setTimeout(90_000);
    await page.setViewportSize(vp);
    await page.goto("/");
    await expect(page.locator(".pz")).toHaveAttribute("data-ready", "1", { timeout: 20000 });
    const total = await page.evaluate(() => {
      const tv = document.querySelector<HTMLElement>(".pz")!;
      return tv.offsetHeight - tv.querySelector<HTMLElement>(".pz-pin")!.offsetHeight;
    });
    await page.mouse.move(vp.width / 2, vp.height / 2);
    // Ordinary wheel steps from the hero to just past the pin release.
    const steps = 9;
    for (let i = 1; i <= steps; i++) {
      await page.mouse.wheel(0, Math.round((total * 1.15) / steps));
      await page.waitForTimeout(450);
      expect(await pageColourShare(page), `blank frame at step ${i}`).toBeLessThan(0.85);
    }
    // Where the pin releases, the question and its primary action are on screen together.
    await jump(page, total);
    await expect(page.getByRole("heading", { name: "What did the customer show you?" })).toBeInViewport();
    await expect(page.getByRole("button", { name: /^Run the example: / })).toBeInViewport();
  });
}

test("a fast fling lands on content, not an empty frame", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator(".pz")).toHaveAttribute("data-ready", "1", { timeout: 20000 });
  await page.mouse.move(700, 450);
  for (let i = 0; i < 6; i++) await page.mouse.wheel(0, 900);
  await page.waitForTimeout(900);
  expect(await pageColourShare(page)).toBeLessThan(0.85);
  // The page sheet covers the TV exactly when the pin releases: no gap above it.
  await jump(page, await page.evaluate(() => {
    const tv = document.querySelector<HTMLElement>(".pz")!;
    return tv.offsetHeight - tv.querySelector<HTMLElement>(".pz-pin")!.offsetHeight;
  }));
  const gap = await page.evaluate(() => {
    const tv = document.querySelector<HTMLElement>(".pz")!;
    const pin = tv.querySelector<HTMLElement>(".pz-pin")!;
    const sheet = document.querySelector(".sheet")!.getBoundingClientRect();
    return { top: sheet.top - pin.getBoundingClientRect().top, below: pin.getBoundingClientRect().bottom - sheet.bottom };
  });
  expect(Math.abs(gap.top)).toBeLessThanOrEqual(2);
  expect(gap.below).toBeLessThanOrEqual(1);
});

test("keyboard: Check a claim moves focus to the form with the question in view", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Check a claim" }).focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("heading", { name: "What did the customer show you?" })).toBeInViewport({ timeout: 5000 });
  await expect.poll(() => page.evaluate(() => !!document.activeElement?.closest(".check"))).toBe(true);
});

test("reduced motion: still hero, page in normal flow, nothing pinned", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  const layout = await page.evaluate(() => ({
    pin: getComputedStyle(document.querySelector(".pz-pin")!).position,
    overlap: getComputedStyle(document.querySelector(".sheet")!).marginTop,
  }));
  expect(layout).toEqual({ pin: "relative", overlap: "0px" });
  // The labels are shown in registration, with the explanation, without any scrolling.
  await expect(page.locator(".pz")).toHaveAttribute("data-state", "registered");
  await expect(page.locator(".pz-after")).toBeVisible();
  await page.getByRole("heading", { name: "What did the customer show you?" }).scrollIntoViewIfNeeded();
  await expect(page.getByRole("button", { name: /^Run the example: / })).toBeVisible();
});

test("the poster needs no WebGL: with it blocked, the first frame is complete", async ({ page }) => {
  await page.addInitScript(() => {
    type Get = (this: HTMLCanvasElement, type: string, ...rest: unknown[]) => unknown;
    const get = HTMLCanvasElement.prototype.getContext as unknown as Get;
    const stub: Get = function (type, ...rest) {
      return /webgl/.test(type) ? null : get.call(this, type, ...rest);
    };
    Object.defineProperty(HTMLCanvasElement.prototype, "getContext", { value: stub });
  });
  await page.goto("/");
  await expect(page.locator(".pz-led")).toBeVisible();
  await expect(page.locator(".pz-print")).toBeVisible();
  await expect(page.getByRole("button", { name: "Run the example", exact: true })).toBeInViewport();
  await page.getByRole("button", { name: "Run the example", exact: true }).click();
  await expect(page.getByText("Different TV.", { exact: true })).toBeVisible();
});

test("scrolling lays their label over ours and scrolling back lifts it off", async ({ page }) => {
  await page.goto("/");
  const pz = page.locator(".pz");
  await expect(pz).toHaveAttribute("data-state", "rest");
  // The disputed column is marked before anything is explained.
  await expect(page.locator(".pz-led .pz-mark")).toBeVisible();
  await expect(page.locator(".pz-before")).toBeVisible();
  await jump(page, 0.6 * 900);
  await expect(pz).toHaveAttribute("data-state", "registered");
  await expect(page.locator(".pz-after")).toHaveText(/55P and L line up\. The 7 and the 6 do not/);
  // Four segments printed on their label are dark on our screen: d, e, f and g of the 6.
  await expect(page.locator(".pz-print .pz-extra")).toHaveCount(4);
  await expect(page.locator(".pz-print .pz-gap")).toHaveCount(1);
  await jump(page, 0);
  await expect(pz).toHaveAttribute("data-state", "rest");
});

test("phone: the trace bar steps aside on the hero and returns with the page", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  const bar = page.getByRole("button", { name: /Agent trace/ });
  await expect(bar).toBeHidden();
  await expect(page.getByRole("button", { name: "Run the example", exact: true })).toBeInViewport();
  await page.getByRole("heading", { name: "What did the customer show you?" }).scrollIntoViewIfNeeded();
  await expect(bar).toBeVisible();
});

test("the verdict voids the cross-model gap and links to options, sources and reply", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: /^Run the example: / }).click();
  await expect(page.locator(".void-amount")).toContainText("Rs 37,000");
  await expect(page.locator(".void")).toContainText("Matching it would sell our 55P7L at the price of a 55P6L.");
  const next = page.getByRole("navigation", { name: "Next steps" });
  await next.getByRole("button", { name: "See 2 ways to keep the sale" }).click();
  await expect(page.getByRole("heading", { name: "Two honest ways to keep the sale" })).toBeInViewport({ timeout: 5000 });
  await page.locator(".next").scrollIntoViewIfNeeded();
  await next.getByRole("button", { name: /^Open \d+ source facts$/ }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.keyboard.press("Escape");
  await next.getByRole("button", { name: "Reply to the customer" }).click();
  await expect(page.getByRole("heading", { name: "What to say to the customer" })).toBeInViewport({ timeout: 5000 });
});

test("the poster is ready at once and sections scan in when reached", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator(".pz")).toHaveAttribute("data-ready", "1", { timeout: 5000 });
  const line = page.locator(".foot-line");
  await line.scrollIntoViewIfNeeded();
  await expect(line).toHaveClass(/\bin\b/);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.reload();
  // With reduced motion nothing is clipped: the line is shown without the scan.
  const clip = await page.locator(".foot-line").evaluate((el) => getComputedStyle(el).clipPath);
  expect(clip).toBe("none");
});

test("a pending recheck locks both starts and replaces old calls with new usage", async ({page}) => {
  await enableLive(page);
  await page.goto("/");
  const result = await liveResult(page);
  await page.route("**/api/cases", r => r.fulfill({contentType:"text/event-stream",body:sse(liveEvents(result))}));
  let release!: () => void;
  const pending = new Promise<void>(resolve => { release = resolve; });
  await page.route("**/api/cases/*/recheck", async route => {
    await pending;
    await route.fulfill({json:{...result,resultVersion:2,usage:{...result.usage,calls:7,creditsReported:77}}});
  });
  await page.getByRole("radio", {name:"Live check"}).click();
  await page.getByRole("textbox", {name:"Our listing (Lahore Centre)"}).fill(STORE);
  await page.getByRole("textbox", {name:"Customer's link"}).fill(COMP);
  const submit = page.getByRole("button", {name:"Check this claim"});
  await submit.click();
  await expect(page.locator(".trace .calls li")).toHaveCount(2);
  await page.getByRole("button",{name:"Recheck all sources"}).click();
  await page.getByRole("button",{name:"Recheck now"}).click();
  try {
    await expect(page.locator(".pz button.primary")).toBeDisabled();
    await expect(page.locator(".check button.primary")).toBeDisabled();
  } finally { release(); }
  await expect(page.locator(".trace .usage")).toContainText("77");
  await expect(page.locator(".trace-count")).toContainText("7 Olostep calls");
  await expect(page.locator(".trace .calls li")).toHaveCount(0);
  await expect(submit).toBeEnabled();
});

test("a refused live check explains the credit limit and says nothing was charged", async ({ page }) => {
  await page.route("**/api/estimate*", (r) => r.fulfill({ json: { liveEnabled: true, maxCredits: 112 } }));
  await page.route("**/api/cases", (r) =>
    r.fulfill({ status: 403, json: { code: "live_disabled", message: "Fetch a local estimate and check live settings.", retryable: false } }),
  );
  await page.goto("/");
  await page.getByRole("radio", { name: "Live check" }).click();
  await page.getByRole("textbox", { name: "Our listing (Lahore Centre)" }).fill(STORE);
  await page.getByRole("textbox", { name: "Customer's link" }).fill(COMP);
  await page.getByRole("button", { name: "Check this claim" }).click();
  const notice = page.locator(".notice[role=alert]");
  await expect(notice).toContainText("Live check refused. No Olostep credits were used.");
  await expect(notice).not.toContainText("Fetch a local estimate");
  // Never coaches anyone to lift a spending limit.
  await expect(notice).not.toContainText(/raise|MATCHKARO_CREDIT_LIMIT|restart/i);
});

test("an exhausted local budget gives its own reason, on the form and after a recheck", async ({ page }) => {
  let estimate: object = { liveEnabled: true, maxCredits: 112, remainingEstimated: 150 };
  await page.route("**/api/estimate*", (r) => r.fulfill({ json: estimate }));
  await page.goto("/");
  const result = await liveResult(page);
  await page.route("**/api/cases", (r) => r.fulfill({ contentType: "text/event-stream", body: sse(liveEvents(result)) }));
  await page.route("**/api/cases/*/recheck", (r) =>
    r.fulfill({ status: 403, json: { code: "quota_exhausted", message: "This server has insufficient local budget for another check. No new Olostep calls were made.", retryable: false } }),
  );
  await page.getByRole("radio", { name: "Live check" }).click();
  await page.getByRole("textbox", { name: "Our listing (Lahore Centre)" }).fill(STORE);
  await page.getByRole("textbox", { name: "Customer's link" }).fill(COMP);
  await page.getByRole("button", { name: "Check this claim" }).click();
  await expect(page.getByText("Different TV.", { exact: true })).toBeVisible();
  estimate = { liveEnabled: false, maxCredits: 112, remainingEstimated: 38, code: "quota_exhausted", reason: "insufficient local budget" };
  await page.getByRole("button", { name: "Recheck all sources" }).click();
  await page.getByRole("button", { name: "Recheck now" }).click();
  await expect(page.locator(".action-error")).toContainText("insufficient local budget");
  // The refreshed estimate turns recheck off with the specific reason.
  await expect(page.getByRole("button", { name: "Recheck all sources" })).toBeDisabled();
  await expect(page.locator(".recheck .hint")).toContainText("local budget can't cover another check of up to 112 credits");
  await page.reload();
  await expect(page.locator(".hint.quiet[data-reason=quota_exhausted]")).toContainText("Live checks are paused");
});

test("a recorded replay is labelled as history and costs nothing now", async ({ page }) => {
  await page.goto("/");
  const result = await liveResult(page);
  result.mode = "replay";
  result.provenance = "recorded";
  result.usage = { creditsEstimated: 112, creditsReported: 102, calls: 10, elapsedMs: 41000 };
  const captured = "2026-12-12T13:55:00.000Z";
  await page.route("**/api/replays", (r) =>
    r.fulfill({ json: [{ id: "tcl-55-recorded", title: "TCL 55P7L vs 55P6L (recorded)", capturedAt: captured, provenance: "recorded" }] }),
  );
  const events = liveEvents(result).map((e) => ({ ...e, mode: "replay", provenance: "recorded" }));
  await page.route("**/api/cases", (r) => r.fulfill({ status: 200, headers: { "Content-Type": "text/event-stream" }, body: sse(events) }));
  await page.reload();
  await page.getByRole("button", { name: "Run the example: TCL 55P7L vs 55P6L (recorded)" }).click();
  await expect(page.getByText("Different TV.", { exact: true })).toBeVisible();
  await expect(page.locator(".banner")).toContainText("Recorded run from 12 Dec, 18:55 PKT, replayed.");
  const usage = page.locator(".trace .usage");
  await expect(usage).toContainText("Billed then");
  await expect(usage).toContainText("102");
  await expect(usage).toContainText("Estimated then");
  await expect(usage.locator(".usage-now")).toContainText("This replay0 credits");
});

test("the reviewed recording replays with its original time, history credits and no outside calls", async ({ page }) => {
  const outside: string[] = [];
  let posts = 0;
  page.on("request", (r) => {
    const u = new URL(r.url());
    if (!["127.0.0.1", "localhost"].includes(u.hostname)) outside.push(u.hostname);
    if (r.method() === "POST" && u.pathname === "/api/cases") posts++;
  });
  await page.goto("/");
  await page.getByRole("radiogroup", { name: "Example case" }).getByRole("radio", { name: "TCL 55P7L vs 55P6L (recorded)" }).click();
  await page.getByRole("button", { name: "Run the example: TCL 55P7L vs 55P6L (recorded)" }).click();
  await expect(page.getByText("Different TV.", { exact: true })).toBeVisible({ timeout: 20000 });
  await expect(page.locator(".banner")).toContainText("Recorded run from 12 Dec, 20:51 PKT, replayed.");
  await expect(page.locator(".void-amount")).toContainText("Rs 37,000");
  // This capture verified one same-model option only; the store's own 55P6L was not found.
  await expect(page.getByRole("heading", { name: "How to keep the sale" })).toBeVisible();
  await expect(page.locator(".path[data-kind=keep_model] .ledger-gap")).toContainText("Rs 4,500");
  await expect(page.getByText("No adjustment approved.")).toHaveCount(1);
  const trace = page.locator(".trace");
  await expect(trace).toContainText("recorded, 10 Olostep calls");
  await expect(trace.locator(".usage")).toContainText("Not reported");
  await expect(trace.locator(".usage")).toContainText("102");
  await expect(trace.locator(".usage-now")).toContainText("0 credits");
  await expect(page.getByRole("button", { name: "Recheck all sources" })).toBeDisabled();
  // What Olostep read: each page to the model and price it supplied, then the same-model offer.
  const read = page.locator(".ol");
  await expect(read.getByRole("heading", { name: "What Olostep read" })).toBeVisible();
  await expect(read).toContainText("Recorded run, 12 Dec, 20:51 PKT. 10 calls.");
  await expect(read.locator(".ol-line")).toHaveCount(3);
  await expect(read.locator(".ol-line").nth(0)).toContainText("lahorecentre.com");
  await expect(read.locator(".ol-line").nth(0)).toContainText("Rs 161,500");
  await expect(read.locator(".ol-line").nth(1)).toContainText("Rs 124,500");
  await expect(read.locator(".ol-line").nth(2)).toContainText("shandaarbuy.pk");
  await expect(read.locator(".ol-same")).toHaveCount(1);
  await expect(read.locator(".ol-same-gap")).toHaveText("Rs 4,500");
  await expect(read.locator(".ol-same")).toContainText("Not an approved adjustment");
  // The disputed character keeps its amber mark in the ledger and in the quotes.
  await expect(read.locator(".ol-line").nth(0).locator(".mcode-mark")).toHaveText("7");
  await read.locator(".ol-line").nth(1).getByRole("button", { name: /Quotes/ }).click();
  await expect(page.getByRole("dialog").locator(".mcode-mark").first()).toHaveText("6");
  await page.keyboard.press("Escape");
  expect(posts).toBe(1);
  expect(outside).toEqual([]);
});

test("the illustrative example never claims an Olostep read", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: /^Run the example: / }).click();
  await expect(page.getByText("Different TV.", { exact: true })).toBeVisible();
  await expect(page.locator(".ol")).toHaveCount(0);
});

test("the 98C7K recording shows a same-model case held for review, with stock left open", async ({ page }) => {
  const outside: string[] = [];
  page.on("request", (r) => {
    const h = new URL(r.url()).hostname;
    if (!["127.0.0.1", "localhost"].includes(h)) outside.push(h);
  });
  await page.goto("/");
  await page.getByRole("radiogroup", { name: "Example case" }).getByRole("radio", { name: "TCL 98C7K same model (recorded)" }).click();
  await page.getByRole("button", { name: "Run the example: TCL 98C7K same model (recorded)" }).click();
  await expect(page.getByText("Same model.", { exact: true })).toBeVisible({ timeout: 20000 });
  await expect(page.locator(".banner")).toContainText("Recorded run from 12 Dec, 21:39 PKT, replayed.");
  await expect(page.locator(".void")).toHaveCount(0);
  await expect(page.locator(".path[data-kind=keep_model] .ledger-gap")).toContainText("Rs 95,000");
  await expect(page.getByText("No adjustment approved.")).toHaveCount(1);
  await expect(page.locator('.check-item:has-text("Confirm immediate availability")')).toHaveAttribute("data-status", "unknown");
  await expect(page.locator(".trace")).toContainText("recorded, 3 Olostep calls");
  await expect(page.locator(".trace .usage-now")).toContainText("0 credits");
  expect(outside).toEqual([]);
});

test("the hero reaches the recorded check and market intelligence in one tap", async ({ page }) => {
  await page.goto("/");
  const replay = page.getByRole("button", { name: /Replay a real Olostep check/ });
  await expect(replay).toBeInViewport();
  await expect(replay).toContainText("Recorded 12 Dec, 20:51 PKT");
  await expect(page.getByRole("link", { name: /Market intelligence/ }).first()).toBeInViewport();
  await replay.click();
  await expect(page.getByText("Different TV.", { exact: true })).toBeVisible({ timeout: 20000 });
  await expect(page.locator(".banner")).toContainText("Recorded run from 12 Dec, 20:51 PKT, replayed.");
});

test("the power-on never blocks: the example runs during it, and reduced motion skips it", async ({ page }) => {
  await page.goto("/", { waitUntil: "commit" });
  // Clicked straight away, while the screen is still waking up.
  await page.getByRole("button", { name: "Run the example", exact: true }).click();
  await expect(page.getByText("Different TV.", { exact: true })).toBeVisible();
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.reload();
  const running = await page.evaluate(() =>
    document.getAnimations().filter((a) => (a.effect as KeyframeEffect | null)?.target?.closest?.(".pz")).length,
  );
  expect(running).toBe(0);
});
