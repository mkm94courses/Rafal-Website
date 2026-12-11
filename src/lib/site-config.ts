/**
 * Site-wide switches the admin controls from Settings (and the live editor).
 * Everything is ON by default: a switch only writes a SiteContent row when it is turned OFF
 * (key `vis:<id>` or `fx:<id>`, value "off"). Turning it back on deletes the row.
 *
 * The live editor's pending changes live in the same table under `draft:<key>` (published = false),
 * so visitors never see them until the admin presses Publish.
 */

export const DRAFT_PREFIX = "draft:";
export const OFF = "off";

/** Public landing page sections / pieces the admin can show or hide. */
export const LANDING_PARTS = ["pillars", "marquee", "coach", "stats", "services", "gallery", "results", "plans", "steps", "offers", "contact", "floatingCta"] as const;
/** Trainee dashboard sections (nav pages) and home-screen widgets. */
export const APP_PARTS = ["train", "diet", "progress", "challenges", "today", "tiles", "calendar"] as const;
/** Visual effects that can be switched off. */
export const EFFECTS = ["loader", "hero", "reveal", "parallax", "marquee", "countup", "smooth", "hover"] as const;

export type LandingPart = (typeof LANDING_PARTS)[number];
export type AppPart = (typeof APP_PARTS)[number];
export type Effect = (typeof EFFECTS)[number];
export type VisId = `landing.${LandingPart}` | `app.${AppPart}`;

/** Trainee nav pages that can be hidden (each maps to /app/<id>). */
export const APP_PAGES = ["train", "diet", "progress", "challenges"] as const satisfies readonly AppPart[];

export const visKey = (id: VisId) => `vis:${id}`;
export const fxKey = (id: Effect) => `fx:${id}`;

type ContentLike = Record<string, { ar: string; en: string } | undefined>;

export const isShown = (content: ContentLike, id: VisId) => content[visKey(id)]?.en !== OFF;
export const fxOn = (content: ContentLike, id: Effect) => content[fxKey(id)]?.en !== OFF;

/** Every flag key the admin may write (anything else is rejected server-side). */
export const FLAG_KEYS = new Set<string>([
  ...LANDING_PARTS.map((p) => visKey(`landing.${p}`)),
  ...APP_PARTS.map((p) => visKey(`app.${p}`)),
  ...EFFECTS.map((e) => fxKey(e)),
]);

/** html data-attributes for effects that are off, e.g. { "data-fx-reveal": "off" }. */
export function fxAttributes(content: ContentLike) {
  const out: Record<string, string> = {};
  for (const e of EFFECTS) if (!fxOn(content, e)) out[`data-fx-${e}`] = OFF;
  return out;
}

/** Client-side check, for effects driven by JS (count-up, smooth scroll). */
export const fxOffInDom = (id: Effect) => typeof document !== "undefined" && document.documentElement.getAttribute(`data-fx-${id}`) === OFF;
