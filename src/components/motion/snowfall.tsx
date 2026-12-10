"use client";
import { useEffect, useRef } from "react";

type Flake = {
  x: number;
  y: number;
  r: number;
  vy: number;
  sway: number;
  phase: number;
  a: number;
  volt: boolean;
  crystal: boolean;
  rot: number;
  spin: number;
};

const SPRITE = 64; // crystal sprite size in CSS px (drawn smaller)

/** Six-armed ice crystal in 1px hairlines, the same shape as the hero ornament. */
function drawCrystal(g: CanvasRenderingContext2D, c: number, R: number, color: string) {
  g.strokeStyle = color;
  g.lineWidth = 1.6;
  g.lineCap = "round";
  g.beginPath();
  for (let i = 0; i < 6; i++) {
    const t = (i * Math.PI) / 3;
    const ux = Math.cos(t);
    const uy = Math.sin(t);
    g.moveTo(c, c);
    g.lineTo(c + ux * R, c + uy * R);
    for (const [at, len] of [
      [0.42, 0.26],
      [0.7, 0.2],
    ]) {
      const bx = c + ux * R * at;
      const by = c + uy * R * at;
      for (const side of [-1, 1]) {
        const b = t + (side * Math.PI) / 3;
        g.moveTo(bx, by);
        g.lineTo(bx + Math.cos(b) * R * len, by + Math.sin(b) * R * len);
      }
    }
  }
  g.stroke();
}

/**
 * Light falling snow for Christmas mode: one canvas, no library.
 * Mostly soft dots, with a few slowly turning ice crystals that catch the light.
 * Never takes the pointer, stops while the tab is hidden, and stays off under prefers-reduced-motion.
 */
export function Snowfall() {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;

    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const flakes: Flake[] = [];
    let w = 0;
    let h = 0;
    let raf = 0;
    let last = 0;
    let ink = "239 236 229";
    // Pre-drawn crystals (ink + Volt) so each frame is one drawImage per crystal
    const sprites = { ink: document.createElement("canvas"), volt: document.createElement("canvas") };

    const paintSprites = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      for (const [key, color] of [
        ["ink", `rgb(${ink})`],
        ["volt", "rgb(200 240 60)"],
      ] as const) {
        const sc = sprites[key];
        sc.width = sc.height = SPRITE * dpr;
        const g = sc.getContext("2d");
        if (!g) continue;
        g.setTransform(dpr, 0, 0, dpr, 0, 0);
        g.clearRect(0, 0, SPRITE, SPRITE);
        drawCrystal(g, SPRITE / 2, SPRITE / 2 - 4, color);
      }
    };

    const readInk = () => {
      // Chalk flakes on Carbon; on the light theme, soft graphite so they still read
      ink = document.documentElement.dataset.theme === "light" ? "116 119 122" : "239 236 229";
      paintSprites();
    };

    const make = (anywhere: boolean): Flake => {
      const crystal = Math.random() < 0.14;
      const r = crystal ? 6 + Math.random() * 7 : 0.8 + Math.random() * 2.2;
      return {
        x: Math.random() * w,
        y: anywhere ? Math.random() * h : -r * 4,
        r,
        // px / s: dots fall faster the bigger they are; crystals drift down slowly
        vy: crystal ? 16 + Math.random() * 14 : 18 + r * 14 + Math.random() * 10,
        sway: 8 + Math.random() * 18,
        phase: Math.random() * Math.PI * 2,
        a: crystal ? 0.45 + Math.random() * 0.35 : 0.35 + Math.random() * 0.45,
        volt: Math.random() < (crystal ? 0.15 : 0.04), // Volt used sparingly
        crystal,
        rot: Math.random() * Math.PI,
        spin: (Math.random() - 0.5) * 0.8,
      };
    };

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = window.innerWidth;
      h = window.innerHeight;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      // Density follows the viewport area, capped so phones stay light
      const target = Math.min(110, Math.round((w * h) / 14000));
      if (flakes.length > target) flakes.length = target;
      while (flakes.length < target) flakes.push(make(true));
    };

    const frame = (now: number) => {
      const dt = Math.min(0.05, (now - (last || now)) / 1000);
      last = now;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);
      for (const f of flakes) {
        f.y += f.vy * dt;
        f.phase += dt * 0.9;
        const x = f.x + Math.sin(f.phase) * f.sway;
        if (f.y - f.r * 2 > h) Object.assign(f, make(false));
        if (f.crystal) {
          f.rot += f.spin * dt;
          const size = f.r * 2;
          ctx.globalAlpha = f.a * (0.65 + 0.35 * Math.sin(f.phase * 2.2)); // slow glint
          ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
          ctx.translate(x, f.y);
          ctx.rotate(f.rot);
          ctx.drawImage(f.volt ? sprites.volt : sprites.ink, -size / 2, -size / 2, size, size);
          ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
          ctx.globalAlpha = 1;
          continue;
        }
        const color = f.volt ? "200 240 60" : ink;
        if (f.r > 2.2) {
          // soft halo on the larger flakes
          ctx.beginPath();
          ctx.arc(x, f.y, f.r * 2.6, 0, Math.PI * 2);
          ctx.fillStyle = `rgb(${color} / ${f.a * 0.12})`;
          ctx.fill();
        }
        ctx.beginPath();
        ctx.arc(x, f.y, f.r, 0, Math.PI * 2);
        ctx.fillStyle = `rgb(${color} / ${f.a})`;
        ctx.fill();
      }
      raf = requestAnimationFrame(frame);
    };

    const play = () => {
      if (raf || document.hidden || motion.matches) return;
      last = 0;
      raf = requestAnimationFrame(frame);
    };
    const pause = () => {
      cancelAnimationFrame(raf);
      raf = 0;
    };
    const sync = () => {
      if (document.hidden || motion.matches) {
        pause();
        if (motion.matches) ctx.clearRect(0, 0, w, h);
      } else play();
    };

    readInk();
    resize();
    sync();
    const themeObserver = new MutationObserver(readInk);
    themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
    window.addEventListener("resize", resize, { passive: true });
    document.addEventListener("visibilitychange", sync);
    motion.addEventListener("change", sync);
    return () => {
      pause();
      themeObserver.disconnect();
      window.removeEventListener("resize", resize);
      document.removeEventListener("visibilitychange", sync);
      motion.removeEventListener("change", sync);
    };
  }, []);

  return <canvas ref={ref} aria-hidden className="pointer-events-none fixed inset-0 z-40 size-full motion-reduce:hidden" />;
}
