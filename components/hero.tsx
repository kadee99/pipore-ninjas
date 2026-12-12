"use client";
// Landing hero: a printed showroom tag (55P7L, Rs 161,500) sits on top. A liquid blob that
// follows the pointer reveals what is underneath: the customer's listing on a lit display
// (55P6L, Rs 124,500) with the one differing digit marked. Inspired by cursor-reveal heroes,
// built with plain SVG masks so it needs no WebGL and works on every browser.
import { useEffect, useId, useRef } from "react";
import { SHAPES, W, H, segmentsFor } from "./segment";
import { Digit3D } from "./digit3d";

const VB = { w: 1200, h: 480 };
const CODE = { x: 150, y: 110, scale: 2.45 };
const GAP = 14;
const OURS = "55P7L";
const THEIRS = "55P6L";
const DIFF = 3;
const RADII = [118, 92, 78, 64, 52, 42];
const ALL = ["a", "b", "c", "d", "e", "f", "g"] as const;

function Code({ code, other, layer }: { code: string; other: string; layer: "tag" | "glass" }) {
  return (
    <g transform={`translate(${CODE.x} ${CODE.y}) scale(${CODE.scale}) skewX(-7)`}>
      {[...code].map((ch, i) => {
        const segs = segmentsFor(ch) ?? [];
        const there = segmentsFor(other[i] ?? "") ?? [];
        const diff = i === DIFF;
        return (
          <g key={i} transform={`translate(${i * (W + GAP)} 0)`}>
            {ALL.map((s) => {
              const on = segs.includes(s);
              let cls = on ? "h-on" : "h-off";
              if (layer === "glass" && diff && on && !there.includes(s)) cls = "h-extra";
              if (layer === "glass" && diff && !on && there.includes(s)) cls = "h-missing";
              return <polygon key={s} points={SHAPES[s]} className={`${layer}-${cls}`} />;
            })}
            {layer === "glass" && diff && <rect x={6} y={H + 9} width={W - 12} height={4.5} rx={2.25} className="glass-mark" />}
          </g>
        );
      })}
    </g>
  );
}

