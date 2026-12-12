"use client";
import { useEffect } from "react";

/**
 * Elements marked data-reveal wipe in behind an amber scan line the first time they enter
 * the viewport: the same scan the agent makes on the TV in the hero. CSS only clips them once
 * this hook has run, so nothing is hidden if scripts fail.
 */
export function useScanReveal(deps: unknown[]) {
  useEffect(() => {
    const root = document.documentElement;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    root.dataset.reveal = "on";
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries)
          if (e.isIntersecting) {
            e.target.classList.add("in");
            io.unobserve(e.target);
          }
      },
      { rootMargin: "0px 0px -8% 0px" },
    );
    document.querySelectorAll("[data-reveal]:not(.in)").forEach((el) => io.observe(el));
    return () => io.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
}
