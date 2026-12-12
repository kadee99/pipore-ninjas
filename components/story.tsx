"use client";

// The one-digit story. A pinned scene that scrubs with the scroll: the showroom model code
// lights up, one digit changes segment by segment into the customer's model, the gap between
// the two listings counts up, and the two honest ways to keep the sale come in.
// Figures are the bundled example's saved reference prices, labelled as such on screen.

import { useEffect, useRef } from "react";
import { SHAPES, W, H } from "./segment";

type Seg = keyof typeof SHAPES;
const SEGS: Seg[] = ["a", "b", "c", "d", "e", "f", "g"];
const LIT: Record<string, Seg[]> = {
  "5": ["a", "c", "d", "f", "g"],
  P: ["a", "b", "e", "f", "g"],
  L: ["d", "e", "f"],
  "7": ["a", "b", "c"],
  "6": ["a", "c", "d", "e", "f", "g"],
};
// The fourth cell turns from 7 into 6: b goes dark, then d, e, f and g light one by one.
const MORPH: Partial<Record<Seg, number>> = { b: 0, f: 1, g: 2, e: 3, d: 4 };

const GAP = 37_000;
const clamp = (n: number) => Math.min(1, Math.max(0, n));
const ease = (t: number) => 1 - Math.pow(1 - clamp(t), 3);
const rs = (n: number) => "Rs " + Math.round(n).toLocaleString("en-PK");

function Cell({ ch, i }: { ch: string; i: number }) {
  const x = i * (W + 14) + 8;
  if (i === 3) {
    return (
      <g transform={`translate(${x} 0)`} className="st-cell st-morph">
        {SEGS.map((s) => {
          const step = MORPH[s];
          const kind = s === "a" || s === "c" ? "on" : s === "b" ? "out" : "in";
          return (
            <polygon
              key={s}
              points={SHAPES[s]}
              className={"st-seg st-" + kind}
              style={step === undefined ? undefined : { ["--k" as string]: step }}
            />
          );
        })}
        <rect className="st-mark" x={6} y={H + 9} width={W - 12} height={4.5} rx={2.25} />
      </g>
    );
  }
  const lit = LIT[ch] ?? [];
  return (
    <g transform={`translate(${x} 0)`} className="st-cell" style={{ ["--i" as string]: i }}>
      {SEGS.map((s) => (
        <polygon key={s} points={SHAPES[s]} className={"st-seg " + (lit.includes(s) ? "st-on" : "st-off")} />
      ))}
    </g>
  );
}

export function Story() {
  const root = useRef<HTMLElement>(null);
  const count = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const el = root.current;
    if (!el) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
    let frame = 0;
    const paint = () => {
      frame = 0;
      if (reduce.matches) {
        el.dataset.stage = "3";
        el.style.setProperty("--p", "1");
        el.style.setProperty("--m", "1");
        el.style.setProperty("--z", "1");
        if (count.current) count.current.textContent = rs(GAP);
        return;
      }
      const r = el.getBoundingClientRect();
      const travel = Math.max(1, r.height - window.innerHeight);
      const p = clamp(-r.top / travel);
      const stage = p < 0.2 ? 0 : p < 0.45 ? 1 : p < 0.68 ? 2 : 3;
      el.dataset.stage = String(stage);
      el.style.setProperty("--p", p.toFixed(4));
      // The morph scrubs across stage 1, the zoom-out across the start of stage 3.
      el.style.setProperty("--m", ease((p - 0.2) / 0.22).toFixed(4));
      el.style.setProperty("--z", ease((p - 0.66) / 0.14).toFixed(4));
      if (count.current) count.current.textContent = rs(GAP * ease((p - 0.45) / 0.17));
    };
    const ask = () => {
      if (!frame) frame = requestAnimationFrame(paint);
    };
    paint();
    window.addEventListener("scroll", ask, { passive: true });
    window.addEventListener("resize", ask);
    reduce.addEventListener("change", ask);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", ask);
      window.removeEventListener("resize", ask);
      reduce.removeEventListener("change", ask);
    };
  }, []);

  const code = "55P7L";
  const width = code.length * W + (code.length - 1) * 14;

  return (
    <section className="story" ref={root} data-stage="0" aria-labelledby="story-title">
      <div className="st-pin">
        <h2 id="story-title" className="st-title">
          Look at this one digit.
        </h2>
        <p className="sr-only">
          The showroom TV is the TCL 55P7L at Rs 161,500. The customer&apos;s link is the TCL 55P6L at Rs 124,500, a
          different model. The Rs 37,000 between them is not a discount. To keep the 55P7L, ShandaarBuy listed it at Rs
          157,000, so Rs 4,500 is worth looking into. To stay near budget, our 55P6L is Rs 127,500, Rs 3,000 above the
          customer&apos;s link. These are the example&apos;s saved reference prices.
        </p>

        <div className="st-stage" aria-hidden="true">
          <svg className="st-code" viewBox={`-6 -4 ${width + 12} ${H + 22}`} preserveAspectRatio="xMidYMid meet">
            <g transform="skewX(-7)">
              {[...code].map((ch, i) => (
                <Cell key={i} ch={ch} i={i} />
              ))}
            </g>
          </svg>

          <div className="st-deck">
          <div className="st-lines">
            <p className="st-line" data-at="0">
              <span className="st-who">The showroom TV</span>
              <span className="st-fact">TCL 55P7L at Lahore Centre</span>
              <span className="st-price">Rs 161,500</span>
            </p>
            <p className="st-line" data-at="1">
              <span className="st-who">The customer&apos;s link</span>
              <span className="st-fact">TCL 55P6L at Urban Electronics. One segment off, four on: another TV.</span>
              <span className="st-price st-price-miss">Rs 124,500</span>
            </p>
            <p className="st-line st-gap" data-at="2">
              <span className="st-count" ref={count}>
                Rs 0
              </span>
              <span className="st-fact">
                That gap sits between two different TVs. It is not a discount anyone owes.
              </span>
            </p>
          </div>

          <ol className="st-paths">
            <li>
              <span className="st-who">Keep this model</span>
              <span className="st-big">Rs 4,500</span>
              <span className="st-fact">
                ShandaarBuy listed the same 55P7L at Rs 157,000. Worth looking into against the price-match policy.
              </span>
            </li>
            <li>
              <span className="st-who">Stay near budget</span>
              <span className="st-big">Rs 3,000</span>
              <span className="st-fact">
                Our own 55P6L is Rs 127,500, just above the customer&apos;s link. Offer it at the store&apos;s price.
              </span>
            </li>
          </ol>
          </div>
        </div>

        <p className="st-note">
          Saved reference prices from the bundled example. Prices change, so a live check reads both pages again, and a
          manager approves any adjustment.
        </p>
      </div>
    </section>
  );
}
