"use client";
import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { ChevronDown, Minus, Plus } from "lucide-react";
import { useI18n } from "@/i18n/client";
import { Floating } from "@/components/ui/floating";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/cn";

type Kind = "age" | "weight" | "height";

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
const snap = (v: number, step: number) => Math.round(v / step) * step;
const show = (v: number) => (Number.isInteger(v) ? String(v) : v.toFixed(1));
const reducedMotion = () => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

const LIMITS: Record<Kind, { min: number; max: number; step: number }> = {
  age: { min: 10, max: 90, step: 1 },
  weight: { min: 25, max: 300, step: 0.5 },
  height: { min: 100, max: 250, step: 1 },
};

/**
 * Field that opens an interactive picker: a scrolling wheel for age, a bathroom-scale dial for weight,
 * and a vertical ruler for height. Value is a plain number string, English digits.
 */
export function MeasurePicker({
  kind,
  label,
  unit,
  value,
  onChange,
  fallback,
  error,
}: {
  kind: Kind;
  label: string;
  unit: string;
  value?: string;
  onChange: (v: string) => void;
  /** Where the picker starts when nothing is chosen yet. */
  fallback: number;
  error?: boolean;
}) {
  const { t } = useI18n();
  const p = t.subscribe.picker;
  const { min, max, step } = LIMITS[kind];
  const btn = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  const current = value !== undefined && value !== "" && Number.isFinite(+value) ? clamp(snap(+value, step), min, max) : undefined;
  const [draft, setDraft] = useState(current ?? fallback);

  const change = (v: number) => {
    setDraft(v);
    onChange(String(v));
  };
  const close = useCallback(() => setOpen(false), []);

  return (
    <>
      <button
        ref={btn}
        type="button"
        onClick={() => {
          setDraft(current ?? clamp(fallback, min, max));
          setOpen(true);
        }}
        aria-haspopup="dialog"
        aria-expanded={open}
        className={cn("input flex items-center justify-between gap-3 text-start", error && "border-danger")}
      >
        {current !== undefined ? (
          <span className="flex items-baseline gap-1.5">
            <span className="metric text-[17px]" dir="ltr">
              {show(current)}
            </span>
            <span className="text-sm text-ink-muted">{unit}</span>
          </span>
        ) : (
          <span className="text-ink-muted">{p.choose}</span>
        )}
        <ChevronDown className="size-4 shrink-0 text-ink-muted" />
      </button>

      <Floating anchor={btn} open={open} onClose={close} label={label} minWidth={340}>
        <div className="flex items-end justify-between gap-3 px-5 pt-2 pb-1">
          <div>
            <p className="text-[15px] font-medium">{label}</p>
            <p className="mt-0.5 text-xs text-ink-muted">{p.hint[kind]}</p>
          </div>
          <p className="flex items-baseline gap-1.5">
            <span className="metric text-[34px] leading-none" dir="ltr">
              {show(draft)}
            </span>
            <span className="text-sm text-ink-muted">{unit}</span>
          </p>
        </div>
        <div className="min-h-0 px-3">
          {kind === "age" && <AgeWheel value={draft} onChange={change} label={label} />}
          {kind === "height" && <HeightRuler value={draft} onChange={change} label={label} />}
          {kind === "weight" && <WeightScale value={draft} onChange={change} label={label} unit={unit} />}
        </div>
        <div className="pb-safe shrink-0 p-4 pt-3">
          <Button
            className="w-full"
            onClick={() => {
              onChange(String(draft));
              setOpen(false);
              btn.current?.focus();
            }}
          >
            {p.done}
          </Button>
        </div>
      </Floating>
    </>
  );
}

// ── Shared: a snapping vertical scroller (age wheel, height ruler) ──

