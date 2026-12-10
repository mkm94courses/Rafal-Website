import { cn } from "@/lib/cn";

/**
 * Brand mark: an italic stencil "R" (12° slant). The counter is a negative-space dumbbell
 * (big plate, small plate, collar, handle) and the leg is a separate slanted bar, so it still
 * echoes the old ascending-bars mark. Drawn upright on a 100-unit grid, then skewed.
 */
export const MARK_VIEWBOX = "0 0 104.25 100";
export const MARK_TRANSFORM = "translate(21.256 0) skewX(-12)";
/** Stem + bowl, with the dumbbell cut out of the counter (needs fill-rule="evenodd"). */
export const MARK_BOWL =
  "M0 0H58C76 0 88 11 88 27V33C88 49 76 60 58 60H20V100H0Z" +
  "M25 16.5Q25 14 27.5 14H29.5Q32 14 32 16.5V19H37V25H39V28H51V25H53V19H58V16.5Q58 14 60.5 14H62.5Q65 14 65 16.5" +
  "V43.5Q65 46 62.5 46H60.5Q58 46 58 43.5V41H53V35H51V32H39V35H37V41H32V43.5Q32 46 29.5 46H27.5Q25 46 25 43.5Z";
/** The detached leg. */
export const MARK_LEG = "M43 65H67L88 100H64Z";

export function LogoMark({ className, tone = "volt" }: { className?: string; tone?: "volt" | "ink" | "carbon" }) {
  const fill = tone === "volt" ? "var(--volt)" : tone === "ink" ? "currentColor" : "#1a1b1d";
  return (
    <svg viewBox={MARK_VIEWBOX} className={cn("h-6 w-auto", className)} aria-hidden>
      <g transform={MARK_TRANSFORM} fill={fill}>
        <path fillRule="evenodd" d={MARK_BOWL} />
        <path d={MARK_LEG} />
      </g>
    </svg>
  );
}

/** Badge — Volt tile with the carbon mark (app icon / avatar-size uses). */
export function LogoBadge({ className }: { className?: string }) {
  return (
    <span className={cn("grid size-12 place-items-center rounded-sm bg-volt", className)}>
      <LogoMark tone="carbon" className="h-[55%]" />
    </span>
  );
}

export function Logo({ name, sub, className }: { name: string; sub?: string; className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-2.5 whitespace-nowrap", className)}>
      <LogoMark className="h-7" />
      <span className="flex flex-col leading-none">
        <span className="text-[17px] font-extrabold tracking-tight uppercase">{name}</span>
        {sub && <span className="mt-1 text-[11px] font-light text-ink-muted">{sub}</span>}
      </span>
    </span>
  );
}
