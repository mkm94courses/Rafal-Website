"use server";

import { randomUUID } from "node:crypto";
import { refresh, revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/lib/db";
import { assertTrainee, isPreview } from "@/lib/auth";
import { toNumberString } from "@/lib/digits";
import { baghdadDay, baghdadKey, workoutDateBounds } from "@/lib/data/trainee";
import { STORAGE_BUCKET } from "@/lib/env";
import { createSupabaseAdmin } from "@/lib/supabase/admin";
import { rateLimit } from "@/lib/security";
import { AVATAR_PATH, INTAKE_PATH } from "@/lib/validation/intake";

type R = { ok: boolean; error?: "preview" | "invalid" | "weight" | "readonly" | "server" | "future" };

async function activeTrainee() {
  const profile = await assertTrainee();
  const sub = await db.subscription.findFirst({ where: { profileId: profile.id }, orderBy: { createdAt: "desc" } });
  const expired = sub?.status === "EXPIRED" || (!!sub?.endDate && sub.endDate < new Date());
  // writes need an active subscription: expired is read-only, and pending / paused cannot use the app at all
  const readOnly = expired || sub?.status !== "ACTIVE";
  return { profile, sub, expired, readOnly };
}

/**
 * Saves one set as the trainee types (no button), on the date they trained (today unless they picked
 * an earlier day). A set has one record per day: typing again edits it, clearing the reps removes it.
 */
export async function saveSet(input: { courseExerciseId: string; setIndex: number; reps: number | null; weightKg: number; date?: string }): Promise<R> {
  if (isPreview) return { ok: false, error: "preview" };
  const d = z
    .object({
      courseExerciseId: z.string(),
      setIndex: z.number().int().min(0).max(20),
      reps: z.number().int().min(0).max(200).nullable(),
      weightKg: z.number().min(0).max(500),
      date: z
        .string()
        .regex(/^\d{4}-\d{2}-\d{2}$/)
        .optional(),
    })
    .safeParse(input);
  if (!d.success) return { ok: false, error: "invalid" };
  const { profile, sub, readOnly } = await activeTrainee();
  if (readOnly) return { ok: false, error: "readonly" };
  const item = await db.courseExercise.findUnique({ where: { id: d.data.courseExerciseId }, select: { day: { select: { courseId: true } } } });
  if (!item || item.day.courseId !== profile.courseId) return { ok: false, error: "invalid" };

  // the training date: today, or an earlier day within the allowed window
  const today = baghdadKey();
  const date = d.data.date ?? today;
  const { min, max } = workoutDateBounds(sub?.startDate);
  if (date < min || date > max) return { ok: false, error: "invalid" };
  const { start, end } = baghdadDay(date);
  // a past day is stamped at noon Baghdad (09:00 UTC); today keeps the real time
  const loggedAt = date === today ? new Date() : new Date(start.getTime() + 12 * 3_600_000);
  // only the open workout: sets of a day the trainee already finished stay in the history untouched
  const where = { profileId: profile.id, courseExerciseId: d.data.courseExerciseId, setIndex: d.data.setIndex, loggedAt: { gte: start, lt: end }, finishedAt: null };
  const { reps, weightKg } = d.data;
  await db.$transaction(async (tx) => {
    const today = await tx.workoutLog.findMany({ where, select: { id: true }, orderBy: { loggedAt: "desc" } });
    if (reps === null) {
      if (today.length) await tx.workoutLog.deleteMany({ where: { id: { in: today.map((x) => x.id) } } });
      return;
    }
    const [keep, ...extra] = today;
    if (keep) await tx.workoutLog.update({ where: { id: keep.id }, data: { reps, weightKg } });
    else await tx.workoutLog.create({ data: { profileId: profile.id, courseExerciseId: d.data.courseExerciseId, setIndex: d.data.setIndex, reps, weightKg, loggedAt } });
    // older duplicates of the same set from before (one tap = one row) are folded into one
    if (extra.length) await tx.workoutLog.deleteMany({ where: { id: { in: extra.map((x) => x.id) } } });
  });
  return { ok: true };
}

/**
 * "Finish this day's workout": closes the sets logged for that course day on that date. They stay in
 * the history (calendar, coach view); the training page then shows the day empty for the next session.
 */
export async function finishWorkoutDay(input: { dayId: string; date?: string }): Promise<R> {
  if (isPreview) return { ok: false, error: "preview" };
  const d = z
    .object({
      dayId: z.string().min(1).max(64),
      date: z
        .string()
        .regex(/^\d{4}-\d{2}-\d{2}$/)
        .optional(),
    })
    .safeParse(input);
  if (!d.success) return { ok: false, error: "invalid" };
  const { profile, sub, readOnly } = await activeTrainee();
  if (readOnly) return { ok: false, error: "readonly" };
  const day = await db.courseDay.findUnique({ where: { id: d.data.dayId }, select: { courseId: true } });
  if (!day || day.courseId !== profile.courseId) return { ok: false, error: "invalid" };

  const date = d.data.date ?? baghdadKey();
  const { min, max } = workoutDateBounds(sub?.startDate);
  if (date < min || date > max) return { ok: false, error: "invalid" };
  const { start, end } = baghdadDay(date);
  const now = new Date();
  // nothing typed is fine too: the day still ends, counts as trained, and the page starts over
  await db.$transaction([
    db.workoutLog.updateMany({
      where: { profileId: profile.id, courseExercise: { dayId: d.data.dayId }, loggedAt: { gte: start, lt: end }, finishedAt: null },
      data: { finishedAt: now },
    }),
    // stamped like a set: the real time today, noon Baghdad for an earlier day
    db.workoutFinish.create({
      data: { profileId: profile.id, dayId: d.data.dayId, at: date === baghdadKey() ? now : new Date(start.getTime() + 12 * 3_600_000) },
    }),
  ]);
  // the calendar and history on the other trainee pages count this workout
  revalidatePath("/[locale]/app", "layout");
  refresh();
  return { ok: true };
}

export async function addWeight(_: R | undefined, formData: FormData): Promise<R> {
  if (isPreview) return { ok: false, error: "preview" };
  const d = z
    .object({ weightKg: z.coerce.number().min(25).max(300), date: z.coerce.date() })
    // Arabic keyboards type ٧٥ or ٧٥٫٥: convert to English digits before reading the number
    .safeParse({ weightKg: toNumberString(String(formData.get("weightKg") ?? "")) || undefined, date: formData.get("date") || new Date() });
  if (!d.success) return { ok: false, error: d.error.issues.some((i) => i.path[0] === "weightKg") ? "weight" : "invalid" };
  // a reading can't be dated after today (Baghdad)
  if (d.data.date.toISOString().slice(0, 10) > baghdadKey()) return { ok: false, error: "future" };
  const { profile, readOnly } = await activeTrainee();
  if (readOnly) return { ok: false, error: "readonly" };
  await db.weightEntry.create({ data: { profileId: profile.id, weightKg: d.data.weightKg, date: d.data.date } });
  // the weight shows on several trainee pages (home, progress, account): drop their cached copies too
  revalidatePath("/[locale]/app", "layout");
  refresh();
  return { ok: true };
}

export async function submitChallenge(challengeId: string): Promise<R> {
  if (isPreview) return { ok: false, error: "preview" };
  const { profile, readOnly } = await activeTrainee();
  if (readOnly) return { ok: false, error: "readonly" };
  const ch = await db.challenge.findUnique({ where: { id: challengeId } });
  if (!ch?.isActive) return { ok: false, error: "invalid" };
  await db.challengeSubmission.upsert({
    where: { challengeId_profileId: { challengeId, profileId: profile.id } },
    create: { challengeId, profileId: profile.id },
    update: {},
  });
  refresh();
  return { ok: true };
}

export async function requestRenewal(): Promise<R> {
  if (isPreview) return { ok: false, error: "preview" };
  const { profile, sub } = await activeTrainee();
  if (!sub) return { ok: false, error: "invalid" };
  const open = await db.renewalRequest.findFirst({ where: { profileId: profile.id, status: "OPEN" } });
  if (!open) await db.renewalRequest.create({ data: { profileId: profile.id, planId: sub.planId } });
  refresh();
  return { ok: true };
}

// ───────────── Profile photo ─────────────
// The trainee may set or change their photo whatever the subscription status (it is not training data).

/** A signed target under the trainee's own folder; the browser uploads the cropped JPEG straight to it. */
export async function createAvatarUpload(): Promise<{ ok: true; path: string; token: string } | { ok: false; error: "preview" | "rate" | "server" }> {
  if (isPreview) return { ok: false, error: "preview" };
  const profile = await assertTrainee();
  if (!(await rateLimit(`avatar:${profile.id}`, 12, 60 * 60))) return { ok: false, error: "rate" };
  const path = `avatars/${profile.id}/${randomUUID()}.jpg`;
  const { data, error } = await createSupabaseAdmin().storage.from(STORAGE_BUCKET).createSignedUploadUrl(path);
  if (error || !data) return { ok: false, error: "server" };
  return { ok: true, path, token: data.token };
}

/** Removes a replaced photo from storage: only the trainee's own avatar folder or their sign-up upload. */
async function dropOldAvatar(old: string | null, profileId: string) {
  if (!old) return;
  const own = (AVATAR_PATH.test(old) && old.startsWith(`avatars/${profileId}/`)) || INTAKE_PATH.test(old);
  if (own) await createSupabaseAdmin().storage.from(STORAGE_BUCKET).remove([old]).catch(() => {});
}

export async function saveAvatar(path: string): Promise<R> {
  if (isPreview) return { ok: false, error: "preview" };
  const profile = await assertTrainee();
  // only a path this trainee was handed by createAvatarUpload
  if (typeof path !== "string" || !AVATAR_PATH.test(path) || !path.startsWith(`avatars/${profile.id}/`)) return { ok: false, error: "invalid" };
  await db.profile.update({ where: { id: profile.id }, data: { avatarUrl: path } });
  if (profile.avatarUrl !== path) await dropOldAvatar(profile.avatarUrl, profile.id);
  refresh();
  return { ok: true };
}

export async function removeAvatar(): Promise<R> {
  if (isPreview) return { ok: false, error: "preview" };
  const profile = await assertTrainee();
  await db.profile.update({ where: { id: profile.id }, data: { avatarUrl: null } });
  await dropOldAvatar(profile.avatarUrl, profile.id);
  refresh();
  return { ok: true };
}
