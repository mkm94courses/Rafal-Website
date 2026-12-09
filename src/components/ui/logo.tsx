import { cn } from "@/lib/cn";

/** Brand mark — three ascending slanted bars ("one honest rep at a time"). */
export function LogoMark({ className, tone = "volt" }: { className?: string; tone?: "volt" | "ink" | "carbon" }) {
  const fill = tone === "volt" ? "var(--volt)" : tone === "ink" ? "currentColor" : "#1a1b1d";
  return (
    <svg viewBox="0 0 39 28" className={cn("h-6 w-auto", className)} aria-hidden>
      <path fill={fill} d="M0 28h7l3.5-10h-7zM11 28h7l6.3-18h-7zM22 28h7l9.8-28h-7z" />
    </svg>
  );
}

/** Badge — Volt tile with the carbon mark (app icon / avatar-size uses). */
export function LogoBadge({ className }: { className?: string }) {
  return (
    <span className={cn("grid size-12 place-items-center rounded-sm bg-volt", className)}>
      <LogoMark tone="carbon" className="h-[45%]" />
    </span>
  );
}

export function Logo({ name, sub, className }: { name: string; sub?: string; className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-2.5 whitespace-nowrap", className)}>
      <LogoMark />
      <span className="flex flex-col leading-none">
        <span className="text-[17px] font-extrabold tracking-tight uppercase">{name}</span>
        {sub && <span className="mt-1 text-[11px] font-light text-ink-muted">{sub}</span>}
      </span>
    </span>
  );
}
