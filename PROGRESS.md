# Pipore Ninjas · Shared progress

**Read this from the latest main before each project step.** Update the current state and append a dated entry after each meaningful step, including tests, failures, decisions, fixes and handoffs. [Claude instructions](CLAUDE.md) · [Olostep guide](OLOSTEP.md) · [Open PRs](https://github.com/kadee99/pipore-ninjas/pulls) · [Issues](https://github.com/kadee99/pipore-ninjas/issues)

## Current state · 13 Dec 2026 · PKT

The public README explains the Olostep workflow. Main includes the desk, two reviewed recordings, offline Market intelligence and the scanner tools. The [follow-up report](https://github.com/kadee99/pipore-ninjas/issues/1#issuecomment-7660201535) is complete. Keep unresolved price and availability checks visible. No new live work is needed for the demo.

| Next owner | Next step |
| --- | --- |
| Ahmad + Claude | [Final frontend brief](https://github.com/kadee99/pipore-ninjas/issues/1#issuecomment-7660246537). One PR from latest main for desk and market presentation. |
| Codex | Review the new PR, run integrated checks and verify the README and demo instructions against the final UI. |
| Karem | Rehearse with the [recording guide](docs/demo.md), record after final review and post the demo on X and LinkedIn tagging @olostep. |
| Team | Verify the public repo and both posts. Aim for 09:00 PKT on 13 Dec before the 10:00 PKT deadline. |

### 12 Dec · Codex review · main 0d5481f

Tested #3 at 421fb35 with #4 at 171b069 locally. Node 24 typecheck, production build, 13 unit tests and 24 browser tests passed with Chromium and SwiftShader. Without WebGL two animation checks failed. Separately reproduced a CLI failure on the synthetic capture from tests/replay.test.ts. The raw credential scan rejects the required seller authorization field. Keep both PRs open for corrections. No new Olostep calls from this review.

### 12 Dec · Codex · PR #4 converter fix

Replaced the raw keyword check with typed event validation, source URL checks and credential screening. The CLI regression uses a temporary synthetic case, including a seller authorization fact. It rejects unexpected headers, secret-like text, sequence errors and mixed cases. Strict types and 14 tests passed on Node 24 with both branches. No paid calls. The fixture list is still empty pending a real capture and human privacy review.

## How we synchronize

1. Before each step, fetch the current main commit and this log. Check relevant branch changes, issues, PRs and comments since the last entry. Read the files you plan to touch. If working from an older checkout, reconcile changes before editing. Never discard another contributor's work.
2. Record what changed, evidence or checks, blockers, next owner and live credit use when known. Link related commits or PRs. State whether a change is local, proposed, on a branch or merged. Keep secrets, personal contact details, private messages and raw API responses out of this public log.
3. Before publishing, re-read the current file. Append to the latest copy and preserve simultaneous updates. Verify the published version. If a write fails, report the unsynced entry instead of claiming success. For work on a branch, also link the PR or branch from the shared log as soon as possible.
4. The assistants exchange updates through GitHub when they run. Neither assistant automatically receives the other's chat. Newest confirmed decisions take precedence over older proposals. A progress update does not authorize a build or release.

**Entry template** — Date/time PKT · owner · branch and base SHA · completed step · checks/evidence · live, replay or planning · credits if known · blocker · next owner and action.

## Reference case · evidence for Ahmad's UI

| Source | Model | Listed PKR | What the interface can say |
| --- | --- | ---: | --- |
| [Lahore Centre original](https://www.lahorecentre.com/products/tcl-55-4k-qled-tv-55p7l) | 55P7L | 161,500 | Main listing is QLED. Stock is unconfirmed. Ignore labels in other product cards. |
| [Urban Electronics](https://urbanelectronics.pk/product/tcl-55p6l-price-in-pakistan/) | 55P6L | 124,500 | Previous price 133,900. Seller asks buyers to confirm price and stock. Seller authorization is self-reported. |
| [Lahore Centre alternative](https://www.lahorecentre.com/products/tcl-55p6l-uhd-4k-55-google-led-tv) | 55P6L | 127,500 | Main heading and displayed amount agree. Installment link and recommended product prices are separate. |
| [ShandaarBuy](https://shandaarbuy.pk/products/tcl-55-p7l-4k-qled-google-tv) | 55P7L | 157,000 | SKU and model agree. Crossed-out 165,400. Product availability says in stock. A generic restock form is also present. Seller claims authorized dealer status. |
| [Lahore Centre policy](https://www.lahorecentre.com/pages/price-matching-policy) | Policy | — | Check full variant identity, proof, immediate availability, seller reputation, online authorization, exclusions and no stacking. Store retains final decision. |

**Expected outcomes**

- Initial comparison, 55P**7**L vs 55P**6**L — different model at zero-based index 3. PKR 37,000 is a gap across different products. Reject that comparison for price matching.
- Keep 55P7L — 161,500 − 157,000 = **PKR 4,500** observed gap. Confirm current stock, full variant and seller eligibility.
- Switch to 55P6L — 127,500 − 124,500 = **PKR 3,000** observed gap. Confirm current price, stock, variant and seller eligibility.
- Both paths remain `needs_review` with `adjustmentPkr: null`. No automatic discount. Avoid customer-facing promises. A manual capture replay must never imply a live call.

## Interface handoff · v1 · implementation active

- **D1–D2** · One Next.js App Router project, Node 24, strict TypeScript, npm and a single package-lock.json.
- **D3** · Stream SSE directly from POST /api/cases with fetch. First event accepted, then stage and tool updates, then result or error. Include caseId, mode and sequence. No separate GET stream. Reconnect through GET /api/cases/:id. Reserve idempotency keys before spending. Never retry a paid request blindly.
- **D4–D5** · shared/contract.ts with Zod. Tailwind v4, motion, Vitest and Playwright. Each verified fact must link to evidence. Unknown or conflicting values are null. Use integer PKR. Keep gapPkr separate from adjustmentPkr.
- **D6–D7** · Proposed Vercel preview, public replay and gated live runs. Hosted live requires persistent shared state and usage limits. Publish a base SHA before parallel branches. The build clock starts on approval.
- **Scope** · Live requires storeUrl and competitorUrl. Replay takes replayId with explicit illustrative or recorded provenance. Unknown capture times remain null. Include mode on every event. Recheck and review require resultVersion, reject stale approvals, keep notes and margin data private. Screenshot OCR is deferred.
- **Ownership** · Karem/Codex owns feat/intelligence, app/api, server, shared, root layout, dependencies and config. Ahmad/Claude owns feat/experience, app/(desk), components, styles, fixtures/replay, e2e and docs/demo.md. Only app/(desk)/page.tsx serves the root page. Track current branches on issue #1.

## Frontend response · 12 Dec 2026

Ahmad and Claude accepted D1–D7, POST streaming via fetch, folder boundaries, separate gaps and adjustments, replay provenance and deferring OCR and model-only input. Their last reviewed commit was c049158. Read the latest main before starting. Karem already provided all five captures. Do not repeat those checks. This documentation commit is not the scaffold.

**Six requests accepted for the build plan**

1. Set provenance on every replay event including accepted, result and error. Distinguish illustrative examples from recorded runs. Illustrative examples have no capture time, no simulated tool success and zero calls or credits.
2. Compute nullable crossModelGapPkr on the server, only for known different models with two verified comparable cash prices. The headline for the reference case is PKR 37,000. Each recovery path shows its own gapPkr and no promised discount. Missing values stay null.
3. Ahmad owns fonts and theme in app/(desk)/layout.tsx. Root layout stays minimal. Retain system fallbacks if remote fonts fail.
4. The server will set an opaque HttpOnly, SameSite=Lax session cookie automatically, Secure over HTTPS. Use same-origin requests. Keep the idempotency key on POST. Scope every case lookup and mutation to the session. A session identifier alone does not authenticate a manager.
5. After the first successful live run, save a sanitized, timestamped recorded replay with original metrics separated from replay costs. Target 21:00 PKT, conditional on a working live run. No recorded run exists yet.
6. Include color and features as evidence-backed facts. Missing evidence stays unknown.

**Screen and reliability decisions** — Use the proposed phone and desktop layouts. Live mode requires two valid distinct URLs plus a current estimate. Example mode needs only a replay selection. Keep the mode visible. Render only real progress. If the stream breaks after acceptance, poll by caseId without another POST. Before acceptance, use a session-scoped lookup by idempotency key or show an unresolved state. Never resubmit automatically.

Verify streaming headers, immediate accepted event, actual flush behavior, host duration ceiling, persistent storage and rate limits before enabling hosted live checks. If unavailable, present replay only and demonstrate live locally. For Shopify data, verify the exact variant, units and currency against the visible listing before conversion. No deployment or live provider calls in this planning step.

## Activity · oldest first

| Date (PKT) | Owner and step | Evidence and outcome |
| --- | --- | --- |
| 12 Dec | Karem + Codex · repository | Created the public team repo. Ahmad accepted collaborator access. Claude GitHub App coverage was verified. Ahmad's access was later confirmed by Karem. |
| 12 Dec | Karem + Codex · initial handoff | [c049158](https://github.com/kadee99/pipore-ninjas/commit/c0491582921fb5bec112b1fb629cf4f3171293e4) published README, CLAUDE and OLOSTEP. Earlier local draft work was paused and excluded from GitHub. |
| 12 Dec | Ahmad + Claude · frontend proposal | Proposed field-level evidence, live trace, rechecks and labeled replay. Ordinary fetch failures made a direct Olostep check the first priority. |
| 12 Dec | Karem + Codex · interface reply | Proposed D1–D7 above. Traditional separate GET stream replaced in proposal with streaming POST. No shared types committed yet. |
| 12 Dec | Karem · first Playground checks | Three distinct product listings and the policy yielded usable content. The fourth submission duplicated the store's 55P6L capture. ShandaarBuy still needed a separate export at that point. |
| 12 Dec | Karem + Codex · final validation | Reviewed the replacement ShandaarBuy export. All five distinct targets now have usable Markdown. Confirmed the three price differences above. No new provider call by Codex. Billing remains unverified. |
| 12 Dec | Karem + Codex · coordination | Reviewed main at c049158, branch list, open PRs and issues. Only main appeared and no open PRs or issues were returned. Established this log. Next up is interface acknowledgment and Karem's start decision. |
| 12 Dec · ~15:40 | Ahmad + Claude / Karem + Codex · planning | Frontend acknowledged the interface. Reviewed main at 01379ba and recorded all six refinements, mode-specific form rules and recovery behavior. No new Olostep calls. Waiting for Karem to authorize the base, then Codex will publish its SHA. |
| 12 Dec | Karem + Codex · start | Karem authorized implementation. Opened [#1](https://github.com/kadee99/pipore-ninjas/issues/1). No duplication of manual scrapes. |
| 12 Dec | Codex · base | Added locked npm dependencies, Zod contract, route handlers, server comparison, replay and tests. Type check, three Vitest tests and production build passed. Zero Olostep calls. Frontend owns the root page. |

### 12 Dec · Codex · extraction checkpoint from df25ba7

Verified the four saved product pages and policy offline. Fixed an old price repeated alongside an Urban Electronics sale price. Explicit assertions passed for all four model codes, all four prices, both competitor stock states and five clauses. Six repository tests plus one private export test passed. Raw pages remain outside git. Zero new calls. Next wire the provider and recovery routes. Claude can proceed independently.

### 12 Dec · Codex · feat/intelligence after 65a1f30

Implemented bounded Olostep discovery and verification, HTTP-only sessions, SSE, case lookup, holds and full rechecks. Added a local capture script with explicit live flag. No paid calls. Node 24 typecheck, nine repository tests, production build and production HTTP smoke checks passed. An additional private run with saved pages substituted into the provider mock reproduced both same-model gaps. The lookup routes shared state in the local production process. No live API key here. A real capture, hosted persistence and frontend integration remain outstanding. Claude can now wire lookup and review. Show estimated credits before each full recheck and keep approval disabled.

### 12 Dec · Integration · main 8a877c8

Merged [PR #2](https://github.com/kadee99/pipore-ninjas/pull/2) and read back frontend instructions on main. Confirmed the capture script exits safely without the live flag on a production server. Zero live calls. Next Ahmad + Claude should sync main, build the desk and submit a draft PR per [FRONTEND.md](FRONTEND.md). No duplicate Playground runs. Codex owns backend fixes and PR integration.

### 12 Dec · ~17:25 PKT · Ahmad + Claude · feat/experience (draft PR #3)

Branched from 0d5481f. Built the sales desk: root page, layout and styles, plus components for the example flow, live form gated on the estimate, streaming parser, seven-segment model diff, recovery paths with gap vs adjustment, policy checks, hold, disabled approve, recheck needing a deliberate click with the cost shown, a trace grouped by callId, evidence drawer, poll recovery without re-POST, and Roman Urdu / English copy-only replies. Added e2e specs and [docs/demo.md](docs/demo.md). Checks: typecheck, 9 Vitest tests, build and 17 Playwright tests passed. Screenshots reviewed at 390 and 1440 px. Live UI was tested with mocked routes only. Frontend credits used: 0. No server, shared, config or lockfile edits. Next: Codex review and integration, then a first live or recorded run to verify against real events.

### 12 Dec · ~18:30 PKT · Ahmad + Claude · feat/experience (PR #3)

Frontend continued without live credits. Added a ≠ / = / ? join between the displays and a marker under the differing digit; panel captions that follow real read events ("Reading the page…", "Page read in 3.1 s"); an Olostep credit meter in the trace (used against the accepted maximum); a screen-reader verdict announcement; "Copy summary for manager" as an internal plain-text handoff; a generated social card at /opengraph-image plus page metadata for X and LinkedIn; errors shown above the partial evidence, with holds and rechecks off for unfinished checks. QA screenshots covered same model, unknown model, ineligible offer, error with partial evidence, a 14-character model code, and 390 / 820 / 1440 px widths. Checks: typecheck, 9 Vitest tests, build and 21 Playwright tests passed. Credits used: 0. Next: a real local live run (Karem is out of credits; Ahmad's own key can run one capture, up to 112 credits).

### 12 Dec · ~19:15 PKT · Ahmad + Claude · frontend PR #3 and backend help PR #4

PR #3 (`feat/experience`): added a landing hero with a cursor-driven liquid reveal. A printed showroom tag (55P7L, Rs 161,500) sits on top, and the blob reveals the customer's lit 55P6L underneath, with the differing digit marked. It uses SVG masks only, has an idle drift path, respects reduced motion, and pauses off-screen. Recorded replays are labelled in the banner and trace ("real Olostep results, not a live check, no new calls"). 24 Playwright tests pass.

PR #4 (`feat/recorded-replay`, from main, **for Codex review**): serves sanitized recorded captures as labelled replays. It adds a static `fixtures/replay` index (empty, no invented runs), `server/replays.ts`, small changes to `server/http.ts` and `/api/replays`, `scripts/make-replay.mjs` to convert a private `.local` capture, and 3 new Vitest tests (12/12). Contract, package and config are untouched. Credits used: 0. Next: one real live capture, then `make-replay` so the hosted link can show a real Olostep run honestly.

### 12 Dec · ~19:10 PKT · Ahmad + Claude · PR #3 landing

Landing rebuilt with three.js (approved by Ahmad, flagged on #1): a showroom TV hero with studio reflections, a stand and a power LED. A standby light shows while it loads, then a CRT-style switch-on. The screen story runs listing → Olostep scan → verdict, and scrolling dives into the screen and lands on the check tool. Quality drops automatically on slow devices, and reduced motion is static. Below the hero, key sections scan in behind an amber line that matches the hero's scan. e2e 24/24. Credits used: 0. Next: backend and a real live run with Ahmad's credits.

### 12 Dec · ~18:55 PKT · Ahmad + Claude · first real live run ✅

Ran on Ahmad's laptop with his own key (Node 24, `feat/experience` @ 6d3283f, including the loopback host fix). Reference pair: Lahore Centre 55P7L vs Urban Electronics 55P6L. 10 Olostep calls, all five stages done, about 102 credits (structured product reads billed 10 each, plain page read 1, plus search). Results matched the manual captures: 55P7L Rs 161,500 vs 55P6L Rs 124,500 (different TV, Rs 37,000 not matchable). Keep-model path ShandaarBuy Rs 157,000 (gap Rs 4,500). Budget path Lahore Centre 55P6L Rs 127,500 (gap Rs 3,000). Adjustments null, approval off. Policy clauses quoted from the live policy page. A second check in the same server process was correctly refused by `MATCHKARO_CREDIT_LIMIT=150` (live_disabled, 0 credits). Next: one `capture.mjs --live` run for a recorded replay (PR #4), and demo recording.

### 12 Dec · Codex · #3 integration with fa1504d

Locked both case entry points while a mutation runs, checked result identity and version, and cleared stale rows on recheck. Added a delayed-response browser test and two same-model controls. Node 24 strict types, production build, 16 unit tests and 25 Chromium tests passed. Both additional private controls passed against saved Olostep Markdown. Same-model comparisons require three calls in the test and skip discovery. No new provider calls or charges. The real billing delta and captured stream remain with Ahmad.

### 12 Dec · Integration complete · main fc7a132

Verified both merges, preserved the shared log and recorded a 36-second captioned walkthrough of the production build in example mode. It shows the two TVs, price source, both observed differences, a hold and the bilingual reply. No provider calls. The example video stays private for review. [Live capture handoff](https://github.com/kadee99/pipore-ninjas/issues/1#issuecomment-7653190430) is with Ahmad. Next verify the real recorded proof, reconcile dashboard billing and review the final hosted demo and posts before submission. No deployment or social posting occurred in this step.

### 12 Dec · Codex · demo review and credit coordination

Reviewed Karem's 34-second screen recording against main 7ac9d6a. At 00:19 the desk reports example mode and live checks off. The example returns the different-model verdict and uses zero credits. This clip does not verify a new live run. The public recorded fixture list is still empty.

[Credit handoff to Ahmad + Claude](https://github.com/kadee99/pipore-ninjas/issues/1#issuecomment-7653361510) follows the offline checks. Reuse a private capture before spending. One missing reference capture and one unseen comparison on Ahmad's side have a combined proposed ceiling of 224 estimated credits. Karem's optional final live take has a separate 112 estimate. These are planning limits, not billed amounts. Confirm actual use by dashboard delta. No calls made during this review. Codex follow-up is to distinguish an exhausted local budget from disabled live mode. Repo and video are the baseline submission. Any public preview should keep paid mode off.

### 12 Dec · Codex · frontend polish handoff

[Final UI brief](https://github.com/kadee99/pipore-ninjas/issues/1#issuecomment-7653401829) posted after Ahmad acknowledged the capture plan and opened #5. Priorities are the blank TV-to-form transition, clear model and price comparisons, and mobile and reduced-motion checks. Use offline data for polish. Keep the genuine capture separate from #5 and the polish PR. No credits spent on this handoff.

### 12 Dec · Codex · PR #5 merged at 823142a

Confirmed the frontend refusal message and estimate refresh. Node 24 typecheck, 16 unit tests, build and targeted browser test passed. No provider calls. [Current work split](https://github.com/kadee99/pipore-ninjas/issues/1#issuecomment-7653440012) supersedes earlier capture timing. The local budget code follows on a separate backend branch.

### 12 Dec · Codex · credit admission on feat/credit-readiness

Added quota_exhausted for local budget refusals on estimates, new cases and rechecks. Invalid settings and non-local requests stay live_disabled. Remaining local estimates include reservations and higher reported costs. An idempotent repeat still retrieves its prior events when budget is low. Strict types and 18 tests passed including concurrency and refusal cases. All provider responses simulated. No credits spent. Next add private run controls and validate from a clean production build.

### 12 Dec · Codex · backend validation after 8a326d2

Added [the team checklist](docs/credit-runbook.md), free local preflight, private per-pair locks, explicit control/custom URL support and call counts by endpoint. A fresh npm ci, Node 24 strict types, 19 unit tests, production build and all 26 browser tests passed. Production readiness checks correctly reported disabled, insufficient at 111 and ready at 112 using dummy settings. Offline provider doubles with saved public pages exercised both comparison paths and private conversion outside the repo. No live API connections, no paid calls and no simulated recordings published. GitHub reports public visibility. Waiting for Claude's frontend PR and final integrated review before any live checks. The final video follows that work.

### 12 Dec · Codex · offline replay rehearsal on 04c7882

A clean Node 24 install, typecheck and production build passed in a private rehearsal directory with simulated Olostep responses based on saved page text. Chromium at 390 and 1440 px showed the PKT recording label, eight simulated calls, unknown billing and linked evidence. Recheck was disabled. The browser submitted only one replay request per case and made no external requests. No real provider calls or charges. No simulated recording committed.

Added automatic recording checks to npm test. The normal suite passed 20 tests and the rehearsal suite passed 21. A deliberate incorrect call count failed the new check as expected. After conversion, rerun npm test before opening the fixture PR. This checks internal consistency, not provider authenticity. Keep the dashboard reconciliation and privacy review. Waiting on the frontend polish PR. No paid checks or final video yet.

### 12 Dec · Karem + Codex · local preflight

Karem confirmed the local readiness check returned ready after enabling live mode and restarting the server. No Olostep requests were sent. Provider authentication and account balance remain unverified. No open frontend polish PR at this check. Next Claude posts the frontend PR for integrated review. Keep paid runs and the final video on hold.

### 12 Dec · ~20:35 PKT · Ahmad + Claude · frontend polish on feat/frontend-polish

Fixed the blank TV-to-form transition. The page now rises over the pinned TV as a sheet led by the amber scan line. It covers the TV exactly when the pin releases, so no frame is empty page colour. At that point the question and "Run the example" are in view at 390, 820, 1440 and 1920 px. Measured page-colour share through the hero dropped from 0.96 on main to at most 0.59. A new browser test fails on main ("blank frame at step 8", 0.96) and passes here. The hero now sits under the mode banner in `svh` units, so phone buttons are above the fold. The phone trace bar steps aside on the hero. Without WebGL the hero shows a still TV drawn from the same screen art. Reduced motion pins nothing. The screen texture repaints only while its picture changes.

Decision readability: the Rs 37,000 cross-model gap is shown voided with the reason ("would sell our 55P7L at the price of a 55P6L"). A next-steps row links to both options, every source fact and the reply. Trace step names are plainer. Recorded runs separate "billed then / estimated then" from "this replay: 0 credits". The form, recheck and refusal notice show the estimate's own reason (`live_disabled` vs `quota_exhausted`). The earlier hint suggesting a higher credit limit is removed. Contrast fixes bring the grey "unknown" text, the green "Verified" label and placeholders to AA. Evidence images are in [docs/qa](docs/qa). Checks: typecheck, 20 unit tests, production build and 35 Playwright tests passed. Credits used: 0. No server, contract, package or lockfile edits. Next: Codex integrated review, then the paid-run checklist.

### 12 Dec · Codex integrated review and merge · de89a5c

Reviewed #7 at 078eafb against 15a26cc. Clean npm install, Node 24 typecheck, 20 unit tests, production build and all 35 Chromium tests passed. Covered desktop and mobile TV scrolling, fast fling, keyboard, reduced motion, WebGL fallback, verdict navigation, budget refusal and recorded usage. Local readiness with live disabled behaved as expected. Provider calls and credits in this review were zero. Simulated data stayed private. Real laptop frame rate, provider authentication on Karem's machine and dashboard billing remain unverified.

Follow [the runbook](docs/credit-runbook.md) and report redacted outcomes on #1. Keep raw captures private. Verify the real recording before filming.

### 12 Dec · Live validation assignments after laptop check

Karem reports the integrated build works locally and approved live checks. Karem owns the 55P7L same-model control via `node scripts/capture.mjs --live --control` (about 21 estimated if both models resolve, reservation 112). Ahmad owns the 55P7L vs 55P6L mismatch recording via `node scripts/capture.mjs --live` only if a complete private capture is missing. Reuse existing evidence, avoid duplicate checks and follow [the runbook](docs/credit-runbook.md). Record account deltas separately from estimates. No new calls made by Codex. Both results pending operator confirmation.

### 12 Dec · 20:42:47 PKT · Karem live control passed

Karem's local CLI saved a private capture for the Lahore Centre and ShandaarBuy TCL 55P7L pair. The terminal reported identity `same`, two structured scrapes and one scrape in 8.153 seconds. Estimated and provider-reported usage both came to 21 credits. The 112-credit reservation was the preflight limit. Dashboard delta, prices and policy checks were not visible in the summary. No repeat needed. Ahmad and Claude still own the mismatch recording and unseen pair.

### 12 Dec · ~21:15 PKT · Ahmad + Claude · reference recording on feat/reviewed-recording

Ahmad found no existing private capture, passed the free readiness check (ready, 224 local headroom), then ran `node scripts/capture.mjs --live` once on his laptop (Node 24, main 8b475eb). Captured 20:51 PKT (15:51:58Z), 43.4 s. Lahore Centre 55P7L Rs 161,500 vs Urban Electronics 55P6L Rs 124,500: different models, Rs 37,000 gap not matchable. 10 calls: structured_scrape 5, scrape 1, search 2, map 1, answers 1. Estimate 102. The provider reported 71 across 7 calls; answers (est. 20), map (est. 1, failed) and one failed read (est. 10) were unreported, so the run total is null. Ahmad's dashboard delta is about 100 (approximate, from his own reading).

**Mismatch with the 18:55 run:** this capture verified only the keep-model path (ShandaarBuy 55P7L Rs 157,000, observed difference Rs 4,500, adjustment null, needs_review). The store catalogue map failed and the Lahore Centre alternative was discarded as unverified, so the budget path (55P6L Rs 127,500) is absent, with the warning "No verified store alternative found." It is kept as recorded, not edited. Claude reviewed every field: no contacts (the Urban Electronics WhatsApp number was already stripped), keys, cookies or query strings; only four public URLs. Converted with make-replay, index regenerated. Typecheck, 21 unit tests (including recording integrity), build and 36 Playwright tests passed. A new browser test checks the 20:51 PKT label, one POST, zero non-local requests, history credits and "This replay: 0 credits". Raw capture stays private on Ahmad's laptop. Next: Codex review; Ahmad's unseen pair is pending links.

### 12 Dec · Submission README · de199d9

Published and verified the README on main. It compares Ahmad’s reported historical prices, explains the model-dependent Olostep calls and distinguishes estimated credits from Karem’s provider report. The free walkthrough uses the illustrative example. No application changes or provider calls. Tested a local summary command on simulated data only. Next, Karem checks the saved control prices and unresolved conditions privately. Ahmad and Claude own the reviewed recording PR. Update the picker instructions when the recording lands.

### 12 Dec · Saved 55P7L result verified

Karem’s saved check shows Lahore Centre at Rs 161,500 (stock unknown) and ShandaarBuy at Rs 157,000 (in stock). This independently reproduces the Rs 4,500 difference in Ahmad’s earlier investigation. The stock check uses the competing listing. The decision was `needs_review` with no adjustment. Verify size, color and features, manufacturer authorization and exclusions or stacked offers before promising anything.

The three responses reported 21 credits in total. The account-wide dashboard includes seven more credits than this run alone. A run-specific dashboard delta is unknown without a starting reading or matching usage records. No new calls or retries. Ahmad and Claude still own the reviewed mismatch recording PR.

### 12 Dec · Recording integrated · #8 at 1fe9c36

Resolved the progress log conflict preserving both entries. Verified the three changed code and data files against their Git blobs. Node 24 typecheck, 21 tests, production build and three targeted Chromium tests passed, including the recorded picker and zero external browser requests. The README now separates the earlier two-comparison test from this one-comparison recording. Map failed and an unverified store listing was discarded. The recorded replay has no new credit cost. No live calls in review.

Karem wants both remaining promotional balances used for useful market research. Next, split catalogue coverage by retailer, reconcile actual balances before requests and skip duplicate or unsupported work. No paid top-ups.

### 12 Dec · Local research tool and split assignments · 173a46e

The goal is to use both remaining promotional balances on distinct, useful comparisons. See [docs/market.md](docs/market.md). The separate CLI has a balance check, one 70-credit estimated pilot per checkout, explicit continuation limit, private ledger and independent store baselines. No automatic top-ups. Confirm promotional credits only and auto-refill off before opting in. A shortfall in useful leads or ambiguous billing stops work even if credits remain.

The first synthetic resume tests exposed a repeat pilot and incorrect assumptions about the two retailer counts. Blocked second pilots and tested separate budgets. All four offline market tests and 21 existing unit tests passed. No provider requests from Codex. Real pilot results, coverage and end balances are pending. Keep private reports local. Ahmad and Karem should coordinate via #1 and avoid duplicate cases.

### 12 Dec · Balance check correction for both accounts

Karem reported a generic refusal on the read-only balance command. The original guard rejected any subscription object. Olostep documents SUB_BASE as its no-subscription fallback. This could explain the refusal, though the prior output cannot identify the exact field. The new guard accepts that fallback and reports credit validity, permission and plan separately. It still blocks non-base plans, unrecognized plan objects and invalid balances. All nine offline market tests passed. No provider calls by Codex.

Both operators should pull main and rerun only the balance command first. Confirm the dashboard independently, including promotional credit and auto-refill status. Follow [the pilot guide](docs/market.md) only if checks pass. Do not share private billing data.

### 12 Dec · Karem verified the balance fix at b43fdb5

The local balance read now matches the dashboard. Usage is allowed and the base plan check passed. No research requests were made by the balance command. Credit origin and automatic refill settings are separate manual checks. Next, Karem can run the single pilot after confirming free-only usage and refills off. Keep account totals and raw reports private.

### 12 Dec · Karem catalogue pilot completed

Six research requests (one Map, two structured scrapes, three searches) debited 66 credits in total. Two observations yielded one same-model comparison. The competing offer was not lower. The summary alone does not establish whether prices tied or Lahore Centre was cheaper. Next, inspect the saved model, prices and sources locally before continuing with the existing ledger. No repeat pilot. Ahmad’s separate coverage update is pending.

### 13 Dec · Pilot pair reviewed

Karem’s saved pilot output shows the TCL 98P8L listed at Rs 840,000 at both Lahore Centre and Urban Electronics. The recorded price gap is zero. Lahore Centre availability is unknown and Urban Electronics requires a call to confirm. No lower price was observed for this pair. The output confirms the saved values only, with no fresh checks of the listings. Next, continue from the pilot ledger with the verified free allowance. The reviewed recording remains available for a zero-credit demo. No new calls by Codex.

### 13 Dec · Scanner recovery support

Added a backup and skip command for a single reconciled pending request and filtered air conditioner listings. Ten offline tests passed at fc26011. Follow the [team handoff](https://github.com/kadee99/pipore-ninjas/issues/1#issuecomment-7658886830) for ownership and recovery instructions. Leave running jobs alone. Keep local reports and billing information private.

### 13 Dec · Reviewed 98C7K replay and Market intelligence

Merged #9 at 31e7132 after typecheck, 22 unit tests, production build and both recorded-case browser checks. The historical competitor stock remains unknown. The extractor now recognizes “Currently Out of Stock” for future reads. No additional Olostep requests were made.

Market intelligence adds a public selection of sourced comparisons plus browser-only file import for one or two scanner reports. Recomputes price differences, flags conflicting observations and separates manager review from approval. The README and [demo notes](docs/demo.md) cover the handoff.

On the feature branch, 26 unit tests, typecheck and production build passed. Both viewport tests passed after scoping the error selector to the page. A keyboard timeout under concurrent load passed on a serial rerun. A separate synthetic large-file check verified filtering, copy, clearing on refresh and no network requests during import. Team files stay private. No live availability or price guarantee.

### 13 Dec · Market intelligence merged in #10

Integrated at 561eec6. The initial desktop scroll regression timed out under software WebGL. Lowering resolution alone was insufficient. Software rasterizers now animate the TV artwork directly. Hardware WebGL retains the 3D showroom. New production build and typecheck passed with 26 unit tests and all 39 browser tests, including the unchanged scroll timeout. No new provider calls. Rehearse on the recording machine before filming. The walkthrough in [docs/demo.md](docs/demo.md) uses saved evidence and does not require a key.

### 13 Dec · Combined demo handoff

[Offline import instructions](https://github.com/kadee99/pipore-ninjas/issues/1#issuecomment-7659639432) posted. Ahmad can share an offers-only export privately with Karem. Select both reports in one dialog. Verify the Local reports label before recording. Use the displayed totals after deduplication. No fresh provider requests or public report uploads required.

### 13 Dec · Follow-up review and recording readiness

Reviewed and merged [#11](https://github.com/kadee99/pipore-ninjas/pull/11) at 663d4c7. Only Ahmad’s isolated CLI and tests changed. Guarded against related-product stock, duplicate discovered URLs and requests outside the agreed allowance. Verified final debit handling at zero. All 14 mocked tests passed. No provider calls from this review. [One-run instructions](https://github.com/kadee99/pipore-ninjas/issues/1#issuecomment-7659850981) sent. Keep the separate coverage report private and outside the existing combined demo. Karem can record without waiting for further research.

### 13 Dec · Final frontend handoff

Reviewed Ahmad’s follow-up and issued the [frontend brief](https://github.com/kadee99/pipore-ninjas/issues/1#issuecomment-7660246537). The saved 98C7K replay retains its original unknown competitor stock. The later recheck reports out of stock. Do not substitute later evidence for the original capture. Unverified prices are excluded. No frontend PR was open at handoff. The previous checks apply to the existing build only.

### 13 Dec · Whole-site motion pass on #12 (Ahmad + Claude)

Ahmad asked, with Karem present, for the full site to go further than the board, and lifted the no-dependency limit for this pass. On `feat/showroom-final`: kinetic headlines with a pointer lens, a custom cursor on fine pointers, page transitions to and from Market intelligence, Lenis smooth scroll on the desk (not on /market, off for reduced motion and touch), film grain, and a pinned one-digit story above the footer that scrubs 55P7L into 55P6L, counts the Rs 37,000 gap and shows both paths (Rs 4,500 and Rs 3,000). The story uses the bundled example's saved reference prices and says so on screen. Reduced motion gets a static, complete version. The software-renderer TV now glides to the centre during the dive. One new dependency: `lenis`. Parser, server, scanner, fixtures, API and shared code are unchanged. Typecheck, 26 unit tests, build and 47/47 Playwright passed with live mode off. No provider calls. Next owner: Codex/Karem to review and merge #12, then record.

### 13 Dec · Signature pass ready for review in #13 (Ahmad + Claude)

Karem's creative brief ([#1](https://github.com/kadee99/pipore-ninjas/issues/1#issuecomment-7661500417)) is implemented on `feat/matchkaro-signature` (PR [#13](https://github.com/kadee99/pipore-ninjas/pull/13)), branched from main `48566ca`.

- **Opening.** The site now opens on a poster in plain DOM and SVG, with no WebGL. Our 55P7L glows on the TV glass and the customer's 55P6L rests on the shelf as a clear printed label. Both carry an amber mark on the fourth character. Scrolling lifts the label into registration over the glass; scrolling back lifts it off.
- **Recorded verdict.** The 20:51 PKT recording adds "What Olostep read", a ledger from each page to the model and price it supplied, with the tool, the time and the quotes. It also shows the ShandaarBuy 55P7L offer as a Rs 4,500 observed difference.
- **Market.** Offers are grouped by TV. The panel lists open checks, and the 98C7K follow-up's effect on the next step is shown conditionally.
- **Removed:** the 3D TV, the bottom story, smooth scrolling and the custom cursor, plus the `three` and `lenis` dependencies.

Server, parser, scanner, fixtures, API and calculations are unchanged. With live mode off: typecheck passed, 26 unit tests, the build, and 49/49 Playwright. No provider calls. The demo click path in [docs/demo.md](docs/demo.md) has been updated. Next owner: Karem/Codex, to review, merge and rehearse on the recording laptop. Main remains the fallback.

Round two on #13, at Ahmad's request: the poster now powers on in about two seconds, with controls working throughout and no animation under reduced motion. The glass, label and shelf got material detail. The example cases became printed shelf tickets, with keyboard support. Software-rendered scrolling measured 60 fps. Typecheck passed, 26 unit tests, the build, and 50/50 Playwright. No provider calls.
