"use client";
import { useEffect } from "react";

/**
 * Marks every [data-reveal] element with data-shown once it scrolls into view (once).
 * Watches the DOM so elements added later (navigation, Suspense) are picked up too.
 */
export function RevealObserver() {
  useEffect(() => {
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (!e.isIntersecting) continue;
          e.target.setAttribute("data-shown", "");
          io.unobserve(e.target);
        }
      },
      { rootMargin: "0px 0px -8% 0px", threshold: 0.05 },
    );
    const scan = (root: ParentNode) => root.querySelectorAll("[data-reveal]:not([data-shown])").forEach((el) => io.observe(el));
    const mo = new MutationObserver((muts) => {
      for (const m of muts) m.addedNodes.forEach((n) => n instanceof Element && (n.matches("[data-reveal]") ? io.observe(n) : scan(n)));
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
