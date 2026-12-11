"use client";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { EyeOff, ImageUp, Layers, Loader, PenLine, RotateCcw, Settings, Undo2, X } from "lucide-react";
import type { Dict } from "@/i18n/dictionaries/ar";
import { dirOf, fmt, formatNumber, type Locale } from "@/i18n/config";
import { createSiteImageUpload, discardSiteDrafts, saveSiteDrafts } from "@/app/actions/site";
import type { EditorData, EditorField, EditorSection, L2 } from "@/lib/site-editor";
import { MEDIA_BUCKET } from "@/lib/env";
import { createSupabaseBrowser } from "@/lib/supabase/client";
import { Switch } from "@/components/admin/setting-switch";
import { buttonClass } from "@/components/ui/button";
import { toast } from "@/components/ui/notify";
import { cn } from "@/lib/cn";

type Labels = Dict["admin"]["site"]["editor"];
type Item = { el: HTMLElement; kind: "field" | "section"; key: string; tight?: boolean };
type Open = { type: "field"; key: string } | { type: "section"; id: string } | null;
const MSG = "rafal-editor";
const PENCIL = 28;

/**
 * Runs inside the editor's frame. Puts a pencil on every [data-edit] element (text, button, photo) and a chip
 * on every [data-edit-section]. A pencil (or the element itself) opens a pop-up with its Arabic and English text,
 * or its photo; Save stores a draft and the page re-renders with it straight away.
 */
