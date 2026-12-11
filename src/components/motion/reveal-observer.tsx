"use client";
import { useEffect } from "react";

/**
 * Marks every [data-reveal] element with data-shown once it scrolls into view (once).
 * Watches the DOM so elements added later (navigation, Suspense) are picked up too.
 */
export function RevealObserver() {
  useEffect(() => {
    // Chrome counts a clip-path as "not visible", so a photo hidden by [data-reveal="clip"] would never be seen:
    // for those, watch the photo's container and reveal the photo.
    const revealOf = new Map<Element, Element>();
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (!e.isIntersecting) continue;
          (revealOf.get(e.target) ?? e.target).setAttribute("data-shown", "");
          revealOf.delete(e.target);
          io.unobserve(e.target);
        }
      },
      { rootMargin: "0px 0px -8% 0px", threshold: 0.05 },
    );
    const watch = (el: Element) => {
      const target = el.getAttribute("data-reveal") === "clip" && el.parentElement ? el.parentElement : el;
      if (target !== el) revealOf.set(target, el);
      io.observe(target);
    };
    const scan = (root: ParentNode) => root.querySelectorAll("[data-reveal]:not([data-shown])").forEach(watch);
    const mo = new MutationObserver((muts) => {
      for (const m of muts) m.addedNodes.forEach((n) => n instanceof Element && (n.matches("[data-reveal]") ? watch(n) : scan(n)));
    });
    // Start once the page has loaded and settled: marking elements before React has hydrated them
    // would make the server HTML and the DOM disagree (hydration warning).
    let raf = 0;
    const start = () => {
      raf = requestAnimationFrame(() => {
        scan(document);
        mo.observe(document.body, { childList: true, subtree: true });
      });
    };
    if (document.readyState === "complete") start();
    else window.addEventListener("load", start, { once: true });
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("load", start);
      io.disconnect();
      mo.disconnect();
    };
  }, []);
  return null;
}
