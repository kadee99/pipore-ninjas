"use client";
import { useEffect } from "react";

/* The motion layer for every page: a cursor that answers what it is over, magnetic primary
   actions, and kinetic headlines whose letters thicken and narrow under the pointer like a lens.
   Fine pointers only, never with reduced motion, and nothing waits on it: every control works
   before this runs and if it never runs. */

const fine = () =>
  window.matchMedia("(pointer: fine) and (hover: hover)").matches &&
  !window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Split a headline into letters inside unbreakable words, keeping its accessible text. */
function splitLetters(el: HTMLElement) {
  if (el.dataset.split) return [...el.querySelectorAll<HTMLElement>(".k-l")];
  const label = el.textContent?.replace(/\s+/g, " ").trim() ?? "";
  el.setAttribute("aria-label", label);
  let i = 0;
  const walk = (node: Node) => {
    for (const child of [...node.childNodes]) {
      if (child.nodeType === Node.TEXT_NODE) {
        const frag = document.createDocumentFragment();
        for (const part of (child.textContent ?? "").split(/(\s+)/)) {
          if (!part) continue;
          if (/^\s+$/.test(part)) {
            frag.append(document.createTextNode(" "));
            continue;
          }
          const word = document.createElement("span");
          word.className = "k-w";
          word.setAttribute("aria-hidden", "true");
          for (const ch of part) {
            const l = document.createElement("span");
            l.className = "k-l";
            l.textContent = ch;
            l.style.setProperty("--i", String(i++));
            word.append(l);
          }
          frag.append(word);
        }
        child.replaceWith(frag);
      } else if (child.nodeType === Node.ELEMENT_NODE) walk(child);
    }
  };
  walk(el);
  el.dataset.split = "1";
  return [...el.querySelectorAll<HTMLElement>(".k-l")];
}

