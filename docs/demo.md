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

## Offline recording sequence (signature pass, #13)

Use a clean browser window at 1440×900 or 1366×768, zoom 100%, with no extensions bar. Start the server, open [the sales desk](http://127.0.0.1:3000) at the very top, and open [Market intelligence](http://127.0.0.1:3000/market) in a second tab. Don't run anything beforehand. Never show local files, settings or terminal windows. Everything below is offline: the opening is saved reference data, the verdict is the 12 Dec 20:51 PKT recording, and neither makes an Olostep call.

| Time | Click or scroll | What the viewer sees | Say |
| --- | --- | --- | --- |
| 0–5 s | Start recording, then load the page (or reload it) and hold. | The screen wakes from standby, 55P7L lights cell by cell, the customer's 55P6L label is set down on the shelf, and the amber marks draw around the fourth character. That takes about two seconds. | "A customer shows a TV that's Rs 37,000 cheaper. Look at the marked digit." |
| 5–12 s | Scroll down slowly, about half a screen, and stop. | The label lifts over the glass. 55P and L disappear into the screen, the 6 lights up pink, and Rs 37,000 is struck through. | "Lay their label over ours. Same 55P, same L, but 7 and 6 are different TVs. That gap isn't a price match." |
| 12–14 s | Scroll back to the top. Click **Replay a real Olostep check** (Recorded 12 Dec, 20:51 PKT). | The banner switches to "Recorded run from 12 Dec, 20:51 PKT, replayed." The trace plays the recorded calls. | "This is a real check we ran with Olostep earlier today, replayed without new credits." |
| 14–26 s | Wait for "Different TV.", then scroll to **What Olostep read**. Click **Quotes** on the customer's link, then press Esc. | The ledger runs Lahore Centre → 55P7L → Rs 161,500, Urban Electronics → 55P6L → Rs 124,500 and ShandaarBuy → 55P7L → Rs 157,000. The quote shows the 6 with the amber mark. | "Olostep read each page. Here's the model and price it supplied, with the quote it came from." |
| 26–34 s | Point at **Same model, another seller · Rs 4,500**. Click **See the way to keep the sale**, then **Hold for manager**. | Rs 4,500 is labelled an observed difference, not an approved adjustment. The hold is recorded and approval stays off. | "The same TV is Rs 4,500 cheaper at ShandaarBuy. That's worth checking, so a manager reviews it first." |
| 34–40 s | Open **Reply to the customer**, choose Roman Urdu, then **Copy reply**. | An editable reply with no prices. | "The salesperson can explain it in the customer's language." |
| 40–55 s | Switch to the Market intelligence tab. The 85C8L ShandaarBuy offer is selected. Then click the 98C7K LED Mart row. | The 85C8L panel shows Rs 111,500, what isn't checked yet, and **Copy for manager**. For 98C7K, the recording shows stock unknown and the later follow-up says "If it holds: this offer cannot be matched." | "Across Lahore, here's a Rs 111,500 gap on the same model, and here's one where the stock changes the answer." |
| 55–60 s | Scroll the desk to the footer. | Pipore Ninjas, Olostep and the public repo. | "MatchKaro, by Pipore Ninjas, built on Olostep. Send us two listings to compare." |

If the scroll in the second step overshoots, scroll back up: the label lifts off again, and the scene works in both directions. With reduced motion turned on, the opening shows the result straight away; that's fine for a cut.

### Honesty rules for the video
- If the live run isn't available, record **example mode**. The striped banner ("Example data…") must stay visible. Never crop it out or call it live.
- A recorded replay shows "Recorded run from <time>". Don't present it as happening now.
- Use real credit figures from the trace. Don't round up or invent usage.
- Don't show keys, terminal env, browser profiles or customer data.

## For the posts (organic reach)
- The app generates a social preview card with the two displays with 55P7L and 55P6L, a "≠" between them and the amber mark on the fourth character. It is built at `/opengraph-image` from the same segment geometry as the app.
- Silent captures of the power-on and the registration, down and back up, are in [docs/qa/sig-poster-desktop.mp4](qa/sig-poster-desktop.mp4) and [docs/qa/sig-poster-phone.mp4](qa/sig-poster-phone.mp4).
- "Copy summary for manager" gives an internal plain-text handoff (prices, open checks, sources). It's handy for showing utility in the video, but keep it off the customer reply.

## Known limits
- Only TCL TVs, one Lahore Centre product link and the listed retailer domains.
- Approval is always disabled: the policy needs a manager, and the server only accepts holds.
- Screenshot upload and model-code-only input are deferred.
- Hosted live mode is disabled. Recorded checks and the market board work without a key.
- The opening poster uses the bundled example's saved reference prices (55P7L Rs 161,500, 55P6L Rs 124,500). It's an illustration of the decision, not a live read; the recorded verdict is where Olostep's own reads are shown.
- Frame rate was measured only in a software-rendered headless browser: 60 fps while wheel-scrolling the poster down and back up (median and 99th-percentile frame interval both about 16.7 ms). Check the opening scroll on the recording laptop before filming.