function useSnapScroller({
  values,
  value,
  item,
  onChange,
  paint,
}: {
  values: number[];
  value: number;
  item: number;
  onChange: (v: number) => void;
  paint?: (pos: number, el: HTMLDivElement) => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const raf = useRef(0);
  const indexOf = useCallback(
    (v: number) => {
      let best = 0;
      values.forEach((x, i) => Math.abs(x - v) < Math.abs(values[best] - v) && (best = i));
      return best;
    },
    [values],
  );
  const last = useRef(indexOf(value));

  const onScroll = () => {
    cancelAnimationFrame(raf.current);
    raf.current = requestAnimationFrame(() => {
      const el = ref.current;
      if (!el) return;
      const pos = el.scrollTop / item;
      paint?.(pos, el);
      const i = clamp(Math.round(pos), 0, values.length - 1);
      if (i !== last.current) {
        last.current = i;
        onChange(values[i]);
      }
    });
  };

  // Start on the current value. Waits a frame: the panel is only shown after this mounts.
  useLayoutEffect(() => {
    const id = requestAnimationFrame(() => {
      const el = ref.current;
      if (!el) return;
      el.scrollTop = last.current * item;
      paint?.(last.current, el);
    });
    return () => cancelAnimationFrame(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => () => cancelAnimationFrame(raf.current), []);

  const goTo = (i: number) => {
    const el = ref.current;
    if (!el) return;
    el.scrollTo({ top: clamp(i, 0, values.length - 1) * item, behavior: reducedMotion() ? "auto" : "smooth" });
  };

  /** Slider keys: up/right raise the value, down/left lower it. */
  const onKeyDown = (e: React.KeyboardEvent, step: number) => {
    const delta = { ArrowUp: step, ArrowRight: step, ArrowDown: -step, ArrowLeft: -step, PageUp: step * 10, PageDown: -step * 10 }[e.key];
    if (delta === undefined) return;
    e.preventDefault();
    goTo(indexOf(value + delta));
  };

  return { ref, onScroll, goTo, onKeyDown, indexOf };
}

const AGES = Array.from({ length: LIMITS.age.max - LIMITS.age.min + 1 }, (_, i) => LIMITS.age.min + i);
const AGE_ITEM = 40;
const AGE_VIEW = 200;

/** Drum-style wheel: numbers tilt and fade away from the centre band. */
function AgeWheel({ value, onChange, label }: { value: number; onChange: (v: number) => void; label: string }) {
  const paint = useCallback((pos: number, el: HTMLDivElement) => {
    el.querySelectorAll<HTMLElement>("[data-i]").forEach((node) => {
      const d = Number(node.dataset.i) - pos;
      if (Math.abs(d) > 4) return;
      node.style.transform = `rotateX(${clamp(-d * 20, -80, 80)}deg)`;
      node.style.opacity = String(1 - Math.min(Math.abs(d), 3) * 0.27);
    });
  }, []);
  const { ref, onScroll, goTo, onKeyDown } = useSnapScroller({ values: AGES, value, item: AGE_ITEM, onChange, paint });

  return (
    <div className="relative" style={{ height: AGE_VIEW }}>
      {/* centre band */}
      <div aria-hidden className="pointer-events-none absolute inset-x-6 top-1/2 -translate-y-1/2 border-y border-line-strong" style={{ height: AGE_ITEM }} />
      <div
        ref={ref}
        onScroll={onScroll}
        tabIndex={0}
        role="slider"
        aria-label={label}
        aria-valuemin={LIMITS.age.min}
        aria-valuemax={LIMITS.age.max}
        aria-valuenow={value}
        onKeyDown={(e) => onKeyDown(e, 1)}
        className="no-scrollbar h-full snap-y snap-mandatory overflow-y-auto overscroll-contain outline-none [mask-image:linear-gradient(transparent,#000_30%,#000_70%,transparent)] focus-visible:ring-1 focus-visible:ring-focus"
        style={{ paddingBlock: (AGE_VIEW - AGE_ITEM) / 2, perspective: 600 }}
      >
        {AGES.map((a, i) => (
          <button
            key={a}
            type="button"
            tabIndex={-1}
            data-i={i}
            onClick={() => goTo(i)}
            className={cn("metric block w-full snap-center text-center text-[24px] transition-colors duration-150", a === value ? "text-ink" : "text-ink-muted")}
            style={{ height: AGE_ITEM, lineHeight: `${AGE_ITEM}px` }}
          >
            {a}
          </button>
        ))}
      </div>
    </div>
  );
}

const HEIGHTS = Array.from({ length: LIMITS.height.max - LIMITS.height.min + 1 }, (_, i) => LIMITS.height.max - i); // tallest at the top
const TICK = 10;
const RULER_VIEW = 200;

/** Vertical ruler: scroll up for taller, down for shorter. One tick per cm. */
function HeightRuler({ value, onChange, label }: { value: number; onChange: (v: number) => void; label: string }) {
  const { ref, onScroll, onKeyDown } = useSnapScroller({ values: HEIGHTS, value, item: TICK, onChange });

  return (
    <div className="relative mx-auto w-44 rounded-md border border-line-strong bg-surface-sunken" style={{ height: RULER_VIEW }} dir="ltr">
      {/* reading line: over the ticks only, so the numbers stay readable */}
      <div aria-hidden className="pointer-events-none absolute start-0 top-1/2 z-10 flex w-[72px] -translate-y-1/2 items-center">
        <span className="size-0 border-y-[6px] border-s-[9px] border-y-transparent border-s-volt" />
        <span className="h-0.5 flex-1 bg-volt" />
      </div>
      <div
        ref={ref}
        onScroll={onScroll}
        tabIndex={0}
        role="slider"
        aria-label={label}
        aria-valuemin={LIMITS.height.min}
        aria-valuemax={LIMITS.height.max}
        aria-valuenow={value}
        onKeyDown={(e) => onKeyDown(e, 1)}
        className="no-scrollbar h-full cursor-ns-resize snap-y snap-mandatory overflow-y-auto overscroll-contain outline-none [mask-image:linear-gradient(transparent,#000_25%,#000_75%,transparent)] focus-visible:ring-1 focus-visible:ring-focus"
        style={{ paddingBlock: (RULER_VIEW - TICK) / 2 }}
      >
        {HEIGHTS.map((h) => {
          const major = h % 10 === 0;
          const mid = h % 5 === 0;
          return (
            <div key={h} className="relative flex snap-center items-center ps-3" style={{ height: TICK }}>
              <span className={cn("h-px", major ? "w-14 bg-ink" : mid ? "w-9 bg-ink-muted" : "w-5 bg-line-strong")} />
              {major && <span className="metric ms-auto pe-4 text-[14px] text-ink">{h}</span>}
            </div>
          );
        })}
      </div>
    </div>
  );
}

const DEG_PER_KG = 4;
const R = 150; // dial radius (tick ring)
const CX = 160;
const CY = 196;
const SPAN = 52; // visible degrees either side of the needle
const PX_PER_KG = (R * DEG_PER_KG * Math.PI) / 180;

const polar = (r: number, deg: number) => {
  const a = (deg * Math.PI) / 180;
  return [CX + r * Math.sin(a), CY - r * Math.cos(a)] as const;
};

/**
 * Bathroom-scale dial: drag the dial sideways (or scroll, or use the arrow keys / − + buttons)
 * and it spins under the needle, with a little momentum. Steps of 0.5 kg.
 */
function WeightScale({ value, onChange, label, unit }: { value: number; onChange: (v: number) => void; label: string; unit: string }) {
  const { min, max, step } = LIMITS.weight;
  const id = useId();
  const svg = useRef<SVGSVGElement>(null);
  const [pos, setPos] = useState(value); // continuous dial position
  const posRef = useRef(value);
  const anim = useRef(0);
  const drag = useRef<{ x: number; start: number; samples: { t: number; x: number }[] } | null>(null);
  const emitted = useRef(value);

  const move = useCallback(
    (p: number) => {
      const v = clamp(p, min, max);
      posRef.current = v;
      setPos(v);
      const s = clamp(snap(v, step), min, max);
      if (s !== emitted.current) {
        emitted.current = s;
        onChange(s);
      }
    },
    [min, max, step, onChange],
  );

  /** Ease the dial onto the nearest 0.5 kg mark. */
  const settle = useCallback(() => {
    cancelAnimationFrame(anim.current);
    const target = clamp(snap(posRef.current, step), min, max);
    if (reducedMotion()) return move(target);
    const tick = () => {
      const d = target - posRef.current;
      if (Math.abs(d) < 0.01) return move(target);
      move(posRef.current + d * 0.25);
      anim.current = requestAnimationFrame(tick);
    };
    anim.current = requestAnimationFrame(tick);
  }, [move, step, min, max]);

  const nudge = (d: number) => {
    cancelAnimationFrame(anim.current);
    move(snap(posRef.current, step) + d);
  };

  // Wheel / trackpad: needs a non-passive listener to keep the page from scrolling.
  useEffect(() => {
    const el = svg.current;
    if (!el) return;
    let timer = 0;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      cancelAnimationFrame(anim.current);
      const d = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
      move(posRef.current + d / PX_PER_KG / 2);
      clearTimeout(timer);
      timer = window.setTimeout(settle, 120);
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => {
      el.removeEventListener("wheel", onWheel);
      clearTimeout(timer);
    };
  }, [move, settle]);
  useEffect(() => () => cancelAnimationFrame(anim.current), []);

  const onPointerDown = (e: React.PointerEvent) => {
    cancelAnimationFrame(anim.current);
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { x: e.clientX, start: posRef.current, samples: [{ t: e.timeStamp, x: e.clientX }] };
  };
  const scale = () => (svg.current ? 320 / svg.current.getBoundingClientRect().width : 1);
  const onPointerMove = (e: React.PointerEvent) => {
    const d = drag.current;
    if (!d) return;
    // dragging the dial left brings the higher numbers under the needle
    move(d.start - ((e.clientX - d.x) * scale()) / PX_PER_KG);
    d.samples.push({ t: e.timeStamp, x: e.clientX });
    if (d.samples.length > 5) d.samples.shift();
  };
  const onPointerUp = () => {
    const d = drag.current;
    drag.current = null;
    if (!d) return;
    const a = d.samples[0];
    const b = d.samples[d.samples.length - 1];
    // kg per ms, capped so a quick flick moves a few kilos, not the whole dial
    let v = clamp(b.t - a.t > 8 ? (-(b.x - a.x) * scale()) / PX_PER_KG / (b.t - a.t) : 0, -0.02, 0.02);
    if (reducedMotion() || Math.abs(v) < 0.002) return settle();
    // momentum: the dial keeps spinning and slows down
    let lastT = performance.now();
    const spin = (now: number) => {
      const dt = Math.min(32, now - lastT);
      lastT = now;
      move(posRef.current + v * dt);
      v *= Math.pow(0.9, dt / 16);
      const atEdge = posRef.current <= min || posRef.current >= max;
      if (Math.abs(v) < 0.002 || atEdge) return settle();
      anim.current = requestAnimationFrame(spin);
    };
    anim.current = requestAnimationFrame(spin);
  };

  // ticks around the needle
  const ticks: React.ReactNode[] = [];
  for (let k = Math.floor(pos - SPAN / DEG_PER_KG); k <= Math.ceil(pos + SPAN / DEG_PER_KG); k++) {
    if (k < min || k > max) continue;
    const deg = (k - pos) * DEG_PER_KG;
    if (Math.abs(deg) > SPAN) continue;
    const major = k % 10 === 0;
    const mid = k % 5 === 0;
    const len = major ? 24 : mid ? 17 : 10;
    const [x1, y1] = polar(R + 12, deg);
    const [x2, y2] = polar(R + 12 - len, deg);
    ticks.push(
      <line key={k} x1={x1} y1={y1} x2={x2} y2={y2} stroke={major ? "var(--ink)" : mid ? "var(--ink-muted)" : "var(--line-strong)"} strokeWidth={major ? 2 : 1.4} strokeLinecap="round" />,
    );
    if (mid) {
      const [lx, ly] = polar(R - 30, deg);
      ticks.push(
        <text
          key={`l${k}`}
          x={lx}
          y={ly}
          textAnchor="middle"
          dominantBaseline="middle"
          transform={`rotate(${deg} ${lx} ${ly})`}
          className="font-mono"
          fontSize={major ? 15 : 12}
          fontWeight={major ? 600 : 400}
          fill={major ? "var(--ink)" : "var(--ink-muted)"}
        >
          {k}
        </text>,
      );
    }
  }

  const ol = polar(R + 22, -SPAN);
  const orr = polar(R + 22, SPAN);
  const il = polar(R - 52, -SPAN);
  const ir = polar(R - 52, SPAN);
  const windowPath = `M${ol[0]} ${ol[1]} A${R + 22} ${R + 22} 0 0 1 ${orr[0]} ${orr[1]} L${ir[0]} ${ir[1]} A${R - 52} ${R - 52} 0 0 0 ${il[0]} ${il[1]}Z`;
  const nTop = polar(R + 20, 0);
  const nBottom = polar(R - 40, 0);

  return (
    <div dir="ltr" className="relative mx-auto w-full max-w-[340px]">
      <svg
        ref={svg}
        viewBox="0 0 320 214"
        className="block w-full cursor-grab touch-none select-none outline-none active:cursor-grabbing focus-visible:ring-1 focus-visible:ring-focus"
        tabIndex={0}
        role="slider"
        aria-label={label}
        aria-valuemin={min}
        aria-valuemax={max}
        aria-valuenow={snap(pos, step)}
        aria-valuetext={`${show(snap(pos, step))} ${unit}`}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onKeyDown={(e) => {
          const d = { ArrowUp: step, ArrowRight: step, ArrowDown: -step, ArrowLeft: -step, PageUp: 5, PageDown: -5 }[e.key];
          if (d === undefined) return;
          e.preventDefault();
          nudge(d);
        }}
      >
        <defs>
          <clipPath id={`${id}c`}>
            <path d={windowPath} />
          </clipPath>
          <linearGradient id={`${id}g`} x1="0" x2="1">
            <stop offset="0" stopColor="#fff" stopOpacity="0" />
            <stop offset="0.3" stopColor="#fff" />
            <stop offset="0.7" stopColor="#fff" />
            <stop offset="1" stopColor="#fff" stopOpacity="0" />
          </linearGradient>
          <mask id={`${id}m`}>
            <rect x="0" y="0" width="320" height="214" fill={`url(#${id}g)`} />
          </mask>
        </defs>
        {/* scale body and foot pads */}
        <rect x="6" y="6" width="308" height="202" rx="34" fill="var(--surface-sunken)" stroke="var(--line-strong)" strokeWidth="1" />
        {/* dial window */}
        <path d={windowPath} fill="var(--surface-raised)" stroke="var(--line-strong)" strokeWidth="1" />
        <g clipPath={`url(#${id}c)`} mask={`url(#${id}m)`}>
          {ticks}
        </g>
        {/* needle */}
        <line x1={nTop[0]} y1={nTop[1]} x2={nBottom[0]} y2={nBottom[1]} stroke="var(--volt)" strokeWidth="3" strokeLinecap="round" />
        <circle cx={nBottom[0]} cy={nBottom[1]} r="4" fill="var(--volt)" />
        <text x={CX} y="150" textAnchor="middle" className="font-mono" fontSize="11" fill="var(--ink-muted)" letterSpacing="2">
          KG
        </text>
      </svg>
      {/* the scale's two foot pads double as −0.5 / +0.5 kg */}
      {(
        [
          [-step, "11.9%", Minus, "−0.5"],
          [step, "55.6%", Plus, "+0.5"],
        ] as const
      ).map(([d, left, Icon, label]) => (
        <button
          key={label}
          type="button"
          onClick={() => nudge(d)}
          aria-label={`${label} ${unit}`}
          className="press absolute flex items-center justify-center gap-1.5 rounded-[12px] border border-line-strong text-ink-muted transition-colors duration-150 hover:border-ink hover:text-ink"
          style={{ left, width: "32.5%", top: "74%", height: "18%" }}
        >
          <Icon className="size-4" />
          <span className="font-mono text-[11px]">0.5</span>
        </button>
      ))}
    </div>
  );
}
