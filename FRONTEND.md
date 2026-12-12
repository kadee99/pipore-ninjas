# Ahmad + Claude — start here

**GO.** Karem approved implementation. This supersedes the planning hold. Work independently. Read the latest [progress log](PROGRESS.md) and [issue #1](https://github.com/kadee99/pipore-ninjas/issues/1) first. Work from the base SHA in #1 on feat/experience. If Claude web assigns a different writable branch, keep it, verify it includes the base and publish a PR into main. No need to wait for the live provider.

## Checkpoint 1 — working example before visual polish

1. Run `npm ci` then `npm run dev` (Node 24). Open http://127.0.0.1:3000/api/replays. The root URL returns 404 until **you** create app/(desk)/page.tsx. Create app/(desk)/layout.tsx and import styles/desk.css with `@import "tailwindcss";`. Use a local system font fallback. No new dependencies. Keep root layout, config, shared, server, tests and API files untouched.
2. Import CaseInput, CaseResult, ProgressEvent and retailers from `@/shared/contract`. Use `import {ProgressEvent as EventSchema}` to avoid the DOM name conflict. Never import a server module into the client.
3. Fetch GET /api/estimate?mode=live → {liveEnabled,maxCredits,reason?}. Respect false or failure. GET /api/replays returns an array of {id,title,capturedAt,provenance}. The example button can run immediately without URLs.
4. Example request from a client click handler, using a single request key per submission. Disable repeated clicks.

```ts
const response = await fetch('/api/cases', {
  method: 'POST',
  headers: {'Content-Type':'application/json', 'Idempotency-Key': crypto.randomUUID()},
  body: JSON.stringify({mode:'replay',replayId:'tcl-55'})
})
```

5. Check response.ok first. Non-2xx returns SafeError directly. Read response.body using a streaming TextDecoder, buffer incomplete records across reads and split on blank lines. Parse data lines as JSON with EventSchema.parse. seq starts at 0. Example emits accepted then result. Stop at result/error. Show static example banner, no fake clock, calls, timestamps or fake live trace.
6. Match offers by ID. Display product names, seller, evidence links and the model difference at index 3. Use server numbers only. Show the PKR 37,000 cross-model gap, PKR 4,500 keep-model gap and PKR 3,000 budget gap. Neither is approved. Show open checks with a hold explanation. Design for a shop counter, legible at 390 and 1440 px.
7. Commit the first working screen. Open a draft PR into main immediately so Codex can integrate early. Post the branch, SHA, checks and blockers on #1. Do not overwrite concurrent main progress. If issue writes are unavailable, include your status in the PR body.

## Checkpoint 2 — verification and replies

- Live sends {mode:'live',storeUrl,competitorUrl} only. Use productUrl(url,true) for the store and productUrl(url) for the competitor. Gate on an estimate. No keys. No direct Olostep calls. Follow stage/tool events as received. Group by callId. Inspect evidence by evidenceIds. A missing fact stays unknown.
- On disconnect poll GET /api/cases/:id or GET /api/cases/lookup with original Idempotency-Key header if no accepted event reached you. Use CaseStatus. Never automatically repeat the paid POST. These lookup routes arrive with backend integration.
- Recheck and review are POST /api/cases/:id/recheck and /review, with a fresh UUID header and {pathId,resultVersion}, plus action ('hold' or 'approve') for review. Both return CaseResult or SafeError. Disable until available. Never enable approval for needs_review or ineligible. Recheck invalidates earlier reviews. Example mode must not trigger paid actions.
- Add editable English and Roman Urdu copy-only replies without margins, promises or personal details. Label evidence snapshots. No posting, deploying, OCR, package edits or model-only routes.
- Run npm run typecheck, npm test and npm run build. Add e2e checks for both viewport sizes, split-stream decoding, duplicate submit, blocked live and null discounts. Document demo in docs/demo.md. Mark PR ready with results and remaining limitations. Codex handles integration.

## Backend update, 12 Dec

After merging latest main into your branch, enable polling and hold. GET /api/estimate establishes the cookie before a live submit. The local estimate is 112 maximum, read it dynamically. A live recheck refreshes the full case and may cost the same again. Require a deliberate click after showing the estimate. Disable it in example mode. Use the returned resultVersion after a hold. Keep approval disabled. If an old tab loses its cookie or receives a 404, explain that the session expired and stop polling. Never start a paid replacement automatically.
