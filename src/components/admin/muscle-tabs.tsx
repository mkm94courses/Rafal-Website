"use client";
import { useState } from "react";
import { cn } from "@/lib/cn";

export type MuscleTab = { key: string; name: string; count: number; picture: React.ReactNode };

/**
 * Muscle pictures as tabs: picking one shows only that muscle's panel, instantly (all panels are
 * already rendered on the server). The choice goes into ?m= so a reload or a shared link keeps it.
 */
export function MuscleTabs({ tabs, panels, initial, label }: { tabs: MuscleTab[]; panels: Record<string, React.ReactNode>; initial: string; label: string }) {
  const [active, setActive] = useState(initial);

  const pick = (key: string) => {
    setActive(key);
    const url = new URL(window.location.href);
    url.searchParams.set("m", key);
    window.history.replaceState(window.history.state, "", url);
  };

  return (
    <div className="grid gap-6">
      <div role="tablist" aria-label={label} className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:grid sm:grid-cols-5 sm:overflow-visible sm:px-0 sm:pb-0 lg:grid-cols-7">
        {tabs.map((tab) => {
          const on = tab.key === active;
          return (
            <button
              key={tab.key}
              type="button"
              role="tab"
              id={`tab-${tab.key}`}
              aria-selected={on}
              aria-controls={`panel-${tab.key}`}
              onClick={() => pick(tab.key)}
              className={cn(
                "press card w-[104px] shrink-0 overflow-hidden p-1.5 text-start transition-colors duration-150 sm:w-auto",
                on ? "border-ink bg-surface-sunken" : "hover:border-line-strong",
                !tab.count && !on && "opacity-55",
              )}
            >
              <span className={cn("block overflow-hidden rounded-sm transition-[filter] duration-150", !on && "brightness-90")}>{tab.picture}</span>
              <span className="flex items-baseline justify-between gap-1 px-1 pb-0.5 pt-2">
                <span className={cn("truncate text-[14px]", on ? "font-bold" : "font-semibold")}>{tab.name}</span>
                <span className="font-mono text-[12px] text-ink-muted tabular-nums">{tab.count}</span>
              </span>
            </button>
          );
        })}
      </div>

      {tabs.map((tab) => (
        <div key={tab.key} role="tabpanel" id={`panel-${tab.key}`} aria-labelledby={`tab-${tab.key}`} hidden={tab.key !== active} className="animate-fade">
          {panels[tab.key]}
        </div>
      ))}
    </div>
  );
}
