# MatchKaro · Pipore Ninjas

Karem Azzam and Ahmad Dayoub · Independent prototype for a Lahore electronics counter. A shopper brings a cheaper listing. The agent checks whether the products match and looks for two ways to keep the sale.

[Frontend start instructions](FRONTEND.md) · [Progress](PROGRESS.md) · [Olostep](OLOSTEP.md) · [Coordination](https://github.com/kadee99/pipore-ninjas/issues/1)

Use Node 24. Run `npm ci`, `npm run typecheck`, `npm test`, `npm run build`, then `npm start`. See /api/replays and FRONTEND.md for the example request. Open http://127.0.0.1:3000 and select Run the example. See the [demo guide](docs/demo.md). Live checks default to off. Never commit secret values.

## How MatchKaro uses Olostep

The live path in [investigate.ts](server/investigate.ts) requests structured JSON and Markdown for both TCL TV listings and reads the public store policy. It checks model and price against visible text. Conflicts block a price recommendation. Different models trigger Search for the store model, Map for the customer model at Lahore Centre and Answers for a second lead. Search can fill a Map miss. Only independently re-read product pages on supported domains can supply offer facts. Every trace entry has a call ID. A missing provider credit figure stays unknown.

The sales desk distinguishes the difference between unlike models from two separate comparisons. Matching prices and seller claims alone cannot establish eligibility. This prototype supports manager holds. It leaves adjustments empty and rejects approvals pending independent seller and variant checks.

## Local live trial

Start with the [team checklist and credit controls](docs/credit-runbook.md). From another terminal, run `node scripts/capture.mjs` without arguments for a free local readiness check. It never contacts Olostep in this mode.

1. Copy .env.example to .env.local on the team machine. Enter one Olostep key there and set MATCHKARO_LIVE=1. Keep the server on loopback without tunnels or proxies. Restart after configuration changes.
2. Start the production build with npm start. Fetch /api/estimate first to establish the HTTP-only session. Example mode requires no provider account.
3. Optional paid capture with the reference pair — run `node scripts/capture.mjs --live` once. This makes a fresh check and saves the successful original stream privately in .local. Review and redact it before preparing a recorded example. A private marker guards against a second CLI run on the same links. The public picker currently includes only illustrative data.
4. Budget up to 112 estimated credits per full check or recheck, including a possible fallback search. The default 500-credit estimate limit applies per server process and resets at restart. Check actual billing in Olostep. Never expose the server publicly with live mode enabled.

Cases expire after one hour. Status, request keys and budgets are held in memory on a single process. Hosted live checks remain disabled. Provider responses in automated tests are simulated. Ahmad [reported a local live investigation](https://github.com/kadee99/pipore-ninjas/issues/1#issuecomment-7652851154). The example remains illustrative.

## Recording a real check

Use an existing private capture first. From the repository root, run `node scripts/make-replay.mjs .local/CASE.json --id tcl-55-recorded --title "TCL 55P7L vs 55P6L (recorded)"` with the actual private filename. The converter checks event order, source URLs and some sensitive fields. Manually inspect the generated JSON for sensitive text, identifiers, tracking data and unsupported claims before sharing it. Only commit the reviewed fixture and index. Rebuild and check the recording label, original time and usage. Replays make zero new Olostep requests.

A same-model control can use [Lahore Centre](https://www.lahorecentre.com/products/tcl-55-4k-qled-tv-55p7l) and [ShandaarBuy](https://shandaarbuy.pk/products/tcl-55-p7l-4k-qled-google-tv). Both pages must still identify the same TV. Expect two structured reads and one policy read if verified, an estimated 21 credits. The initial reservation still covers a possible mismatch.
