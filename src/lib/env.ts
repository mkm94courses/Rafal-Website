export const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
export const supabaseKey =
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ??
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ??
  "";

/** True once Supabase project keys are provided (.env / Vercel env). */
export const isSupabaseConfigured = Boolean(supabaseUrl && supabaseKey);
/** True once the Postgres connection string is provided. */
export const isDbConfigured = Boolean(process.env.DATABASE_URL);

export const STORAGE_BUCKET = "rafal-uploads";
export const AUTH_EMAIL_DOMAIN = "members.rafalgym.app";
