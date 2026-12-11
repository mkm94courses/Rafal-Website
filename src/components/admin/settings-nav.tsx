"use client";
import { useEffect, useState } from "react";
import { cn } from "@/lib/cn";

type Item = { id: string; label: string; icon: React.ReactNode; badge?: string };

/**
 * Settings table of contents. Desktop: a sticky list beside the groups. Phones: a sticky row of chips.
 * The group in view is highlighted; a tap glides to its group.
 */
export function SettingsNav({ items, label }: { items: Item[]; label: string }) {
  const [current, setCurrent] = useState(items[0]?.id);

  useEffect(() => {
    const els = items.map((i) => document.getElementById(i.id)).filter((el): el is HTMLElement => !!el);
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) if (e.isIntersecting) setCurrent(e.target.id);
      },
      { rootMargin: "-20% 0px -70% 0px" },
    );
    els.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, [items]);

  const go = (e: React.MouseEvent, id: string) => {
    const el = document.getElementById(id);
    if (!el) return;
    e.preventDefault();
    setCurrent(id);
    el.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" });
    history.replaceState(history.state, "", `#${id}`);
  };

  return (
    <nav aria-label={label} className="sticky top-0 z-20 -mx-4 border-b border-line bg-surface/95 px-4 backdrop-blur-md md:-mx-8 md:px-8 lg:top-10 lg:mx-0 lg:self-start lg:border-0 lg:bg-transparent lg:p-0 lg:backdrop-blur-none">
      <p className="mono-label mb-3 hidden text-ink-muted lg:block">{label}</p>
      <ul className="no-scrollbar flex gap-1 overflow-x-auto py-2 lg:grid lg:gap-0.5 lg:overflow-visible lg:py-0">
        {items.map((it) => {
          const on = current === it.id;
          return (
            <li key={it.id} className="shrink-0">
              <a
                href={`#${it.id}`}
                onClick={(e) => go(e, it.id)}
                aria-current={on ? "true" : undefined}
                className={cn(
                  "press flex min-h-10 items-center gap-2.5 whitespace-nowrap rounded-sm px-3 text-[15px] transition-colors duration-150 lg:min-h-11",
                  on ? "bg-surface-raised text-ink lg:bg-volt-soft/50" : "text-ink-muted hover:bg-surface-raised/60 hover:text-ink",
                )}
              >
                <span className={cn("shrink-0 [&>svg]:size-[18px]", on ? "text-accent" : "text-ink-muted")} aria-hidden>
                  {it.icon}
                </span>
                <span className="flex-1">{it.label}</span>
                {it.badge && <span className="rounded-sm bg-warn-soft px-1.5 py-0.5 font-mono text-[11px] text-warn">{it.badge}</span>}
              </a>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
