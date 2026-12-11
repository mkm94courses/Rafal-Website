"use client";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { CircleAlert, CircleCheck, Info, TriangleAlert, X } from "lucide-react";
import { useI18n } from "@/i18n/client";
import type { Dict } from "@/i18n/dictionaries/ar";
import { buttonClass } from "@/components/ui/button";
import { cn } from "@/lib/cn";

/**
 * The site's own pop-up messages, in place of the browser's: toasts at the top (things to notice
 * that don't stop the user: a missing field, "saved") and a modal in the middle (things that need
 * an answer: "leave and lose your data?"). <Notifier /> is mounted once in the root layout; it also
 * swaps every form's native validation bubble for a toast and a red outline on the field.
 */

type Tone = "error" | "success" | "info" | "warn";
type ToastItem = { id: number; tone: Tone; title?: string; message: string; key?: string };
export type ConfirmOptions = {
  title: string;
  message?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  /** danger: red confirm button and icon (deleting, losing data) */
  tone?: "danger" | "default";
};
type ConfirmItem = ConfirmOptions & { id: number; resolve: (ok: boolean) => void };

// ---- store (module level, so toast()/confirmDialog() work from anywhere) ----
let toasts: ToastItem[] = [];
let confirms: ConfirmItem[] = [];
let nextId = 1;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());
const subscribe = (l: () => void) => (listeners.add(l), () => void listeners.delete(l));
const MAX_TOASTS = 3;

/** Shows a toast at the top. A toast with the same `key` (or the same text) replaces the old one instead of stacking. */
export function toast(message: string, opts: { tone?: Tone; title?: string; key?: string } = {}) {
  const item: ToastItem = { id: nextId++, tone: opts.tone ?? "info", title: opts.title, message, key: opts.key };
  const same = (x: ToastItem) => (opts.key ? x.key === opts.key : x.message === message && x.title === opts.title);
  toasts = [...toasts.filter((x) => !same(x)), item].slice(-MAX_TOASTS);
  emit();
  return item.id;
}

export function dismissToast(id: number) {
  toasts = toasts.filter((x) => x.id !== id);
  emit();
}

/** Themed replacement for window.confirm. Resolves true when the user confirms. */
export function confirmDialog(opts: ConfirmOptions): Promise<boolean> {
  return new Promise((resolve) => {
    confirms = [...confirms, { ...opts, id: nextId++, resolve }];
    emit();
  });
}

// ---- native validation → themed ----

const clean = (s?: string | null) => s?.replace(/\*/g, "").replace(/\s+/g, " ").trim() || undefined;

/** The visible name of a form control: its label, the field's .label, or its legend. */
function fieldName(el: HTMLElement): string | undefined {
  if (el.getAttribute("aria-hidden") !== "true") {
    const al = clean(el.getAttribute("aria-label"));
    if (al) return al;
    const by = el.getAttribute("aria-labelledby");
    if (by) return clean(document.getElementById(by)?.textContent);
  }
  if (el.id) {
    const l = document.querySelector(`label[for="${CSS.escape(el.id)}"]`);
    if (l) return clean(l.textContent);
  }
  let node = el.parentElement;
  for (let i = 0; node && i < 5; i++, node = node.parentElement) {
    const lab = node.querySelector(":scope > .label, :scope > legend, :scope > span.label, :scope > label > .label");
    if (lab) return clean(lab.textContent);
    if (node.tagName === "FORM" || node.tagName === "DIALOG") break;
  }
  return undefined;
}

const fmt = (s: string, vars: Record<string, string | number>) => s.replace(/\{(\w+)\}/g, (_, k) => String(vars[k] ?? ""));

function validationText(el: HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement, v: Dict["notify"]["v"]): string {
  const s = el.validity;
  const type = el instanceof HTMLInputElement ? el.type : "";
  const hint = el.dataset.hint;
  if (s.customError) return el.validationMessage;
  if (s.valueMissing) {
    if (type === "checkbox") return v.check;
    if (type === "radio" || el instanceof HTMLSelectElement || el.getAttribute("aria-hidden") === "true") return v.choose;
    if (type === "file") return v.file;
    return v.required;
  }
  if (s.typeMismatch) return type === "email" ? v.email : type === "url" ? v.url : v.invalid;
  if (s.badInput) return type === "number" ? v.number : v.invalid;
  if (s.tooShort) return fmt(v.tooShort, { min: el.getAttribute("minlength") ?? "", n: el.value.length });
  if (s.tooLong) return fmt(v.tooLong, { max: el.getAttribute("maxlength") ?? "" });
  if (s.rangeUnderflow) return fmt(v.min, { min: el.getAttribute("min") ?? "" });
  if (s.rangeOverflow) return fmt(v.max, { max: el.getAttribute("max") ?? "" });
  if (s.stepMismatch) {
    const step = el.getAttribute("step") ?? "1";
    return step === "1" ? v.whole : fmt(v.step, { step });
  }
  if (s.patternMismatch) return hint ?? v.pattern;
  return hint ?? v.invalid;
}

