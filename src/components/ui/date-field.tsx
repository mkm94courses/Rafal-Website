"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { CalendarDays, ChevronLeft, ChevronRight, X } from "lucide-react";
import { useI18n } from "@/i18n/client";
import { numericMonth } from "@/i18n/config";
import { Floating } from "@/components/ui/floating";
import { cn } from "@/lib/cn";

/** YYYY-MM-DD helpers (pure calendar dates, no time zone drift). */
const pad = (n: number) => String(n).padStart(2, "0");
const toKey = (y: number, m: number, d: number) => `${y}-${pad(m + 1)}-${pad(d)}`;
const parse = (k: string) => {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(k);
  return m ? { y: +m[1], m: +m[2] - 1, d: +m[3] } : null;
};
const todayKey = () => new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Baghdad" });
const addDays = (k: string, n: number) => {
  const p = parse(k)!;
  const d = new Date(Date.UTC(p.y, p.m, p.d + n));
  return toKey(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());
};

/**
 * Themed date picker that replaces <input type="date"> (whose calendar the browser draws in its
 * own style). Submits YYYY-MM-DD through a hidden input. Week starts Saturday in Arabic (Iraq),
 * Sunday in English. Keyboard: arrows move by day/week, PageUp/PageDown by month, Enter picks.
 */
