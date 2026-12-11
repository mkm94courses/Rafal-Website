"use client";
import { useOptimistic, useTransition } from "react";
import { setSiteFlag } from "@/app/actions/site";
import { togglePlan } from "@/app/actions/admin";
import { cn } from "@/lib/cn";

/** The toggle itself: Volt when on. ≥44px touch target, state text beside it so it never relies on colour alone. */
export function Switch({
  on,
  onToggle,
  label,
  onText,
  offText,
  busy,
}: {
  on: boolean;
  onToggle: () => void;
  label: string;
  onText: string;
  offText: string;
  busy?: boolean;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={label}
      aria-busy={busy}
      onClick={(e) => {
        // Inside a <summary> (plan rows) the switch must not also open/close the row
        e.preventDefault();
        e.stopPropagation();
        onToggle();
      }}
      className="press flex min-h-11 shrink-0 items-center gap-3 rounded-full px-1"
    >
      <span className={cn("mono-label hidden w-12 text-end transition-colors sm:block", on ? "text-ink" : "text-ink-muted")}>{on ? onText : offText}</span>
      <span
        aria-hidden
        className={cn("relative h-7 w-12 rounded-full border transition-colors duration-200", on ? "border-ink bg-ink" : "border-line-strong bg-surface-sunken")}
      >
        <span
          className={cn(
            "absolute top-1/2 size-5 -translate-y-1/2 rounded-full transition-[inset-inline-start,background-color] duration-200",
            on ? "start-[calc(100%-1.375rem)] bg-surface" : "start-0.5 bg-ink-muted",
          )}
        />
      </span>
    </button>
  );
}

/** One settings line: icon, title, one-line explanation, control at the end. Off rows step back a little. */
export function SettingRow({
  icon,
  title,
  sub,
  on = true,
  children,
}: {
  icon: React.ReactNode;
  title: string;
  sub?: string;
  on?: boolean;
  children: React.ReactNode;
}) {
  return (
    <li className={cn("flex items-center gap-4 px-4 py-3.5 transition-colors duration-200 sm:px-5", !on && "bg-surface-sunken/50")}>
      <span
        className={cn(
          "grid size-10 shrink-0 place-items-center rounded-sm border transition-colors duration-200 [&>svg]:size-[18px]",
          on ? "border-line-strong text-ink" : "border-line text-ink-muted",
        )}
        aria-hidden
      >
        {icon}
      </span>
      <div className="min-w-0 flex-1">
        <p className={cn("text-[16px] font-semibold leading-snug transition-colors", !on && "text-ink-muted")}>{title}</p>
        {sub && <p className="mt-0.5 text-[14px] leading-snug text-ink-muted">{sub}</p>}
      </div>
      {children}
    </li>
  );
}

/** A show/hide or effect switch (Settings): saves straight away, the UI flips immediately. */
export function FlagRow({
  flagKey,
  on: initial,
  icon,
  title,
  sub,
  onText,
  offText,
}: {
  flagKey: string;
  on: boolean;
  icon: React.ReactNode;
  title: string;
  sub?: string;
  onText: string;
  offText: string;
}) {
  const [on, setOn] = useOptimistic(initial);
  const [pending, start] = useTransition();
  const toggle = () =>
    start(async () => {
      setOn(!on);
      await setSiteFlag(flagKey, !on);
    });
  return (
    <SettingRow icon={icon} title={title} sub={sub} on={on}>
      <Switch on={on} onToggle={toggle} label={title} onText={onText} offText={offText} busy={pending} />
    </SettingRow>
  );
}

/** Plan / offer visibility for visitors. */
export function PlanSwitch({ id, on: initial, label, onText, offText }: { id: string; on: boolean; label: string; onText: string; offText: string }) {
  const [on, setOn] = useOptimistic(initial);
  const [pending, start] = useTransition();
  const toggle = () =>
    start(async () => {
      setOn(!on);
      const fd = new FormData();
      fd.set("id", id);
      await togglePlan(fd);
    });
  return <Switch on={on} onToggle={toggle} label={label} onText={onText} offText={offText} busy={pending} />;
}
