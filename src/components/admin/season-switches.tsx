"use client";
import { useOptimistic, useTransition } from "react";
import { Snowflake, type LucideIcon } from "lucide-react";
import { setSeason } from "@/app/actions/admin";
import type { SeasonId } from "@/lib/seasons";
import { cn } from "@/lib/cn";

const ICONS: Record<SeasonId, LucideIcon> = { christmas: Snowflake };

type Item = { id: SeasonId; title: string; sub: string };

/** One switch per season. Only one can be on: turning one on turns the rest off. Saves straight away. */
export function SeasonSwitches({ items, active, onText, offText }: { items: Item[]; active: SeasonId | null; onText: string; offText: string }) {
  const [current, setCurrent] = useOptimistic(active);
  const [pending, start] = useTransition();

  const toggle = (id: SeasonId) =>
    start(async () => {
      const next = current === id ? null : id;
      setCurrent(next);
      const fd = new FormData();
      fd.set("season", next ?? "");
      await setSeason(fd);
    });

  return (
    <ul className="card divide-y divide-line" aria-busy={pending}>
      {items.map((it) => {
        const on = current === it.id;
        const Icon = ICONS[it.id];
        return (
          <li key={it.id} className="flex flex-wrap items-center gap-4 p-4 sm:p-5">
            <span
              className={cn(
                "grid size-11 shrink-0 place-items-center rounded-full border transition-colors",
                on ? "border-volt text-accent" : "border-line-strong text-ink-muted",
              )}
            >
              <Icon className="size-5" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-[15px] font-medium">{it.title}</p>
              <p className="text-[14px] text-ink-muted">{it.sub}</p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={on}
              aria-label={it.title}
              onClick={() => toggle(it.id)}
              className="press flex min-h-11 shrink-0 items-center gap-3 rounded-full px-1"
            >
              <span className={cn("mono-label w-14 text-end transition-colors", on ? "text-accent" : "text-ink-muted")}>{on ? onText : offText}</span>
              <span
                aria-hidden
                className={cn(
                  "relative h-7 w-12 rounded-full border transition-colors duration-200",
                  on ? "border-volt bg-volt" : "border-line-strong bg-surface-sunken",
                )}
              >
                <span
                  className={cn(
                    "absolute top-1/2 size-5 -translate-y-1/2 rounded-full transition-[inset-inline-start,background-color] duration-200",
                    on ? "start-[calc(100%-1.375rem)] bg-on-volt" : "start-0.5 bg-ink-muted",
                  )}
                />
              </span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}
