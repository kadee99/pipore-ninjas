import type { CaseResult } from "@/shared/contract";
import { pkr, pkt } from "./format";

/** One short sentence for screen readers when a result arrives. */
export function announce(result: CaseResult): string {
  const d = result.modelDiff;
  const ways = result.paths.length === 1 ? "One way" : `${result.paths.length} ways`;
  if (result.identity === "different" && d)
    return `Different TV. The customer's link is the ${d.competitor}, ours is the ${d.store}. ${ways} to keep the sale are listed below.`;
  if (result.identity === "same") return `Same model. ${ways} to keep the sale are listed below with open checks.`;
  return "Model not confirmed. Ask the customer for the full model code or a product link.";
}

/**
 * Internal handoff for the manager. Plain text, numbers come straight from the server result.
 * Never shown to the customer: the reply drafts are separate and carry no prices.
 */
export function managerSummary(result: CaseResult): string {
  const offer = (id: string | null) => result.offers.find((o) => o.id === id);
  const price = (id: string | null) => {
    const v = offer(id)?.pricePkr.value;
    return v != null ? pkr(v) : "price not verified";
  };
  const model = (id: string | null) => offer(id)?.modelNormalized.value ?? "model not confirmed";
  const [ours, theirs] = result.offers;
  const when = result.finishedAt ? pkt(result.finishedAt) : "time not recorded";
  const lines = [
    `MatchKaro price-match check (${result.mode === "live" ? "live" : result.provenance === "recorded" ? "recorded run" : "example data"}, ${when})`,
    "INTERNAL NOTE. Not for the customer.",
    "",
    `Our listing: ${ours?.seller} ${model(ours?.id ?? null)}, ${price(ours?.id ?? null)}`,
    `Customer's link: ${theirs?.seller} ${model(theirs?.id ?? null)}, ${price(theirs?.id ?? null)}`,
    result.identity === "different"
      ? `Verdict: different models.${result.crossModelGapPkr !== null ? ` The ${pkr(result.crossModelGapPkr)} gap is not a price match.` : ""}`
      : result.identity === "same"
        ? "Verdict: same model. Policy conditions still need checking."
        : "Verdict: model not confirmed.",
  ];
  result.paths.forEach((p, i) => {
    const title = p.kind === "keep_model" ? `Keep the ${model(p.storeOfferId)}` : `Switch to our ${model(p.storeOfferId)}`;
    const other = offer(p.competitorOfferId);
    lines.push(
      "",
      `Option ${i + 1}: ${title}`,
      `  Our price ${price(p.storeOfferId)}. ${other ? `${other.seller} ${price(p.competitorOfferId)}.` : "No comparable seller verified."}`,
      `  Observed difference: ${p.gapPkr !== null ? pkr(p.gapPkr) : "unknown"}. Adjustment: ${p.adjustmentPkr !== null ? pkr(p.adjustmentPkr) + " possible, needs approval" : "none approved"}.`,
      `  Open checks: ${p.unresolved.length ? p.unresolved.join("; ") : "none"}.`,
    );
    if (result.review?.pathId === p.id) lines.push(`  Status: on hold for manager since ${pkt(result.review.at)}.`);
  });
  lines.push("", "Sources:", ...result.offers.map((o) => `  ${o.seller}: ${o.sourceUrl}`));
  return lines.join("\n");
}
