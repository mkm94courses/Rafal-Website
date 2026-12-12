"use client";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Loader2, ZoomIn, ZoomOut } from "lucide-react";
import { useI18n } from "@/i18n/client";
import { Button } from "@/components/ui/button";

/** Side of the square image the cropper produces. */
const OUT = 1024;
const MAX_ZOOM = 4;

type Img = { el: HTMLImageElement; w: number; h: number };
type Pt = { x: number; y: number };

/**
 * Circular 1:1 crop for a profile photo. The photo is dragged and zoomed under a round window
 * (mouse, touch with pinch, wheel, slider or arrow keys); the part inside the circle's square
 * becomes a 1024×1024 JPEG. Rendered in a portal so a transformed page never offsets it.
 */
export function AvatarCropper({ file, onCancel, onDone }: { file: File; onCancel: () => void; onDone: (cropped: File) => void }) {
  const { t } = useI18n();
  const a = t.avatar;
  const [img, setImg] = useState<Img | null>(null);
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [size, setSize] = useState(300);
  const [zoom, setZoom] = useState(1);
  const [pos, setPos] = useState<Pt>({ x: 0, y: 0 });
  const stage = useRef<HTMLDivElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const pointers = useRef(new Map<number, Pt>());
  const pinch = useRef<{ dist: number; zoom: number } | null>(null);

  const photo = useRef<HTMLImageElement>(null);
  // the object URL is created and released by the same effect run (safe under Strict Mode's double run)
  useEffect(() => {
    const url = URL.createObjectURL(file);
    if (photo.current) photo.current.src = url;
    return () => URL.revokeObjectURL(url);
  }, [file]);

  useLayoutEffect(() => {
    const el = stage.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setSize(e.contentRect.width));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    panel.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onCancel();
    window.addEventListener("keydown", onKey);
    const overflow = document.documentElement.style.overflow;
    document.documentElement.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.documentElement.style.overflow = overflow;
    };
  }, [onCancel]);

  // the photo always covers the circle: at zoom 1 its short side equals the window
  const base = img ? Math.max(size / img.w, size / img.h) : 1;
  const clamp = useCallback(
    (p: Pt, z: number): Pt => {
      if (!img) return p;
      const s = base * z;
      const mx = Math.max(0, (img.w * s - size) / 2);
      const my = Math.max(0, (img.h * s - size) / 2);
      return { x: Math.min(mx, Math.max(-mx, p.x)), y: Math.min(my, Math.max(-my, p.y)) };
    },
    [img, base, size],
  );
  const zoomTo = useCallback(
    (z: number) => {
      const next = Math.min(MAX_ZOOM, Math.max(1, z));
      setZoom(next);
      setPos((p) => clamp(p, next));
    },
    [clamp],
  );

  // wheel zoom needs a non-passive listener to stop the page from scrolling
  useEffect(() => {
    const el = stage.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      setZoom((z) => {
        const next = Math.min(MAX_ZOOM, Math.max(1, z * Math.exp(-e.deltaY * 0.0015)));
        setPos((p) => clamp(p, next));
        return next;
      });
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, [clamp]);

  const onDown = (e: React.PointerEvent) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.current.size === 2) {
      const [p1, p2] = [...pointers.current.values()];
      pinch.current = { dist: Math.hypot(p1.x - p2.x, p1.y - p2.y), zoom };
    }
  };
  const onMove = (e: React.PointerEvent) => {
    const prev = pointers.current.get(e.pointerId);
    if (!prev) return;
    const now = { x: e.clientX, y: e.clientY };
    pointers.current.set(e.pointerId, now);
    if (pointers.current.size >= 2 && pinch.current) {
      const [p1, p2] = [...pointers.current.values()];
      zoomTo(pinch.current.zoom * (Math.hypot(p1.x - p2.x, p1.y - p2.y) / pinch.current.dist));
    } else if (pointers.current.size === 1) {
      setPos((p) => clamp({ x: p.x + now.x - prev.x, y: p.y + now.y - prev.y }, zoom));
    }
  };
  const onUp = (e: React.PointerEvent) => {
    pointers.current.delete(e.pointerId);
    if (pointers.current.size < 2) pinch.current = null;
  };
  const onKey = (e: React.KeyboardEvent) => {
    const step = e.shiftKey ? 40 : 10;
    const moves: Record<string, Pt> = { ArrowLeft: { x: step, y: 0 }, ArrowRight: { x: -step, y: 0 }, ArrowUp: { x: 0, y: step }, ArrowDown: { x: 0, y: -step } };
    if (e.key in moves) setPos((p) => clamp({ x: p.x + moves[e.key].x, y: p.y + moves[e.key].y }, zoom));
    else if (e.key === "+" || e.key === "=") zoomTo(zoom * 1.1);
    else if (e.key === "-") zoomTo(zoom / 1.1);
    else return;
    e.preventDefault();
  };

  const apply = () => {
    if (!img) return;
    setBusy(true);
    const s = base * zoom;
    const left = (size - img.w * s) / 2 + pos.x;
    const top = (size - img.h * s) / 2 + pos.y;
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = OUT;
    const ctx = canvas.getContext("2d");
    if (!ctx) return setBusy(false);
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(img.el, -left / s, -top / s, size / s, size / s, 0, 0, OUT, OUT);
    canvas.toBlob(
      (blob) => {
        setBusy(false);
        if (blob) onDone(new File([blob], "avatar.jpg", { type: "image/jpeg" }));
      },
      "image/jpeg",
      0.9,
    );
  };

  const s = base * zoom;
  return createPortal(
    <div className="fixed inset-0 z-[90] grid place-items-center bg-black/75 p-4 animate-fade" onPointerDown={(e) => e.target === e.currentTarget && onCancel()}>
      <div
        ref={panel}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-label={a.cropTitle}
        className="w-full max-w-sm rounded-md border border-line bg-surface-raised p-5 shadow-lift outline-none animate-dialog-in"
      >
        <h2 className="text-[20px] font-bold">{a.cropTitle}</h2>
        <p className="mt-1 text-[14px] text-ink-muted">{a.cropHint}</p>

        <div
          ref={stage}
          tabIndex={0}
          role="application"
          aria-label={a.cropHint}
          onPointerDown={onDown}
          onPointerMove={onMove}
          onPointerUp={onUp}
          onPointerCancel={onUp}
          onKeyDown={onKey}
          className="relative mt-4 aspect-square w-full cursor-grab touch-none overflow-hidden rounded-md bg-surface-sunken select-none outline-none focus-visible:ring-2 focus-visible:ring-focus active:cursor-grabbing"
        >
          {!failed && (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              ref={photo}
              alt=""
              draggable={false}
              onLoad={(e) => {
                const el = e.currentTarget;
                setImg({ el, w: el.naturalWidth, h: el.naturalHeight });
              }}
              onError={() => setFailed(true)}
              className="pointer-events-none absolute top-1/2 left-1/2 max-w-none"
              style={
                img
                  ? { width: img.w * s, height: img.h * s, transform: `translate(-50%, -50%) translate(${pos.x}px, ${pos.y}px)` }
                  : { opacity: 0 }
              }
            />
          )}
          {/* round window: everything outside the circle is dimmed */}
          <div aria-hidden className="pointer-events-none absolute inset-0 rounded-full border-2 border-white/90 shadow-[0_0_0_9999px_rgb(0_0_0/0.6)]" />
          {!img && !failed && <Loader2 className="absolute inset-0 m-auto size-6 animate-spin text-ink-muted" />}
          {failed && <p className="absolute inset-0 grid place-items-center p-6 text-center text-[15px] text-danger">{a.unreadable}</p>}
        </div>

        <div className="mt-4 flex items-center gap-3">
          <button type="button" onClick={() => zoomTo(zoom / 1.2)} aria-label={a.zoomOut} className="press grid size-10 shrink-0 place-items-center rounded-sm text-ink-muted hover:text-ink">
            <ZoomOut className="size-5" />
          </button>
          <input
            type="range"
            min={1}
            max={MAX_ZOOM}
            step={0.01}
            value={zoom}
            onChange={(e) => zoomTo(Number(e.target.value))}
            aria-label={a.zoom}
            disabled={!img}
            className="h-11 w-full accent-[var(--volt)]"
          />
          <button type="button" onClick={() => zoomTo(zoom * 1.2)} aria-label={a.zoomIn} className="press grid size-10 shrink-0 place-items-center rounded-sm text-ink-muted hover:text-ink">
            <ZoomIn className="size-5" />
          </button>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-3">
          <Button type="button" variant="secondary" onClick={onCancel}>
            <span>{a.cancel}</span>
          </Button>
          <Button type="button" onClick={apply} disabled={!img || busy}>
            {busy && <Loader2 className="size-5 animate-spin" />}
            <span>{a.apply}</span>
          </Button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
