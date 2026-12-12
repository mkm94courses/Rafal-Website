"use client";

import { useEffect } from "react";
import { toLatinDigits } from "@/lib/digits";

const NON_LATIN = /[٠-٩۰-۹٫٬]/;
// Passwords are left as typed: changing them would lock out a password that was set with Arabic digits
const SKIP = new Set(["password", "checkbox", "radio", "file", "range", "color", "hidden"]);

const valueSetter = (el: HTMLInputElement | HTMLTextAreaElement) =>
  Object.getOwnPropertyDescriptor(el instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype, "value")!.set!;

function field(t: EventTarget | null) {
  if (t instanceof HTMLTextAreaElement) return t;
  if (t instanceof HTMLInputElement && !SKIP.has(t.type)) return t;
  return null;
}

/**
 * Every number in the system is written in English digits: an Arabic keyboard's ٠-٩ (and ٫ ٬)
 * turn into 0-9 the moment they are typed or pasted, in every field on every page.
 */
export function LatinDigits() {
  useEffect(() => {
    // Typing / pasting: put the English digits in place of the Arabic ones (the field keeps its undo history)
    const onBeforeInput = (e: InputEvent) => {
      const el = field(e.target);
      if (!el || e.isComposing) return;
      const text = e.data ?? e.dataTransfer?.getData("text/plain") ?? null;
      if (!text || !NON_LATIN.test(text)) return;
      e.preventDefault();
      if (!document.execCommand("insertText", false, toLatinDigits(text))) fix(el);
    };
    // Anything that slipped past (keyboard composition, autofill, a number field the browser blanked): fix the value
    const onInput = (e: Event) => {
      const el = field(e.target);
      if (el && NON_LATIN.test(el.value)) fix(el);
    };
    document.addEventListener("beforeinput", onBeforeInput, true);
    document.addEventListener("input", onInput, true);
    document.addEventListener("compositionend", onInput, true);
    return () => {
      document.removeEventListener("beforeinput", onBeforeInput, true);
      document.removeEventListener("input", onInput, true);
      document.removeEventListener("compositionend", onInput, true);
    };
  }, []);
  return null;
}

function fix(el: HTMLInputElement | HTMLTextAreaElement) {
  const before = el.value;
  const next = toLatinDigits(before);
  let start: number | null = null;
  let end: number | null = null;
  try {
    start = el.selectionStart;
    end = el.selectionEnd;
  } catch {} // number fields have no caret position
  // The prototype setter, not el.value =, so React still sees the change and updates its state
  valueSetter(el).call(el, next);
  // ٬ (thousands mark) is dropped: move the caret back by the marks that were before it
  const at = (n: number) => n - (before.slice(0, n).match(/٬/g)?.length ?? 0);
  if (start != null && end != null) {
    try {
      el.setSelectionRange(at(start), at(end));
    } catch {}
  }
  el.dispatchEvent(new Event("input", { bubbles: true }));
}
