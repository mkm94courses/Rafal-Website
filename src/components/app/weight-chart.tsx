"use client";
import { useEffect, useId, useRef, useState } from "react";

type Point = { v: number; label: string };
/** What is on screen at a moment of the animation: point positions (as 0..1 of the width), values, the scale and how much of the line is drawn. */
type View = { xs: number[]; vs: number[]; min: number; max: number; reveal: number };

const W = 640;
const P = { t: 26, r: 22, b: 34, l: 40 };
const PW = W - P.l - P.r;
const ease = (p: number) => 1 - Math.pow(1 - p, 3);
const lerp = (a: number, b: number, e: number) => a + (b - a) * e;

/** The finished picture. With a start weight it sits on the middle line and the scale reaches equally above and below it. */
function target(points: Point[], base: number | null | undefined, goal: number | null | undefined): View {
  const vs = points.map((p) => p.v);
  const xs = points.map((_, i) => (points.length === 1 ? 0.5 : i / (points.length - 1)));
  const extra = goal != null ? [goal] : [];
  if (base != null) {
    const reach = Math.max(1, ...vs.concat(extra).map((v) => Math.abs(v - base)));
    const pad = Math.max(1, reach * 0.18);
    return { xs, vs, min: base - reach - pad, max: base + reach + pad, reveal: 1 };
  }
  const all = vs.concat(extra);
  return { xs, vs, min: Math.floor(Math.min(...all) - 1), max: Math.ceil(Math.max(...all) + 1), reveal: 1 };
}

/**
 * Weight readings as a line (oldest → newest) around the trainee's start weight: the start weight is the
 * middle line, the side towards the goal is green (doing well) and the other side red. The line draws
 * itself in when it comes into view, and when a reading is added or changed the curve moves to its new
 * shape: points rise and fall, the scale stretches and the new reading grows out of the last one.
 */
