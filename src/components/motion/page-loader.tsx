"use client";
import { useEffect, useState } from "react";
import { MARK_BOWL, MARK_LEG, MARK_TRANSFORM, MARK_VIEWBOX } from "@/components/ui/logo";

/**
 * Full-screen branded loader.
 * - First load: server-rendered as visible, lifts away once the page is hydrated, fonts are in and
 *   no skeletons remain.
 * - Page to page: rises from the bottom when an internal link to another page is clicked, then
 *   lifts away once the new page has mounted and its skeletons have been replaced by content.
 * Visuals live in globals.css (.page-loader).
 */

type Phase = "boot" | "in" | "out" | "off";

const MIN_BOOT_MS = 900; // first load: long enough for one full "rep" of the mark
const MIN_NAV_MS = 650; // page to page: enter + a beat, never a flash
const MAX_WAIT_MS = 10_000; // never trap the user behind the loader
const OUT_MS = 760; // matches loader-out in globals.css

export function PageLoader({ name, label }: { name: string; label: string }) {
  const [phase, setPhase] = useState<Phase>("boot");

  useEffect(() => {
    let timer = 0;
    let token = 0; // bumped to cancel an older wait
    let fontsReady = !document.fonts;
    document.fonts?.ready.then(() => {
      fontsReady = true;
    });

    const contentReady = () => !document.querySelector(".skeleton");

    // While the loader covers a page change, the page's own view transition would only freeze the
    // screen mid-rise (the browser pauses rendering until the new page is ready), so the loader
    // looked like it played twice. It's hidden behind the loader anyway, so run the DOM update
    // directly instead. (skipTransition() would work too, but React reports it as an error.)
    let covering = false;
    const nativeVT = document.startViewTransition?.bind(document);
    if (nativeVT) {
      document.startViewTransition = ((arg?: Parameters<typeof nativeVT>[0]) => {
        if (!covering) return nativeVT(arg);
        const update = typeof arg === "function" ? arg : arg?.update;
        const done = Promise.resolve()
          .then(() => update?.())
          .then(() => undefined);
        return { updateCallbackDone: done, ready: done, finished: done, types: new Set(), skipTransition() {} } as unknown as ViewTransition;
      }) as typeof document.startViewTransition;
    }

    /** Poll until `ready()` (and the minimum time) holds, then lift the loader away. */
    const settle = (startedAt: number, minMs: number, ready: () => boolean) => {
      const id = ++token;
      window.clearTimeout(timer);
      const tick = () => {
        if (id !== token) return;
        const elapsed = performance.now() - startedAt;
        if ((elapsed >= minMs && ready()) || elapsed > MAX_WAIT_MS) {
          covering = false;
          setPhase("out");
          timer = window.setTimeout(() => id === token && setPhase("off"), OUT_MS);
          return;
        }
        timer = window.setTimeout(tick, 60);
      };
      tick();
    };

    // First load: measured from navigation start, so a slow network doesn't add the minimum on top.
    const loaded = () => document.readyState === "complete";
    settle(0, MIN_BOOT_MS, () => loaded() && fontsReady && contentReady());

    const onClick = (e: MouseEvent) => {
      if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = (e.target as Element | null)?.closest?.("a[href]") as HTMLAnchorElement | null;
      if (!a || (a.target && a.target !== "_self") || a.hasAttribute("download") || "noLoader" in a.dataset) return;
      const url = new URL(a.href, location.href);
      // Same page (filters, tabs, #anchors) or another site: no loader
      if (url.origin !== location.origin || url.pathname === location.pathname) return;

      const from = location.pathname;
      covering = true;
      setPhase("in");
      settle(performance.now(), MIN_NAV_MS, () => location.pathname !== from && contentReady());
    };

    // Back/forward cache restores the page as it was left, loader included: put it away
    const onPageShow = (e: PageTransitionEvent) => {
      if (!e.persisted) return;
      token++;
      covering = false;
      setPhase("off");
    };

    document.addEventListener("click", onClick);
    window.addEventListener("pageshow", onPageShow);
    return () => {
      token++;
      if (nativeVT) document.startViewTransition = nativeVT;
      window.clearTimeout(timer);
      document.removeEventListener("click", onClick);
      window.removeEventListener("pageshow", onPageShow);
    };
  }, []);

  // Let the page know when it is uncovered, so entrance animations play in view (see .hero-in)
  useEffect(() => {
    const root = document.documentElement;
    if (phase === "out" || phase === "off") root.dataset.ready = "";
    else delete root.dataset.ready;
  }, [phase]);

  const hidden = phase === "off";
  return (
    <div className="page-loader" data-phase={phase} role="status" aria-live="polite" aria-hidden={hidden} inert={hidden}>
      <div className="page-loader__grid" aria-hidden />
      <div className="page-loader__core">
        <svg className="page-loader__mark" viewBox={MARK_VIEWBOX} aria-hidden>
          <g transform={MARK_TRANSFORM}>
            {PIECES.map((d, i) => (
              <path key={`g${i}`} d={d} fillRule="evenodd" className="page-loader__ghost" />
            ))}
            {PIECES.map((d, i) => (
              <path
                key={i}
                d={d}
                fillRule="evenodd"
                className="page-loader__bar"
                style={{ "--i": i } as React.CSSProperties}
              />
            ))}
          </g>
        </svg>
        <p className="page-loader__name">{name}</p>
        <div className="page-loader__meta">
          <span className="mono-label text-ink-muted">{label}</span>
          <span className="page-loader__track" aria-hidden>
            <span />
          </span>
        </div>
      </div>
    </div>
  );
}

/** The two pieces of the brand mark (stem + bowl, then the leg), same geometry as LogoMark. */
const PIECES = [MARK_BOWL, MARK_LEG];