type Control = HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement;

/** Suppresses the browser's bubble; the first invalid field of a submit gets focus, a red outline and a toast. */
function useThemedValidation(t: Dict) {
  const tRef = useRef(t);
  useEffect(() => {
    tRef.current = t;
  }, [t]);

  useEffect(() => {
    // control → the element that shows the red outline (a custom select's button for its hidden proxy)
    const marked = new Map<Control, HTMLElement>();
    let batch: Control[] = [];

    const unmarkValid = () => {
      for (const [ctl, shown] of marked) {
        if (!ctl.isConnected || ctl.validity.valid) {
          shown.removeAttribute("data-invalid");
          ctl.removeAttribute("aria-invalid");
          marked.delete(ctl);
        }
      }
    };

    const report = () => {
      const list = batch;
      batch = [];
      const first = list[0];
      if (!first) return;
      const v = tRef.current.notify.v;
      first.focus({ preventScroll: true });
      // a hidden proxy forwards focus to its visible button; outline whatever ended up focused
      const shown = (document.activeElement as HTMLElement | null) ?? first;
      const target = shown === document.body ? first : shown;
      for (const ctl of list) {
        const el = ctl === first ? target : ctl.getAttribute("aria-hidden") === "true" ? (ctl.parentElement?.querySelector<HTMLElement>("button") ?? ctl) : ctl;
        el.setAttribute("data-invalid", "");
        ctl.setAttribute("aria-invalid", "true");
        marked.set(ctl, el);
      }
      // retrigger the shake even when the field was already marked
      target.removeAttribute("data-shake");
      void target.offsetWidth;
      target.setAttribute("data-shake", "");
      target.scrollIntoView({ block: "center", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
      const name = fieldName(first);
      const msg = validationText(first, v);
      const more = list.length > 1 ? ` ${fmt(v.more, { n: list.length - 1 })}` : "";
      toast(msg + more, { tone: "error", title: name ?? v.title, key: "validation" });
    };

    const onInvalid = (e: Event) => {
      const el = e.target as Control;
      e.preventDefault(); // no browser bubble
      batch.push(el);
      // all invalid events of one submit fire in the same task (with microtasks run between them):
      // report once, after the last
      if (batch.length === 1) setTimeout(report, 0);
    };
    // React updates controlled values after the event, so check on the next tick
    const onEdit = () => marked.size && setTimeout(unmarkValid, 0);
    const onAnim = (e: AnimationEvent) => {
      if (e.animationName === "field-shake") (e.target as HTMLElement).removeAttribute("data-shake");
    };

    document.addEventListener("invalid", onInvalid, true);
    document.addEventListener("input", onEdit, true);
    document.addEventListener("change", onEdit, true);
    document.addEventListener("click", onEdit, true);
    document.addEventListener("animationend", onAnim, true);
    return () => {
      document.removeEventListener("invalid", onInvalid, true);
      document.removeEventListener("input", onEdit, true);
      document.removeEventListener("change", onEdit, true);
      document.removeEventListener("click", onEdit, true);
      document.removeEventListener("animationend", onAnim, true);
    };
  }, []);
}

// ---- UI ----

const TONE = {
  error: { Icon: CircleAlert, box: "bg-danger-soft text-danger", ms: 6000 },
  warn: { Icon: TriangleAlert, box: "bg-warn-soft text-warn", ms: 5000 },
  success: { Icon: CircleCheck, box: "bg-success-soft text-success", ms: 3500 },
  info: { Icon: Info, box: "bg-volt-soft text-accent", ms: 4000 },
} as const;

function Toast({ item, closeLabel }: { item: ToastItem; closeLabel: string }) {
  const [leaving, setLeaving] = useState(false);
  const [paused, setPaused] = useState(false);
  const { Icon, box, ms } = TONE[item.tone];

  useEffect(() => {
    if (paused || leaving) return;
    const id = setTimeout(() => setLeaving(true), ms);
    return () => clearTimeout(id);
  }, [paused, leaving, ms]);

  return (
    <div
      role={item.tone === "error" || item.tone === "warn" ? "alert" : "status"}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onAnimationEnd={(e) => e.animationName === "toast-out" && dismissToast(item.id)}
      data-leaving={leaving ? "" : undefined}
      className="toast pointer-events-auto flex w-full items-start gap-3 rounded-md border border-line bg-surface-raised p-3 text-ink shadow-lift"
    >
      <span className={cn("grid size-9 shrink-0 place-items-center rounded-sm", box)}>
        <Icon className="size-[18px]" strokeWidth={1.8} />
      </span>
      <div className="min-w-0 flex-1 py-0.5">
        {item.title && <p className="text-[15px] leading-snug font-semibold">{item.title}</p>}
        <p className={cn("text-[14px] leading-snug", item.title ? "mt-0.5 text-ink-muted" : "text-ink")}>{item.message}</p>
      </div>
      <button
        type="button"
        onClick={() => setLeaving(true)}
        aria-label={closeLabel}
        className="-m-1 grid size-9 shrink-0 place-items-center rounded-sm text-ink-muted transition-colors duration-150 hover:bg-volt-soft hover:text-ink"
      >
        <X className="size-4" />
      </button>
    </div>
  );
}

function ConfirmModal({ item, t }: { item: ConfirmItem; t: Dict }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [closing, setClosing] = useState(false);
  const danger = item.tone === "danger";
  const Icon = danger ? TriangleAlert : Info;

  useEffect(() => {
    dialog.current?.showModal();
  }, []);

  const close = (ok: boolean) => {
    if (closing) return;
    setClosing(true);
    setTimeout(() => {
      dialog.current?.close();
      confirms = confirms.filter((c) => c !== item);
      emit();
      item.resolve(ok);
    }, 140);
  };

  return (
    <dialog
      ref={dialog}
      aria-labelledby="confirm-title"
      onCancel={(e) => {
        e.preventDefault();
        close(false);
      }}
      onClick={(e) => e.target === dialog.current && close(false)}
      className={cn(
        "confirm m-auto w-[min(92vw,420px)] rounded-md border border-line bg-surface-raised p-0 text-ink shadow-lift",
        closing ? "animate-pop-out" : "animate-dialog-in",
      )}
    >
      <div className="p-5">
        <span className={cn("grid size-11 place-items-center rounded-sm", danger ? "bg-danger-soft text-danger" : "bg-volt-soft text-accent")}>
          <Icon className="size-5" />
        </span>
        <p id="confirm-title" className="mt-4 text-[17px] font-semibold">
          {item.title}
        </p>
        {item.message && <p className="mt-1.5 text-[15px] leading-relaxed text-ink-muted">{item.message}</p>}
      </div>
      <div className="flex gap-3 border-t border-line p-4">
        <button type="button" autoFocus onClick={() => close(false)} className={cn(buttonClass("secondary", "sm"), "flex-1")}>
          {item.cancelLabel ?? t.common.cancel}
        </button>
        <button type="button" onClick={() => close(true)} className={cn(buttonClass(danger ? "danger" : "primary", "sm"), "flex-1")}>
          {item.confirmLabel ?? t.notify.confirm}
        </button>
      </div>
    </dialog>
  );
}

const getToasts = () => toasts;
const getConfirms = () => confirms;
const empty: never[] = [];

export function Notifier() {
  const { t } = useI18n();
  const list = useSyncExternalStore(subscribe, getToasts, () => empty);
  const pending = useSyncExternalStore(subscribe, getConfirms, () => empty);
  const stack = useRef<HTMLDivElement>(null);
  useThemedValidation(t);

  // The stack lives in the top layer, so it shows over open dialogs (an edit dialog's form) too.
  // Re-showing it puts it back above a dialog that opened after it.
  useEffect(() => {
    const el = stack.current;
    if (!el?.showPopover) return;
    if (el.matches(":popover-open")) el.hidePopover();
    if (list.length) el.showPopover();
  }, [list]);

  return (
    <>
      <div ref={stack} popover="manual" aria-live="polite" className="toaster">
        {list.map((item) => (
          <Toast key={item.id} item={item} closeLabel={t.common.close} />
        ))}
      </div>
      {pending[0] && <ConfirmModal key={pending[0].id} item={pending[0]} t={t} />}
    </>
  );
}