export function Reveal() {
  const uid = useId().replace(/:/g, "");
  const svgRef = useRef<SVGSVGElement>(null);
  const dots = useRef<(SVGCircleElement | null)[]>([]);

  useEffect(() => {
    const svg = svgRef.current;
    if (!svg) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    // Static fallback: the blob rests on the differing digit, so the comparison is still visible.
    const restX = CODE.x + (DIFF * (W + GAP) + W / 2) * CODE.scale - 18;
    const restY = CODE.y + (H / 2) * CODE.scale;
    const pts = RADII.map(() => ({ x: restX, y: restY }));
    const place = (grow: number) =>
      dots.current.forEach((c, i) => {
        if (!c) return;
        c.setAttribute("cx", pts[i].x.toFixed(1));
        c.setAttribute("cy", pts[i].y.toFixed(1));
        c.setAttribute("r", (RADII[i] * grow).toFixed(1));
      });
    if (reduce) {
      place(1.15);
      return;
    }

    let target = { x: restX, y: restY };
    let lastPointer = -Infinity;
    let visible = true;
    let raf = 0;
    const start = performance.now();

    const toView = (e: PointerEvent) => {
      const r = svg.getBoundingClientRect();
      return { x: ((e.clientX - r.left) / r.width) * VB.w, y: ((e.clientY - r.top) / r.height) * VB.h };
    };
    const move = (e: PointerEvent) => {
      target = toView(e);
      lastPointer = performance.now();
    };
    const leave = () => {
      lastPointer = performance.now() - 900; // drift back to the idle path shortly after leaving
    };

    const tick = (now: number) => {
      raf = requestAnimationFrame(tick);
      if (!visible) return;
      const t = (now - start) / 1000;
      if (now - lastPointer > 1400) {
        // Idle path: a slow figure of eight across the code, lingering over the digits.
        target = {
          x: VB.w / 2 + 330 * Math.sin(t * 0.55),
          y: restY + 60 * Math.sin(t * 1.1),
        };
      }
      pts[0].x += (target.x - pts[0].x) * 0.16;
      pts[0].y += (target.y - pts[0].y) * 0.16;
      for (let i = 1; i < pts.length; i++) {
        // Each trailing drop orbits its leader slightly, so the blob keeps breathing at rest.
        const ox = Math.sin(t * 1.6 + i * 1.9) * (10 + i * 5);
        const oy = Math.cos(t * 1.25 + i * 1.3) * (8 + i * 4);
        pts[i].x += (pts[i - 1].x + ox - pts[i].x) * 0.3;
        pts[i].y += (pts[i - 1].y + oy - pts[i].y) * 0.3;
      }
      const grow = Math.min(1, Math.max(0, (now - start - 350) / 900));
      place(1 - Math.pow(1 - grow, 3));
    };

    const io = new IntersectionObserver(([entry]) => (visible = entry.isIntersecting));
    io.observe(svg);
    svg.addEventListener("pointermove", move);
    svg.addEventListener("pointerdown", move);
    svg.addEventListener("pointerleave", leave);
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      io.disconnect();
      svg.removeEventListener("pointermove", move);
      svg.removeEventListener("pointerdown", move);
      svg.removeEventListener("pointerleave", leave);
    };
  }, []);

  return (
    <section className="reveal" aria-labelledby="reveal-title">
      <div className="reveal-head">
        <h2 id="reveal-title">Look closer at the tag.</h2>
        <p className="hero-hint">
          Move across it to see what the customer&apos;s link really says. Same screen size, same brand, one different
          digit: a different TV.
        </p>
      </div>
      <div className="hero-stage">
        <svg
          ref={svgRef}
          className="hero-svg"
          viewBox={`0 0 ${VB.w} ${VB.h}`}
          role="img"
          aria-label="Our showroom tag reads TCL 55P7L at Rs 161,500. Underneath, the customer's link is the TCL 55P6L at Rs 124,500. The fourth character is different, so it is a different TV."
        >
          <defs>
            <filter id={`goo-${uid}`} x="-20%" y="-20%" width="140%" height="140%">
              <feGaussianBlur in="SourceGraphic" stdDeviation="20" result="blur" />
              <feColorMatrix in="blur" mode="matrix" values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 26 -10" />
            </filter>
            <mask id={`reveal-${uid}`} maskUnits="userSpaceOnUse" x="0" y="0" width={VB.w} height={VB.h}>
              <rect width={VB.w} height={VB.h} fill="black" />
              <g filter={`url(#goo-${uid})`}>
                {RADII.map((r, i) => (
                  <circle key={i} ref={(el) => void (dots.current[i] = el)} r={0} cx={-200} cy={-200} fill="white" />
                ))}
              </g>
            </mask>
            <linearGradient id={`glass-${uid}`} x1="0" y1="0" x2="0.35" y2="1">
              <stop offset="0" stopColor="#1b2a24" />
              <stop offset="0.7" stopColor="#0b130f" />
            </linearGradient>
            <pattern id={`scan-${uid}`} width="4" height="4" patternUnits="userSpaceOnUse">
              <rect width="4" height="1" fill="rgba(255,255,255,0.03)" />
            </pattern>
          </defs>

          {/* The printed tag: what the salesperson sees on the shop floor */}
          <g className="tag">
            <rect width={VB.w} height={VB.h} className="tag-bg" />
            <text x="56" y="72" className="tag-label">Our showroom tag</text>
            <text x={VB.w - 56} y="72" textAnchor="end" className="tag-label">Lahore Centre</text>
            <Code code={OURS} other={THEIRS} layer="tag" />
            <text x="56" y={VB.h - 50} className="tag-price">Rs 161,500</text>
            <text x={VB.w - 56} y={VB.h - 50} textAnchor="end" className="tag-meta">TCL 55&quot; 4K QLED</text>
          </g>

          {/* Underneath: the customer's link on a lit display, revealed by the blob */}
          <g mask={`url(#reveal-${uid})`}>
            <rect width={VB.w} height={VB.h} fill={`url(#glass-${uid})`} />
            <rect width={VB.w} height={VB.h} fill={`url(#scan-${uid})`} />
            <text x="56" y="72" className="glass-label">Customer&apos;s link</text>
            <text x={VB.w - 56} y="72" textAnchor="end" className="glass-label">Urban Electronics</text>
            <Code code={THEIRS} other={OURS} layer="glass" />
            <text x="56" y={VB.h - 50} className="glass-price">Rs 124,500</text>
            <text x={VB.w - 56} y={VB.h - 50} textAnchor="end" className="glass-meta">TCL 55&quot; 4K UHD</text>
          </g>
        </svg>
      </div>

    </section>
  );
}

export function Hero({ onExample, onCheck, busy }: { onExample: () => void; onCheck: () => void; busy: boolean }) {
  return (
    <section className="hero" aria-labelledby="hero-title">
      <h1 id="hero-title" className="hero-title">
        <span>Would you match</span> <span>a Rs 37,000 difference?</span>
      </h1>
      <Digit3D />
      <div className="hero-foot">
        <p className="hero-lede">
          MatchKaro checks the exact model behind a cheaper listing with Olostep, then lays out honest ways to keep the
          sale while the customer waits.
        </p>
        <div className="hero-actions">
          <button type="button" className="primary" onClick={onExample} disabled={busy}>
            Run the example
          </button>
          <button type="button" className="secondary" onClick={onCheck}>
            Check a claim
          </button>
        </div>
      </div>
    </section>
  );
}
