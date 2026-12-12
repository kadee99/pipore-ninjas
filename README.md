# MatchKaro

**Would you match a Rs 37,000 price difference?** A shopper shows a cheaper TCL TV at a Lahore electronics counter. Both screens are 55 inches. One model is 55P**7**L and the other is 55P**6**L.

MatchKaro checks the listings, finds comparable offers and prepares a reply in English or Roman Urdu. The salesperson can open each source and hold the case for a manager. The agent never promises a discount.

Built by [Karem Azzam](https://github.com/kadee99) and [Ahmad Dayoub](https://github.com/dayooubahmad-crypto) · **Pipore Ninjas** · Independent prototype using Lahore Centre’s public listings and [price matching policy](https://www.lahorecentre.com/pages/price-matching-policy).

## What the live test found

In [Ahmad’s 12 December investigation](https://github.com/kadee99/pipore-ninjas/issues/1#issuecomment-7652851154), the original comparison mixed two models. MatchKaro found two more useful comparisons.

| Customer goal | Lahore Centre | Other retailer | Observed difference |
| --- | ---: | ---: | ---: |
| Original claim, different models | 55P7L · Rs 161,500 | 55P6L · Rs 124,500 | Rs 37,000 · incomparable |
| Keep the 55P7L | Rs 161,500 | Rs 157,000 | Rs 4,500 |
| Stay near the 55P6L budget | Rs 127,500 | Rs 124,500 | Rs 3,000 |

These are prices observed during the test on 12 December 2026. Neither comparison qualified for an automatic adjustment. The salesperson can show the shopper both options while a manager checks the outstanding conditions.

| Live investigation | Olostep calls | Credits |
| --- | ---: | --- |
| Different models, including discovery | 10 | About 102 estimated by Ahmad |
| [Karem’s same-model control](https://github.com/kadee99/pipore-ninjas/commit/d39dd6be2481b03fce76e9fef5b9fc515154cfd5) | 3 in 8.153 seconds | 21 reported by the provider |

The control used two structured product reads and a policy read. It skipped discovery because both model codes matched. The 112-credit reservation covers the longer path. Dashboard billing is tracked separately.

## Try it free

Use Node 24. No API key is required for the example.

```sh
npm ci
npm run build
npm start
```

**Start with [Market intelligence](http://127.0.0.1:3000/market).** Select the 85C8L. In [the team’s 12 December research](https://github.com/kadee99/pipore-ninjas/issues/1#issuecomment-7656689527), the competitor listed this model for Rs 111,500 less. Check both source links. Would you approve it? The desk still needs proof of dealer authorization, stock and matching terms. Choose **Copy for manager** to see what a salesperson can hand over. All prices shown here are historical. The linked pages can change.

**Test the stock exception.** Select the 98C7K. The store listing showed sold out. The [original investigation](https://github.com/kadee99/pipore-ninjas/pull/9) left the competing stock unknown, even though the reviewer saw an out-of-stock message. The recorded evidence is unchanged. New checks recognize “Currently Out of Stock”.

**Explore your own results.** On the market page choose **Open reports** and select one or two JSON files produced by [the catalogue scanner](docs/market.md) together. This replaces the three public comparisons in the tab. The app reads files in browser memory and discards them on refresh. It never uploads them. The board recomputes model and retailer pairs from the latest observation per URL, excludes conflicting prices and counts duplicate model and seller listings once. A lower offer is a lead for review. It does not establish savings or a discount. The feature works without importing files or connecting an account.

**Replay the actual investigation.** On [the local desk](http://127.0.0.1:3000), choose **Example**, select **TCL 55P7L vs 55P6L (recorded)** and run it. The banner shows 12 Dec, 20:51 PKT. The 10 historical calls cost zero credits to replay. In this later run, Map failed and the alternative store listing could not be verified. Only the Rs 4,500 comparison survived. The trace shows 102 estimated credits for the original investigation. Three calls lacked a credit report, so the total billed is unknown.

**Explore both paths with illustrative data.** Open [the local desk](http://127.0.0.1:3000), choose **Example** and press **Run the example**. Open a source, compare the two options, then try **Hold for manager** and switch the reply to Roman Urdu. The example uses illustrative data and makes zero Olostep calls.

For verification, run `npm run typecheck` and `npm test`. With the server running and Playwright Chromium installed, run `npm run e2e` in another terminal. Browser tests simulate provider responses.

## How MatchKaro uses Olostep

1. **Read both listings.** [The investigation](server/investigate.ts) requests structured JSON and Markdown through Scrape. It checks the extracted models and prices against page text and reads the store policy.
2. **Decide what to look up.** Different model codes trigger Search for the store model elsewhere, Map for the shopper’s model at Lahore Centre and Answers for another lead. A targeted Search can fill a Map miss.
3. **Verify the leads.** MatchKaro re-reads shortlisted product pages on [supported domains](shared/contract.ts). Search snippets and generated answers alone cannot establish an offer. The trace records call IDs and leaves missing credit reports unknown.
4. **Explain the decision.** [The decision logic](server/decision.ts) separates observed gaps from adjustments. Missing or conflicting evidence stays visible. The prototype supports manager holds only. Approval is disabled.

## Local live trial

Start with the [team checklist and credit controls](docs/credit-runbook.md). From another terminal, run `node scripts/capture.mjs` without arguments for a free local readiness check. It never contacts Olostep in this mode.

1. If you have no existing configuration, copy `.env.example` to `.env.local` on the team machine. Enter one Olostep key there and set MATCHKARO_LIVE=1. Keep the server on loopback without tunnels or proxies. Restart after configuration changes.
2. Start the production build with npm start. The app and capture script fetch `/api/estimate` to establish the HTTP-only session. Example mode requires no provider account.
3. Optional paid capture with the reference pair — run `node scripts/capture.mjs --live` once. This makes a fresh check and saves the successful original stream privately in .local. Review and redact it before preparing a recorded example. A private marker guards against a second CLI run on the same links. The reference recording is already bundled, so skip this step to replay it.
4. Budget up to 112 estimated credits per full check or recheck, including a possible fallback search. The default 500-credit estimate limit applies per server process and resets at restart. Check actual billing in Olostep. Never expose the server publicly with live mode enabled.

Cases expire after one hour. Status, request keys and budgets are held in memory on a single process. Hosted live checks remain disabled. Live mode supports TCL TVs at Lahore Centre and the retailers listed in the input form.

## Recording a real check

Use an existing private capture first. From the repository root, run `node scripts/make-replay.mjs .local/CASE.json --id tcl-55-new --title "TCL 55P7L vs 55P6L (recorded)"` with the actual private filename. The converter checks event order, source URLs and some sensitive fields. Manually inspect the generated JSON for sensitive text, identifiers, tracking data and unsupported claims before sharing it. Only commit the reviewed fixture and index. Rebuild and check the recording label, original time and usage. Replays make zero new Olostep requests.

A same-model control can use [Lahore Centre](https://www.lahorecentre.com/products/tcl-55-4k-qled-tv-55p7l) and [ShandaarBuy](https://shandaarbuy.pk/products/tcl-55-p7l-4k-qled-google-tv). Both pages must still identify the same TV. Expect two structured reads and one policy read if verified, an estimated 21 credits. The initial reservation still covers a possible mismatch.


[Testing and credit controls](docs/credit-runbook.md) · [Progress](PROGRESS.md) · [Team coordination](https://github.com/kadee99/pipore-ninjas/issues/1)
