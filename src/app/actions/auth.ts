"use server";

import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { isPreview, usernameToEmail } from "@/lib/auth";
import { createSupabaseServer } from "@/lib/supabase/server";
import { isLocale } from "@/i18n/config";

export type LoginState = { error?: "invalid" | "preview" } | undefined;

export async function login(_: LoginState, formData: FormData): Promise<LoginState> {
  const locale = String(formData.get("locale") ?? "ar");
  const l = isLocale(locale) ? locale : "ar";
  if (isPreview) return { error: "preview" };

  const username = String(formData.get("username") ?? "").trim();
  const password = String(formData.get("password") ?? "");
  if (username.length < 3 || password.length < 6) return { error: "invalid" };

  const supabase = await createSupabaseServer();
  const { data, error } = await supabase.auth.signInWithPassword({ email: usernameToEmail(username), password });
  if (error || !data.user) return { error: "invalid" };

  const profile = await db.profile.findUnique({ where: { id: data.user.id }, select: { role: true } });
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
  const supabase = await createSupabaseServer();
  const { error } = await supabase.auth.updateUser({ password });
  return error ? { error: "server" } : { ok: true };
}