export function EditOverlay({ data, labels: L, ui, settingsHref }: { data: EditorData; labels: Labels; ui: Locale; settingsHref: string }) {
  const router = useRouter();
  const [items, setItems] = useState<Item[]>([]);
  const [pencils, setPencils] = useState(true);
  const [open, setOpen] = useState<Open>(null);
  const btns = useRef<(HTMLButtonElement | null)[]>([]);
  const outline = useRef<HTMLDivElement>(null);
  const hovered = useRef<HTMLElement | null>(null);
  const pencilsRef = useRef(pencils);

  const sectionHasDraft = useMemo(() => {
    const out: Record<string, boolean> = {};
    for (const s of data.sections) out[s.id] = s.visDraft || s.fields.some((k) => data.fields[k]?.draft);
    return out;
  }, [data]);

  // Tell the toolbar what's pending (after every save / refresh)
  useEffect(() => {
    window.parent?.postMessage({ source: MSG, type: "state", drafts: data.drafts }, location.origin);
  }, [data.drafts]);

  // Messages from the toolbar
  useEffect(() => {
    const onMsg = (e: MessageEvent) => {
      if (e.origin !== location.origin || e.data?.source !== MSG) return;
      if (e.data.type === "pencils") setPencils(!!e.data.on);
      if (e.data.type === "refresh") router.refresh();
    };
    window.addEventListener("message", onMsg);
    window.parent?.postMessage({ source: MSG, type: "ready" }, location.origin);
    return () => window.removeEventListener("message", onMsg);
  }, [router]);

  // Find every editable element; again whenever the page re-renders
  useEffect(() => {
    let timer = 0;
    const scan = () => {
      const next: Item[] = [];
      document.querySelectorAll<HTMLElement>("[data-edit],[data-edit-section]").forEach((el) => {
        if (el.closest("[data-editor-ui]")) return;
        if (el.dataset.editSection) next.push({ el, kind: "section", key: el.dataset.editSection });
        // Text fields hug the text itself (a full-width heading's pencil sits by its words, not at the far edge)
        if (el.dataset.edit) next.push({ el, kind: "field", key: el.dataset.edit, tight: !el.querySelector("img") });
      });
      setItems(next);
    };
    scan();
    const mo = new MutationObserver((muts) => {
      if (muts.every((m) => (m.target as Element).closest?.("[data-editor-ui]"))) return;
      window.clearTimeout(timer);
      timer = window.setTimeout(scan, 150);
    });
    mo.observe(document.body, { childList: true, subtree: true });
    return () => {
      mo.disconnect();
      window.clearTimeout(timer);
    };
  }, []);

  // Keep pencils glued to their elements (scroll, sticky parts, animations, resizes)
  useEffect(() => {
    let raf = 0;
    const rtl = document.documentElement.dir === "rtl";
    const clamp = (v: number, lo: number, hi: number) => Math.min(Math.max(v, lo), hi);
    const range = document.createRange();
    const rectOf = (el: HTMLElement, tight?: boolean) => {
      const r = el.getBoundingClientRect();
      if (!tight || r.width === 0) return r;
      range.selectNodeContents(el);
      const t = range.getBoundingClientRect();
      return t.width > 0 && t.height > 0 ? t : r;
    };
    const tick = () => {
      const vw = document.documentElement.clientWidth;
      const vh = window.innerHeight;
      items.forEach((it, i) => {
        const b = btns.current[i];
        if (!b) return;
        const r = rectOf(it.el, it.tight);
        if (r.width === 0 || r.height === 0 || r.bottom < 0 || r.top > vh) {
          b.style.visibility = "hidden";
          return;
        }
        b.style.visibility = "";
        let x: number;
        let y: number;
        if (it.kind === "field") {
          x = rtl ? r.left - PENCIL / 2 + 4 : r.right - PENCIL / 2 - 4;
          y = r.top - PENCIL / 2 + 4;
          x = clamp(x, 4, vw - PENCIL - 4);
          y = clamp(y, 4, vh - PENCIL - 4);
        } else {
          const w = b.offsetWidth;
          const h = b.offsetHeight;
          if (it.key === "header") {
            x = r.left + r.width / 2 - w / 2;
            y = r.bottom - h / 2;
          } else {
            x = rtl ? r.right - w - 12 : r.left + 12;
            // Straddles the section's top edge (clear of its first line), and stays in view while the section scrolls by
            y = Math.min(Math.max(r.top - h / 2, 76), r.bottom - h - 8);
          }
          x = clamp(x, 4, vw - w - 4);
        }
        b.style.transform = `translate3d(${Math.round(x)}px, ${Math.round(y)}px, 0)`;
      });
      const o = outline.current;
      const h = hovered.current;
      if (o) {
        if (h && pencilsRef.current && h.isConnected) {
          const r = rectOf(h, !h.querySelector("img"));
          o.style.display = "block";
          o.style.transform = `translate3d(${Math.round(r.left - 4)}px, ${Math.round(r.top - 4)}px, 0)`;
          o.style.width = `${Math.round(r.width + 8)}px`;
          o.style.height = `${Math.round(r.height + 8)}px`;
        } else o.style.display = "none";
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [items]);

  // In the editor, clicking a text opens it; links and forms don't leave the page
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      const target = e.target as Element | null;
      if (!target || target.closest("[data-editor-ui]")) return;
      const el = target.closest<HTMLElement>("[data-edit]");
      if (el && pencilsRef.current) {
        e.preventDefault();
        e.stopPropagation();
        setOpen({ type: "field", key: el.dataset.edit! });
        return;
      }
      const a = target.closest("a");
      if (a && !(a.getAttribute("href") ?? "").startsWith("#")) e.preventDefault();
    };
    const onSubmit = (e: SubmitEvent) => {
      if (!(e.target as Element).closest("[data-editor-ui]")) e.preventDefault();
    };
    const onOver = (e: PointerEvent) => {
      const t = e.target as Element | null;
      if (t?.closest("[data-editor-ui]")) return;
      hovered.current = t?.closest<HTMLElement>("[data-edit]") ?? null;
    };
    const onLeave = () => (hovered.current = null);
    document.addEventListener("click", onClick, true);
    document.addEventListener("submit", onSubmit, true);
    document.addEventListener("pointerover", onOver);
    document.documentElement.addEventListener("pointerleave", onLeave);
    return () => {
      document.removeEventListener("click", onClick, true);
      document.removeEventListener("submit", onSubmit, true);
      document.removeEventListener("pointerover", onOver);
      document.documentElement.removeEventListener("pointerleave", onLeave);
    };
  }, []);

  useEffect(() => {
    pencilsRef.current = pencils;
    document.documentElement.toggleAttribute("data-editing", pencils);
  }, [pencils]);

  const section = open?.type === "section" ? data.sections.find((s) => s.id === open.id) : undefined;
  const sectionOf = (key: string) => data.sections.find((s) => s.fields.includes(key));
  const dialogFields = open?.type === "field" ? [data.fields[open.key]].filter(Boolean) : section ? section.fields.map((k) => data.fields[k]) : [];

  return (
    <div data-editor-ui dir={dirOf(ui)} lang={ui}>
      {/* Pencils */}
      <div className={cn("pointer-events-none fixed inset-0 z-[2147483000]", !pencils && "hidden")} aria-hidden={!pencils}>
        <div ref={outline} className="editor-outline" />
        {items.map((it, i) => {
          if (it.kind === "section") {
            const s = data.sections.find((x) => x.id === it.key);
            if (!s) return null;
            return (
              <button
                key={`s-${it.key}-${i}`}
                ref={(b) => {
                  btns.current[i] = b;
                }}
                type="button"
                onClick={() => setOpen({ type: "section", id: s.id })}
                className={cn("editor-chip", sectionHasDraft[s.id] && "editor-chip--draft")}
              >
                <Layers className="size-3.5 shrink-0" aria-hidden />
                <span className="opacity-70">{L.section}</span>
                <span>{s.label}</span>
                {s.hidden && (
                  <span className="editor-chip__hidden">
                    <EyeOff className="size-3" aria-hidden />
                    {s.visDraft ? L.willHide : L.hiddenBadge}
                  </span>
                )}
              </button>
            );
          }
          const f = data.fields[it.key];
          if (!f) return null;
          const Icon = f.kind === "image" ? ImageUp : PenLine;
          return (
            <button
              key={`f-${it.key}-${i}`}
              ref={(b) => {
                btns.current[i] = b;
              }}
              type="button"
              aria-label={f.label}
              title={f.label}
              onPointerEnter={() => (hovered.current = it.el)}
              onPointerLeave={() => (hovered.current = null)}
              onClick={() => setOpen({ type: "field", key: it.key })}
              className={cn("editor-pencil", f.draft && "editor-pencil--draft")}
            >
              <Icon className="size-3.5" strokeWidth={2} />
            </button>
          );
        })}
      </div>

      {open && dialogFields.length > 0 && (
        <EditDialog
          key={open.type === "field" ? open.key : open.id}
          fields={dialogFields}
          section={section}
          crumb={open.type === "field" ? sectionOf(open.key)?.label : undefined}
          labels={L}
          ui={ui}
          settingsHref={settingsHref}
          onClose={() => setOpen(null)}
          onDone={() => {
            setOpen(null);
            router.refresh();
          }}
        />
      )}
    </div>
  );
}

