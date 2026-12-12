import Link from "next/link";
import { cn } from "@/lib/cn";
import { CountUp } from "@/components/motion/count-up";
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

/**
 * Main section heading: a volt icon chip, an optional mono index and a subtitle,
 * so each part of a long page reads as its own block.
 */
export function SectionHead({
  index,
  icon: Icon,
  title,
  sub,
  action,
  id,
  className,
}: {
  index?: string;
  icon: LucideIcon;
  title: string;
  sub?: string;
  action?: React.ReactNode;
  id?: string;
  className?: string;
}) {
  return (
    <div className={cn("mb-5 flex flex-wrap items-center justify-between gap-4 border-b border-line pb-4", className)}>
      <div className="flex min-w-0 items-center gap-4">
        <span className="grid size-12 shrink-0 place-items-center rounded-md bg-volt text-on-volt">
          <Icon className="size-6" />
        </span>
        <div className="min-w-0">
          {index && <p className="mono-label text-accent">{index}</p>}
          <h2 id={id} className="text-[22px] leading-tight font-bold md:text-[26px]">
            {title}
          </h2>
          {sub && <p className="mt-0.5 text-[14px] text-ink-muted">{sub}</p>}
        </div>
      </div>
      {action}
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

/** StatBlock — mono metric + caption. With href it becomes a link card (lifts on hover). */
export function StatTile({
  label,
  value,
  icon: Icon,
  accent,
  hint,
  href,
  delay,
}: {
  label: string;
  value: React.ReactNode;
  icon?: LucideIcon;
  accent?: boolean;
  hint?: string;
  href?: string;
  /** Entrance stagger in ms (animate-rise). */
  delay?: number;
}) {
  const body = (
    <>
      <div className="flex items-start justify-between gap-2">
        <p className="mono-label text-ink-muted">{label}</p>
        {Icon && <Icon className={cn("size-5 transition-colors duration-200", accent ? "text-accent" : "text-ink-muted group-hover:text-accent")} />}
      </div>
      <p className="metric mt-3 text-[32px] leading-none">
        {typeof value === "string" ? <CountUp value={value} /> : value}
        {hint && <span className="ms-1 text-[13px] text-ink-muted">{hint}</span>}
      </p>
    </>
  );
  const cls = cn("card block p-4", accent && "border-volt", delay != null && "animate-rise");
  const style = delay != null ? { animationDelay: `${delay}ms` } : undefined;
  return href ? (
    <Link href={href} className={cn(cls, "group lift press")} style={style}>
      {body}
    </Link>
  ) : (
    <div className={cls} style={style}>
      {body}
    </div>
  );
}

export function ProgressRing({
  value,
  size = 120,
  stroke = 8,
  animate,
  children,
}: {
  value: number; // 0..1
  size?: number;
  stroke?: number;
  /** Fill from empty on first paint (.fx-ring in globals.css). */
  animate?: boolean;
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
          className={animate ? "fx-ring" : undefined}
          style={animate ? ({ "--ring-c": c } as React.CSSProperties) : undefined}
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
      <div className="intro">
        <h1 className="text-[32px] font-bold md:text-[40px]">{title}</h1>
        {sub && <p className="mt-1 text-[15px] text-ink-muted">{sub}</p>}
      </div>
      {action}
    </div>
  );
}
