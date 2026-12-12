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

The e2e suite (21 tests) covers 390 px and 1440 px, the verdict join (≠ / = / ?), the manager summary, failed checks with partial evidence, the social card, split-stream decoding, duplicate taps, live hidden when disabled, link validation and cost display, the live trace (ignoring events from other cases), interrupted-stream recovery without a second POST, expired sessions, the evidence drawer, the manager hold, copy-only replies with no prices, and keyboard focus. Live behaviour in e2e uses mocked routes: **no Olostep calls**.

## Recording sequence

| Time | On screen | Say or caption |
| --- | --- | --- |
| 0–6 s | The two display panels lit, the 7 and 6 segments flashing pink | "Would you match a Rs 37,000 difference? Look at this one digit." |
| 6–18 s | Live check: paste the Lahore Centre and Urban Electronics links, show "Uses up to N credits", press "Check this claim". The trace fills with real Olostep calls. | "Olostep reads both pages while the customer waits." |
| 18–34 s | "Different TV." Open a Source chip, then scroll to the two ways to keep the sale. | Use the **amounts the run returns**. If the market moved, change the story, not the numbers. |
| 34–44 s | Point at "No adjustment approved" and the open checks, press "Hold for manager", switch to Roman Urdu and press "Copy reply". | "Nothing is promised until a manager checks the conditions." |
| 44–50 s | Footer: Pipore Ninjas, Olostep, the GitHub link | "Challenge it with any two public listings." |

### Honesty rules for the video
- If the live run isn't available, record **example mode**. The striped banner ("Example data…") must stay visible. Never crop it out or call it live.
- A recorded replay shows "Recorded run from <time>". Don't present it as happening now.
- Use real credit figures from the trace. Don't round up or invent usage.
- Don't show keys, terminal env, browser profiles or customer data.

## For the posts (organic reach)
- Sharing the deployed or repo URL shows the generated social card: the two displays with 55P7L and 55P6L, a "≠" between them, and "Would you match a Rs 37,000 difference?". It is built at `/opengraph-image` from the same segment geometry as the app.
- "Copy summary for manager" gives an internal plain-text handoff (prices, open checks, sources). It's handy for showing utility in the video, but keep it off the customer reply.

## Known limits
- Only TCL TVs, one Lahore Centre product link and the listed retailer domains.
- Approval is always disabled: the policy needs a manager, and the server only accepts holds.
- Screenshot upload and model-code-only input are deferred.
- Hosted (Vercel) deployments show example mode only. Live runs locally.
