# MatchKaro · Team checklist

Use [issue #1](https://github.com/kadee99/pipore-ninjas/issues/1) for status and [PROGRESS.md](../PROGRESS.md) for decisions. Read both on current main. No need to relay specs through chat. Never post keys, raw captures, personal details or dashboard screenshots.

## Work order

1. Claude finishes the desk in a frontend PR. Run offline tests. Show the transition on desktop and mobile, checking that no blank viewport appears and the form stays reachable. Include keyboard and reduced-motion checks.
2. Codex reviews the current frontend SHA together with the backend. Verify typecheck, tests, build, browser checks and local readiness. Post the integrated SHA on #1. The backend merge alone does not start paid work.
3. After the integrated checkpoint, Ahmad and Karem choose when to run the checks on their own machines. Use separate team accounts. No scripts launch paid work automatically.
4. Ahmad checks for a private reference capture first. If missing, capture the reference once. Review it locally. Then test one unseen pair of supported TCL TVs, ideally the same model at both retailers. Skip repeated checks. Proposed maximum for these two investigations combined is 224 estimated credits.
5. Karem checks the evidence on the reviewed build. Reserve one optional live mismatch check for the final recording, up to 112 estimated credits. If a reviewed recording is sufficient, use it with the timestamp visible. Record the final video last.

## First terminal · local server

Use Node 24 and a clean working tree. Preserve local changes before switching branches. No API key is needed to run the example.

```powershell
git switch main
git pull --ff-only origin main
git rev-parse --short HEAD
npm ci
npm run typecheck
npm test
npm run build
npm start
```

For local live work only, set OLOSTEP_API_KEY and MATCHKARO_LIVE=1 in ignored .env.local before starting the server. Set MATCHKARO_CREDIT_LIMIT to your chosen local allowance. Keep the server on loopback. Keep hosted live off.

## Second terminal · free local readiness

From the same project folder, run the following without additional arguments.

```powershell
node scripts/capture.mjs
```

This asks the local server for an estimate. It makes no Olostep calls. It cannot check provider credentials, provider availability or account balance. Node may print a module type warning when loading the TypeScript schema.

| Result | Meaning and next action |
| --- | --- |
| ready | Local settings allow a check. Still wait for the team checkpoint and confirm the account balance privately. |
| live_disabled | Check the local URL, session, key, opt-in and valid integer budget. Use the example on hosted servers. |
| quota_exhausted | This server cannot reserve 112 estimated credits. Wait for in-flight requests to finish and reconcile usage. Do not restart or raise limits to bypass the team allowance. |
| Existing local run marker | Check .local for saved evidence and verify billing. A failed response may still have cost credits. Never delete a marker just to retry. |

The server reserves the worst-case estimate before discovery, even for identical models. Each attempted call counts against the local limit at the higher of estimated and reported usage. Credits reserved but unused are released after completion. This is an in-memory estimate per server process. Restarts reset it. The CLI guard is a separate local file for a specific pair. It survives server restarts but cannot prevent duplicate browser clicks on other machines or checkouts. Always coordinate through #1.

## After the team checkpoint only · choose one paid command

Each command below starts one investigation. Choose the appropriate command, never run the list as a batch. A browser check does not generate a CLI capture.

- Reference mismatch, only if missing — `node scripts/capture.mjs --live`
- Unseen pair — `node scripts/capture.mjs --live "STORE_URL" "COMPETITOR_URL"` with actual public HTTPS product links. The first must be Lahore Centre. Check the sites in the UI first.
- Optional known control in place of another test — `node scripts/capture.mjs --live --control` uses the 55P7L pair. When the models match, expect two structured reads and one policy read, estimated at 21. This known control is not an unseen test.

Before submitting, note the dashboard balance privately and stop unrelated requests on that account. Record the delta afterward once billing settles. The CLI prints the original timestamp, call counts by tool, estimated credits and provider-reported credits where available. A null report is unknown. Never describe an estimate as actual billing. A refusal before dispatch uses zero credits. A timeout or downstream failure may be billable.

## Private capture to reviewed replay

Successful CLI checks save a private stream to .local. Use the exact printed filename. If conversion fails, fix the converter or review the private input. Do not run another paid check to fix formatting.

```powershell
git switch -c feat/reviewed-recording
node scripts/make-replay.mjs .local/CASE.json --id tcl-55-recorded --title "TCL 55P7L vs 55P6L (recorded)"
```

Inspect all fields for contact information, secrets, internal details, tracking links and incorrect claims. Keep the raw stream private. If sensitive details remain, stop before staging anything. Only the approved replay JSON and fixtures/replay/index.ts belong in the recording PR. Rebuild and verify the recorded label, original time and source links. Replay must not spend credits. Check that both observed price differences stay separate from any adjustment. Do not publish simulated runs.

## Copy this report into issue #1

```text
Owner / branch / commit / time PKT
Mode and public product links
Model verdict, observed differences and unresolved checks
Calls per tool and total
Estimate / provider report / observed dashboard delta (unknown if unavailable)
Reviewed fixture PR or blocker
Next owner and action
```

Keep example, recorded and live footage clearly labelled. Tag @olostep in both final posts. Team target is 09:00 PKT on Sunday 13 December, one hour before the deadline.