export function DateField({
  name,
  defaultValue = "",
  required,
  disabled,
  className,
  buttonClassName,
  placeholder,
  min,
  max,
  onChange,
}: {
  name: string;
  defaultValue?: string;
  required?: boolean;
  disabled?: boolean;
  className?: string;
  buttonClassName?: string;
  placeholder?: string;
  /** earliest / latest pickable day (YYYY-MM-DD); days outside are shown but can't be picked */
  min?: string;
  max?: string;
  /** called with the picked day (YYYY-MM-DD, or "" when cleared) */
  onChange?: (value: string) => void;
}) {
  const { locale, t } = useI18n();
  const weekStart = locale === "ar" ? 6 : 0;
  const [value, setValue] = useState(defaultValue);
  const [open, setOpen] = useState(false);
  const start = parse(value) ?? parse(todayKey())!;
  const [view, setView] = useState({ y: start.y, m: start.m });
  const [dir, setDir] = useState<0 | 1 | -1>(0); // month-change slide direction
  const [focusKey, setFocusKey] = useState(value || todayKey());
  const btn = useRef<HTMLButtonElement>(null);
  const grid = useRef<HTMLDivElement>(null);
  const today = todayKey();
  const wrap = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const form = wrap.current?.closest("form");
    const onReset = () => setValue(defaultValue);
    form?.addEventListener("reset", onReset);
    return () => form?.removeEventListener("reset", onReset);
  }, [defaultValue]);

  const label = useMemo(() => {
    const p = parse(value);
    // in numbers, day first: 12/12/2026 (months are never written by name)
    return p ? `${p.d}/${p.m + 1}/${p.y}` : "";
  }, [value]);
  const monthLabel = numericMonth(view.y, view.m);
  const weekNames = Array.from({ length: 7 }, (_, i) => t.app.weekDays[(weekStart + i) % 7]);

  const first = new Date(Date.UTC(view.y, view.m, 1)).getUTCDay();
  const offset = (first - weekStart + 7) % 7;
  const days = new Date(Date.UTC(view.y, view.m + 1, 0)).getUTCDate();
  const cells: (number | null)[] = [...Array(offset).fill(null), ...Array.from({ length: days }, (_, i) => i + 1)];

  const focusDay = (k: string) => {
    const p = parse(k)!;
    if (p.y !== view.y || p.m !== view.m) {
      setDir(p.y * 12 + p.m > view.y * 12 + view.m ? 1 : -1);
      setView({ y: p.y, m: p.m });
    }
    setFocusKey(k);
    requestAnimationFrame(() => grid.current?.querySelector<HTMLButtonElement>(`[data-key="${k}"]`)?.focus());
  };
  const shiftMonth = (n: number) => {
    const d = new Date(Date.UTC(view.y, view.m + n, 1));
    setDir(n > 0 ? 1 : -1);
    setView({ y: d.getUTCFullYear(), m: d.getUTCMonth() });
  };
  const openCal = () => {
    if (disabled) return;
    const p = parse(value) ?? parse(today)!;
    setView({ y: p.y, m: p.m });
    setDir(0);
    setFocusKey(value || today);
    setOpen(true);
    requestAnimationFrame(() => grid.current?.querySelector<HTMLButtonElement>(`[data-key="${value || today}"]`)?.focus({ preventScroll: true }));
  };
  const outside = (k: string) => (!!min && k < min) || (!!max && k > max);
  const pick = (k: string) => {
    if (k && outside(k)) return;
    setValue(k);
    setOpen(false);
    btn.current?.focus();
    if (k !== value) onChange?.(k);
  };

  const rtl = locale === "ar";
  const onGridKey = (e: React.KeyboardEvent) => {
    const step: Record<string, number> = {
      ArrowRight: rtl ? -1 : 1,
      ArrowLeft: rtl ? 1 : -1,
      ArrowDown: 7,
      ArrowUp: -7,
    };
    if (e.key in step) focusDay(addDays(focusKey, step[e.key]));
    else if (e.key === "PageDown" || e.key === "PageUp") {
      const p = parse(focusKey)!;
      const d = new Date(Date.UTC(p.y, p.m + (e.key === "PageDown" ? 1 : -1), 1));
      const max = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate();
      focusDay(toKey(d.getUTCFullYear(), d.getUTCMonth(), Math.min(p.d, max)));
    } else return;
    e.preventDefault();
  };

  return (
    <div ref={wrap} className={cn("relative", className)}>
      <input type="hidden" name={name} value={value} />
      {required && (
        <input
          tabIndex={-1}
          aria-hidden
          required
          value={value}
          onChange={() => {}}
          onFocus={() => btn.current?.focus()}
          className="pointer-events-none absolute inset-x-0 bottom-0 h-px w-full opacity-0"
        />
      )}
      <button
        ref={btn}
        type="button"
        disabled={disabled}
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => (open ? setOpen(false) : openCal())}
        className={cn("input flex items-center gap-3 text-start disabled:opacity-50", open && "border-ink", buttonClassName)}
      >
        <CalendarDays className={cn("size-[18px] shrink-0 transition-colors duration-200", open || value ? "text-accent" : "text-ink-muted")} />
        <span className={cn("min-w-0 flex-1 truncate", !value && "text-ink-muted/70")}>{label || placeholder || t.common.pickDate}</span>
      </button>

      <Floating anchor={btn} open={open} onClose={() => setOpen(false)} minWidth={300} maxHeight={520} label={t.common.pickDate}>
        <div className="p-3">
          <div className="flex items-center justify-between gap-2 pb-2">
            <button type="button" onClick={() => shiftMonth(-1)} aria-label={t.common.previous} className="press grid size-10 place-items-center rounded-sm text-ink-muted transition-colors hover:bg-volt-soft hover:text-ink">
              <ChevronLeft className="rtl-flip size-5" />
            </button>
            <p key={`${view.y}-${view.m}`} className="animate-fade font-semibold" aria-live="polite">
              {monthLabel}
            </p>
            <button type="button" onClick={() => shiftMonth(1)} aria-label={t.common.next} className="press grid size-10 place-items-center rounded-sm text-ink-muted transition-colors hover:bg-volt-soft hover:text-ink">
              <ChevronRight className="rtl-flip size-5" />
            </button>
          </div>

          <div className="grid grid-cols-7 pb-1 text-center">
            {weekNames.map((w) => (
              <span key={w} className="mono-label truncate py-1 text-ink-muted">
                {locale === "ar" ? w : w.slice(0, 2)}
              </span>
            ))}
          </div>
          <div
            ref={grid}
            key={`${view.y}-${view.m}`}
            role="grid"
            onKeyDown={onGridKey}
            className={cn("grid grid-cols-7 gap-0.5", dir === 1 ? "animate-cal-next" : dir === -1 ? "animate-cal-prev" : "animate-fade")}
          >
            {cells.map((d, i) => {
              if (!d) return <span key={`e${i}`} />;
              const k = toKey(view.y, view.m, d);
              const sel = k === value;
              const isToday = k === today;
              const off = outside(k);
              return (
                <button
                  key={k}
                  type="button"
                  data-key={k}
                  tabIndex={k === focusKey ? 0 : -1}
                  aria-pressed={sel}
                  aria-current={isToday ? "date" : undefined}
                  onClick={() => pick(k)}
                  onFocus={() => setFocusKey(k)}
                  aria-disabled={off || undefined}
                  className={cn(
                    "press grid aspect-square place-items-center rounded-sm font-mono text-[14px] tabular-nums transition-colors duration-150",
                    off && "pointer-events-none opacity-30",
                    sel ? "bg-volt font-semibold text-on-volt" : "text-ink hover:bg-volt-soft",
                    !sel && isToday && "ring-1 ring-volt ring-inset text-accent",
                  )}
                >
                  {d}
                </button>
              );
            })}
          </div>

          <div className="mt-3 flex items-center justify-between gap-2 border-t border-line pt-3">
            <button type="button" onClick={() => pick(today)} disabled={outside(today)} className="chip min-h-10 px-3 text-[14px] disabled:opacity-40">
              {t.common.today}
            </button>
            {value && !required && (
              <button type="button" onClick={() => pick("")} className="inline-flex min-h-10 items-center gap-1.5 px-2 text-[14px] text-ink-muted transition-colors hover:text-danger">
                <X className="size-4" />
                {t.common.clear}
              </button>
            )}
          </div>
        </div>
      </Floating>
    </div>
  );
}