/* ───────────────────────── pop-up ───────────────────────── */

type Values = Record<string, L2>;
/** What the admin sees in a field: the pending draft, else the live text, else the original. */
const effective = (f: EditorField): L2 => ({
  ar: (f.draft ? f.draft.ar : f.cur.ar) || f.def.ar,
  en: (f.draft ? f.draft.en : f.cur.en) || f.def.en,
});

function EditDialog({
  fields,
  section,
  crumb,
  labels: L,
  ui,
  settingsHref,
  onClose,
  onDone,
}: {
  fields: EditorField[];
  section?: EditorSection;
  crumb?: string;
  labels: Labels;
  ui: Locale;
  settingsHref: string;
  onClose: () => void;
  onDone: () => void;
}) {
  const initial = useMemo(() => Object.fromEntries(fields.map((f) => [f.key, effective(f)])) as Values, [fields]);
  const [values, setValues] = useState<Values>(initial);
  const [visible, setVisible] = useState(section ? !section.hidden : true);
  const [saving, start] = useTransition();
  const first = useRef<HTMLDivElement>(null);
  const single = !section;

  useEffect(() => {
    first.current?.querySelector<HTMLElement>("input, textarea")?.focus();
    const esc = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", esc);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", esc);
      document.body.style.overflow = prev;
    };
  }, [onClose]);

  const set = (key: string, lang: "ar" | "en" | "both", v: string) =>
    setValues((s) => ({ ...s, [key]: lang === "both" ? { ar: v, en: v } : { ...s[key], [lang]: v } }));

  const save = () =>
    start(async () => {
      const entries: { key: string; ar: string; en: string }[] = [];
      for (const f of fields) {
        const v = values[f.key];
        const was = initial[f.key];
        if (v.ar === was.ar && v.en === was.en) continue;
        const shared = f.kind === "image" || f.kind === "value";
        const norm = (x: string, def: string) => (x.trim() === def.trim() ? "" : x);
        entries.push(shared ? { key: f.key, ar: norm(v.en, f.def.en), en: norm(v.en, f.def.en) } : { key: f.key, ar: norm(v.ar, f.def.ar), en: norm(v.en, f.def.en) });
      }
      if (section?.visKey && visible === section.hidden) entries.push({ key: section.visKey, ar: visible ? "on" : "off", en: visible ? "on" : "off" });
      if (!entries.length) return onClose();
      const res = await saveSiteDrafts(entries);
      if (!res.ok) return void toast(L.error, { tone: "error" });
      toast(L.saved, { tone: "success" });
      onDone();
    });

  const discardOne = (key: string) =>
    start(async () => {
      const res = await discardSiteDrafts([key]);
      if (!res.ok) return void toast(L.error, { tone: "error" });
      onDone();
    });

  const title = single ? fields[0].label : section!.label;

  return (
    <div className="fixed inset-0 z-[2147483001] flex items-end justify-center sm:items-center sm:p-6" role="dialog" aria-modal aria-label={title}>
      <button type="button" className="animate-fade absolute inset-0 bg-carbon/70 backdrop-blur-[2px]" onClick={onClose} aria-label={L.cancel} />
      <div className="animate-sheet-up relative flex max-h-[92dvh] w-full max-w-2xl flex-col overflow-hidden rounded-t-md border border-line bg-surface-raised shadow-lift sm:rounded-md">
        {/* Head */}
        <div className="flex items-start gap-3 border-b border-line px-5 py-4">
          <span className="grid size-10 shrink-0 place-items-center rounded-sm border border-line-strong" aria-hidden>
            {single ? fields[0].kind === "image" ? <ImageUp className="size-[18px]" /> : <PenLine className="size-[18px]" /> : <Layers className="size-[18px]" />}
          </span>
          <div className="min-w-0 flex-1">
            <p className="mono-label text-ink-muted">{single ? crumb : `${L.section} · ${fmt(L.fieldsCount, { n: formatNumber(fields.length, ui) })}`}</p>
            <h2 className="mt-0.5 text-[19px] font-bold leading-snug">{title}</h2>
          </div>
          <button type="button" onClick={onClose} className="grid size-10 shrink-0 place-items-center rounded-sm text-ink-muted hover:text-ink" aria-label={L.cancel}>
            <X className="size-5" />
          </button>
        </div>

        {/* Body */}
        <div ref={first} className="flex-1 overflow-y-auto overscroll-contain">
          {section?.visKey && (
            <div className="flex items-center gap-4 border-b border-line bg-surface-sunken/40 px-5 py-4">
              <div className="min-w-0 flex-1">
                <p className="text-[16px] font-semibold">{L.sectionVisible}</p>
                <p className="text-[14px] text-ink-muted">{L.sectionVisibleSub}</p>
              </div>
              <Switch on={visible} onToggle={() => setVisible((v) => !v)} label={L.sectionVisible} onText={L.stateShown} offText={L.stateHidden} />
            </div>
          )}
          {section?.manage && (
            <a href={settingsHref + (section.manage === "plans" ? "#plans" : "#stories")} target="_top" className="flex items-center gap-3 border-b border-line px-5 py-3 text-[14px] text-ink-muted hover:text-ink">
              <Settings className="size-4 shrink-0" />
              <span className="flex-1">{L.manage[section.manage]}</span>
              <span className="font-semibold text-ink underline underline-offset-4">{L.openSettings}</span>
            </a>
          )}
          <ul className="divide-y divide-line">
            {fields.map((f) => (
              <FieldEditor
                key={f.key}
                field={f}
                value={values[f.key]}
                onChange={(lang, v) => set(f.key, lang, v)}
                onDiscard={() => discardOne(f.key)}
                showLabel={!single}
                labels={L}
                busy={saving}
              />
            ))}
          </ul>
        </div>

        {/* Foot */}
        <div className="pb-safe flex items-center justify-end gap-2 border-t border-line bg-surface px-5 py-3">
          <button type="button" onClick={onClose} className={buttonClass("ghost", "sm", "text-ink-muted")}>
            {L.cancel}
          </button>
          <button type="button" onClick={save} disabled={saving} className={buttonClass("primary", "sm", "min-w-28")}>
            {saving ? <Loader className="size-4 animate-spin" /> : null}
            {L.save}
          </button>
        </div>
      </div>
    </div>
  );
}

