"use client";
import { useRef, useState } from "react";
import { cn } from "@/lib/cn";

type Box = { top: number; left: number; width: number; height: number };

/**
 * A soft theme-coloured plate that sits behind the hovered item ([data-hl]) and glides to
 * the next one as the pointer moves; it fades out when the pointer leaves the group.
 * Works for keyboard focus too.
 */
export function HoverHighlight({
  children,
  className,
  plateClassName,
  as: Tag = "div",
}: {
  children: React.ReactNode;
  className?: string;
  plateClassName?: string;
  as?: "div" | "nav";
}) {
  const ref = useRef<HTMLElement>(null);
  const [box, setBox] = useState<Box | null>(null);
  const [shown, setShown] = useState(false);
  // First appearance snaps into place (no glide from a stale spot)
  const [glide, setGlide] = useState(false);

  const moveTo = (target: EventTarget | null) => {
    const root = ref.current;
    const el = target instanceof Element ? target.closest<HTMLElement>("[data-hl]") : null;
    if (!root || !el || !root.contains(el)) return;
    const r = root.getBoundingClientRect();
    const e = el.getBoundingClientRect();
    setGlide(shown);
    setBox({ top: e.top - r.top + root.scrollTop, left: e.left - r.left + root.scrollLeft, width: e.width, height: e.height });
    setShown(true);
  };
  const hide = () => setShown(false);

  return (
    <Tag
      ref={ref as never}
      className={cn("relative", className)}
      onPointerOver={(e: React.PointerEvent) => e.pointerType === "mouse" && moveTo(e.target)}
      onPointerLeave={hide}
      onFocus={(e: React.FocusEvent) => (e.target as HTMLElement).matches(":focus-visible") && moveTo(e.target)}
      onBlur={hide}
    >
      <span
        aria-hidden
        className={cn(
          "pointer-events-none absolute z-0 rounded-sm bg-volt-soft transition-opacity duration-200",
          glide && "transition-[top,left,width,height,opacity] duration-300 ease-[var(--ease-out-soft)]",
          shown ? "opacity-100" : "opacity-0",
          plateClassName,
        )}
        style={box ?? undefined}
      />
      {children}
    </Tag>
  );
}
