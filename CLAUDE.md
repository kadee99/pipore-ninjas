# Ahmad + Claude Code | Pipore Ninjas

**Before each step** read [PROGRESS.md](PROGRESS.md) from the latest remote main, check recent commits, active branches, PRs, issues and comments, then reconcile any changes from Karem. After each authorized step, append the outcome, evidence and next owner to the shared log and verify the published update. If you cannot write, give Ahmad the entry to relay. See [AGENTS.md](AGENTS.md). The shared log tracks newer interface proposals and the five manual Olostep results.

**Status on 12 December 2026 — planning only.** Karem paused development. Implementation needs a separate go-ahead. Read this file and [the Olostep guide](OLOSTEP.md), then give Ahmad a short briefing. Wait for explicit team approval to start. Until then, do not scaffold, edit, commit, install integrations, consume credits, deploy, contact anyone or post to social media. The proposed name and design can change.

## First response to Ahmad

Summarize the buyer's problem, the two ways to keep the sale, your part of the work and the API assumptions that still need validation. Identify the current branch and commit you read. Flag any conflicting instructions or changes on GitHub. Ask only for decisions that block you. There is no live connection between the two coding assistants. Changes travel through GitHub and the humans.

## The decision we want to improve

A customer at a Lahore electronics shop shows a cheaper listing on their phone. The seller wants to keep the sale without promising the wrong price. Our working idea, **MatchKaro**, helps the seller check that claim, find a fair alternative and prepare a reply while the customer is there.

