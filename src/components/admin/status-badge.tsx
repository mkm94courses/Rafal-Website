import { AlarmClock, CircleCheck, CirclePause, Hourglass, Loader, Power, TimerOff, type LucideIcon } from "lucide-react";
import { Badge, type Tone } from "@/components/ui/misc";
import type { Dict } from "@/i18n/dictionaries/ar";
import { cn } from "@/lib/cn";

type Sub = { status: "PENDING" | "PREPARING" | "ACTIVE" | "PAUSED" | "EXPIRED"; endDate: Date | null } | undefined;
export type SubState = NonNullable<ReturnType<typeof subState>>;

/**
 * What the subscription's state means right now. `ready`: the trainee already has both a course and
 * a diet plan, so a not-yet-active subscription only waits on activation (not on preparation).
 */
export function subState(sub: Sub, ready = false) {
  if (!sub) return null;
  const now = Date.now();
  if ((sub.status === "PENDING" || sub.status === "PREPARING") && ready) return "READY" as const;
  if (sub.status === "ACTIVE" && sub.endDate && sub.endDate.getTime() < now) return "EXPIRED" as const;
  if (sub.status === "ACTIVE" && sub.endDate && sub.endDate.getTime() - now < 7 * 86_400_000) return "EXPIRING" as const;
  return sub.status;
}

const tones: Record<string, Tone> = { PENDING: "ink", PREPARING: "ink", READY: "accent", ACTIVE: "success", PAUSED: "muted", EXPIRED: "danger", EXPIRING: "accent" };

export function StatusBadge({ sub, t, ready }: { sub: Sub; t: Dict; ready?: boolean }) {
  const s = subState(sub, ready);
  if (!s) return <Badge>—</Badge>;
  return <Badge tone={tones[s]}>{t.status[s]}</Badge>;
}

/**
 * Colour family per status. Volt marks what waits on the coach (new / preparing);
 * green = running, amber = ending within a week, red = ended, grey = paused.
 */
export type StatusTone = "volt" | "success" | "warn" | "danger" | "muted" | "ink";

export const stateTone: Record<SubState, StatusTone> = {
  PENDING: "volt",
  PREPARING: "volt",
  READY: "volt",
  ACTIVE: "success",
  EXPIRING: "warn",
  EXPIRED: "danger",
  PAUSED: "muted",
};

/** Static class sets so Tailwind can see every colour. */
/**
 * `tint` colours a whole card or row (border all round + soft fill). Never mark a
 * component with a side/edge stripe: the colour sits on the component itself.
 */
export const toneClass: Record<StatusTone, { text: string; bar: string; soft: string; border: string; tint: string }> = {
  volt: { text: "text-accent", bar: "bg-volt", soft: "bg-volt-soft", border: "border-volt", tint: "border-volt/35 bg-volt-soft/45" },
  success: { text: "text-success", bar: "bg-success", soft: "bg-success-soft", border: "border-success", tint: "border-success/30 bg-success-soft/40" },
  warn: { text: "text-warn", bar: "bg-warn", soft: "bg-warn-soft", border: "border-warn", tint: "border-warn/35 bg-warn-soft/45" },
  danger: { text: "text-danger", bar: "bg-danger", soft: "bg-danger-soft", border: "border-danger", tint: "border-danger/30 bg-danger-soft/40" },
  muted: { text: "text-ink-muted", bar: "bg-line-strong", soft: "bg-surface-sunken", border: "border-line-strong", tint: "border-line bg-surface-sunken/60" },
  ink: { text: "text-ink", bar: "bg-ink", soft: "bg-surface-sunken", border: "border-ink", tint: "border-line bg-surface-sunken/60" },
};

/** Shape per status, so states differ by icon and word, not by colour alone. */
export const stateIcon: Record<SubState, LucideIcon> = {
  PENDING: Hourglass,
  PREPARING: Loader,
  READY: Power,
  ACTIVE: CircleCheck,
  EXPIRING: AlarmClock,
  EXPIRED: TimerOff,
  PAUSED: CirclePause,
};

/** Filled status pill: soft tone background, icon and word (never colour alone). */
export function StatusPill({ sub, t, ready, className }: { sub: Sub; t: Dict; ready?: boolean; className?: string }) {
  const s = subState(sub, ready);
  if (!s) return <span className="mono-label text-ink-muted">—</span>;
  const c = toneClass[stateTone[s]];
  const Icon = stateIcon[s];
  return (
    <span className={cn("mono-label inline-flex h-7 items-center gap-2 rounded-sm px-2.5 whitespace-nowrap", c.soft, c.text, className)}>
      <Icon className={cn("size-3.5 shrink-0", s === "PENDING" && "animate-pulse-soft")} strokeWidth={2.2} />
      {t.status[s]}
    </span>
  );
}
