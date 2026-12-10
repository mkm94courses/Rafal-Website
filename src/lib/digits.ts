/** Convert Arabic-Indic (٠-٩) and Persian (۰-۹) digits to English digits, and the Arabic decimal mark (٫) to ".". */
export function toLatinDigits(s: string) {
  return s
    .replace(/[٠-٩]/g, (c) => String(c.charCodeAt(0) - 0x0660))
    .replace(/[۰-۹]/g, (c) => String(c.charCodeAt(0) - 0x06f0))
    .replace(/٫/g, ".")
    .replace(/٬/g, "");
}

/** For numeric fields: English digits, "," as decimal mark, no spaces. */
export function toNumberString(s: string) {
  return toLatinDigits(s).replace(/,/g, ".").replace(/\s/g, "");
}
