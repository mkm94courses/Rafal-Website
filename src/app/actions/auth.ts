"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { getAuthUserId, isPreview, normalizeUsername, usernameToEmail } from "@/lib/auth";
import { clientIp, isLimited, logSecurity, rateLimit, resetLimit } from "@/lib/security";
import { createSupabaseServer } from "@/lib/supabase/server";
import { isLocale } from "@/i18n/config";
import { KEEP_COOKIE, SESSION_COOKIE_OPTIONS } from "@/lib/env";

export type LoginState = { error?: "invalid" | "preview" | "rate" } | undefined;

/** Per IP: 20 attempts / 15 min. Per username: 5 wrong passwords lock it for 15 min. */
const LOGIN_WINDOW = 15 * 60;
const MAX_PER_IP = 20;
const MAX_FAILS_PER_USER = 5;

export async function login(_: LoginState, formData: FormData): Promise<LoginState> {
  const locale = String(formData.get("locale") ?? "ar");
  const l = isLocale(locale) ? locale : "ar";
  if (isPreview) return { error: "preview" };

  const username = String(formData.get("username") ?? "").trim();
  const password = String(formData.get("password") ?? "");
  if (username.length < 3 || username.length > 254 || password.length < 6 || password.length > 128) return { error: "invalid" };

  // Brute-force protection. Sign-in runs on the server, so Supabase's own limits only see the
  // server's IP: these limits are the ones that apply to the real visitor.
  const ip = await clientIp();
  const userKey = `login:user:${normalizeUsername(username)}`;
  if (!(await rateLimit(`login:ip:${ip}`, MAX_PER_IP, LOGIN_WINDOW)) || (await isLimited(userKey, MAX_FAILS_PER_USER))) {
    await logSecurity("login_blocked", { ip, target: normalizeUsername(username) });
    return { error: "rate" };
  }

  // "Remember me": ticked keeps the sign-in after the browser closes; unticked ends it with the browser
  const keep = formData.get("keep") === "on";
  const supabase = await createSupabaseServer({ keep });
  const { data, error } = await supabase.auth.signInWithPassword({ email: usernameToEmail(username), password });
  if (error || !data.user) {
    await rateLimit(userKey, MAX_FAILS_PER_USER, LOGIN_WINDOW);
    await logSecurity("login_failed", { ip, target: normalizeUsername(username) });
    return { error: "invalid" };
  }
  await resetLimit(userKey);
  // remembered for later token refreshes (proxy, server actions); same lifetime as the login itself
  (await cookies()).set(KEEP_COOKIE, keep ? "1" : "0", { ...SESSION_COOKIE_OPTIONS, ...(keep ? { maxAge: 60 * 60 * 24 * 400 } : {}) });

  const profile = await db.profile.findUnique({ where: { id: data.user.id }, select: { role: true } });
  // Staff sign-ins are recorded so an unexpected admin login stands out
  if (profile && profile.role !== "TRAINEE") await logSecurity("login_success", { ip, actorId: data.user.id, target: normalizeUsername(username) });
  redirect(profile?.role === "TRAINEE" || !profile ? `/${l}/app` : `/${l}/admin`);
}

export async function logout(formData: FormData) {
  const locale = String(formData.get("locale") ?? "ar");
  if (!isPreview) {
    const supabase = await createSupabaseServer();
    await supabase.auth.signOut();
  }
  redirect(`/${isLocale(locale) ? locale : "ar"}/login`);
}

export async function changePassword(_: { ok?: boolean; error?: string } | undefined, formData: FormData) {
  if (isPreview) return { error: "preview" };
  const password = String(formData.get("password") ?? "");
  if (password.length < 8) return { error: "short" };
  if (password.length > 128) return { error: "server" };
  const userId = await getAuthUserId();
  if (!userId) return { error: "server" };
  if (!(await rateLimit(`password:${userId}`, 5, 60 * 60))) {
    await logSecurity("rate_limited", { actorId: userId, detail: "changePassword" });
    return { error: "server" };
  }
  const supabase = await createSupabaseServer();
  const { error } = await supabase.auth.updateUser({ password });
  if (error) return { error: "server" };
  await logSecurity("password_changed", { actorId: userId });
  return { ok: true };
}
