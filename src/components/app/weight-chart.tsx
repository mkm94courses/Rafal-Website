/** Lightweight SVG line chart for weight readings (oldest → newest). */
export function WeightChart({ points, target, dir }: { points: { v: number; label: string }[]; target?: number | null; dir: "rtl" | "ltr" }) {
  const W = 640;
  const H = 220;
  const P = { t: 16, r: 16, b: 28, l: 40 };
  const values = points.map((p) => p.v).concat(target ? [target] : []);
  const min = Math.floor(Math.min(...values) - 1);
  const max = Math.ceil(Math.max(...values) + 1);
  const x = (i: number) => P.l + (points.length === 1 ? (W - P.l - P.r) / 2 : (i * (W - P.l - P.r)) / (points.length - 1));
  const y = (v: number) => P.t + ((max - v) * (H - P.t - P.b)) / Math.max(1, max - min);
  const line = points.map((p, i) => `${i ? "L" : "M"}${x(i)},${y(p.v)}`).join(" ");
  const ticks = Array.from({ length: 4 }, (_, i) => min + ((max - min) * i) / 3);

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" style={{ direction: "ltr" }} data-dir={dir}>
      {ticks.map((v) => (
        <g key={v}>
          <line x1={P.l} x2={W - P.r} y1={y(v)} y2={y(v)} stroke="var(--line)" />
          <text x={P.l - 8} y={y(v) + 4} textAnchor="end" fontSize="11" fill="var(--ink-muted)" fontFamily="var(--font-mono)">
            {v.toFixed(0)}
          </text>
        </g>
      ))}
      {target && <line x1={P.l} x2={W - P.r} y1={y(target)} y2={y(target)} stroke="var(--success)" strokeDasharray="6 6" strokeWidth="1.6" />}
      <path d={line} fill="none" stroke="var(--ink)" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
      {points.map((p, i) => (
        <circle key={i} cx={x(i)} cy={y(p.v)} r={i === points.length - 1 ? 5 : 3} fill={i === points.length - 1 ? "var(--volt)" : "var(--surface-raised)"} stroke={i === points.length - 1 ? "var(--volt)" : "var(--ink)"} strokeWidth="1.6" />
      ))}
    </svg>
  );
}
