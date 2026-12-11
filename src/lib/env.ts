export const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
export const supabaseKey =
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ??
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ??
  "";

/** True once Supabase project keys are provided (.env / Vercel env). */
export const isSupabaseConfigured = Boolean(supabaseUrl && supabaseKey);
/** True once the Postgres connection string is provided. */
export const isDbConfigured = Boolean(process.env.DATABASE_URL);

/**
 * Session cookie flags. httpOnly: page scripts can't read the login token (an XSS can't steal it);
 * the browser never needs the session itself, sign-in and sign-out run on the server.
 * secure: sent over HTTPS only (localhost dev runs on http). sameSite lax: not sent on cross-site posts (CSRF).
 */
export const SESSION_COOKIE_OPTIONS = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax" as const,
  path: "/",
};

export const STORAGE_BUCKET = "rafal-uploads";
/** Public photos for the site (hero, coach, gallery), uploaded from the live editor. */
export const MEDIA_BUCKET = "site-media";
export const AUTH_EMAIL_DOMAIN = "members.rafalgym.app";
