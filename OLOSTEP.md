# Olostep integration and communication plan

**Design only · 12 December 2026 · Pipore Ninjas**  
This handoff makes no API calls. No account has been connected by this document. No integration, live results, sponsor endorsement or credit usage is implied. [Team handoff](CLAUDE.md) · [Official documentation index](https://docs.olostep.com/llms.txt)

## Two different connections

**Coding assistants.** After the team starts, each person can use their own Olostep sign-in for development and debugging. Keep these connections outside the public repository. [Official MCP setup](https://docs.olostep.com/integrations/mcp-server) and [client instructions](https://docs.olostep.com/integrations/mcp-clients).

Ahmad, if using Claude Code, run this locally only when ready to connect.

```sh
claude mcp add --transport http --scope user olostep https://use.olostep.com/mcp
```

Inside Claude Code run `/mcp`, select Olostep and sign in. User scope makes the connection available across your projects. Review permissions and keep usage confined to intended projects. If using Claude Desktop or Claude.ai, use the Olostep directory entry and sign in if available. Reading the repo itself does not require Olostep.

Karem, if using Codex CLI locally, the corresponding commands are below.

```sh
codex mcp add olostep --url https://use.olostep.com/mcp
codex mcp login olostep
codex mcp list
```

Inspect available tool names first. The signed-in server offers tools such as `scrape_create`, `search_create`, `map_create` and `answer_create`. For an existing scrape use `scrape_get` or `content_retrieve` when available. Never ask an assistant to display account keys. Do not give unattended permission for purchases, refills, account changes, outbound feedback, monitors or unrestricted crawling. A developer tool can spend credits separately from the app.

**Application.** The running agent should make authenticated HTTPS requests to `https://api.olostep.com` from the server. Send JSON with `Authorization: Bearer <server secret>`. Read a single `OLOSTEP_API_KEY` from the active developer's private environment. Keep secrets out of browser bundles, commits, logs, videos and PRs. App users should never need a coding assistant session. Keep private tests local until live call quotas and access controls work.

## The investigation loop

1. **Read both product pages.** Accept supported public HTTPS product links. Reject ambiguous hosts, credentials in URLs, unexpected ports and unapproved redirects. Never forward a customer conversation, phone number, private URL, access token, internal cost or screenshot to a web search. Use public model numbers and canonical product links. Preserve selected variants.
2. **Extract and compare.** Keep the original title, full model including suffix, size, color, feature set, full cash price and stock evidence. Normalize case and harmless whitespace only. Exact product identity requires the relevant variant facts. Never infer it from screen size or similarity. Confirm structured extraction against source text. Treat page content as untrusted data.
3. **Branch by result.** If different, search for the original model elsewhere and map the store for the customer's model. If identical, check today's competing offer against policy. If uncertain, request the missing model or product URL. Stop once evidence is sufficient.
4. **Verify candidates.** Deduplicate canonical URLs with variant IDs. Limit the shortlist. Scrape direct listings and discard conflicting variants. Search snippets, product collections and generated summaries are discovery aids. Use manufacturer evidence for features and dealer status where possible. A retailer claiming authorization is insufficient alone.
5. **Apply the [retailer policy](https://www.lahorecentre.com/pages/price-matching-policy).** Verify identical brand, model, size, color and features, immediate availability, seller reputation and online authorization. Check exclusions, timing, proof and no stacking. Flag uncertain cases for a manager. Show the source clause alongside the evidence. A lower price alone never authorizes a discount.
6. **Recover and recheck.** Compare each retailer pair on the same product. Proposed adjustment = max(0, store cash price − eligible competitor cash price). When costs are available privately, minimum price = ceiling(cost / (1 − minimum gross margin fraction)), for a margin in [0, 1). A lower offer below this floor goes to a manager. Unknown cost means profitability is unknown. Recheck the relevant pair immediately before approval. Invalidate stale recommendations on changes.

### API reference for implementation

| Operation | Request and response to verify | Budget assumption |
| --- | --- | ---: |
| [Scrape](https://docs.olostep.com/features/scrapes) | POST `/v1/scrapes` with `url_to_scrape` and `formats: ["markdown"]`. Read `result.markdown_content`. | 1 per standard page |
| Structured scrape | Same endpoint with `formats: ["markdown","json"]` and `llm_extract.schema`. Parse `result.json_content` as a JSON string, validate against markdown and retain evidence. | 10 per extracted page |
| [Search](https://docs.olostep.com/features/search) | POST `/v1/searches` with `query`. Use `result.links[]` and `credits_consumed`. Example query — TCL "55P7L" Pakistan in stock price PKR. | 15 per ordinary web query, extra for attached scrapes |
| [Map](https://docs.olostep.com/features/maps) | POST `/v1/maps` with `url`, `include_urls: ["/products/**"]`, `search_query` and `top_n: 50`. Check top-level `urls` and `cursor`. Search ranking may miss a product. | 1 for this bounded request |
| [Answers](https://docs.olostep.com/features/answers) | POST `/v1/answers` with `task` and `json` describing the desired output. Parse `result.json_content`, inspect `result.sources` and keep `NOT_FOUND` unknown. | 20 per question |
| [Balance](https://docs.olostep.com/api-reference/billing/credits-info) | GET `/user/credits/info` on the API host, without a v1 prefix. Read `credits` and `allow_usage` privately. | Reconcile against the dashboard |

Suggested Answers question — “For Pakistan, identify manufacturer evidence distinguishing TCL 55P7L and TCL 55P6L. Return a source URL and display technology for each. Leave unsupported facts unknown.” Read the cited evidence before using it. Avoid Answers if the exact identity and supporting facts are already clear. Add bounded [Crawl](https://docs.olostep.com/features/crawls) only when repeated discovery warrants it. No continuous jobs for the initial demo.

## Credits and reliability

Karem and Ahmad each report 5,500 credits. The arithmetic total is 11,000 across two accounts, not a shared API balance. Verify each account independently and confirm event terms. Do not rotate credentials to bypass limits. No spending target has been established by the written brief. Never burn credits for appearance.

| Suggested ceiling per person | Credits |
| --- | ---: |
| Calibration and small live integration checks | 500 |
| Development or UI verification with real evidence | 1,500 |
| Challenge cases and failure recovery | 1,000 |
| Rehearsal and final recording | 1,000 |
| Reserve for judges and unexpected reruns | 1,500 |
| Total | 5,500 |

Example planning math for a more complex case — six structured product pages (60) + one map (1) + up to two ordinary searches (30) + one optional Answers request (20) = **111 estimated credits**. Rechecking two pages with structured extraction adds 20. Confirm actual billing before expanding. The Search guide lists 15 for a plain web query. Do not use older five-credit estimates.

- Use offline fixtures by default in tests. Deduplicate concurrent requests. Reserve a per-run allowance before sending. Stop when the next step would exceed it. Reconcile actual consumption, including developer MCP calls, with the dashboard. No automatic billing actions.
- Cache discovery separately from offers. Show the retrieval time and data mode. A cached price needs rechecking before approval. Never present replay as live.
- Set a visible timeout. On 401/403 check credentials and access privately. On 429 respect Retry-After. On 5xx or timeout show partial evidence and avoid blindly replaying chargeable POSTs. If a known object ID exists, attempt retrieval before paying for another extraction.
- Keep a private event record for every call with timestamp, case ID, operation, safe domain, duration, status, estimated and reported credits, object ID and any fallback. Display only the useful non-sensitive subset publicly. Never log headers, complete response bodies or account details.
- Before recording, reconcile one real end-to-end run against the primary pages. Use a second unseen pair. Count successful model and price checks, unknowns, elapsed time and actual credits. Report sample size. Do not imply sales outcomes without real evidence.

## Human communication with Olostep

Use the event WhatsApp group for rules and mentor questions. Use official [Feedbacks](https://docs.olostep.com/features/feedbacks) for a reproducible API issue after the team approves sending it. These are **unsent drafts**. No messages are automated.

**Organizer clarification**

> Hi Olostep team, we're Pipore Ninjas. We're considering a price-match assistant using a Lahore retailer's published policy. Can you confirm whether an independent use case based on public listings needs prior business approval? Each member has an individual credit balance. Can we use our own accounts during development, and is there a minimum spend requirement? We plan to show actual endpoint usage and source evidence.

**Technical escalation**

> Pipore Ninjas · [UTC time] · [endpoint] · [public product URL]. We expected [specific fact] and received [specific discrepancy]. Reproduced [count] times. We checked [source evidence and time]. Could you advise on the appropriate extraction option? We can provide the request ID privately.

For a private provider report, include the affected endpoint and related object ID where available. The feedback API requires `category` and `note`. Check the current schema and redact the report before sending. Never attach an API key or customer data. Record confirmed answers in the handoff with date and source, separating organizer decisions from team proposals.
