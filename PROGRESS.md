# Pipore Ninjas · Shared progress

**Read this from the latest main before each project step.** Update the current state and append a dated entry after each meaningful step, including tests, failures, decisions, fixes and handoffs. [Claude instructions](CLAUDE.md) · [Olostep guide](OLOSTEP.md) · [Open PRs](https://github.com/kadee99/pipore-ninjas/pulls) · [Issues](https://github.com/kadee99/pipore-ninjas/issues)

## Current state · 12 Dec 2026 · PKT

**Planning only. All five reference pages yielded usable Markdown.** No go-ahead for application development yet. No end-to-end app test, approved discount or verified savings. Source observations below are from manual Olostep Playground exports supplied by Karem. Capture timestamps, provider IDs and account debits were not supplied.

| Next owner | Next step |
| --- | --- |
| Ahmad + Claude | Read the interface proposal below. Confirm the streaming method, gap vs adjustment, evidence requirements and folder boundaries. Flag blockers before coding. |
| Karem + Codex | After Karem's go-ahead, publish one shared scaffold and validated types. Record the base commit here so Ahmad can branch from it. |
| Both | Confirm the changed interface together. First integration target is two product links, actual Olostep events, extracted evidence and a model verdict. |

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

## Interface handoff · proposed v1, awaiting acknowledgment

- **D1–D2** · One Next.js App Router project, Node 24, strict TypeScript, npm and a single package-lock.json.
- **D3** · Stream SSE directly from POST /api/cases with fetch. First event accepted, then stage and tool updates, then result or error. Include caseId, mode and sequence. No separate GET stream. Reconnect through GET /api/cases/:id. Reserve idempotency keys before spending. Never retry a paid request blindly.
- **D4–D5** · shared/contract.ts with Zod. Tailwind v4, motion, Vitest and Playwright. Each verified fact must link to evidence. Unknown or conflicting values are null. Use integer PKR. Keep gapPkr separate from adjustmentPkr.
- **D6–D7** · Proposed Vercel preview, public replay and gated live runs. Hosted live requires persistent shared state and usage limits. Publish a base SHA before parallel branches. The build clock starts on approval.
- **Scope** · Live requires storeUrl and competitorUrl. Replay takes replayId with explicit illustrative or recorded provenance. Unknown capture times remain null. Include mode on every event. Recheck and review require resultVersion, reject stale approvals, keep notes and margin data private. Screenshot OCR is deferred.
- **Ownership** · Karem/Codex owns feat/intelligence, app/api, server, shared, root layout, dependencies and config. Ahmad/Claude owns feat/experience, app/(desk), components, styles, fixtures/replay, e2e and docs/demo.md. Only app/(desk)/page.tsx serves the root page. Both branches are planned.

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
