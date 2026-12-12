import { cn } from "@/lib/cn";
import type { Locale } from "@/i18n/config";

export function monthLabel(year: number, month: number, locale: Locale) {
  return new Intl.DateTimeFormat(locale === "ar" ? "ar-IQ-u-nu-latn" : "en-GB", { month: "long", year: "numeric", timeZone: "UTC" }).format(
    new Date(Date.UTC(year, month, 1)),
  );
}

/** Month calendar. `done` holds YYYY-MM-DD strings with logged workouts. */
export function MonthCalendar({
  year,
  month,
  today,
  done,
  trainingWeekdays,
  weekDays,
  locale,
  hideLabel,
}: {
  year: number;
  month: number; // 0-11
  today: string;
  done: Set<string>;
  trainingWeekdays?: Set<number>;
  weekDays: string[];
  locale: Locale;
  /** The caller already shows the month name in its own header. */
  hideLabel?: boolean;
}) {
  const first = new Date(Date.UTC(year, month, 1));
  const days = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  const offset = first.getUTCDay(); // Sunday = 0
  const cells: (number | null)[] = [...Array(offset).fill(null), ...Array.from({ length: days }, (_, i) => i + 1)];
  const key = (d: number) => `${year}-${String(month + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;

  return (
    <div>
      {!hideLabel && <p className="mb-3 text-[14px] text-ink-muted">{monthLabel(year, month, locale)}</p>}
      <div className="grid grid-cols-7 gap-1.5 text-center sm:gap-2">
        {weekDays.map((w) => (
          <span key={w} className="pb-1 text-[13px] font-medium text-ink-muted">
            {w}
          </span>
        ))}
        {cells.map((d, i) => {
          if (!d) return <span key={`e${i}`} />;
          const k = key(d);
          const isDone = done.has(k);
          const isToday = k === today;
          const isPast = k < today;
          const planned = trainingWeekdays?.has((offset + d - 1) % 7);
          return (
            <span
              key={k}
              className={cn(
                "grid h-11 place-items-center rounded-sm font-mono text-[15px] tabular-nums sm:h-12",
                isDone && "bg-volt font-semibold text-on-volt",
                isDone && isToday && "ring-2 ring-ink ring-offset-2 ring-offset-surface-raised",
                !isDone && isToday && "border-2 border-ink font-bold text-ink",
                !isDone && !isToday && planned && isPast && "bg-danger-soft text-danger",
                !isDone && !isToday && planned && !isPast && "border border-dashed border-line-strong text-ink",
                !isDone && !isToday && !planned && (isPast ? "text-ink-muted/60" : "bg-surface text-ink"),
              )}
            >
              {d}
            </span>
          );
        })}
      </div>
    </div>
  );
}
