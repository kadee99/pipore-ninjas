import {
  productUrl,
  type CaseInput,
  type Tool,
  type Stage,
} from "../shared/contract";
import { decide, policy } from "./decision";
import { product, clauses, parseObject, schema } from "./extract";

export const maxCredits = 112;
export type Live = Extract<CaseInput, { mode: "live" }>;
export async function investigate(
  id: string,
  input: Live,
  emit: (event: Record<string, unknown>) => void,
  charge: (n: number) => void,
) {
  const start = Date.now(),
    warnings: string[] = [];
  let calls = 0,
    total = 0,
    reported: number | null = 0;
  const stage = (stage: Stage, state = "started") =>
    emit({ type: "stage", stage, state, elapsedMs: Date.now() - start });
  async function call(
    tool: Tool,
    endpoint: string,
    body: Record<string, unknown>,
    credits: number,
    url?: string,
  ) {
    if (total + credits > maxCredits) throw Error("limit");
    charge(credits);
    total += credits;
    const callId = "c" + ++calls,
      at = Date.now();
    const trace = {
      type: "tool",
      callId,
      tool,
      domain: url ? new URL(url).hostname : "api.olostep.com",
      creditsEstimated: credits,
    };
    emit({ ...trace, state: "started", elapsedMs: 0, summary: "Request sent" });
    try {
      const res = await fetch("https://api.olostep.com/v1/" + endpoint, {
        method: "POST",
        headers: {
          Authorization: "Bearer " + process.env.OLOSTEP_API_KEY,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(body),
        cache: "no-store",
        redirect: "error",
        signal: AbortSignal.timeout(16000),
      });
      if (!res.ok) throw Error("provider");
      const data = parseObject(await res.json()),
        result = parseObject(data.result);
      if (data.error || data.success === false) throw Error("provider");
      const actual = data.credits_consumed ?? result.credits_consumed;
      const used =
        typeof actual === "number" &&
        Number.isSafeInteger(actual) &&
        actual >= 0
          ? actual
          : undefined;
      // Keep the upfront estimate for missing/lower reports. Count any higher
      // provider charge against the next admission, including partial runs.
      if (used !== undefined && used > credits) charge(used - credits);
      if (used === undefined) reported = null;
      else if (reported !== null) reported += used;
      emit({
        ...trace,
        state: "ok",
        creditsReported: used,
        elapsedMs: Date.now() - at,
        summary: "Response received",
      });
      return { data, result, callId };
    } catch {
      reported = null;
      emit({
        ...trace,
        state: "failed",
        elapsedMs: Date.now() - at,
        summary: "Source unavailable",
      });
      throw Error("unavailable");
    }
  }
  async function read(url: string, store: boolean) {
    const { result, callId } = await call(
      "structured_scrape",
      "scrapes",
      {
        url_to_scrape: url,
        formats: ["markdown", "json"],
        llm_extract: { schema },
      },
      10,
      url,
    );
    const final = parseObject(result.metadata).final_url ?? result.final_url;
    if (final && productUrl(String(final), store) !== url)
      throw Error("redirect");
    return product(
      url,
      String(result.markdown_content || ""),
      parseObject(result.json_content),
      callId,
      store ? "store" : "competitor",
      "offer-" + callId,
    );
  }
  stage("read");
  const [a, b, rules] = await Promise.allSettled([
    read(productUrl(input.storeUrl, true), true),
    read(productUrl(input.competitorUrl), false),
    call(
      "scrape",
      "scrapes",
      { url_to_scrape: policy, formats: ["markdown"] },
      1,
      policy,
    ).then(({ result, callId }) =>
      clauses(String(result.markdown_content || ""), callId),
    ),
  ]);
  if (a.status === "rejected" || b.status === "rejected") {
    stage("read", "failed");
    throw Error("missing evidence");
  }
  const evidence = rules.status === "fulfilled" ? rules.value : [];
  if (evidence.length < 5)
    warnings.push(
      "Policy evidence incomplete. Check the store policy manually.",
    );
  const pages = [a.value, b.value];
  stage("read", "done");
  stage("compare");
  const left = a.value.p.modelNormalized.value!,
    right = b.value.p.modelNormalized.value!;
  stage("compare", "done");
  if (left !== right) {
    stage("discover");
    function links(raw: unknown) {
      return Array.isArray(raw)
        ? raw.map((x) =>
            typeof x === "string" ? x : String(parseObject(x).url || ""),
          )
        : [];
    }
    const fallback = (name: string) => {
      warnings.push(name + " unavailable. Coverage is partial.");
      return [] as string[];
    };
    const search = (query: string) =>
      call("search", "searches", { query }, 15)
        .then((x) => links(x.result.links))
        .catch(() => fallback("Search"));
    const [market, mapped, answer] = await Promise.all([
      search('TCL "' + left + '" Pakistan in stock price PKR'),
      call(
        "map",
        "maps",
        {
          url: "https://www.lahorecentre.com",
          include_urls: ["/products/**"],
          search_query: right,
          top_n: 50,
        },
        1,
        "https://www.lahorecentre.com",
      )
        .then((x) => links(x.data.urls))
        .catch(() => fallback("Map")),
      call(
        "answers",
        "answers",
        {
          task:
            "Find one direct Pakistani retailer product URL for TCL " +
            left +
            " TV with a cash price. Prefer ShandaarBuy. Return NOT_FOUND if unavailable.",
          json: { product_url: "" },
        },
        20,
      )
        .then((x) => [
          String(parseObject(x.result.json_content).product_url || ""),
        ])
        .catch(() => fallback("Answers")),
    ]);
    function shortlist(raw: string[], store: boolean) {
      return [
        ...new Set(
          raw
            .map((u) => productUrl(u, store))
            .filter(
              (u) =>
                u &&
                u
                  .toUpperCase()
                  .replace(/[^A-Z0-9]/g, "")
                  .includes(store ? right : left) &&
                !pages.some((p) => p.p.sourceUrl === u),
            ),
        ),
      ];
    }
    let internal = shortlist(mapped, true);
    if (!internal.length)
      internal = shortlist(
        await search('site:lahorecentre.com/products TCL "' + right + '"'),
        true,
      );
    const external = shortlist([...answer, ...market], false).slice(0, 3);
    stage("discover", "done");
    stage("verify");
    const candidates = await Promise.all(
      [...internal.slice(0, 1), ...external].map(async (url) => {
        const store = internal.includes(url);
        try {
          const page = await read(url, store);
          if (page.p.modelNormalized.value === (store ? right : left))
            return page;
        } catch {}
        warnings.push(
          "Discarded an unverified listing from " + new URL(url).hostname,
        );
      }),
    );
    for (const page of candidates) if (page) pages.push(page);
    if (!pages.slice(2).some((x) => x.p.role === "store"))
      warnings.push("No verified store alternative found.");
    if (!pages.slice(2).some((x) => x.p.role === "competitor"))
      warnings.push("No verified same-model competitor found.");
    stage("verify", "done");
  }
  stage("review");
  const result = decide(
    id,
    pages.map((x) => x.p),
    [...evidence, ...pages.flatMap((x) => x.evidence)],
    "live",
    warnings,
    new Date(start).toISOString(),
  );
  result.usage = {
    calls,
    creditsEstimated: total,
    creditsReported: reported,
    elapsedMs: Date.now() - start,
  };
  stage("review", "done");
  return result;
}
