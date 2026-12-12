"use client";
import { fxOffInDom } from "@/lib/site-config";
import { useEffect, useLayoutEffect, useRef, useState } from "react";

const useIsoLayoutEffect = typeof window === "undefined" ? useEffect : useLayoutEffect;

/** Counts the leading number of `value` up from 0 when it enters the view ("120+" → 0…120+). */
export function CountUp({ value, duration = 1100 }: { value: string; duration?: number }) {
  const m = value.match(/^(\d[\d,]*(?:\.\d+)?)(.*)$/);
  const grouped = !!m && m[1].includes(",");
  const target = m ? Number(m[1].replace(/,/g, "")) : null;
  const rest = m ? m[2] : "";
  const [n, setN] = useState<number | null>(null);
  const ref = useRef<HTMLSpanElement>(null);

  useIsoLayoutEffect(() => {
    if (target == null || (matchMedia("(prefers-reduced-motion: reduce)").matches || fxOffInDom("countup"))) return;
    setN(0);
  }, [target]);

  useEffect(() => {
    if (target == null || !ref.current || (matchMedia("(prefers-reduced-motion: reduce)").matches || fxOffInDom("countup"))) return;
    let raf = 0;
    const run = () => {
      const start = performance.now();
      const tick = (now: number) => {
        const p = Math.min((now - start) / duration, 1);
        const eased = 1 - Math.pow(1 - p, 3);
        setN(target * eased);
        if (p < 1) raf = requestAnimationFrame(tick);
      };
      raf = requestAnimationFrame(tick);
    };
    // don't count behind the first-load curtain: wait until PageLoader marks the page ready
    const root = document.documentElement;
    const mo = new MutationObserver(() => {
      if (!root.hasAttribute("data-ready")) return;
      mo.disconnect();
      run();
    });
    const io = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return;
      io.disconnect();
      if (root.hasAttribute("data-ready")) run();
      else mo.observe(root, { attributes: true, attributeFilter: ["data-ready"] });
    });
    io.observe(ref.current);
    return () => {
      io.disconnect();
      mo.disconnect();
      cancelAnimationFrame(raf);
    };
  }, [target, duration]);

  if (target == null) return <>{value}</>;
  const decimals = m![1].includes(".") ? m![1].split(".")[1].length : 0;
  return (
    <span ref={ref} className="tabular-nums">
      {n == null ? m![1] : grouped ? Math.round(n).toLocaleString("en") : n.toFixed(decimals)}
      {rest}
    </span>
  );
}
