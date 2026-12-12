import { afterEach, expect, test, vi } from "vitest";
import { change, estimate, submit, lookup } from "../server/http";
import { urls } from "../server/example";
import { policy } from "../server/decision";

const base = "http://127.0.0.1:3000/api/";
const pair = {mode:"live",storeUrl:urls[0],competitorUrl:urls[3]};
const check = () => estimate(new Request(base+"estimate"));
function request(cookie:string, data:unknown=pair, key:string=crypto.randomUUID()) {
  return new Request(base+"cases", {method:"POST",headers:{cookie,"Idempotency-Key":key},body:JSON.stringify(data)});
}
function setup(limit:string) {
  vi.stubEnv("MATCHKARO_LIVE","1");
  vi.stubEnv("VERCEL","");
  vi.stubEnv("OLOSTEP_API_KEY","mock");
  vi.stubEnv("MATCHKARO_CREDIT_LIMIT",limit);
  return check().headers.get("set-cookie")!.split(";")[0];
}
afterEach(()=>{vi.unstubAllEnvs(); vi.unstubAllGlobals()});

test("disabled, invalid configuration and exhausted budget are distinct and free",async()=>{
  const api=vi.fn();
  vi.stubGlobal("fetch",api);
  const cookie=setup("Infinity");
  expect(await check().json()).toMatchObject({liveEnabled:false,code:"live_disabled"});
  vi.stubEnv("MATCHKARO_CREDIT_LIMIT","0");
  expect(await check().json()).toMatchObject({code:"quota_exhausted",remainingEstimated:0});
  expect(await (await submit(request(cookie))).json()).toMatchObject({code:"quota_exhausted",retryable:false});
  expect(await (await submit(request(""))).json()).toMatchObject({code:"live_disabled"});
  expect(await estimate(new Request("https://example.org")).json()).not.toHaveProperty("remainingEstimated");
  const replay=await submit(request(cookie,{mode:"replay",replayId:"tcl-55"}));
  expect(await replay.text()).toContain('"type":"result"');
  expect(api).not.toHaveBeenCalled();
});

test("one reservation protects concurrent requests and settles even on higher provider usage",async()=>{
  const cookie=setup("135");
  let release!:()=>void;
  const pending=new Promise<void>(resolve=>{release=resolve});
  const api=vi.fn(async (_url:string, init:RequestInit)=>{
    await pending;
    const url=JSON.parse(String(init.body)).url_to_scrape;
    return Response.json({credits_consumed:url===policy?1:12,result:{
      markdown_content:url===policy?"authorized retailer":"# TCL 55P7L TV\nRs. "+(url===urls[0]?161500:157000)
    }});
  });
  vi.stubGlobal("fetch",api);
  const key=crypto.randomUUID();
  const first=await submit(request(cookie,pair,key));
  try {
    expect(await check().json()).toMatchObject({remainingEstimated:23,code:"quota_exhausted"});
    expect(await (await submit(request(cookie))).json()).toMatchObject({code:"quota_exhausted"});
  } finally {release()}
  const stream=await first.text();
  const status=await lookup(request(cookie,pair,key)).json();
  expect(status.result.usage).toMatchObject({calls:3,creditsReported:25,creditsEstimated:21});
  expect(await check().json()).toMatchObject({remainingEstimated:110,code:"quota_exhausted"});
  expect(await (await submit(request(cookie,pair,key))).text()).toBe(stream);
  const retry=await change(request(cookie,{pathId:"keep_model",resultVersion:1}),status.caseId,"recheck");
  expect(await retry.json()).toMatchObject({code:"quota_exhausted"});
  expect(api).toHaveBeenCalledTimes(3);
});
