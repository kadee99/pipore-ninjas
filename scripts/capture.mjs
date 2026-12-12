// Local production server only. No arguments = one free readiness GET.
// A paid opt-in makes at most one POST. Never log the session or response bodies.
import { mkdir, writeFile, unlink } from "node:fs/promises";
import { createHash, randomUUID } from "node:crypto";
import { CaseInput, productUrl, ProgressEvent } from "../shared/contract.ts";

const base = "http://127.0.0.1:3000/api/";
const store = "https://www.lahorecentre.com/products/tcl-55-4k-qled-tv-55p7l";
const reference = "https://urbanelectronics.pk/product/tcl-55p6l-price-in-pakistan/";
const control = "https://shandaarbuy.pk/products/tcl-55-p7l-4k-qled-google-tv";

async function run(args) {
  const paid = args[0] === "--live";
  const custom = args.length === 3;
  if (args.length && (!paid || !(args.length === 1 || custom ||
      (args.length === 2 && args[1] === "--control"))))
    throw Error("Use no arguments for readiness, or --live with an optional --control or two URLs.");
  const parsed = CaseInput.safeParse({
    mode:"live",
    storeUrl:productUrl(custom ? args[1] : store,true),
    competitorUrl:productUrl(custom ? args[2] : args[1] === "--control" ? control : reference)
  });
  if (!parsed.success) throw Error("Unsupported links. No check submitted.");
  const estimate = await fetch(base+"estimate",{redirect:"error",signal:AbortSignal.timeout(5000)});
  if (!estimate.ok) throw Error("Estimate unavailable. No check submitted.");
  const {liveEnabled,maxCredits,remainingEstimated,code} = await estimate.json();
  if (!Number.isSafeInteger(maxCredits) || maxCredits < 1 || maxCredits > 112)
    throw Error("Unexpected estimate. No check submitted.");
  const ready = liveEnabled === true && Number.isSafeInteger(remainingEstimated) && remainingEstimated >= maxCredits;
  console.log("Local readiness:",ready ? "ready" : code === "quota_exhausted" ? "quota_exhausted" : "live_disabled",
    "| reservation:",maxCredits,"| local estimate remaining:",Number.isSafeInteger(remainingEstimated)?remainingEstimated:"unavailable");
  if (!paid || !ready) {
    console.log("No Olostep requests sent. Readiness checks local settings only.");
    if (paid) process.exitCode=1;
    return;
  }
  const cookie = estimate.headers.get("set-cookie")?.split(";")[0];
  if (!cookie?.startsWith("mk=")) throw Error("Missing local session. No check submitted.");
  const body = JSON.stringify(parsed.data);
  const pair = createHash("sha256").update(body).digest("hex").slice(0,20);
  const marker = ".local/"+pair+".lock";
  const key = randomUUID();
  await mkdir(".local",{recursive:true,mode:0o700});
  // Keep the lock across restarts and ambiguous failures so a retry cannot silently bill twice.
  await writeFile(marker,JSON.stringify({key,createdAt:new Date().toISOString()}),{flag:"wx",mode:0o600});
  const res = await fetch(base+"cases",{method:"POST",redirect:"error",signal:AbortSignal.timeout(95000),
    headers:{cookie,"Content-Type":"application/json","Idempotency-Key":key},body});
  if (!res.ok) {
    const error = await res.json().catch(()=>null);
    if (res.status === 403 && ["quota_exhausted","live_disabled"].includes(error?.code)) {
      await unlink(marker);
      throw Error("Refused before dispatch. Check local readiness.");
    }
    throw Error("Server refused check. Verify usage before retrying.");
  }
  const events = (await res.text()).trim().split(/\r?\n\r?\n/).map(line=>ProgressEvent.parse(JSON.parse(line.slice(6))));
  const last=events.at(-1);
  if (last?.type !== "result" || last.result.mode !== "live" || !last.result.finishedAt ||
      last.result.caseId !== last.caseId || !/^[a-f0-9-]{36}$/i.test(last.caseId) ||
      events.some((e,i)=>e.seq!==i || e.mode!=="live" || e.caseId!==last.caseId))
    throw Error("Incomplete check. Inspect usage before another attempt.");
  const path=".local/"+last.caseId+".json";
  await writeFile(path,JSON.stringify({capturedAt:last.result.finishedAt,events},null,2),{flag:"wx",mode:0o600});
  const calls={};
  for(const e of events) if(e.type==="tool" && e.state==="started") calls[e.tool]=(calls[e.tool]??0)+1;
  console.log("Private capture:",path);
  console.log("Usage summary:",JSON.stringify({at:last.result.finishedAt,identity:last.result.identity,byTool:calls,...last.result.usage}));
}
run(process.argv.slice(2)).catch(error=>{
  console.error(error.code==="EEXIST" ? "Existing local run marker or capture. Stopped to prevent duplicate spending." :
    error.constructor===Error ? error.message : "Local server or stream unavailable. Verify usage before retrying.");
  process.exitCode=1;
});
