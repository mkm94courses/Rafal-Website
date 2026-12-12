"use client";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { cn } from "@/lib/cn";

const SHEET_MAX = 640; // below this width the panel becomes a bottom sheet (native-app feel)
const CLOSE_MS = 140;

/** Positions the panel under (or above) its trigger, or as a bottom sheet on phones. Writes to the DOM directly. */
function place(el: HTMLElement, anchor: HTMLElement, minWidth: number, cap: number) {
  const r = anchor.getBoundingClientRect();
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const s = el.style;
  if (vw < SHEET_MAX) {
    el.dataset.sheet = "";
    delete el.dataset.up;
    Object.assign(s, { inset: "auto 0 0 0", width: "100%", maxWidth: "100%", maxHeight: "78dvh" });
    return;
  }
  delete el.dataset.sheet;
  const width = Math.min(Math.max(r.width, minWidth), vw - 16);
  const rtl = getComputedStyle(anchor).direction === "rtl";
  const left = Math.min(Math.max(8, rtl ? r.right - width : r.left), vw - width - 8);
  const below = vh - r.bottom - 12;
  const above = r.top - 12;
  // flip up when the panel would not fit below and there is more room above
  const up = below < Math.min(cap, 420) && above > below;
  if (up) el.dataset.up = "";
  else delete el.dataset.up;
  Object.assign(s, {
    inset: "auto",
    top: up ? "auto" : `${r.bottom + 6}px`,
    bottom: up ? `${vh - r.top + 6}px` : "auto",
    left: `${left}px`,
    width: `${width}px`,
    maxWidth: "none",
    maxHeight: `${Math.min(cap, (up ? above : below) - 6)}px`,
  });
}

/**
 * Themed floating panel for dropdowns / date pickers. Lives in the top layer (Popover API), so a card
 * with overflow-hidden never clips it. Anchors under its trigger (flips up when there is no room),
 * becomes a bottom sheet on phones, animates in and out (see .floating in globals.css), and closes
 * on outside press or Escape.
 */
export function Floating({
  anchor,
  open,
  onClose,
  children,
  className,
  minWidth = 0,
  maxHeight = 360,
  label,
}: {
  anchor: React.RefObject<HTMLElement | null>;
  open: boolean;
  onClose: () => void;
  children: React.ReactNode;
  className?: string;
  minWidth?: number;
  /** Tallest the panel may grow on desktop; it scrolls past this or past the room on screen. */
  maxHeight?: number;
  label?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [shown, setShown] = useState(false);
  const [closing, setClosing] = useState(false);
  const [prevOpen, setPrevOpen] = useState(open);
  if (open !== prevOpen) {
    // adjust during render: opening mounts the content, closing plays the exit animation first
    setPrevOpen(open);
    if (open) {
      setShown(true);
      setClosing(false);
    } else if (shown) setClosing(true);
  }

  useLayoutEffect(() => {
    const el = ref.current;
    const a = anchor.current;
    if (!el || !a) return;
    if (open) {
      place(el, a, minWidth, maxHeight);
      if (!el.matches(":popover-open")) el.showPopover();
      return;
    }
    if (!closing) return;
    const id = setTimeout(() => {
      if (el.matches(":popover-open")) el.hidePopover();
      setShown(false);
      setClosing(false);
    }, CLOSE_MS);
    return () => clearTimeout(id);
  }, [open, closing, anchor, minWidth, maxHeight]);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      const t = e.target as Node;
      if (ref.current?.contains(t) || anchor.current?.contains(t)) return;
      onClose();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.preventDefault();
      onClose();
      anchor.current?.focus();
    };
    const onMove = () => ref.current && anchor.current && place(ref.current, anchor.current, minWidth, maxHeight);
    document.addEventListener("pointerdown", onDown, true);
    document.addEventListener("keydown", onKey);
    window.addEventListener("resize", onMove);
    window.addEventListener("scroll", onMove, true);
    return () => {
      document.removeEventListener("pointerdown", onDown, true);
      document.removeEventListener("keydown", onKey);
      window.removeEventListener("resize", onMove);
      window.removeEventListener("scroll", onMove, true);
    };
  }, [open, onClose, anchor, minWidth, maxHeight]);

  return (
    <div
      ref={ref}
      popover="manual"
      role="dialog"
      aria-label={label}
      data-state={closing ? "closing" : shown ? "open" : undefined}
      className={cn("floating m-0 overflow-hidden border border-line bg-surface-raised p-0 text-ink shadow-lift", className)}
    >
      {shown && (
        <div className="flex max-h-[inherit] flex-col overflow-y-auto overscroll-contain">
          <span aria-hidden className="sheet-handle mx-auto mt-2 mb-1 h-1 w-10 shrink-0 rounded-full bg-line-strong" />
          {children}
        </div>
      )}
    </div>
  );
}
