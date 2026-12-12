"use client";

// The opening poster. A close-up of a showroom TV: our model code glows on the glass, and the
// customer's listing sits on the shelf below it as a clear label printed with their code, column
// for column under ours. The disputed column carries the amber mark from the first frame, so the
// odd digit is visible before any explanation. Scrolling lifts the label into registration over
// the glass: 55P and L disappear into the screen, the 7 and the 6 do not.
//
// Plain DOM and SVG, so the first frame paints with the page. The scroll drives it directly,
// both ways, with nothing smoothing or delaying the input. Reduced motion shows the registered
// result in place, with every line of text.

import { useEffect, useRef } from "react";
import { SHAPES, W, H } from "./segment";
import { Logo } from "./logo";

type Seg = keyof typeof SHAPES;
const SEGS: Seg[] = ["a", "b", "c", "d", "e", "f", "g"];
const LIT: Record<string, Seg[]> = {
  "5": ["a", "c", "d", "f", "g"],
  P: ["a", "b", "e", "f", "g"],
  L: ["d", "e", "f"],
  "7": ["a", "b", "c"],
  "6": ["a", "c", "d", "e", "f", "g"],
};
const OURS = "55P7L";
const THEIRS = "55P6L";
const DIFF = 3; // the column that differs
const STEP = W + 14;
const BOX = { x: -18, y: -16, w: OURS.length * STEP - 14 + 36, h: H + 34 };
const clamp = (n: number) => Math.min(1, Math.max(0, n));
const ease = (t: number) => {
  const v = clamp(t);
  return v < 0.5 ? 4 * v * v * v : 1 - Math.pow(-2 * v + 2, 3) / 2;
};

/** Amber corner marks around the disputed column, the one mark used for it everywhere. */
function Mark() {
  const x = DIFF * STEP + 8 - 9, y = -10, w = W + 18, h = H + 20, l = 16;
  return (
    <path
      className="pz-mark"
      pathLength={1}
      d={`M${x} ${y + l}V${y}H${x + l} M${x + w - l} ${y}H${x + w}V${y + l} M${x + w} ${y + h - l}V${y + h}H${x + w - l} M${x + l} ${y + h}H${x}V${y + h - l}`}
    />
  );
}

function Code({ code, kind }: { code: string; kind: "led" | "print" }) {
  return (
    <svg className={"pz-svg pz-" + kind} viewBox={`${BOX.x} ${BOX.y} ${BOX.w} ${BOX.h}`} aria-hidden="true">
      <g transform="skewX(-7)">
        {[...code].map((ch, i) => {
          const lit = LIT[ch] ?? [];
          const other = LIT[(kind === "led" ? THEIRS : OURS)[i]] ?? [];
          return (
            <g
              key={i}
              transform={`translate(${i * STEP + 8} 0)`}
              data-diff={i === DIFF || undefined}
              style={{ ["--i" as string]: i }}
            >
              {SEGS.map((s) => {
                const on = lit.includes(s);
                const there = other.includes(s);
                let cls = on ? "on" : "off";
                if (kind === "print") {
                  if (on && !there) cls = "extra"; // printed on their label, dark on our screen
                  else if (!on && there) cls = "gap"; // lit on our screen, missing from their label
                  else if (!on) return null; // a printed label has no unlit segments
                }
                return <polygon key={s} points={SHAPES[s]} className={"pz-s pz-" + cls} />;
              })}
            </g>
          );
        })}
        <Mark />
      </g>
    </svg>
  );
}

type Props = {
  onExample: () => void;
  onCheck: () => void;
  busy: boolean;
  recorded?: { when: string; onRun: () => void } | null;
};

