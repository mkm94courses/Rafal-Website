export const locales = ["ar", "en"] as const;
export type Locale = (typeof locales)[number];
export const defaultLocale: Locale = "ar";

export const isLocale = (v: string): v is Locale => (locales as readonly string[]).includes(v);
export const dirOf = (l: Locale) => (l === "ar" ? "rtl" : "ltr");

/** Replace {name} placeholders. */
export function fmt(s: string, vars: Record<string, string | number>) {
  return s.replace(/\{(\w+)\}/g, (_, k) => String(vars[k] ?? ""));
}

/** Counted noun in the page language: Arabic has one / two / few (3-10) / other forms ("{n}" is the number). */
export type PluralForms = { one: string; two: string; few: string; other: string };
export function plural(n: number, forms: PluralForms, locale: Locale) {
  const cat = new Intl.PluralRules(locale === "ar" ? "ar" : "en").select(n);
  const s = cat === "one" || cat === "two" || cat === "few" ? forms[cat] : forms.other;
  return fmt(s, { n });
}

const AR_ORDINALS = ["الأول", "الثاني", "الثالث", "الرابع", "الخامس", "السادس", "السابع", "الثامن", "التاسع", "العاشر"];

/** History month name: "الشهر الأول" … / "Month 1" … */
export function monthName(n: number, locale: Locale) {
  if (locale === "en") return `Month ${n}`;
  const extra = ["الحادي عشر", "الثاني عشر"];
  const word = AR_ORDINALS[n - 1] ?? extra[n - 11];
  return word ? `الشهر ${word}` : `الشهر ${n}`;
}

/** Training day name: "اليوم الأول" … / "Day 1" … */
export function dayName(n: number, locale: Locale) {
  if (locale === "en") return `Day ${n}`;
  return AR_ORDINALS[n - 1] ? `اليوم ${AR_ORDINALS[n - 1]}` : `اليوم ${n}`;
}

/** A name stored in Arabic with an optional English version: English pages use the English one when it exists. */
export function localName(ar: string, en: string | null | undefined, locale: Locale) {
  return locale === "en" && en?.trim() ? en.trim() : ar;
}

export function formatNumber(n: number, locale: Locale) {
  return new Intl.NumberFormat(locale === "ar" ? "ar-IQ-u-nu-latn" : "en-US").format(n);
}

export function formatIQD(n: number, locale: Locale) {
  return `${formatNumber(n, locale)} ${locale === "ar" ? "د.ع" : "IQD"}`;
}

export function formatDate(d: Date | string, locale: Locale, opts?: Intl.DateTimeFormatOptions) {
  return new Intl.DateTimeFormat(locale === "ar" ? "ar-IQ-u-nu-latn" : "en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "Asia/Baghdad",
    ...opts,
  }).format(new Date(d));
}
