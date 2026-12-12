// MatchKaro mark: one seven-segment cell that keeps flipping between the showroom's 7
// and the customer's 6. Segments a and c are shared; b belongs to the 7; d, e, f, g light
// up pink for the 6. The whole story of the product in one glyph.
import { SHAPES } from "./segment";

const SHARED = ["a", "c"] as const;
const SEVEN_ONLY = ["b"] as const;
const SIX_ONLY = ["d", "e", "f", "g"] as const;

export function Logo({ className = "", animate = true }: { className?: string; animate?: boolean }) {
  return (
    <svg className={"logo " + className} data-animate={animate || undefined} viewBox="0 0 84 124" aria-hidden="true">
      <rect width="84" height="124" rx="20" className="logo-bg" />
      <g transform="translate(16 8) skewX(-7)">
        {SHARED.map((s) => (
          <polygon key={s} points={SHAPES[s]} className="logo-on" />
        ))}
        {SEVEN_ONLY.map((s) => (
          <polygon key={s} points={SHAPES[s]} className="logo-seven" />
        ))}
        {SIX_ONLY.map((s) => (
          <polygon key={s} points={SHAPES[s]} className="logo-six" />
        ))}
      </g>
    </svg>
  );
}
