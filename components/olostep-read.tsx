"use client";

// What Olostep read, page by page. For a live check or a recorded run, each listing is followed
// from its page to the model code and the price that page supplied, with the tool and the time
// it was read. Then the same-model offers this run actually found, as observed differences.
// Nothing here is shown for the illustrative example, which has no Olostep run behind it.

import type { CaseResult, Offer } from "@/shared/contract";
import { pkr, pkt } from "./format";

type Ev = CaseResult["evidence"][number];

const toolName: Record<string, string> = {
  structured_scrape: "Structured scrape",
  scrape: "Scrape",
  search: "Search",
  map: "Map",
  answers: "Answers",
  policy: "Policy page",
  fixture: "Saved page",
};

const time = (iso: string | null) => (iso ? pkt(iso).replace(/^\d+ \w+, /, "") : "time not recorded");

/** The model code with the disputed characters carrying the amber mark. */
export function MarkedCode({ code, marks }: { code: string; marks: number[] }) {
  return (
    <span className="mcode" aria-label={code}>
      {[...code].map((ch, i) => (
        <span key={i} aria-hidden="true" className={marks.includes(i) ? "mcode-mark" : undefined}>
          {ch}
        </span>
      ))}
    </span>
  );
}

function Line({
  offer,
  role,
  evidence,
  marks,
  onEvidence,
}: {
  offer: Offer;
  role: string;
  evidence: Map<string, Ev>;
  marks: number[];
  onEvidence: (ids: string[]) => void;
}) {
  const priceEv = offer.pricePkr.evidenceIds.map((id) => evidence.get(id)).find(Boolean);
  const modelEv = offer.modelNormalized.evidenceIds.map((id) => evidence.get(id)).find(Boolean);
  const ev = priceEv ?? modelEv;
  const ids = [...offer.modelNormalized.evidenceIds, ...offer.pricePkr.evidenceIds];
  const model = offer.modelNormalized.status === "verified" ? offer.modelNormalized.value : null;
  const price = offer.pricePkr.status === "verified" ? offer.pricePkr.value : null;
  return (
    <li className="ol-line">
      <span className="ol-role">{role}</span>
      <a className="ol-page" href={offer.sourceUrl} target="_blank" rel="noopener noreferrer">
        {offer.domain}
        <span className="sr-only"> (opens the page)</span>
      </a>
      <span className="ol-how">
        {ev ? toolName[ev.tool] ?? ev.tool : "Olostep"} · {time(ev?.capturedAt ?? offer.checkedAt)}
      </span>
      <span className="ol-model">{model ? <MarkedCode code={model} marks={marks} /> : <i>model not confirmed</i>}</span>
      <span className="ol-price">{price !== null ? pkr(price) : <i>price not verified</i>}</span>
      <button type="button" className="ol-src" onClick={() => onEvidence(ids)} disabled={!ids.length}>
        Quotes<span className="sr-only"> from {offer.domain}</span>
      </button>
    </li>
  );
}

export function OlostepRead({ result, onEvidence }: { result: CaseResult; onEvidence: (ids: string[]) => void }) {
  if (!(result.provenance === "recorded" || result.mode === "live")) return null;
  const evidence = new Map(result.evidence.map((e) => [e.id, e]));
  const byId = new Map(result.offers.map((o) => [o.id, o]));
  const diff = result.modelDiff;
  const store = result.offers.find((o) => o.role === "store") ?? result.offers[0];
  const competitor = result.offers.find((o) => o.role === "competitor") ?? result.offers[1];
  const found = result.offers.filter((o) => o !== store && o !== competitor);
  // Only the same-model paths this run produced, each with its two offers.
  const same = result.paths
    .filter((p) => p.kind === "keep_model" && p.gapPkr !== null)
    .map((p) => ({ path: p, ours: byId.get(p.storeOfferId ?? ""), theirs: byId.get(p.competitorOfferId ?? "") }))
    .filter((x) => x.ours && x.theirs);
  const when = result.startedAt ? pkt(result.startedAt) : null;
  const calls = result.usage.calls;

  return (
    <section className="ol" aria-labelledby="ol-title" data-reveal="">
      <header className="ol-head">
        <h3 id="ol-title">What Olostep read</h3>
        <p>
          {result.provenance === "recorded" ? "Recorded run" : "Live check"}
          {when ? `, ${when}` : ""}. {calls} {calls === 1 ? "call" : "calls"}. Every figure below links to the quote it
          came from.
        </p>
      </header>
      <ol className="ol-list">
        {store && <Line offer={store} role="Our listing" evidence={evidence} marks={diff?.diffIndexes ?? []} onEvidence={onEvidence} />}
        {competitor && (
          <Line offer={competitor} role="Customer's link" evidence={evidence} marks={diff?.diffIndexes ?? []} onEvidence={onEvidence} />
        )}
        {found.map((o) => (
          <Line key={o.id} offer={o} role="Found by search" evidence={evidence} marks={[]} onEvidence={onEvidence} />
        ))}
      </ol>
      {same.map(({ path, ours, theirs }) => (
        <p className="ol-same" key={path.id}>
          <span className="ol-same-k">Same model, another seller</span>
          <span className="ol-same-v">
            {theirs!.seller} lists the {theirs!.modelNormalized.value} at {pkr(theirs!.pricePkr.value as number)}, against our{" "}
            {pkr(ours!.pricePkr.value as number)}.
          </span>
          <span className="ol-same-gap">{pkr(path.gapPkr as number)}</span>
          <span className="ol-same-note">Observed difference. Not an approved adjustment: a manager checks the policy first.</span>
        </p>
      ))}
    </section>
  );
}
