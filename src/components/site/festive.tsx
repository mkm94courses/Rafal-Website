import { cn } from "@/lib/cn";

/*
 * Christmas-mode decorations. Pure markup + CSS (no client JS); rendered only while the mode is on.
 * Twinkle and spin animations live in globals.css and stay still under prefers-reduced-motion.
 */

const SWAGS = 6;
const SAG = 22; // px the wire dips between hooks
const TS = [0.1, 0.3, 0.5, 0.7, 0.9];
const TONES = ["warm", "chalk", "warm", "volt", "warm", "chalk", "warm"] as const;

/** A hairline wire of string lights, hung in swags across the top of a section. */
export function FestiveLights({ className }: { className?: string }) {
  const wire = Array.from({ length: SWAGS }, (_, i) => `Q${i * 100 + 50},${4 + SAG * 2} ${(i + 1) * 100},4`).join(" ");
  const bulbs = Array.from({ length: SWAGS }, (_, s) => TS.map((t) => ({ x: ((s + t) / SWAGS) * 100, y: 4 + 4 * SAG * t * (1 - t) }))).flat();
  return (
    <div aria-hidden className={cn("pointer-events-none h-16", className)}>
      <svg viewBox={`0 0 ${SWAGS * 100} 56`} preserveAspectRatio="none" className="absolute inset-x-0 top-0 h-14 w-full text-ink/35">
        <path d={`M0,4 ${wire}`} fill="none" stroke="currentColor" strokeWidth="1" vectorEffect="non-scaling-stroke" />
      </svg>
      {bulbs.map((b, i) => (
        <span
          key={i}
          className={cn("xmas-bulb-wrap absolute flex -translate-x-1/2 flex-col items-center", i % 2 === 1 && "max-sm:hidden")}
          style={{ left: `${b.x}%`, top: `${b.y}px` }}
        >
          <span className="h-1 w-px bg-ink/40" />
          <span
            className="xmas-bulb"
            data-tone={TONES[i % TONES.length]}
            style={{ "--delay": `${-((i * 0.73) % 3)}s`, "--dur": `${2.2 + ((i * 0.41) % 1.6)}s` } as React.CSSProperties}
          />
        </span>
      ))}
    </div>
  );
}

const ARM_BRANCHES = [
  [0.38, 0.22],
  [0.62, 0.2],
  [0.84, 0.12],
] as const;

/** Large line-art ice crystal: six arms with branches, 1px hairlines. */
export function SnowCrystal({ className }: { className?: string }) {
  const R = 46;
  const lines: string[] = [];
  for (let i = 0; i < 6; i++) {
    const t = (i * Math.PI) / 3 - Math.PI / 2;
    const [ux, uy] = [Math.cos(t), Math.sin(t)];
    lines.push(`M0,0 L${(ux * R).toFixed(2)},${(uy * R).toFixed(2)}`);
    for (const [at, len] of ARM_BRANCHES) {
      const bx = ux * R * at;
      const by = uy * R * at;
      for (const side of [-1, 1]) {
        const b = t + (side * Math.PI) / 3;
        lines.push(`M${bx.toFixed(2)},${by.toFixed(2)} l${(Math.cos(b) * R * len).toFixed(2)},${(Math.sin(b) * R * len).toFixed(2)}`);
      }
    }
  }
  const hex = Array.from({ length: 6 }, (_, i) => {
    const t = (i * Math.PI) / 3 - Math.PI / 2;
    return `${(Math.cos(t) * 9).toFixed(2)},${(Math.sin(t) * 9).toFixed(2)}`;
  }).join(" ");
  return (
    <svg aria-hidden viewBox="-50 -50 100 100" className={cn("pointer-events-none", className)}>
      <g fill="none" stroke="currentColor" strokeWidth="1" strokeLinecap="round" vectorEffect="non-scaling-stroke">
        <path d={lines.join(" ")} vectorEffect="non-scaling-stroke" />
        <polygon points={hex} vectorEffect="non-scaling-stroke" />
        <circle r="48" strokeDasharray="1 5" vectorEffect="non-scaling-stroke" opacity="0.6" />
      </g>
    </svg>
  );
}
