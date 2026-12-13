"use client";
import { scrollToEl } from "./scroll";
import type { CaseResult, Offer, Fact, ProgressEvent as EventSchema } from "@/shared/contract";
import { SegmentDisplay, type SegmentState } from "./segment";
import { authText, pkr, pkt, priceKindText, seconds, stockText } from "./format";
import type { Phase } from "./desk";
import { SourceButton } from "./evidence";
import { OlostepRead } from "./olostep-read";

type Props = {
  result: CaseResult | null;
  phase: Phase;
  events: EventSchema[];
  /** Hosts of the two submitted links, used to match real read events to each panel. */
  hosts: [string | null, string | null];
  onEvidence: (ids: string[]) => void;
  /** Opens every source fact in the evidence drawer. */
  onAllEvidence: () => void;
};

type ToolEvent = Extract<EventSchema, { type: "tool" }>;

/** The first Olostep call made against a panel's host is that panel's page read. */
function readStatus(events: EventSchema[], host: string | null): ToolEvent | null {
  if (!host) return null;
  let callId: string | null = null;
  let latest: ToolEvent | null = null;
  for (const e of events) {
    if (e.type !== "tool" || e.domain.replace(/^www\./, "") !== host) continue;
    if (callId === null) callId = e.callId;
    if (e.callId === callId) latest = e;
  }
  return latest;
}

const SIDES = ["Our listing", "Customer's link"] as const;

export function Verdict({ result, phase, events, hosts, onEvidence, onAllEvidence }: Props) {
  const offers = [result?.offers[0], result?.offers[1]];
  const diff = result?.modelDiff;
  const codes = [diff?.store ?? offers[0]?.modelNormalized.value ?? null, diff?.competitor ?? offers[1]?.modelNormalized.value ?? null];
  const state: SegmentState = result ? "lit" : phase === "running" || phase === "recovering" ? "waiting" : "idle";
  const idx = diff?.diffIndexes ?? [];
  const join = result ? (result.identity === "different" ? "≠" : result.identity === "same" ? "=" : "?") : "vs";

  return (
    <section className="verdict" aria-labelledby="verdict-title" data-identity={result?.identity} data-state={state}>
      <h2 id="verdict-title" className="sr-only">
        Model comparison
      </h2>

      <div className="codes">
        {SIDES.map((who, i) => {
          const code = codes[i];
          const o = offers[i];
          const read = readStatus(events, hosts[i]);
          const label = code
            ? `${who}: model ${code}${idx.length ? `, character ${idx.map((n) => n + 1).join(" and ")} differs` : ""}`
            : state === "lit"
              ? `${who}: model not confirmed`
              : `${who}: display waiting for a check`;
          return (
            <div className={"code code-" + (i === 0 ? "ours" : "theirs")} key={who}>
              <p className="code-cap">
                <span className="who">{who}</span>
                <span className="seller" data-read={read?.state}>
                  {o ? o.seller : read ? readText(read) : state === "waiting" ? "Waiting for the agent…" : "No link yet"}
                </span>
              </p>
              <div className="bezel">
                <SegmentDisplay
                  code={state === "lit" ? code : null}
                  against={codes[1 - i]}
                  diffIndexes={idx}
                  state={state}
                  label={label}
                />
                {state === "lit" && !code && <p className="bezel-note">Model code not found on the page</p>}
              </div>
            </div>
          );
        })}
        <div className="join" data-join={result?.identity ?? state} aria-hidden="true">
          <span>{join}</span>
        </div>
      </div>

      {result && <Explanation result={result} />}
      {result && <NextSteps result={result} onAllEvidence={onAllEvidence} />}
      {result && <OlostepRead result={result} onEvidence={onEvidence} />}

      {result && (
        <div className="details">
          {offers.map((o, i) => (o ? <Facts key={o.id} who={SIDES[i]} offer={o} onEvidence={onEvidence} /> : null))}
        </div>
      )}
    </section>
  );
}

function readText(e: ToolEvent) {
  if (e.state === "started") return "Reading the page…";
  if (e.state === "ok") return `Page read in ${seconds(e.elapsedMs)}`;
  if (e.state === "failed") return "Could not read this page";
  return "Skipped";
}

