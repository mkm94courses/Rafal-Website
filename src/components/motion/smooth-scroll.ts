import { fxOffInDom } from "@/lib/site-config";
/**
 * Eased in-page scrolling for section links (#coach, #plans…).
 * The browser's own smooth scroll is short and linear-feeling; this one accelerates, glides and
 * settles (ease-in-out quart), and takes longer for longer distances. Any wheel, touch or key
 * from the user hands control straight back to them.
 */

const ease = (t: number) => (t < 0.5 ? 8 * t ** 4 : 1 - (-2 * t + 2) ** 4 / 2);

let cancelCurrent: (() => void) | null = null;

/** Where the page must scroll for `el` to sit under the sticky header (honours scroll-margin-top). */
export function sectionTop(el: HTMLElement) {
  if (el.id === "home") return 0;
  const margin = parseFloat(getComputedStyle(el).scrollMarginTop) || 0;
  const max = document.documentElement.scrollHeight - window.innerHeight;
  return Math.max(0, Math.min(max, el.getBoundingClientRect().top + window.scrollY - margin));
}

export function smoothScrollTo(y: number, onDone?: () => void) {
  cancelCurrent?.();
  const start = window.scrollY;
  const dist = y - start;
  if (Math.abs(dist) < 2 || (matchMedia("(prefers-reduced-motion: reduce)").matches || fxOffInDom("smooth"))) {
    window.scrollTo(0, y);
    onDone?.();
    return;
  }

  const duration = Math.min(1500, Math.max(700, 450 + Math.abs(dist) * 0.2));
  const root = document.documentElement;
  const prevBehavior = root.style.scrollBehavior;
  root.style.scrollBehavior = "auto"; // CSS smooth scrolling would fight every frame
  const t0 = performance.now();
  let raf = 0;

  const stop = () => {
    cancelAnimationFrame(raf);
    root.style.scrollBehavior = prevBehavior;
    window.removeEventListener("wheel", interrupt);
    window.removeEventListener("touchstart", interrupt);
    window.removeEventListener("keydown", interrupt);
    if (cancelCurrent === stop) cancelCurrent = null;
  };
  // The user took over mid-glide: stop where we are, but still report the end
  const interrupt = () => {
    stop();
    onDone?.();
  };
  const step = (now: number) => {
    const p = Math.min(1, (now - t0) / duration);
    window.scrollTo(0, start + dist * ease(p));
    if (p < 1) raf = requestAnimationFrame(step);
    else {
      stop();
      onDone?.();
    }
  };

  window.addEventListener("wheel", interrupt, { passive: true });
  window.addEventListener("touchstart", interrupt, { passive: true });
  window.addEventListener("keydown", interrupt);
  cancelCurrent = stop;
  raf = requestAnimationFrame(step);
}
