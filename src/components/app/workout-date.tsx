"use client";
import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { useI18n } from "@/i18n/client";
import { DateField } from "@/components/ui/date-field";
import { cn } from "@/lib/cn";

/**
 * The date the trainee trained this day on: today by default, or an earlier day when they log a
 * workout late. Picking a date reloads the sets saved on it; new sets then save on that date.
 */
export function WorkoutDate({ date, today, min, max }: { date: string; today: string; min: string; max: string }) {
  const { t } = useI18n();
  const tr = t.app.train;
  const router = useRouter();
  const [pending, start] = useTransition();

  const change = (v: string) => {
    const q = new URLSearchParams(window.location.search);
    if (!v || v === today) q.delete("date");
    else q.set("date", v);
    const s = q.toString();
    start(() => router.replace(`${window.location.pathname}${s ? `?${s}` : ""}`, { scroll: false }));
  };

  return (
    <div className="grid gap-1.5">
      <p className="flex items-center justify-between gap-2 text-[12px]">
        <span className="text-ink-muted">{tr.workoutDate}</span>
        {date === today ? <span className="font-semibold text-accent">{t.common.today}</span> : <span className="font-semibold text-warn">{tr.pastDay}</span>}
      </p>
      <div className={cn("relative transition-opacity duration-200", pending && "opacity-60")} aria-busy={pending}>
        <DateField name="workoutDate" defaultValue={date} min={min} max={max} required disabled={pending} onChange={change} buttonClassName="h-11 bg-surface/60" />
        {pending && <Loader2 className="absolute end-3 top-1/2 size-4 -translate-y-1/2 animate-spin text-ink-muted" aria-hidden />}
      </div>
    </div>
  );
}