function FieldEditor({
  field: f,
  value,
  onChange,
  onDiscard,
  showLabel,
  labels: L,
  busy,
}: {
  field: EditorField;
  value: L2;
  onChange: (lang: "ar" | "en" | "both", v: string) => void;
  onDiscard: () => void;
  showLabel: boolean;
  labels: Labels;
  busy: boolean;
}) {
  const isDefault = f.kind === "image" || f.kind === "value" ? value.en === f.def.en : value.ar === f.def.ar && value.en === f.def.en;
  const restore = () => (f.kind === "image" || f.kind === "value" ? onChange("both", f.def.en) : (onChange("ar", f.def.ar), onChange("en", f.def.en)));

  return (
    <li className="px-5 py-4">
      <div className="mb-3 flex flex-wrap items-center gap-x-3 gap-y-1">
        {showLabel && <p className="text-[15px] font-semibold">{f.label}</p>}
        {f.draft && <span className="rounded-sm bg-warn-soft px-1.5 py-0.5 font-mono text-[11px] text-warn">{L.draft}</span>}
        <span className="flex-1" />
        {f.draft && (
          <button type="button" onClick={onDiscard} disabled={busy} className="inline-flex min-h-8 items-center gap-1.5 text-[13px] text-ink-muted hover:text-danger">
            <Undo2 className="size-3.5" />
            {L.discardThis}
          </button>
        )}
        {!isDefault && (f.def.ar || f.def.en) && (
          <button type="button" onClick={restore} className="inline-flex min-h-8 items-center gap-1.5 text-[13px] text-ink-muted hover:text-ink">
            <RotateCcw className="size-3.5" />
            {L.restore}
          </button>
        )}
      </div>

      {f.kind === "image" ? (
        <ImageField value={value.en} onChange={(v) => onChange("both", v)} labels={L} />
      ) : f.kind === "value" ? (
        <>
          <input value={value.en} onChange={(e) => onChange("both", e.target.value)} dir="ltr" className="input text-start font-mono" />
          <p className="mt-1.5 text-[13px] text-ink-muted">{L.sameForBoth}</p>
        </>
      ) : (
        <div className={cn("grid gap-3", f.kind === "line" && "sm:grid-cols-2")}>
          {(["ar", "en"] as const).map((lang) => (
            <label key={lang} className="block">
              <span className="mb-1.5 flex items-center justify-between gap-2">
                <span className={cn("text-[13px] font-medium text-ink-muted", lang === "ar" ? "font-arabic" : "font-mono text-[12px]")}>{lang === "ar" ? L.arabic : L.english}</span>
                {f.kind === "list" && <span className="text-[12px] text-ink-muted">{L.listHint}</span>}
              </span>
              {f.kind === "line" ? (
                <input value={value[lang]} onChange={(e) => onChange(lang, e.target.value)} dir={lang === "ar" ? "rtl" : "ltr"} lang={lang} className="input text-start" />
              ) : (
                <textarea
                  value={value[lang]}
                  onChange={(e) => onChange(lang, e.target.value)}
                  dir={lang === "ar" ? "rtl" : "ltr"}
                  lang={lang}
                  rows={f.kind === "list" ? Math.min(8, Math.max(3, value[lang].split("\n").length + 1)) : 3}
                  className="input text-start"
                />
              )}
            </label>
          ))}
        </div>
      )}
    </li>
  );
}

