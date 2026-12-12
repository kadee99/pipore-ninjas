// Seven-segment model-code display. Electronics price tags and TV model codes
// are where this product lives, so the one-digit difference is shown the way
// a showroom display would show it: segment by segment.

type Seg = "a" | "b" | "c" | "d" | "e" | "f" | "g";
const ALL: Seg[] = ["a", "b", "c", "d", "e", "f", "g"];

const MAP: Record<string, string> = {
  "0": "abcdef", "1": "bc", "2": "abdeg", "3": "abcdg", "4": "bcfg",
  "5": "acdfg", "6": "acdefg", "7": "abc", "8": "abcdefg", "9": "abcdfg",
  A: "abcefg", B: "cdefg", C: "adef", D: "bcdeg", E: "adefg", F: "aefg",
  G: "acdef", H: "bcefg", I: "bc", J: "bcde", L: "def", N: "ceg", O: "abcdef",
  P: "abefg", Q: "abcfg", R: "eg", S: "acdfg", T: "defg", U: "bcdef", Y: "bcdfg", "-": "g",
};

export const segmentsFor = (ch: string): Seg[] | null => {
  const m = MAP[ch.toUpperCase()];
  return m ? (m.split("") as Seg[]) : null;
};

// Geometry of one character cell, in SVG units.
const W = 60, H = 108, T = 10, GAP = 1.6;
const x0 = T / 2 + 1, x1 = W - T / 2 - 1, y0 = T / 2 + 1, ym = H / 2, y1 = H - T / 2 - 1;

function hex(cx: number, cy: number, len: number, vertical: boolean) {
  const h = len / 2, t = T / 2;
  const pts = vertical
    ? [[cx, cy - h], [cx + t, cy - h + t], [cx + t, cy + h - t], [cx, cy + h], [cx - t, cy + h - t], [cx - t, cy - h + t]]
    : [[cx - h, cy], [cx - h + t, cy - t], [cx + h - t, cy - t], [cx + h, cy], [cx + h - t, cy + t], [cx - h + t, cy + t]];
  return pts.map((p) => p.map((n) => n.toFixed(2)).join(",")).join(" ");
}

const HL = x1 - x0 - GAP * 2, VL = ym - y0 - GAP * 2;
const SHAPES: Record<Seg, string> = {
  a: hex(W / 2, y0, HL, false),
  g: hex(W / 2, ym, HL, false),
  d: hex(W / 2, y1, HL, false),
  f: hex(x0, (y0 + ym) / 2, VL, true),
  b: hex(x1, (y0 + ym) / 2, VL, true),
  e: hex(x0, (ym + y1) / 2, VL, true),
  c: hex(x1, (ym + y1) / 2, VL, true),
};

export type SegmentState = "idle" | "waiting" | "lit";

type Props = {
  /** Code to display. When absent the panel shows an unlit display. */
  code?: string | null;
  /** The code on the other side, used to mark which segments differ. */
  against?: string | null;
  diffIndexes?: number[];
  state: SegmentState;
  cells?: number;
  label: string;
};

export function SegmentDisplay({ code, against, diffIndexes = [], state, cells = 5, label }: Props) {
  const chars = code ? [...code] : Array.from({ length: cells }, () => "8");
  const gap = 14;
  const width = chars.length * W + (chars.length - 1) * gap;
  return (
    <svg
      className="seg"
      data-state={state}
      viewBox={`-6 -4 ${width + 12} ${H + 8}`}
      role="img"
      aria-label={label}
      preserveAspectRatio="xMinYMid meet"
    >
      <g transform="skewX(-7)">
        {chars.map((ch, i) => {
          const segs = segmentsFor(ch);
          const isDiff = diffIndexes.includes(i);
          const other = against ? segmentsFor([...against][i] ?? "") : null;
          const x = i * (W + gap) + 8;
          if (!segs) {
            // Characters a seven-segment display cannot show fall back to type, still lit.
            return (
              <text key={i} x={x + W / 2} y={H * 0.8} textAnchor="middle" className="seg-glyph" data-diff={isDiff || undefined}>
                {ch}
              </text>
            );
          }
          return (
            <g key={i} transform={`translate(${x} 0)`} style={{ ["--i" as string]: i }} className="seg-cell" data-diff={isDiff || undefined}>
              {ALL.map((s) => {
                const on = state === "lit" && code ? segs.includes(s) : false;
                let kind = on ? "on" : "off";
                if (state === "lit" && isDiff && other) {
                  const there = other.includes(s);
                  if (on && !there) kind = "extra"; // lit here, dark on the other display
                  else if (!on && there) kind = "missing"; // dark here, lit on the other display
                }
                return <polygon key={s} points={SHAPES[s]} className={"seg-" + kind} data-seg={s} />;
              })}
            </g>
          );
        })}
      </g>
    </svg>
  );
}
