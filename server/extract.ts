import { Offer, type Evidence, type Fact } from "../shared/contract";
import { unknown } from "./example";
import { policy } from "./decision";

export const schema = {
  type: "object",
  properties: Object.fromEntries(
    Object.entries({
      model:
        "Main TCL TV model code including the full numeric size and suffix, digits and letters only.",
      price:
        "Current full cash price for that exact variant in PKR as digits. Ignore installment, old price and savings.",
      color: "Explicit manufacturer color of main TV only or empty.",
      stock:
        "One of in_stock, out_of_stock, limited, call_to_confirm, unknown. Ignore unrelated listings and restock forms.",
    }).map(([key, description]) => [key, { type: "string", description }]),
  ),
};
export function parseObject(value: unknown) {
  try {
    const obj = typeof value === "string" ? JSON.parse(value) : value;
    return obj && typeof obj === "object"
      ? (obj as Record<string, unknown>)
      : {};
  } catch {
    return {};
  }
}
export function product(
  url: string,
  md: string,
  ai: Record<string, unknown>,
  callId: string,
  role: Offer["role"],
  id: string,
) {
  const domain = new URL(url).hostname.replace(/^www\./, "");
  const checkedAt = new Date().toISOString(),
    evidence: Evidence[] = [];
  const heading = /^#\s+([^\n]+)/m.exec(md);
  if (
    !heading ||
    !/\bTCL\b/i.test(heading[1]) ||
    !/TV|LED|television/i.test(heading[1])
  )
    throw Error("Missing TCL TV heading");
  const title = heading[1]
    .replace(/[*#\\]/g, "")
    .trim()
    .slice(0, 170);
  const part = md
    .slice(heading.index)
    .split(
      /## |^Collections:|^Share |^Related products|^You may also like/im,
    )[0]
    .slice(0, 3900)
    .replace(/~~[^\n]*?~~/g, "")
    .replace(/<[^>]*>/g, " ")
    .replace(/\[[^\]]*\]\([^)]*\)/g, " ")
    .replace(/\*/g, "");
  const modelFromTitle = title
    .toUpperCase()
    .match(/\b(\d{2,3})["″]?\s*([A-Z]\d[A-Z0-9]{1,10})\b/);
  const sku = part
    .match(/(?:Model|SKU)\s*:\s*(\d{2,3}[a-z]\d[a-z0-9]{1,10})\b/i)?.[1]
    .toUpperCase();
  const code = modelFromTitle ? modelFromTitle[1] + modelFromTitle[2] : sku;
  if (!code || (sku && sku !== code)) throw Error("Ambiguous model");
  const captured = String(ai.model ?? "")
    .replace(/\s/g, "")
    .toUpperCase();
  if (captured && captured !== "NOT_FOUND" && captured !== code)
    throw Error("Model disagreement");
  const lines = part
    .split("\n")
    .map((s) => s.trim())
    .filter(Boolean);
  const prices = new Map<number, string>();
  for (const line of lines) {
    if (
      /monthly|installment|\/mo\b|per month|save only|was rs|delivery charges/i.test(
        line,
      )
    )
      continue;
    if (
      /<ins>/i.test(md.slice(heading.index, heading.index + 3900)) &&
      (line.match(/Rs\.?\s*\d/gi)?.length ?? 0) > 1
    )
      continue;
    const current = line.split(/save|down from|instead of/i)[0];
    for (const m of current.matchAll(
      /(?:Rs\.?|PKR|₨)\s*([0-9][0-9,]{3,10})(?:\.00)?(?![\d.])/gi,
    )) {
      const n = Number(m[1].replaceAll(",", ""));
      if (n >= 10000 && n <= 5000000) prices.set(n, m[0]);
    }
  }
  const number = [...prices.keys()][0],
    suggested = Number(String(ai.price || "").replaceAll(",", ""));
  const conflict = { ...unknown, status: "conflict" as const };
  function fact<T>(field: string, value: T, excerpt: string): Fact<T> {
    const key = callId + "-" + field;
    evidence.push({
      id: key,
      offerId: id,
      field,
      sourceUrl: url,
      excerpt: excerpt.slice(0, 195),
      capturedAt: checkedAt,
      tool: "structured_scrape",
      callId,
    });
    return { value, status: "verified", evidenceIds: [key] };
  }
  const price =
    prices.size === 0
      ? unknown
      : prices.size > 1 || (suggested && suggested !== number)
        ? conflict
        : fact("pricePkr", number, prices.get(number)!);
  const yes = lines.find((l) =>
    /^(?:availability\s*:?\s*)?in stock\b/i.test(l),
  );
  const no = lines.find((l) =>
    /^(?:availability\s*:?\s*)?(?:sold out|(?:currently\s+)?out of stock|backorder)\b/i.test(l),
  );
  const call = lines.find((l) => /confirm.*stock|stock.*confirm/i.test(l));
  const declared = lines.find((l) =>
    /authori[sz]ed (?:TCL|retailer|dealer)/i.test(l),
  );
  const exclusion = lines.find((l) =>
    /limited quantity|clearance|liquidation|closeout|coupon only/i.test(l),
  );
  const color =
    typeof ai.color === "string" &&
    /^(black|white|silver|gray|grey|gold)$/i.test(ai.color)
      ? ai.color
      : "";
  const colorLine =
    color &&
    lines.find(
      (l) =>
        l.toLowerCase().includes(color.toLowerCase()) && /colou?r/i.test(l),
    );
  const features = ["QLED", "4K", "Google TV", "HDR10", "Dolby Vision"].filter(
    (s) => title.toLowerCase().includes(s.toLowerCase()),
  );
  const p = Offer.parse({
    id,
    domain,
    sourceUrl: url,
    role,
    seller:
      (
        {
          "lahorecentre.com": "Lahore Centre",
          "shandaarbuy.pk": "ShandaarBuy",
          "urbanelectronics.pk": "Urban Electronics",
        } as Record<string, string>
      )[domain] || domain,
    title: fact("title", title, title),
    modelRaw: fact(
      "modelRaw",
      modelFromTitle?.[0] || code,
      modelFromTitle ? title : code,
    ),
    modelNormalized: fact(
      "modelNormalized",
      code,
      modelFromTitle ? title : code,
    ),
    sizeInches: fact("sizeInches", parseInt(code), title),
    brand: fact("brand", "TCL", title),
    pricePkr: price,
    priceKind: price.value
      ? fact("priceKind", "cash", prices.get(number)!)
      : unknown,
    color: colorLine ? fact("color", color, colorLine) : unknown,
    features: features.length ? fact("features", features, title) : unknown,
    stock:
      yes && no
        ? conflict
        : call
          ? fact("stock", "call_to_confirm", call)
          : no
            ? fact("stock", "out_of_stock", no)
            : yes
              ? ai.stock === "out_of_stock"
                ? conflict
                : fact("stock", "in_stock", yes)
              : unknown,
    exclusions: exclusion
      ? fact("exclusions", [exclusion.slice(0, 100)], exclusion)
      : unknown,
    authorization: declared
      ? fact("authorization", "claimed_only", declared)
      : unknown,
    checkedAt,
  });
  return { p, evidence };
}
export function clauses(md: string, callId: string) {
  const lines = md.split(/\r?\n/);
  const evidence: Evidence[] = [];
  for (const [field, re] of Object.entries({
    variant: /same brand, model/i,
    stock: /immediate purchase/i,
    authorization: /authorized retailer/i,
    exclusions: /clearance.*liquidation/i,
    price: /identical product.*lower price/i,
  })) {
    const line = lines.find((l) => re.test(l));
    if (line)
      evidence.push({
        id: callId + "-" + field,
        field: "policy." + field,
        sourceUrl: policy,
        capturedAt: new Date().toISOString(),
        tool: "scrape",
        callId,
        excerpt: line.slice(0, 195),
      });
  }
  return evidence;
}