export function Poster({ onExample, onCheck, busy, recorded = null }: Props) {
  const root = useRef<HTMLElement>(null);
  const code = useRef<HTMLDivElement>(null);
  const rest = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = root.current, box = code.current, slot = rest.current;
    if (!el || !box || !slot) return;
    // Reduced motion, or a screen too short to pin the scene (matches the CSS): show the result.
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce), (max-height: 600px), (max-width: 860px) and (max-height: 720px)");
    let frame = 0;
    let drop = 0;
    const measure = () => {
      // How far the label rests below the glass: from the code box down to its slot on the shelf.
      el.style.setProperty("--drop", "0px");
      drop = slot.getBoundingClientRect().top - box.getBoundingClientRect().top;
      el.style.setProperty("--drop", drop.toFixed(1) + "px");
    };
    const paint = () => {
      frame = 0;
      let lift = 1, reg = 1;
      if (!reduce.matches) {
        // Measured in screen heights scrolled into the scene: the label lifts over the first
        // half screen and lands, then holds for reading before the page rises over it.
        const sticky = el.firstElementChild as HTMLElement;
        const top = parseFloat(getComputedStyle(sticky).top) || 0;
        const vh = window.innerHeight;
        const s = Math.max(0, top - el.getBoundingClientRect().top);
        lift = ease(s / (0.55 * vh));
        reg = clamp((s - 0.47 * vh) / (0.08 * vh));
      }
      el.style.setProperty("--lift", lift.toFixed(4));
      el.style.setProperty("--reg", reg.toFixed(4));
      el.dataset.state = reg >= 1 ? "registered" : lift > 0.02 ? "lifting" : "rest";
    };
    const ask = () => {
      if (!frame) frame = requestAnimationFrame(paint);
    };
    const resize = () => {
      measure();
      ask();
    };
    measure();
    paint();
    el.dataset.ready = "1";
    const ro = new ResizeObserver(resize);
    ro.observe(el);
    window.addEventListener("scroll", ask, { passive: true });
    reduce.addEventListener("change", ask);
    document.fonts?.ready.then(resize);
    return () => {
      cancelAnimationFrame(frame);
      ro.disconnect();
      window.removeEventListener("scroll", ask);
      reduce.removeEventListener("change", ask);
    };
  }, []);

  return (
    <section className="pz" ref={root} data-state="rest" aria-labelledby="hero-title">
      <div className="pz-pin">
        <header className="pz-top">
          <a className="wordmark" href="/" aria-label="MatchKaro home">
            <Logo className="mark" />
            MatchKaro
          </a>
          {!busy && (
            <nav className="tv-nav" aria-label="Sections">
              <a href="/market">Market intelligence</a>
            </nav>
          )}
        </header>

        <div className="pz-tv">
          <div className="pz-glass">
            <i className="pz-crt" aria-hidden="true" />
            <i className="pz-sheen" aria-hidden="true" />
            <i className="pz-standby" aria-hidden="true" />
            <p className="pz-tag pz-tag-ours">
              <span className="pz-k">Our showroom</span>
              <span className="pz-v">TCL 55P7L at Lahore Centre</span>
              <span className="pz-rs">Rs 161,500</span>
            </p>
            <div className="pz-code" ref={code}>
              <Code code={OURS} kind="led" />
              <div className="pz-film">
                <Code code={THEIRS} kind="print" />
                <p className="pz-tag pz-tag-theirs">
                  <span className="pz-k">Customer&apos;s link</span>
                  <span className="pz-v">TCL 55P6L at Urban Electronics</span>
                  <span className="pz-rs">Rs 124,500</span>
                </p>
              </div>
            </div>
          </div>
          <div className="pz-shelf">
            <div className="pz-slot" ref={rest} />
          </div>
        </div>

        <div className="pz-copy">
          <h1 id="hero-title" className="pz-title">
            <span>One digit.</span>{" "}
            <span className="pz-gap">
              Rs 37,000<span aria-hidden="true">.</span>
            </span>
          </h1>
          <p className="pz-read" aria-hidden="true">
            <span className="pz-before">Lay the customer&apos;s label over ours.</span>
            <span className="pz-after">
              55P and L line up. The 7 and the 6 do not: two different TVs, so the Rs 37,000 is not a price to match.
            </span>
          </p>
          <p className="pz-lede">
            A customer shows a cheaper TV on their phone. Before anyone matches it, MatchKaro reads both pages with
            Olostep, checks the model digit by digit and sets out the honest ways to keep the sale.
          </p>
          <div className="hero-actions">
            <button type="button" className="primary primary-light" onClick={onExample} disabled={busy}>
              Run the example
            </button>
            <button type="button" className="secondary secondary-light" onClick={onCheck}>
              Check a claim
            </button>
          </div>
          <ul className="hero-quick" aria-label="Also on the desk">
            {recorded && (
              <li>
                <button type="button" onClick={recorded.onRun} disabled={busy}>
                  <span className="hq-k">Replay a real Olostep check</span>
                  <span className="hq-v">Recorded {recorded.when} · no new credits</span>
                </button>
              </li>
            )}
            <li>
              <a href="/market">
                <span className="hq-k">Market intelligence</span>
                <span className="hq-v">Saved TCL prices from Lahore retailers</span>
              </a>
            </li>
          </ul>
        </div>
      </div>
      <p className="sr-only">
        Illustration: our showroom TV shows the model code 55P7L at Rs 161,500. The customer&apos;s link is for the
        55P6L at Rs 124,500. Laid over each other, 55P and L line up and the fourth character does not: 7 against 6.
        They are different TVs, so the Rs 37,000 between them is not a price to match.
      </p>
    </section>
  );
}
