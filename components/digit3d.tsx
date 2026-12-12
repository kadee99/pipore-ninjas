"use client";
// "The digit": a 3D flip-segment display, always moving. Seven thick slabs, each with a lit
// face and a dark face. Every few seconds they flip over one by one, so the showroom's amber 7
// becomes the customer's pink 6 and back again. Built from CSS 3D layers, no WebGL.
import { useEffect, useRef } from "react";
import { SHAPES, W, H } from "./segment";

type Seg = keyof typeof SHAPES;
// a and c are lit in both 7 and 6. b belongs to the 7. d, e, f, g light up pink for the 6.
const ROLE: Record<Seg, "both" | "seven" | "six"> = { a: "both", c: "both", b: "seven", d: "six", e: "six", f: "six", g: "six" };
const HORIZONTAL: Seg[] = ["a", "d", "g"];
const ORDER: Seg[] = ["b", "g", "e", "d", "f", "a", "c"];
const LAYERS = 8; // slab thickness is built from stacked copies of the segment outline

function clip(points: string) {
  return (
    "polygon(" +
    points
      .split(" ")
      .map((p) => {
        const [x, y] = p.split(",").map(Number);
        return `${((x / W) * 100).toFixed(2)}% ${((y / H) * 100).toFixed(2)}%`;
      })
      .join(", ") +
    ")"
  );
}

function centre(points: string) {
  const pts = points.split(" ").map((p) => p.split(",").map(Number));
  const xs = pts.map((p) => p[0]);
  const ys = pts.map((p) => p[1]);
  return { x: ((Math.min(...xs) + Math.max(...xs)) / 2 / W) * 100, y: ((Math.min(...ys) + Math.max(...ys)) / 2 / H) * 100 };
}

export function Digit3D() {
  const stage = useRef<HTMLDivElement>(null);

  // Lean gently towards the pointer; the idle float keeps running underneath.
  useEffect(() => {
    const el = stage.current;
    if (!el || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const host = el.closest(".hero") as HTMLElement | null;
    if (!host) return;
    const move = (e: PointerEvent) => {
      const r = host.getBoundingClientRect();
      el.style.setProperty("--tx", (((e.clientX - r.left) / r.width) * 2 - 1).toFixed(3));
      el.style.setProperty("--ty", (((e.clientY - r.top) / r.height) * 2 - 1).toFixed(3));
    };
    const leave = () => {
      el.style.setProperty("--tx", "0");
      el.style.setProperty("--ty", "0");
    };
    host.addEventListener("pointermove", move);
    host.addEventListener("pointerleave", leave);
    return () => {
      host.removeEventListener("pointermove", move);
      host.removeEventListener("pointerleave", leave);
    };
  }, []);

  return (
    <div className="d3-stage" ref={stage} aria-hidden="true">
      <div className="d3-tilt">
        <div className="d3-float">
          <div className="d3-digit">
            {(Object.keys(SHAPES) as Seg[]).map((s) => {
              const c = centre(SHAPES[s]);
              const shape = clip(SHAPES[s]);
              return (
                <div
                  key={s}
                  className="d3-seg"
                  data-role={ROLE[s]}
                  data-axis={HORIZONTAL.includes(s) ? "x" : "y"}
                  style={{ transformOrigin: `${c.x}% ${c.y}%`, ["--n" as string]: ORDER.indexOf(s) }}
                >
                  {Array.from({ length: LAYERS }, (_, i) => (
                    <div key={i} className="d3-layer" style={{ clipPath: shape, ["--z" as string]: i - (LAYERS - 1) / 2 }} />
                  ))}
                  <div className="d3-face d3-lit" style={{ clipPath: shape }} />
                  <div className="d3-face d3-dark" style={{ clipPath: shape, transformOrigin: `${c.x}% ${c.y}%` }} />
                </div>
              );
            })}
          </div>
        </div>
      </div>
      <div className="d3-shadow" />
    </div>
  );
}
