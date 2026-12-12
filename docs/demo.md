# MatchKaro demo notes

Owner: Ahmad + Claude. Use this when recording the ~50 second demo and before judging.

## Run it

```sh
npm ci
npm run build && npm start          # http://127.0.0.1:3000
```

- **Example mode** works with no key and no credits. Press "Run the example".
- **Live mode** appears only when `GET /api/estimate` says `liveEnabled: true`. That needs a local server, `OLOSTEP_API_KEY`, `MATCHKARO_LIVE=1` and enough budget under `MATCHKARO_CREDIT_LIMIT` (see `.env.example`). The browser never sees the key.

## Checks

```sh
npm run typecheck && npm test && npm run build
npm start &                          # e2e runs against the local server
npm run e2e                          # CHROMIUM_PATH=/path/to/chrome if browsers can't be downloaded
```

The browser suite covers 390 px and 1440 px, the verdict join (≠ / = / ?), the manager summary, failed checks with partial evidence, the social card, split-stream decoding, duplicate taps, live hidden when disabled, link validation and cost display, the live trace (ignoring events from other cases), interrupted-stream recovery without a second POST, expired sessions, the evidence drawer, the manager hold, copy-only replies with no prices, and keyboard focus. Live behaviour in e2e uses mocked routes: **no Olostep calls**.

## Offline recording sequence

Prepare two tabs before recording. Open [Market intelligence](http://127.0.0.1:3000/market) with the three public comparisons. In a second tab open [the sales desk](http://127.0.0.1:3000), choose Example and select the **55P7L vs 55P6L (recorded)** entry. Keep its time and replay label visible. Never show local files, settings or terminal windows.

| Time | Show | Say |
| --- | --- | --- |
| 0–6 s | Recorded 55P7L vs 55P6L verdict with the gap crossed out | “A customer in Lahore wants Rs 37,000 off this TV. Would you say yes?” |
| 6–16 s | Show both model codes and open the source behind one | “Both are 55 inches. But this digit changes the model. We built MatchKaro to catch that while the customer is at the counter.” |
| 16–29 s | Trace, then the same-model offer | “In this recorded check, Olostep read the listings and looked for the exact TV elsewhere. The comparable offer was Rs 4,500 lower.” |
| 29–39 s | Hold for manager, then Roman Urdu reply | “The salesperson can explain the difference in the shopper’s language while the manager checks the offer.” |
| 39–50 s | Switch to Market intelligence, select 85C8L and show the two source links | “What if the cheaper offer really is the same model? Here’s a different TV with a Rs 111,500 gap. That’s the one I’d investigate first.” |

End on the comparison and the team name. For a longer cut, show the 98C7K stock warning. Use the source capture date in captions. The 20:51 investigation verified one option. The illustrative example shows two.

### Honesty rules for the video
- If the live run isn't available, record **example mode**. The striped banner ("Example data…") must stay visible. Never crop it out or call it live.
- A recorded replay shows "Recorded run from <time>". Don't present it as happening now.
- Use real credit figures from the trace. Don't round up or invent usage.
- Don't show keys, terminal env, browser profiles or customer data.

## For the posts (organic reach)
- The app generates a social preview card with the two displays with 55P7L and 55P6L, a "≠" between them, and "Would you match a Rs 37,000 difference?". It is built at `/opengraph-image` from the same segment geometry as the app.
- "Copy summary for manager" gives an internal plain-text handoff (prices, open checks, sources). It's handy for showing utility in the video, but keep it off the customer reply.

## Known limits
- Only TCL TVs, one Lahore Centre product link and the listed retailer domains.
- Approval is always disabled: the policy needs a manager, and the server only accepts holds.
- Screenshot upload and model-code-only input are deferred.
- Hosted live mode is disabled. Recorded checks and the market board work without a key.