export function Motion() {
  useEffect(() => {
    const root = document.documentElement;
    const cleanups: (() => void)[] = [];

    // Kinetic headlines: split always (the rise-in is CSS and respects reduced motion);
    // the pointer lens runs only on fine pointers.
    const heads = [...document.querySelectorAll<HTMLElement>("[data-kinetic]")];
    const sets = heads.map((h) => ({ h, letters: splitLetters(h), rects: [] as DOMRect[] }));
    root.dataset.kinetic = "on";

    if (!fine()) return () => delete root.dataset.kinetic;
    root.dataset.cursor = "on";

    // Inertial scrolling on the desk. The market board scrolls inside its own panes, and
    // dialogs and text fields keep native scrolling.
    let stopSmooth = () => {};
    if (!location.pathname.startsWith("/market")) {
      let alive = true;
      import("lenis").then(({ default: Lenis }) => {
        if (!alive) return;
        const lenis = new Lenis({
          autoRaf: true,
          lerp: 0.1,
          smoothWheel: true,
          syncTouch: false,
          prevent: (node: HTMLElement) => !!node.closest?.("dialog, textarea, select, [data-lenis-prevent]"),
        });
        root.dataset.smooth = "on";
        (window as unknown as { __mkSmooth?: unknown }).__mkSmooth = lenis;
        stopSmooth = () => {
          lenis.destroy();
          delete (window as unknown as { __mkSmooth?: unknown }).__mkSmooth;
          delete root.dataset.smooth;
        };
      });
      cleanups.push(() => {
        alive = false;
        stopSmooth();
      });
    }

    // Cursor: a dot that is exact and a ring that follows with a little lag.
    const dot = document.createElement("div");
    const ring = document.createElement("div");
    dot.className = "cur-dot";
    ring.className = "cur-ring";
    dot.setAttribute("aria-hidden", "true");
    ring.setAttribute("aria-hidden", "true");
    document.body.append(ring, dot);
    let x = -100,
      y = -100,
      rx = -100,
      ry = -100,
      raf = 0,
      last = performance.now();

    const magnets = new Set<HTMLElement>();
    const measure = () => {
      for (const s of sets) s.rects = s.letters.map((l) => l.getBoundingClientRect());
    };

    const frame = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const k = 1 - Math.exp(-dt * 18);
      rx += (x - rx) * k;
      ry += (y - ry) * k;
      dot.style.transform = `translate3d(${x}px, ${y}px, 0)`;
      ring.style.transform = `translate3d(${rx}px, ${ry}px, 0)`;
      // Lens over kinetic letters near the pointer.
      for (const s of sets) {
        if (!s.rects.length) continue;
        const r0 = s.h.getBoundingClientRect();
        const near = x > r0.left - 160 && x < r0.right + 160 && y > r0.top - 120 && y < r0.bottom + 120;
        s.h.toggleAttribute("data-lens", near);
        if (!near && !s.h.dataset.lensWas) continue;
        s.h.dataset.lensWas = near ? "1" : "";
        s.letters.forEach((l, i) => {
          const b = s.rects[i];
          const d = Math.hypot(b.left + b.width / 2 - x, b.top + b.height / 2 - y);
          const f = near ? Math.max(0, 1 - d / 170) : 0;
          l.style.setProperty("--f", (f * f * (3 - 2 * f)).toFixed(3));
        });
      }
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);

    const over = (t: EventTarget | null) => {
      const el = t instanceof Element ? t : null;
      const field = el?.closest("input:not([type=file]):not([type=radio]), textarea, select");
      const action = el?.closest("a, button, label, summary, [role=button]");
      root.dataset.curState = field ? "text" : action ? "action" : "idle";
    };
    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== "mouse" && e.pointerType !== "pen") return;
      x = e.clientX;
      y = e.clientY;
      dot.style.transform = `translate3d(${x}px, ${y}px, 0)`;
      root.dataset.curVisible = "1";
      over(e.target);
      for (const m of magnets) {
        const b = m.getBoundingClientRect();
        const cx = b.left + b.width / 2,
          cy = b.top + b.height / 2;
        const dx = x - cx,
          dy = y - cy;
        const reach = Math.max(b.width, b.height) * 0.9;
        const inside = Math.abs(dx) < reach && Math.abs(dy) < reach;
        const cap = (v: number, c: number) => Math.max(-c, Math.min(c, v));
        m.style.transform = inside ? `translate3d(${cap(dx * 0.12, 7)}px, ${cap(dy * 0.22, 6)}px, 0)` : "";
      }
    };
    const onLeave = () => {
      root.dataset.curVisible = "";
      for (const m of magnets) m.style.transform = "";
    };
    const onDown = () => root.setAttribute("data-cur-down", "");
    const onUp = () => root.removeAttribute("data-cur-down");

    const collect = () => {
      magnets.clear();
      document.querySelectorAll<HTMLElement>("[data-magnet]").forEach((m) => magnets.add(m));
    };
    collect();
    measure();
    const mo = new MutationObserver(() => collect());
    mo.observe(document.body, { subtree: true, childList: true });
    const remeasure = () => requestAnimationFrame(measure);
    window.addEventListener("pointermove", onMove, { passive: true });
    document.addEventListener("pointerleave", onLeave);
    window.addEventListener("pointerdown", onDown, { passive: true });
    window.addEventListener("pointerup", onUp, { passive: true });
    window.addEventListener("scroll", remeasure, { passive: true });
    window.addEventListener("resize", remeasure);
    document.fonts?.ready.then(measure);
    // The rise-in moves letters for about a second after load.
    const t = window.setTimeout(measure, 1600);

    cleanups.push(() => {
      cancelAnimationFrame(raf);
      clearTimeout(t);
      mo.disconnect();
      window.removeEventListener("pointermove", onMove);
      document.removeEventListener("pointerleave", onLeave);
      window.removeEventListener("pointerdown", onDown);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("scroll", remeasure);
      window.removeEventListener("resize", remeasure);
      dot.remove();
      ring.remove();
      for (const m of magnets) m.style.transform = "";
      delete root.dataset.cursor;
      delete root.dataset.curState;
      delete root.dataset.curVisible;
      delete root.dataset.kinetic;
    });
    return () => cleanups.forEach((c) => c());
  }, []);
  return null;
}
