"use client";
import { useSyncExternalStore } from "react";
import { CalendarDays, Clock3 } from "lucide-react";
import { useI18n } from "@/i18n/client";
import { formatDate } from "@/i18n/config";
import { cn } from "@/lib/cn";

const TZ = "Asia/Baghdad";

// one shared 1-second ticker for every clock on the page
const subscribe = (cb: () => void) => {
  const id = setInterval(cb, 1000);
  return () => clearInterval(id);
};
const nowSecond = () => Math.floor(Date.now() / 1000);
const onServer = () => null;

const timeParts = new Intl.DateTimeFormat("en-US", { timeZone: TZ, hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: true });

/**
 * Today's date (with the year) and a live Baghdad clock — hours, minutes and seconds.
 * The server can't know the visitor's second, so the clock fills in on the client; until then the
 * date comes from the server render and the digits show a quiet placeholder of the same width.
 */
export function LiveClock({ initialDate, className }: { initialDate: string; className?: string }) {
  const { locale } = useI18n();
  const sec = useSyncExternalStore(subscribe, nowSecond, onServer);
  const now = sec == null ? null : new Date(sec * 1000);

  const date = now ? formatDate(now, locale, { weekday: "long" }) : initialDate;
  let hms = "--:--:--";
  let period = "";
  if (now) {
    const p = Object.fromEntries(timeParts.formatToParts(now).map((x) => [x.type, x.value]));
    hms = `${p.hour}:${p.minute}:${p.second}`;
    period = locale === "ar" ? (p.dayPeriod === "AM" ? "ص" : "م") : p.dayPeriod;
  }
  const [hm, ss] = [hms.slice(0, 5), hms.slice(6)];

  return (
    <div className={cn("flex items-stretch overflow-hidden rounded-md border border-line text-ink-muted", className)}>
      <p className="flex items-center gap-2 px-3 py-2 text-[14px]">
        <CalendarDays className="size-4 shrink-0" />
        <span className="whitespace-nowrap">{date}</span>
      </p>
      <p className="flex items-center gap-2 border-s border-line bg-surface px-3 py-2" aria-live="off">
        <Clock3 className="size-4 shrink-0 text-accent" />
        <time className="metric flex items-baseline gap-1.5 text-[17px] leading-none font-semibold text-ink" dir="ltr" suppressHydrationWarning>
          <span>
            {hm}
            <span className="text-ink-muted">:</span>
            <span className="text-accent">{ss}</span>
          </span>
          {period && <span className="font-sans text-[12px] font-medium text-ink-muted">{period}</span>}
        </time>
      </p>
    </div>
  );
}