export function WeightChart({
  points,
  base,
  goal,
  wantDown = true,
  baseLabel,
  goalLabel,
  fmt,
}: {
  points: Point[];
  /** the start weight: the middle line everything is measured from */
  base?: number | null;
  goal?: number | null;
  /** losing weight (goal under the start) or gaining (goal above) */
  wantDown?: boolean;
  baseLabel: string;
  goalLabel: string;
  fmt?: (v: number) => string;
}) {
  const final = target(points, base, goal);
  const sig = JSON.stringify([final.vs, final.min, final.max]);
  const [view, setView] = useState<View>(() => ({ ...final, reveal: 0 }));
  const drawn = useRef<View | null>(null);
  const box = useRef<SVGSVGElement>(null);
  const id = useId();
  const show = fmt ?? ((v: number) => String(Math.round(v * 10) / 10));
  // the drawing shrinks with the screen: on a phone, text and dots grow back so they stay readable
  const [k, setK] = useState(1);
  useEffect(() => {
    const el = box.current;
    if (!el || !("ResizeObserver" in window)) return;
    const ro = new ResizeObserver(([e]) => setK(Math.min(1.9, Math.max(1, W / Math.max(1, e.contentRect.width)))));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    const to = target(points, base, goal);
    const from = drawn.current;
    let raf = 0;
    let io: IntersectionObserver | undefined;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const run = (dur: number, frame: (e: number) => View) => {
      const start = performance.now();
      const step = (now: number) => {
        const p = reduce ? 1 : Math.min(1, (now - start) / dur);
        const v = frame(ease(p));
        drawn.current = v;
        setView(v);
        if (p < 1) raf = requestAnimationFrame(step);
      };
      raf = requestAnimationFrame(step);
    };

    if (from) {
      // reshape: every point moves from where it was; a new one starts at the old last point
      run(900, (e) => ({
        xs: to.xs.map((x, i) => lerp(from.xs[Math.min(i, from.xs.length - 1)] ?? x, x, e)),
        vs: to.vs.map((v, i) => lerp(from.vs[Math.min(i, from.vs.length - 1)] ?? v, v, e)),
        min: lerp(from.min, to.min, e),
        max: lerp(from.max, to.max, e),
        reveal: 1,
      }));
    } else {
      // first time: draw the line from the oldest reading to the newest once it is on screen
      const begin = () => run(1600, (e) => ({ ...to, reveal: e }));
      if (!("IntersectionObserver" in window) || !box.current) begin();
      else {
        io = new IntersectionObserver(
          (entries) => {
            if (entries.some((x) => x.isIntersecting)) {
              io?.disconnect();
              begin();
            }
          },
          { threshold: 0.35 },
        );
        io.observe(box.current);
      }
    }
    return () => {
      cancelAnimationFrame(raf);
      io?.disconnect();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sig]);

  // on a phone the drawing is narrow, so it gets taller to keep the ups and downs readable
  const H = Math.round(280 * Math.min(1.6, Math.max(1, k * 0.85)));
  const PH = H - P.t - P.b * k;
  const span = Math.max(1, view.max - view.min);
  const x = (f: number) => P.l + f * PW;
  const y = (v: number) => P.t + ((view.max - v) * PH) / span;
  const pts = view.vs.map((v, i) => ({ x: x(view.xs[i]), y: y(v) }));
  const line = pts.map((p, i) => `${i ? "L" : "M"}${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(" ");
  const floor = base != null ? y(base) : P.t + PH; // the area fills between the line and the start weight
  const area = pts.length > 1 ? `${line} L${pts.at(-1)!.x.toFixed(1)},${floor.toFixed(1)} L${pts[0].x.toFixed(1)},${floor.toFixed(1)} Z` : "";
  const edge = P.l + view.reveal * PW; // how far the line is drawn
  const ticks = base != null ? [view.max, (view.max + base) / 2, base, (view.min + base) / 2, view.min] : [0, 1, 2, 3].map((i) => view.min + (span * i) / 3);
  // which side of the start line is good: under it when losing, over it when gaining
  const goodSide = (v: number) => (base == null ? null : v === base ? null : wantDown ? v < base : v > base);
  const tone = (g: boolean | null) => (g === true ? "var(--success)" : g === false ? "var(--danger)" : "var(--volt)");
  // dates under the chart: all of them when few, else about five spread evenly
  const every = Math.max(1, Math.ceil(points.length / 5));
  const dated = points.map((_, i) => i).filter((i) => i === 0 || i === points.length - 1 || (i % every === 0 && points.length - 1 - i >= every / 2));
  const labelled = points.length <= 10;
  // the two halves around the start line
  const above = { y: 0, h: Math.max(0, floor) };
  const below = { y: floor, h: Math.max(0, H - floor) };
  const good = wantDown ? below : above;
  const bad = wantDown ? above : below;

  return (
    <svg
      ref={box}
      viewBox={`0 0 ${W} ${H}`}
      className="h-auto w-full overflow-visible"
      style={{ direction: "ltr" }}
      role="img"
      aria-label={points.map((p) => `${p.label}: ${show(p.v)}`).join("، ")}
    >
      <defs>
        <clipPath id={`${id}r`}>
          <rect x={0} y={0} width={edge + 8} height={H} />
        </clipPath>
        <clipPath id={`${id}g`}>
          <rect x={0} y={good.y} width={W} height={good.h} />
        </clipPath>
        <clipPath id={`${id}b`}>
          <rect x={0} y={bad.y} width={W} height={bad.h} />
        </clipPath>
      </defs>

      {/* tinted halves: the good side faintly green, the other faintly red */}
      {base != null && (
        <>
          <rect x={P.l} y={Math.max(P.t, good.y)} width={PW} height={Math.max(0, Math.min(P.t + PH, good.y + good.h) - Math.max(P.t, good.y))} fill="var(--success)" opacity="0.05" />
          <rect x={P.l} y={Math.max(P.t, bad.y)} width={PW} height={Math.max(0, Math.min(P.t + PH, bad.y + bad.h) - Math.max(P.t, bad.y))} fill="var(--danger)" opacity="0.05" />
        </>
      )}

      {/* scale */}
      {ticks.map((v, i) => (
        <g key={i}>
          {(base == null || Math.abs(v - base) > 0.01) && <line x1={P.l} x2={W - P.r} y1={y(v)} y2={y(v)} stroke="var(--line)" />}
          <text x={P.l - 8} y={y(v) + 4} textAnchor="end" fontSize={11 * k} fill="var(--ink-muted)" fontFamily="var(--font-mono)">
            {Math.round(v)}
          </text>
        </g>
      ))}

      {/* the goal, labelled at its end */}
      {goal != null && (
        <g>
          <line x1={P.l} x2={W - P.r} y1={y(goal)} y2={y(goal)} stroke="var(--success)" strokeDasharray="6 6" strokeWidth="1.6" />
          <text x={P.l + 6} y={y(goal) + (goal < (base ?? Infinity) ? 16 : -7) * k} textAnchor="start" fontSize={12 * k} fontWeight="600" fill="var(--success)">
            {goalLabel} {show(goal)}
          </text>
        </g>
      )}

      {/* the readings: green on the good side of the start line, red on the other */}
      <g clipPath={`url(#${id}r)`}>
        {base != null ? (
          <>
            <g clipPath={`url(#${id}g)`}>
              {area && <path d={area} fill="var(--success)" opacity="0.2" />}
              <path d={line} fill="none" stroke="var(--success)" strokeWidth="2.75" strokeLinejoin="round" strokeLinecap="round" />
            </g>
            <g clipPath={`url(#${id}b)`}>
              {area && <path d={area} fill="var(--danger)" opacity="0.2" />}
              <path d={line} fill="none" stroke="var(--danger)" strokeWidth="2.75" strokeLinejoin="round" strokeLinecap="round" />
            </g>
          </>
        ) : (
          <>
            {area && <path d={area} fill="var(--volt)" opacity="0.15" />}
            <path d={line} fill="none" stroke="var(--volt)" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" />
          </>
        )}
      </g>

      {/* the start weight: the line everything is measured from */}
      {base != null && (
        <g>
          <line x1={P.l} x2={W - P.r} y1={y(base)} y2={y(base)} stroke="var(--ink)" strokeWidth="1.75" />
          <text x={P.l + 6} y={y(base) - 7 * k} textAnchor="start" fontSize={12 * k} fontWeight="700" fill="var(--ink)">
            {baseLabel} {show(base)}
          </text>
        </g>
      )}

      {pts.map((p, i) => {
        const last = i === pts.length - 1;
        const on = p.x <= edge + 0.5;
        const c = tone(goodSide(view.vs[i]));
        return (
          <g key={i} style={{ opacity: on ? 1 : 0, transition: "opacity 200ms" }}>
            <circle cx={p.x} cy={p.y} r={(last ? 6.5 : 4.5) * Math.min(k, 1.5)} fill={last ? c : "var(--surface-raised)"} stroke={c} strokeWidth="2.25" />
            {(labelled || last) && (
              <text
                // the first and last labels lean inwards so they never run into the scale or off the edge
                x={pts.length > 1 && i === 0 ? p.x - 4 : pts.length > 1 && last ? p.x + 4 : p.x}
                y={view.vs[i] < (base ?? -Infinity) ? p.y + 20 * k : p.y - 12 * k}
                textAnchor={pts.length > 1 && i === 0 ? "start" : pts.length > 1 && last ? "end" : "middle"}
                fontSize={(last ? 14 : 12) * k}
                fontWeight={last ? 700 : 600}
                fill={c}
                fontFamily="var(--font-mono)"
              >
                {show(view.vs[i])}
              </text>
            )}
          </g>
        );
      })}

      {/* dates */}
      {dated.map((i) => (
        <text
          key={i}
          x={x(view.xs[i] ?? 0)}
          y={H - 10 + 4 * (k - 1)}
          textAnchor={points.length === 1 ? "middle" : i === 0 ? "start" : i === points.length - 1 ? "end" : "middle"}
          fontSize={11 * k}
          fill="var(--ink-muted)"
          fontFamily="var(--font-mono)"
        >
          {points[i]?.label}
        </text>
      ))}
    </svg>
  );
}
