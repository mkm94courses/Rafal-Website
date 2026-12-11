"use client";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState, useTransition } from "react";
import { ArrowLeft, Check, ChevronDown, Eye, EyeOff, Monitor, Smartphone, Tablet, Undo2 } from "lucide-react";
import type { Dict } from "@/i18n/dictionaries/ar";
import { fmt, formatNumber, type Locale } from "@/i18n/config";
import { discardSiteDrafts, publishSiteDrafts } from "@/app/actions/site";
import { buttonClass } from "@/components/ui/button";
import { confirmDialog, toast } from "@/components/ui/notify";
import { LogoMark } from "@/components/ui/logo";
import { cn } from "@/lib/cn";

type Labels = Dict["admin"]["site"]["editor"];
type Draft = { key: string; label: string };
type Device = "desktop" | "tablet" | "mobile";

const WIDTH: Record<Device, string> = { desktop: "100%", tablet: "820px", mobile: "390px" };
export const EDITOR_MSG = "rafal-editor";

/**
 * Editor chrome around the framed site: back to Settings, pending changes (each one can be discarded),
 * preview size and language, pencils on/off, and the two decisions: discard everything or approve & publish.
 */
export function EditorShell({ locale, initialDrafts, labels: L }: { locale: Locale; initialDrafts: Draft[]; labels: Labels }) {
  const [drafts, setDrafts] = useState(initialDrafts);
  const [device, setDevice] = useState<Device>("desktop");
  const [lang, setLang] = useState<Locale>(locale);
  const [pencils, setPencils] = useState(true);
  const [listOpen, setListOpen] = useState(false);
  const [pending, start] = useTransition();
  const frame = useRef<HTMLIFrameElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const n = drafts.length;

  const post = useCallback((msg: Record<string, unknown>) => frame.current?.contentWindow?.postMessage({ source: EDITOR_MSG, ...msg }, location.origin), []);

  // The frame reports its pending changes after every save/refresh
  useEffect(() => {
    const onMsg = (e: MessageEvent) => {
      if (e.origin !== location.origin || e.data?.source !== EDITOR_MSG) return;
      if (e.data.type === "state") setDrafts(e.data.drafts as Draft[]);
      if (e.data.type === "ready") post({ type: "pencils", on: pencils });
    };
    window.addEventListener("message", onMsg);
    return () => window.removeEventListener("message", onMsg);
  }, [pencils, post]);

  useEffect(() => post({ type: "pencils", on: pencils }), [pencils, post]);

  useEffect(() => {
    if (!listOpen) return;
    const close = (e: PointerEvent) => !listRef.current?.contains(e.target as Node) && setListOpen(false);
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setListOpen(false);
    document.addEventListener("pointerdown", close);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("pointerdown", close);
      document.removeEventListener("keydown", esc);
    };
  }, [listOpen]);

  const publish = async () => {
    if (!n) return;
    const ok = await confirmDialog({ title: L.publish, message: fmt(L.confirmPublish, { n: formatNumber(n, locale) }), confirmLabel: L.publish, cancelLabel: L.cancel });
    if (!ok) return;
    start(async () => {
      const res = await publishSiteDrafts();
      if (!res.ok) return void toast(L.error, { tone: "error" });
      setDrafts([]);
      setListOpen(false);
      post({ type: "refresh" });
      toast(L.published, { tone: "success" });
    });
  };

  const discard = async (keys?: string[]) => {
    if (!keys) {
      const ok = await confirmDialog({ title: L.discardAll, message: L.confirmDiscard, confirmLabel: L.discardAll, cancelLabel: L.cancel, tone: "danger" });
      if (!ok) return;
    }
    start(async () => {
      const res = await discardSiteDrafts(keys);
      if (!res.ok) return void toast(L.error, { tone: "error" });
      setDrafts((d) => (keys ? d.filter((x) => !keys.includes(x.key)) : []));
      if (!keys) setListOpen(false);
      post({ type: "refresh" });
      if (!keys) toast(L.discarded, { tone: "info" });
    });
  };

  const seg = (on: boolean) =>
    cn("press grid h-9 min-w-9 place-items-center rounded-[3px] px-2.5 text-[14px] transition-colors", on ? "bg-surface-raised text-ink shadow-[inset_0_0_0_1px_var(--line-strong)]" : "text-ink-muted hover:text-ink");

  return (
    <div className="flex h-dvh flex-col bg-surface-sunken">
      {/* ── Toolbar ── */}
      <header className="relative z-30 flex min-h-16 flex-wrap items-center gap-x-4 gap-y-2 border-b border-line bg-surface px-3 py-2 md:px-5">
        <div className="flex min-w-0 items-center gap-3">
          <Link href={`/${locale}/admin/settings#editor`} className={buttonClass("ghost", "sm", "px-2 text-ink-muted")} aria-label={L.back}>
            <ArrowLeft className="rtl-flip size-5" />
            <span className="hidden md:inline">{L.back}</span>
          </Link>
          <span className="hidden h-6 w-px bg-line md:block" aria-hidden />
          <LogoMark className="hidden h-4 sm:block" />
          <h1 className="truncate text-[16px] font-bold">{L.title}</h1>
        </div>

        {/* Pending changes */}
        <div ref={listRef} className="relative">
          <button
            type="button"
            onClick={() => setListOpen((o) => !o)}
            aria-expanded={listOpen}
            className={cn(
              "press flex min-h-10 items-center gap-2 rounded-sm border px-3 text-[14px] font-medium transition-colors",
              n ? "border-warn/40 bg-warn-soft/50 text-warn" : "border-line text-ink-muted hover:text-ink",
            )}
          >
            <span className={cn("size-2 rounded-full", n ? "animate-pulse-soft bg-warn" : "bg-line-strong")} aria-hidden />
            <span key={n}>{n ? fmt(L.changes, { n: formatNumber(n, locale) }) : L.noChanges}</span>
            <ChevronDown className={cn("size-4 transition-transform", listOpen && "rotate-180")} />
          </button>
          {listOpen && (
            <div className="animate-fade absolute start-0 top-full z-40 mt-2 w-[min(380px,calc(100vw-24px))] overflow-hidden rounded-md border border-line bg-surface-raised shadow-lift">
              <p className="border-b border-line px-4 py-3 text-[15px] font-bold">{L.changesTitle}</p>
              {n ? (
                <ul className="max-h-[50vh] divide-y divide-line overflow-y-auto">
                  {drafts.map((d) => (
                    <li key={d.key} className="flex items-center gap-3 px-4 py-2.5">
                      <span className="size-1.5 shrink-0 rounded-full bg-warn" aria-hidden />
                      <span className="min-w-0 flex-1 text-[14px] leading-snug">{d.label}</span>
                      <button type="button" disabled={pending} onClick={() => discard([d.key])} className={buttonClass("ghost", "sm", "min-h-9 px-2 text-[13px] text-ink-muted hover:text-danger")}>
                        <Undo2 className="size-4" />
                        {L.discard}
                      </button>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="px-4 py-5 text-[14px] text-ink-muted">{L.changesEmpty}</p>
              )}
            </div>
          )}
        </div>

        {/* Preview controls */}
        <div className="flex flex-1 flex-wrap items-center justify-center gap-2">
          <div className="flex rounded-sm border border-line p-0.5" role="group" aria-label={L.device.desktop}>
            {(
              [
                ["desktop", Monitor],
                ["tablet", Tablet],
                ["mobile", Smartphone],
              ] as const
            ).map(([d, Icon]) => (
              <button key={d} type="button" onClick={() => setDevice(d)} aria-pressed={device === d} title={L.device[d]} aria-label={L.device[d]} className={seg(device === d)}>
                <Icon className="size-[18px]" />
              </button>
            ))}
          </div>
          <div className="flex rounded-sm border border-line p-0.5" role="group" aria-label={L.language}>
            {(["ar", "en"] as const).map((l) => (
              <button key={l} type="button" onClick={() => setLang(l)} aria-pressed={lang === l} className={cn(seg(lang === l), l === "ar" ? "font-arabic" : "font-mono text-[12px]")}>
                {l === "ar" ? "عربي" : "EN"}
              </button>
            ))}
          </div>
          <button type="button" onClick={() => setPencils((p) => !p)} aria-pressed={pencils} className={cn(seg(false), "flex items-center gap-2 border border-line px-3")}>
            {pencils ? <EyeOff className="size-[18px]" /> : <Eye className="size-[18px]" />}
            <span className="hidden lg:inline">{pencils ? L.pencilsHide : L.pencilsShow}</span>
          </button>
        </div>

        {/* Decisions */}
        <div className="flex items-center gap-2">
          <button type="button" disabled={!n || pending} onClick={() => discard()} className={buttonClass("secondary", "sm")}>
            <Undo2 className="size-[18px]" />
            <span className="hidden sm:inline">{L.discardAll}</span>
          </button>
          <button type="button" disabled={!n || pending} onClick={publish} className={buttonClass("primary", "sm")}>
            <Check className="size-[18px]" />
            {L.publish}
          </button>
        </div>
      </header>

      {/* ── Canvas: the real site ── */}
      <div className="relative flex-1 overflow-hidden p-0 md:p-4">
        <div
          className={cn(
            "mx-auto h-full overflow-hidden bg-surface transition-[width] duration-300 ease-[var(--ease-out-soft)]",
            device !== "desktop" && "rounded-md border border-line-strong shadow-lift",
            device === "desktop" && "md:rounded-md md:border md:border-line",
          )}
          style={{ width: WIDTH[device], maxWidth: "100%" }}
        >
          <iframe ref={frame} key={lang} src={`/${lang}/editor/frame?ui=${locale}`} title={L.title} className="size-full border-0" />
        </div>
      </div>
    </div>
  );
}
