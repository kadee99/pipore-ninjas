# TCL catalogue research

The question for Lahore Centre is which exact TCL models have a lower advertised price at a supported retailer. Review the largest positive differences first. Confirm dates, stock, product variants, dealer status and promotion conditions before discussing any adjustment. A lower price is only a lead.

The recorded demo already works offline. This optional tool runs independently of the Next.js server and its in-memory case budget. Use Node 24. Each operator uses their own checkout and key in ignored .env.local with MATCHKARO_LIVE=1. Keep the same checkout and do not run other jobs on that account. The tool never buys credits. Check the account yourself for free promotional credits only, no payment exposure and automatic refills switched off. The billing endpoint cannot confirm all these conditions.

| Operator | Competitor coverage |
| --- | --- |
| karem | Urban Electronics, Gulf Electronics, Rafi Electronics, Future Electronics, Lahore Electronics |
| ahmad | ShandaarBuy, LED Mart, Shophive, Fine Services Store |

Both use Lahore Centre as their baseline. Each keeps an independent store snapshot. Each seller belongs to one operator. Run from the project root. If your working tree contains changes, preserve them before switching branches. Substitute ahmad for karem throughout on Ahmad’s machine.

## Start with a balance check

~~~powershell
git switch main
git pull --ff-only origin main
node scripts/market.mjs karem --balance
~~~

Compare that reading with your dashboard. The command reads billing information only. If the numbers differ or your account has a paid plan or auto-refill, stop. No argument starts a job automatically.

## One pilot after confirming the account

~~~powershell
$env:MARKET_FREE_ONLY = "1"
node scripts/market.mjs karem --pilot
~~~

The flag acknowledges the manual check. It does not change provider settings. The pilot targets at most 70 estimated credits. Inspect the printed summary and the private .local/market/karem.json or ahmad.json. Check that at least one store model and price are credible and a comparison makes sense. Pause if the pilot fails or produces no comparison. Do not repeat the pilot.

## Continue with the verified remaining allowance

The goal is to use all remaining free credits for unique research. If you want to film a new live case, reserve 112 estimated credits until that is finished. Replaying the merged capture uses zero. The pilot and research job have their own explicit limits, independent of MATCHKARO_CREDIT_LIMIT. First read the updated balance, then enter a positive integer no larger than that reading.

~~~powershell
node scripts/market.mjs karem --balance
$limit = Read-Host "Verified free credits for this session"
node scripts/market.mjs karem --live $limit
Remove-Item Env:MARKET_FREE_ONLY
~~~

Map discovers store products. Search finds additional sizes and seller listings. Structured Scrape checks prices against page text using the same extraction rules as the desk. The scanner matches model codes, skips conflicting store prices and saves time-stamped source links. Below 15 remaining credits, unused candidate pages can get a one-credit heading check for manual review only. There is no loop to force zero. Each new request checks the remaining allowance and compares the account debit to the expected cost afterward. A provider charge can differ from the estimate. A discrepancy, uncertain dispatch or missing permission stops work. See [Olostep credit info](https://docs.olostep.com/api-reference/billing/credits-info).

Keep .local private. Requests are journaled before dispatch and completed work is reused. Do not delete locks, change owner or start from a new checkout to retry. An interrupted job can leave a pending entry. Check provider history first. Share only the redacted summary, error category and verified public comparisons on issue #1. Never post account balances, keys, screenshots or raw responses publicly.

Run offline checks with `node --test scripts/market.test.mjs`. They use synthetic balances and stubbed requests. Neither account is exercised by these tests.