function Facts({ who, offer: o, onEvidence }: { who: string; offer: Offer; onEvidence: (ids: string[]) => void }) {
  return (
    <article className="facts" aria-label={`${who}, ${o.seller}`} data-reveal="">
      <p className="facts-who">
        {who}, <a href={o.sourceUrl} target="_blank" rel="noopener noreferrer">{o.seller}<span className="sr-only"> (opens source page)</span></a>
      </p>
      <p className="price">
        <FactValue fact={o.pricePkr} render={(v) => pkr(v)} unknown="Price not verified" />
      </p>
      <p className="price-kind">
        {o.priceKind.value ? priceKindText[o.priceKind.value] : "Price type not verified"}
        <SourceButton ids={o.pricePkr.evidenceIds} onOpen={onEvidence} what={`${o.seller} price`} />
      </p>
      <dl>
        <Row term="Product" fact={o.title} render={(v) => v} onEvidence={onEvidence} />
        <Row term="Availability" fact={o.stock} render={(v) => stockText[v]} onEvidence={onEvidence} />
        <Row term="Dealer" fact={o.authorization} render={(v) => authText[v]} onEvidence={onEvidence} />
        <div className="row">
          <dt>Checked</dt>
          <dd>{o.checkedAt ? pkt(o.checkedAt) : "Example snapshot, time not recorded"}</dd>
        </div>
      </dl>
    </article>
  );
}

function FactValue<T>({ fact, render, unknown }: { fact: Fact<T>; render: (v: T) => string; unknown: string }) {
  if (fact.status === "verified") return <>{render(fact.value)}</>;
  return (
    <span className="unknown" data-status={fact.status}>
      {fact.status === "conflict" ? "Sources disagree" : unknown}
    </span>
  );
}

function Row<T>({ term, fact, render, onEvidence }: { term: string; fact: Fact<T>; render: (v: T) => string; onEvidence: (ids: string[]) => void }) {
  return (
    <div className="row">
      <dt>{term}</dt>
      <dd>
        <FactValue fact={fact} render={render} unknown="Not verified" />
        <SourceButton ids={fact.evidenceIds} onOpen={onEvidence} what={term.toLowerCase()} />
      </dd>
    </div>
  );
}

function Explanation({ result }: { result: CaseResult }) {
  const d = result.modelDiff;
  if (result.identity === "different" && d) {
    const i = d.diffIndexes;
    return (
      <div className="explain" data-tone="different" data-reveal="">
        <p className="explain-head">Different TV.</p>
        <p className="explain-diff">
          {i.length === 1 ? (
            <>
              Character {i[0] + 1} differs: <span className="chip">{d.store[i[0]]}</span> on ours,{" "}
              <span className="chip chip-miss">{d.competitor[i[0]]}</span> on theirs.
            </>
          ) : i.length > 1 ? (
            <>Characters {i.map((n) => n + 1).join(", ")} differ.</>
          ) : (
            <>The two codes have different lengths.</>
          )}
        </p>
        <p className="explain-body">
          The customer&apos;s link is the <b>{d.competitor}</b>. Ours is the <b>{d.store}</b>.
          {result.crossModelGapPkr !== null && (
            <>
              {" "}
              The <b>{pkr(result.crossModelGapPkr)}</b> gap compares two different models, so it cannot be price-matched.
            </>
          )}
        </p>
        {result.crossModelGapPkr !== null && (
          <p className="void">
            <s className="void-amount">
              <span className="sr-only">Not a discount: </span>
              {pkr(result.crossModelGapPkr)}
            </s>
            <span className="void-why">
              Matching it would sell our <b>{d.store}</b> at the price of a <b>{d.competitor}</b>.
            </span>
          </p>
        )}
      </div>
    );
  }
  if (result.identity === "same")
    return (
      <div className="explain" data-tone="same" data-reveal="">
        <p className="explain-head">Same model.</p>
        <p className="explain-body">Before any price match, the store policy conditions below need checking.</p>
      </div>
    );
  return (
    <div className="explain" data-tone="unknown" data-reveal="">
      <p className="explain-head">Model not confirmed.</p>
      <p className="explain-body">Ask the customer for the full model code or a direct product link, then check again.</p>
    </div>
  );
}

/** Where to go next: the options, the proof and the words, one step from the verdict. */
function NextSteps({ result, onAllEvidence }: { result: CaseResult; onAllEvidence: () => void }) {
  const go = (id: string) => {
    const el = document.getElementById(id);
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    scrollToEl(el);
    el?.focus({ preventScroll: true });
  };
  const n = result.paths.length;
  const facts = result.evidence.length;
  return (
    <nav className="next" aria-label="Next steps">
      {n > 0 && (
        <button type="button" className="next-step next-main" data-magnet="" onClick={() => go("paths-title")}>
          {n === 1 ? "See the way to keep the sale" : `See ${n} ways to keep the sale`}
        </button>
      )}
      {facts > 0 && (
        <button type="button" className="next-step" onClick={onAllEvidence}>
          {facts === 1 ? "Open 1 source fact" : `Open ${facts} source facts`}
        </button>
      )}
      <button type="button" className="next-step" onClick={() => go("reply-title")}>
        Reply to the customer
      </button>
    </nav>
  );
}
