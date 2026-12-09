import "server-only";
import { locale as rootLocale } from "next/root-params";
import { defaultLocale, isLocale, type Locale } from "./config";
import ar from "./dictionaries/ar";
import en from "./dictionaries/en";

const dictionaries = { ar, en } as const;

export function getDictionary(l: Locale) {
  return dictionaries[l];
}

/** Current locale + dictionary for any Server Component. */
export async function getI18n() {
  const raw = await rootLocale();
  const l: Locale = raw && isLocale(raw) ? raw : defaultLocale;
  return { locale: l, t: dictionaries[l] };
}