const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp", "image/avif"];

function ImageField({ value, onChange, labels: L }: { value: string; onChange: (v: string) => void; labels: Labels }) {
  const [uploading, setUploading] = useState(false);
  const input = useRef<HTMLInputElement>(null);

  const upload = async (file: File | undefined) => {
    if (!file) return;
    if (!IMAGE_TYPES.includes(file.type) || file.size > 10 * 1024 * 1024) return void toast(L.uploadError, { tone: "error" });
    setUploading(true);
    try {
      const ext = file.name.split(".").pop()?.toLowerCase() || file.type.split("/")[1];
      const tk = await createSiteImageUpload(ext);
      if (!tk.ok) throw new Error(tk.error);
      const { error } = await createSupabaseBrowser().storage.from(MEDIA_BUCKET).uploadToSignedUrl(tk.path, tk.token, file, { contentType: file.type });
      if (error) throw error;
      onChange(tk.url);
    } catch {
      toast(L.uploadError, { tone: "error" });
    } finally {
      setUploading(false);
      if (input.current) input.current.value = "";
    }
  };

  return (
    <div className="grid gap-3 sm:grid-cols-[200px_minmax(0,1fr)] sm:items-start">
      <div className="relative aspect-[4/3] overflow-hidden rounded-sm border border-line bg-surface-sunken">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {value && <img src={value} alt="" className="size-full object-cover" />}
        {uploading && (
          <div className="absolute inset-0 grid place-items-center bg-carbon/60">
            <Loader className="size-6 animate-spin" />
          </div>
        )}
      </div>
      <div className="grid gap-3">
        <input ref={input} type="file" accept={IMAGE_TYPES.join(",")} className="sr-only" onChange={(e) => upload(e.target.files?.[0])} tabIndex={-1} />
        <button type="button" disabled={uploading} onClick={() => input.current?.click()} className={buttonClass("secondary", "sm", "justify-self-start")}>
          <ImageUp className="size-[18px]" />
          {uploading ? L.uploading : value ? L.replace : L.upload}
        </button>
        <label className="block">
          <span className="mb-1.5 block text-[13px] text-ink-muted">{L.imageUrl}</span>
          <input value={value} onChange={(e) => onChange(e.target.value)} dir="ltr" placeholder="https://" className="input text-start font-mono text-[13px]" />
        </label>
      </div>
    </div>
  );
}
