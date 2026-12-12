"use client";
import { useRef, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useI18n } from "@/i18n/client";
import { dayName, plural } from "@/i18n/config";
import { cn } from "@/lib/cn";

type Day = { id: string; order: number; count: number };

/**
 * The course's days as cards, with the open one in volt and a volt arrow pointing down at its
 * details. Every day is already on the page (rendered by the server as `panels`), so switching is
 * instant: the new day slides in and the address bar follows without a reload. Hidden days stay
 * mounted, so anything typed in them is still there on the way back.
 */
export function DaySwitcher({ days, initial, base, date, panels }: { days: Day[]; initial: number; base: string; date?: string; panels: React.ReactNode[] }) {
  const { t, locale } = useI18n();
  const tr = t.app.train;
  const [idx, setIdx] = useState(initial);
  const top = useRef<HTMLDivElement>(null);
  const nav = useRef<HTMLElement>(null);
  const panelRefs = useRef<(HTMLDivElement | null)[]>([]);
  const rtl = locale === "ar";
  const Back = rtl ? ChevronRight : ChevronLeft;
  const Forward = rtl ? ChevronLeft : ChevronRight;

  const hrefOf = (d: Day) => {
    const q = new URLSearchParams({ day: String(d.order) });
    if (date) q.set("date", date);
    return `${base}?${q}`;
  };

  const select = (n: number, toTop = false) => {
    if (n === idx || !days[n]) return;
    const dir = n > idx ? 1 : -1;
    setIdx(n);
    window.history.replaceState(null, "", hrefOf(days[n]));
    requestAnimationFrame(() => {
      const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      const behavior: ScrollBehavior = reduce ? "auto" : "smooth";
      // the new day slides in from the side it comes from
      const el = panelRefs.current[n];
      if (el && !reduce) {
        const x = dir * (rtl ? -1 : 1) * 32;
        el.animate([{ opacity: 0, transform: `translateX(${x}px)` }, { opacity: 1, transform: "none" }], { duration: 340, easing: "cubic-bezier(0.22, 1, 0.36, 1)" });
      }
      // phones: bring the picked card to the middle of the strip
      const strip = nav.current;
      const card = strip?.querySelector<HTMLElement>(`[data-day="${n}"]`);
      if (strip && card && strip.scrollWidth > strip.clientWidth) {
        const a = strip.getBoundingClientRect();
        const b = card.getBoundingClientRect();
        strip.scrollBy({ left: b.left + b.width / 2 - (a.left + a.width / 2), behavior });
      }
      if (toTop) top.current?.scrollIntoView({ behavior, block: "start" });
    });
  };

  const prev = days[idx - 1];
  const next = days[idx + 1];

  return (
    <div ref={top} className="grid scroll-mt-4 gap-3">
      <nav
        ref={nav}
        aria-label={t.app.program}
        className="no-scrollbar -mx-4 flex snap-x gap-2.5 overflow-x-auto px-4 pb-3 lg:mx-0 lg:grid lg:grid-cols-[repeat(auto-fill,minmax(10rem,1fr))] lg:px-0"
      >
        {days.map((d, i) => {
          const active = i === idx;
          return (
            <a
              key={d.id}
              data-day={i}
              href={hrefOf(d)}
              onClick={(e) => {
                if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
                e.preventDefault();
                select(i);
              }}
              aria-current={active ? "page" : undefined}
              className={cn(
                "press relative flex min-w-36 shrink-0 snap-start flex-col gap-1 rounded-md border p-3.5 transition-colors duration-200",
                active ? "border-volt bg-volt text-on-volt" : "border-line bg-surface-raised hover:border-line-strong",
              )}
            >
              <span className={cn("font-mono text-[12px] font-semibold transition-colors duration-200", active ? "text-on-volt/70" : "text-ink-muted")}>
                {String(d.order).padStart(2, "0")}
              </span>
              <span className="text-[16px] leading-tight font-bold">{dayName(d.order, locale)}</span>
              <span className={cn("truncate text-[13px] transition-colors duration-200", active ? "text-on-volt/75" : "text-ink-muted")}>
                {plural(d.count, tr.exercisesN, locale)}
              </span>
              {/* points down at this day's details */}
              {active && (
                <span
                  aria-hidden
                  className="animate-day-arrow absolute top-full left-1/2 size-0 -translate-x-1/2 border-x-[11px] border-t-[11px] border-x-transparent border-t-volt"
                />
              )}
            </a>
          );
        })}
      </nav>

      {panels.map((p, i) => (
        <div
          key={days[i].id}
          ref={(el) => {
            panelRefs.current[i] = el;
          }}
          hidden={i !== idx}
          className="grid gap-6 lg:gap-8"
        >
          {p}
        </div>
      ))}

      {/* previous / next day */}
      <nav aria-label={t.app.program} className="mt-3 grid grid-cols-2 gap-3 lg:mt-5">
        {prev ? (
          <button type="button" onClick={() => select(idx - 1, true)} className="card press flex items-center gap-3 p-4 text-start hover:border-line-strong">
            <Back className="size-5 shrink-0 text-ink-muted" />
            <span className="min-w-0">
              <span className="block text-[13px] text-ink-muted">{tr.prevDay}</span>
              <span className="block truncate font-bold">{dayName(prev.order, locale)}</span>
            </span>
          </button>
        ) : (
          <span />
        )}
        {next && (
          <button type="button" onClick={() => select(idx + 1, true)} className="press flex items-center justify-end gap-3 rounded-md bg-volt p-4 text-end text-on-volt">
            <span className="min-w-0">
              <span className="block text-[13px] text-on-volt/70">{tr.nextDay}</span>
              <span className="block truncate font-bold">{dayName(next.order, locale)}</span>
            </span>
            <Forward className="size-5 shrink-0" />
          </button>
        )}
      </nav>
    </div>
  );
}
