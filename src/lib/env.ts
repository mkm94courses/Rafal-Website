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

/**
 * "Remember me" (login form). "0" = the trainee unticked it: the login cookies are then browser-session
 * cookies (no expiry date), so closing the browser signs them out. Missing or "1" = stay signed in.
 */
export const KEEP_COOKIE = "keep";

type CookieOpts = { maxAge?: number; expires?: Date | string | number } & Record<string, unknown>;
/** Login cookie options for this visitor: without "remember me" the expiry is dropped (deletions, maxAge 0, are kept). */
export function sessionCookie<T extends CookieOpts | undefined>(options: T, keep: boolean): T {
  if (keep || !options) return options;
  if (options.maxAge === 0) return options;
  const { maxAge: _m, expires: _e, ...rest } = options;
  void _m;
  void _e;
  return rest as T;
}

export const STORAGE_BUCKET = "rafal-uploads";
/** Public photos for the site (hero, coach, gallery), uploaded from the live editor. */
export const MEDIA_BUCKET = "site-media";
export const AUTH_EMAIL_DOMAIN = "members.rafalgym.app";
