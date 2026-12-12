import { afterEach, expect, test, vi } from "vitest";
import { investigate } from "../server/investigate";
import { urls } from "../server/example";
import { policy } from "../server/decision";

afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); });

test.each([
  [0,3,"55P7L",161500,157000],
  [2,1,"55P6L",127500,124500],
] as const)("same model at store %i and competitor %i skips discovery", async (a,b,model,store,other) => {
  vi.stubEnv("OLOSTEP_API_KEY","mock");
  const api = vi.fn(async (endpoint:string, init:RequestInit) => {
    expect(endpoint.endsWith("/scrapes")).toBe(true);
    const url = JSON.parse(String(init.body)).url_to_scrape;
    const price = url === urls[a] ? store : other;
    const markdown = url === policy ? "authorized retailer" : "# TCL "+model+" TV\nRs."+price;
    return Response.json({credits_consumed:url===policy?1:10,result:{markdown_content:markdown,json_content:JSON.stringify({model,price})}});
  });
  vi.stubGlobal("fetch",api);
  let estimated=0;
  const result = await investigate("control",{mode:"live",storeUrl:urls[a],competitorUrl:urls[b]},()=>{},n=>{estimated+=n});
  expect(api).toHaveBeenCalledTimes(3);
  expect(estimated).toBe(21);
  expect(result.usage.creditsReported).toBe(21);
  expect(result.identity).toBe("same");
  expect(result.crossModelGapPkr).toBeNull();
  expect(result.paths).toHaveLength(1);
  expect(result.paths[0]).toMatchObject({gapPkr:store-other,adjustmentPkr:null,decision:"needs_review"});
});
