/** Scroll an element to the top of the view. Goes through the smooth scroller when it is
    running, so a programmatic jump never fights an inertial scroll already in progress. */
type Smooth = { scrollTo: (el: HTMLElement, o: { offset?: number; immediate?: boolean; duration?: number; force?: boolean }) => void };

export function scrollToEl(el: HTMLElement | null | undefined) {
  if (!el) return;
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const smooth = (window as unknown as { __mkSmooth?: Smooth }).__mkSmooth;
  if (smooth) {
    const margin = parseFloat(getComputedStyle(el).scrollMarginTop) || 0;
    smooth.scrollTo(el, { offset: -margin, immediate: reduce, duration: 1.1, force: true });
  } else el.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
}
