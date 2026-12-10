/**
 * Seasonal effects the admin turns on from Settings → Seasons & occasions.
 * Only one runs at a time: the active one is a single SiteContent row (key "season", value = its id, or "" for none).
 * To add one (Ramadan, Eid al-Adha…): add its id here, its text under `admin.seasons.items` and `landing.greetings`
 * in both dictionaries, its icon in components/admin/season-switches, and its effects in components/site/festive.
 */
export const SEASON_KEY = "season";
/** Key used before seasons were grouped; cleared whenever a season is saved. */
export const LEGACY_CHRISTMAS_KEY = "christmas_mode";

export const SEASONS = ["christmas"] as const;
export type SeasonId = (typeof SEASONS)[number];

export const isSeason = (v: unknown): v is SeasonId => typeof v === "string" && (SEASONS as readonly string[]).includes(v);
