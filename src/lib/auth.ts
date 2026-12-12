import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { io } from "next/cache";
import { db } from "@/lib/db";
import { AUTH_EMAIL_DOMAIN, isDbConfigured, isSupabaseConfigured } from "@/lib/env";
import { createSupabaseServer } from "@/lib/supabase/server";
import { toLatinDigits } from "@/lib/digits";
import type { Locale } from "@/i18n/config";

/** True while Supabase / database are not connected: screens render empty for design review. */
export const isPreview = !isSupabaseConfigured || !isDbConfigured;

/** Cached per request: the layout, header and page share one session check. */
export const getAuthUserId = cache(async (): Promise<string | null> => {
  if (isPreview) return null;
  // The session check reads the clock (token expiry): keep it out of the prerender
  await io();
  const supabase = await createSupabaseServer();
  const { data } = await supabase.auth.getClaims();
  return (data?.claims?.sub as string | undefined) ?? null;
});

/** Cached per request: one profile query however many components ask for it. */
export const getCurrentProfile = cache(async () => {
  const id = await getAuthUserId();
  if (!id) return null;
  return db.profile.findUnique({ where: { id } });
});

/** Trainee area guard. Returns null in preview mode. */
export async function requireTrainee(locale: Locale) {
  if (isPreview) return null;
  const profile = await getCurrentProfile();
  if (!profile) redirect(`/${locale}/login`);
  if (profile.role !== "TRAINEE") redirect(`/${locale}/admin`);
  return profile;
}

/** Admin / supervisor guard. Returns null in preview mode. */
export async function requireStaff(locale: Locale) {
  if (isPreview) return null;
  const profile = await getCurrentProfile();
  if (!profile) redirect(`/${locale}/login`);
  if (profile.role === "TRAINEE") redirect(`/${locale}/app`);
  return profile;
}

/** For server actions: throws instead of redirecting. */
export async function assertStaff() {
  const profile = await getCurrentProfile();
  if (!profile || profile.role === "TRAINEE") throw new Error("Unauthorized");
  return profile;
}
export async function assertTrainee() {
  const profile = await getCurrentProfile();
  if (!profile) throw new Error("Unauthorized");
  return profile;
}

/** Trainee usernames: latin letters, digits, dot, dash, underscore (3–32). */
export const USERNAME_RE = /^[a-z0-9._-]{3,32}$/;

export function normalizeUsername(u: string) {
  return toLatinDigits(u).trim().toLowerCase();
}

/**
 * Login identifier → Supabase auth email.
 * Staff sign in with their real email; trainees with a username the admin created for them.
 */
export function usernameToEmail(username: string) {
  const u = normalizeUsername(username);
  return u.includes("@") ? u : `${u}@${AUTH_EMAIL_DOMAIN}`;
}
export function normalizePhone(phone: string) {
  return toLatinDigits(phone).replace(/\D/g, "").replace(/^964/, "0");
}
