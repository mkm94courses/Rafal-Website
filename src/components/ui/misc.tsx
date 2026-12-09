import { cn } from "@/lib/cn";
import type { LucideIcon } from "lucide-react";

export function EmptyState({
  icon: Icon,
  title,
  sub,
  action,
  className,
}: {
  icon: LucideIcon;
  title: string;
  sub?: string;
  action?: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex flex-col items-center justify-center gap-3 rounded-md border border-dashed border-line-strong/60 px-6 py-12 text-center", className)}>
      <Icon className="size-8 text-ink-muted" />
      <p className="font-semibold">{title}</p>
      {sub && <p className="max-w-(--container-text) text-[15px] text-ink-muted">{sub}</p>}
      {action}
    </div>
  );
}

/** Section title. `ruled` adds the brand's ink rule under section headers. */
export function SectionTitle({ title, action, className, ruled }: { title: string; action?: React.ReactNode; className?: string; ruled?: boolean }) {
  return (
    <div className={cn("mb-4 flex items-center justify-between gap-3", ruled && "rule", className)}>
      <h2 className="min-w-0 text-[20px] font-bold">{title}</h2>
      {action && <div className="shrink-0 whitespace-nowrap">{action}</div>}
    </div>
  );
}

/** Mono eyebrow: "01 — Programs" */
export function Eyebrow({ children, index }: { children: React.ReactNode; index?: string }) {
  return (
    <span className="mono-label inline-flex items-center gap-2 text-ink-muted">
      {index && <span className="text-accent">{index}</span>}
      {index && <span aria-hidden>—</span>}
      {children}
    </span>
  );
}

const tones = {
  ink: "text-ink",
  accent: "text-accent",
  success: "text-success",
  danger: "text-danger",
  muted: "text-ink-muted",
  /* legacy names kept for callers */
  lime: "text-accent",
  volt: "text-accent",
  green: "text-success",
  red: "text-danger",
  amber: "text-ink",
  blue: "text-ink",
  gray: "text-ink-muted",
} as const;
export type Tone = keyof typeof tones;

/** Brand Badge — JetBrains Mono, uppercase, words not colour alone. */
export function Badge({ tone = "muted", children, className }: { tone?: Tone; children: React.ReactNode; className?: string }) {
  return <span className={cn("mono-label inline-flex items-center gap-1.5 whitespace-nowrap", tones[tone], className)}>{children}</span>;
}

/** StatBlock — mono metric + caption. */
export function StatTile({
  label,
  value,
  icon: Icon,
  accent,
  hint,
}: {
  label: string;
  value: React.ReactNode;
  icon?: LucideIcon;
  accent?: boolean;
  hint?: string;
}) {
  return (
    <div className={cn("card p-4", accent && "border-volt")}>
      <div className="flex items-start justify-between gap-2">
        <p className="mono-label text-ink-muted">{label}</p>
        {Icon && <Icon className={cn("size-5", accent ? "text-accent" : "text-ink-muted")} />}
      </div>
      <p className="metric mt-3 text-[32px] leading-none">
        {value}
        {hint && <span className="ms-1 text-[13px] text-ink-muted">{hint}</span>}
      </p>
    </div>
  );
}

export function ProgressRing({
  value,
  size = 120,
  stroke = 8,
  children,
}: {
  value: number; // 0..1
  size?: number;
  stroke?: number;
  children?: React.ReactNode;
}) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const v = Math.max(0, Math.min(1, value));
  return (
    <div className="relative grid shrink-0 place-items-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} stroke="var(--line)" strokeWidth={stroke} fill="none" />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          stroke="var(--volt)"
          strokeWidth={stroke}
          fill="none"
          strokeLinecap="butt"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - v)}
        />
      </svg>
      <div className="absolute inset-0 grid place-items-center text-center">{children}</div>
    </div>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn("skeleton", className)} />;
}

export function PageHeader({ title, sub, action }: { title: string; sub?: string; action?: React.ReactNode }) {
  return (
    <div className="rule mb-6 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="text-[32px] font-bold md:text-[40px]">{title}</h1>
        {sub && <p className="mt-1 text-[15px] text-ink-muted">{sub}</p>}
      </div>
      {action}
    </div>
  );
}
