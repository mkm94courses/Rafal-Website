import { cn } from "@/lib/cn";
import type { Locale } from "@/i18n/config";

/** Month calendar. `done` holds YYYY-MM-DD strings with logged workouts. */
export function MonthCalendar({
  year,
  month,
  today,
  done,
  trainingWeekdays,
  weekDays,
  locale,
}: {
  year: number;
  month: number; // 0-11
  today: string;
  done: Set<string>;
  trainingWeekdays?: Set<number>;
  weekDays: string[];
  locale: Locale;
}) {
  const first = new Date(Date.UTC(year, month, 1));
  const days = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  const offset = first.getUTCDay(); // Sunday = 0
  const cells: (number | null)[] = [...Array(offset).fill(null), ...Array.from({ length: days }, (_, i) => i + 1)];
  const label = new Intl.DateTimeFormat(locale === "ar" ? "ar-IQ-u-nu-latn" : "en-GB", { month: "long", year: "numeric", timeZone: "UTC" }).format(first);
  const key = (d: number) => `${year}-${String(month + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;

  return (
    <div>
      <p className="mb-3 font-mono text-[12px] text-ink-muted">{label}</p>
      <div className="grid grid-cols-7 gap-1.5 text-center">
        {weekDays.map((w) => (
          <span key={w} className="mono-label pb-1 text-ink-muted">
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
                "grid aspect-square place-items-center rounded-sm font-mono text-[13px] tabular-nums",
                isDone && "bg-surface-inverse text-ink-inverse",
                !isDone && isToday && "border-[1.6px] border-ink font-semibold",
                !isDone && !isToday && planned && isPast && "bg-danger-soft text-danger",
                !isDone && !isToday && planned && !isPast && "border border-dashed border-line-strong text-ink",
                !isDone && !isToday && !planned && "text-ink-muted",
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