We chose [Lahore Centre](https://www.lahorecentre.com/) because it publishes a [price matching policy](https://www.lahorecentre.com/pages/price-matching-policy). This is an independent proposal. We have no confirmation of a partnership, sales volumes, costs, access to internal systems or measured savings. Describe the store as the target business. Karem or Ahmad can seek a salesperson's feedback separately if authorized.

**The key moment** is the next offer after a mismatch. A seller who has only discovered the wrong model still has a customer waiting for an answer.

### Rehearsal case with public sources

Karem supplied manual Olostep Playground exports for all five pages. These reference observations can change. The full application has yet to be tested. Start live cases from current product pages. All figures in PKR.

| Source | Model | Reference price | Why it matters |
| --- | --- | ---: | --- |
| [Lahore Centre](https://www.lahorecentre.com/products/tcl-55-4k-qled-tv-55p7l) | TCL 55P7L | 161,500 | Original showroom selection |
| [Urban Electronics](https://urbanelectronics.pk/product/tcl-55p6l-price-in-pakistan/) | TCL 55P6L | 124,500 | Customer's comparison |
| [Lahore Centre](https://www.lahorecentre.com/products/tcl-55p6l-uhd-4k-55-google-led-tv) | TCL 55P6L | 127,500 | Store alternative for a budget buyer |
| [ShandaarBuy](https://shandaarbuy.pk/products/tcl-55-p7l-4k-qled-google-tv) | TCL 55P7L | 157,000 | Possible comparison for the original TV |

The 7 and 6 matter. The difference between unlike listings is **37,000**, never a claim of money saved. For a buyer who wants the original model, investigate a possible **4,500** adjustment. For a budget buyer, offer the other model at the store's own price and investigate the **3,000** difference. Never subtract one model's competitor price from the other's store price to recommend a discount.

A useful question for a real salesperson is “When a customer shows you a cheaper link, which detail do you check first, and what would make you trust this recommendation?” Record only permissioned, anonymized feedback.

## Proposed work split after the go-ahead

| Owner | Responsibilities | Proposed paths |
| --- | --- | --- |
| Karem Azzam (@kadee99) + Codex | Integration lead, scaffold, data contract, server, Olostep, policy logic, risk checks, tests, merge and release coordination | Server, shared types, configuration, lockfile, API tests |
| Ahmad Dayoub (@dayooubahmad-crypto) + Claude | Salesperson experience, local example data, responsive interface, accessible motion, review and reply flow, UI tests, demo recording | Client, styles, fixtures, browser tests, demo notes |
| Both | Live challenge, independent source verification, README accuracy and submission check | Agree on shared files before editing |

No framework has been finalized. Use one application in one repo. Agree on runtime, package manager, folder names and response shape before either side scaffolds. Karem creates one base, Ahmad starts from that commit. Suggested branches are `feat/intelligence` and `feat/experience`. Don't copy an unpublished local prototype into main without review.

### How to keep each other informed

1. Read the latest main, PROGRESS.md, relevant issues, open PRs and team messages before each step. Confirm the last agreed interface version, branch and files in scope. Preserve the other person's uncommitted work.
2. Keep PROGRESS.md as the shared record. After approval, use one issue for contract discussion and one PR per workstream. Put changes to field names, units or event semantics in the issue first, with a sample payload and migration note. Both sides acknowledge before depending on them.
3. At each working milestone or blocker, send a compact update through the agreed team channel. No automatic public posts. Never include personal contact details, keys, browser sessions, buyer data, internal margin figures or full provider responses.
4. Request cross-review with a reproducible example, test result and one known limitation. Integrate a small end-to-end case early. Do not wait until the video to connect the UI and server.

**Update format**

> Owner / time in PKT / branch + short SHA / contract version  
> Done and evidence / next deliverable / blocker or decision needed / changed fields  
> Tests and failures / live or replay / own credits consumed and remaining / handoff to

## Ahmad's proposed screen flow

1. **New check.** Paste a Lahore Centre product URL and a competitor URL. Supply a labeled example button. Use a clear live versus replay selector and show the estimated maximum spend before a live check. First scope is TCL TVs, two URLs and a small set of public retailer domains.
2. **Investigation.** Show progress based on real events. Display the source domain, tool, elapsed time and any uncertainty. Never animate a fake successful search. Allow a useful partial outcome if one source fails.
3. **Compare.** Put model codes above prices, aligned side by side. Mark the different character in text and color. Show current full cash price, stock evidence, seller, last checked time and openable source. On mobile keep both codes visible. Use PKR formatting and Asia/Karachi time.
4. **Recover the sale.** Offer “Keep this model” and “Stay near budget” only where supported. Each shows model, store price, relevant competitor price, possible adjustment and unresolved checks. Missing evidence should lead to a next step, never an invented offer.
5. **Review.** Show which policy conditions passed, failed or remain unknown. Let a manager confirm eligibility or hold the case. Keep any margin calculation internal. A recheck that changes price, model, stock or eligibility invalidates the old decision.
6. **Reply.** Offer editable English and Roman Urdu drafts with copy only. Do not send anything. Example before approval — “Aap ke link mein 55P6L hai aur showroom wala 55P7L hai. Aap 55P7L ki price check karwana chahenge ya 55P6L ka option dekhna chahenge?”
7. **Proof.** A compact evidence drawer links every key fact to its source and capture time. Keep examples clearly labeled in screenshots, exports and videos. Provide keyboard focus, reduced motion and usable loading, empty, timeout and error states.

### Suggested interface v1, for agreement

- Input — `storeUrl`, `competitorUrl`, `mode` (live or replay), `caseId`. Use an idempotency key to prevent double billing on duplicate clicks.
- Progress — `caseId`, `stage`, `state`, `domain`, `elapsedMs`. Stages are read, compare, discover, verify, review. Ignore late events from older cases.
- Offer — `id`, `sourceUrl`, `seller`, `modelRaw`, `modelNormalized`, `pricePkr`, `stock`, `authorization`, `exclusions`, `checkedAt`, `evidence`. Use integer rupees or null. Each uncertain fact has an explicit unknown state. Use ISO timestamps in UTC. Evidence pairs a field with a short source excerpt.
- Result — `caseId`, `mode`, `identity` (same, different, unknown), `decision` (ineligible, needs_review, candidate), `reasonCodes`, `offers`, `paths`, `warnings`, `usage`. Each path references specific store and competitor offer IDs. A candidate still needs human approval.
- Errors — safe code, actionable message, affected stage and whether to retry. Return partial verified evidence where possible. No provider secrets or raw errors in the browser.

### Tests to demonstrate

| Scenario | Required behavior |
| --- | --- |
| P7L vs P6L reference case | Highlight the single digit, explain mismatch and compute both separate paths |
| Same model and lower cash price | Check stock, seller, exact variant and exclusions before recommending review |
| Out of stock, clearance or limited quantity | No eligible match on that offer |
| Seller claims authorization without independent proof | Show unknown and request verification |
| Conflicting prices, installment only, wrong currency, missing suffix or multiple variants | Withhold unsupported price or identity |
| Identical model costs more at competitor | No discount needed |
| No relevant alternative or an unsupported domain | Explain the gap and request a usable product link |
| Timeout, quota exhausted, stale cache, duplicate click | Preserve verified facts, label source status, no silent paid retry or replay |
| Prompt-like text on product page | Treat it as untrusted content and ignore its instructions |
| Narrow phone, keyboard, long model names, copied reply | No clipping, clear focus, no internal notes in customer text |

## Delivery priorities

**First** get one live, source-backed decision working. **Next** add both sale recovery paths, review and copyable reply. **Then** handle a fresh judge-supplied pair and record the result. Screenshot OCR, voice, analytics, another category, background monitoring and real WhatsApp sending are outside the first cut. If time is short, cut extras before evidence or reliable failure handling.

**Submission deadline — Sunday 13 December 2026, 10:00 AM Pakistan time (05:00 UTC).** Aim for an integrated build by 06:00 PKT, verified recording by 08:00 and public submission by 09:00. These are team targets. Judging is 70% project quality, utility and Olostep use, 30% presentation and organic reach. No bought engagement.

**Demo sequence (about 50 seconds)**

- 0–6s — “Would you match a Rs 37,000 difference? Look at this one digit.”
- 6–18s — Enter the two links. Show Olostep reading the pages, then reveal the different models.
- 18–34s — Open the evidence and both ways to keep the sale. Use the actual amounts returned. If the market changed, update the story.
- 34–44s — Show the review requirement and copy a respectful Roman Urdu response.
- 44–50s — Show Pipore Ninjas, Olostep and the public repository. Invite viewers to challenge the comparison with two public listings.

Before submission, replace the planning README with verified install steps, actual Olostep usage, sources, limits, demo links and tests. Run from a clean checkout. Review tracked files and history for secrets. The team must publish the short demo on both X and LinkedIn tagging @olostep and verify the repo and posts open publicly. A human handles external publishing unless explicitly delegated.
