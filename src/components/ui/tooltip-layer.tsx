"use client";
import { useEffect, useRef } from "react";

const DELAY = 450; // hover time before a tip shows
const WARM = 300; // moving to another tip within this window shows it at once
const GAP = 8;

/**
 * The site's own hover tooltips, in place of the browser's. Any element with a `title` (or `data-tip`)
 * gets one: on first hover the title is moved to data-tip, so the browser never shows its own box,
 * and the text is shown in a themed bubble above (or below) the element. Mounted once in the root layout.
 * Mouse/pen hover and keyboard focus show it; touch never does.
 */
export function TooltipLayer() {
  const tip = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const bubble = tip.current;
    if (!bubble?.showPopover) return;
    let target: HTMLElement | null = null;
    let timer = 0;
    let lastHidden = 0;

    /** Moves a native title to data-tip and returns the element that owns the tip, if any. */
    const adopt = (node: EventTarget | null): HTMLElement | null => {
      const el = (node instanceof Element ? node : null)?.closest<HTMLElement>("[title],[data-tip]");
      if (!el || !(el instanceof HTMLElement)) return null;
      const title = el.getAttribute("title");
      if (title !== null) {
        el.removeAttribute("title");
        if (title.trim()) {
          el.dataset.tip = title;
          // the title was the accessible name of an icon-only control: keep it
          if (!el.getAttribute("aria-label") && !el.getAttribute("aria-labelledby") && !el.textContent?.trim()) el.setAttribute("aria-label", title);
        } else delete el.dataset.tip;
      }
      return el.dataset.tip ? el : null;
    };

    const place = () => {
      if (!target) return;
      const r = target.getBoundingClientRect();
      const vw = window.innerWidth;
      const w = bubble.offsetWidth;
      const h = bubble.offsetHeight;
      const below = r.top - h - GAP < 8;
      const top = below ? r.bottom + GAP : r.top - h - GAP;
      const left = Math.min(Math.max(8, r.left + r.width / 2 - w / 2), vw - w - 8);
      bubble.style.top = `${Math.round(top)}px`;
      bubble.style.left = `${Math.round(left)}px`;
      if (below) bubble.dataset.below = "";
      else delete bubble.dataset.below;
    };

    const show = () => {
      if (!target?.isConnected || !target.dataset.tip) return;
      bubble.textContent = target.dataset.tip;
      // re-show so it sits above any dialog or dropdown opened since
      if (bubble.matches(":popover-open")) bubble.hidePopover();
      bubble.showPopover();
      place();
      bubble.dataset.shown = "";
    };

    const hide = () => {
      clearTimeout(timer);
      if (bubble.dataset.shown !== undefined) lastHidden = performance.now();
      delete bubble.dataset.shown;
      if (bubble.matches(":popover-open")) bubble.hidePopover();
      target = null;
    };

    const open = (el: HTMLElement, now: boolean) => {
      if (el === target) return;
      const warm = bubble.dataset.shown !== undefined || performance.now() - lastHidden < WARM;
      hide();
      target = el;
      if (now || warm) show();
      else timer = window.setTimeout(show, DELAY);
    };

    const onOver = (e: PointerEvent) => {
      if (e.pointerType === "touch") return;
      const el = adopt(e.target);
      if (el) open(el, false);
      else if (target && !target.contains(e.target as Node)) hide();
    };
    const onOut = (e: PointerEvent) => {
      if (target && !(e.relatedTarget instanceof Node && target.contains(e.relatedTarget))) hide();
    };
    const onFocus = (e: FocusEvent) => {
      const el = e.target instanceof HTMLElement && e.target.matches(":focus-visible") ? adopt(e.target) : null;
      if (el) open(el, true);
    };
    // only when focus really left (a window blur keeps the focused element)
    const onBlur = () => setTimeout(() => target && !target.contains(document.activeElement) && hide(), 0);
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && hide();
    const onScroll = () => target && hide();

    document.addEventListener("pointerover", onOver, true);
    document.addEventListener("pointerout", onOut, true);
    document.addEventListener("pointerdown", hide, true);
    document.addEventListener("focusin", onFocus, true);
    document.addEventListener("focusout", onBlur, true);
    document.addEventListener("keydown", onKey, true);
    window.addEventListener("scroll", onScroll, true);
    window.addEventListener("resize", hide);
    return () => {
      hide();
      document.removeEventListener("pointerover", onOver, true);
      document.removeEventListener("pointerout", onOut, true);
      document.removeEventListener("pointerdown", hide, true);
      document.removeEventListener("focusin", onFocus, true);
      document.removeEventListener("focusout", onBlur, true);
      document.removeEventListener("keydown", onKey, true);
      window.removeEventListener("scroll", onScroll, true);
      window.removeEventListener("resize", hide);
    };
  }, []);

  return <div ref={tip} popover="manual" role="tooltip" className="tooltip" />;
}
