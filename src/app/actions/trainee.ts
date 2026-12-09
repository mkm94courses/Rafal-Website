"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { db } from "@/lib/db";
import { assertTrainee, isPreview } from "@/lib/auth";

type R = { ok: boolean; error?: "preview" | "invalid" | "readonly" | "server" };

async function activeTrainee() {
  const profile = await assertTrainee();
  const sub = await db.subscription.findFirst({ where: { profileId: profile.id }, orderBy: { createdAt: "desc" } });
  const expired = sub?.status === "EXPIRED" || (!!sub?.endDate && sub.endDate < new Date());
  return { profile, sub, expired };
}

export async function logSet(input: { courseExerciseId: string; setIndex: number; reps: number; weightKg: number }): Promise<R> {
  if (isPreview) return { ok: false, error: "preview" };
  const d = z
    .object({ courseExerciseId: z.string(), setIndex: z.number().int().min(0).max(20), reps: z.number().int().min(0).max(200), weightKg: z.number().min(0).max(500) })
    .safeParse(input);
  if (!d.success) return { ok: false, error: "invalid" };
  const { profile, expired } = await activeTrainee();
  if (expired) return { ok: false, error: "readonly" };
  const item = await db.courseExercise.findUnique({ where: { id: d.data.courseExerciseId }, select: { day: { select: { courseId: true } } } });
  if (!item || item.day.courseId !== profile.courseId) return { ok: false, error: "invalid" };
  await db.workoutLog.create({ data: { ...d.data, profileId: profile.id } });
  return { ok: true };
}

export async function addWeight(_: R | undefined, formData: FormData): Promise<R> {
  if (isPreview) return { ok: false, error: "preview" };
  const d = z
    .object({ weightKg: z.coerce.number().min(25).max(300), date: z.coerce.date() })
    .safeParse({ weightKg: formData.get("weightKg"), date: formData.get("date") || new Date() });
  if (!d.success) return { ok: false, error: "invalid" };
  const { profile, expired } = await activeTrainee();
  if (expired) return { ok: false, error: "readonly" };
  await db.weightEntry.create({ data: { profileId: profile.id, weightKg: d.data.weightKg, date: d.data.date } });
  refresh();
  return { ok: true };
}

export async function submitChallenge(challengeId: string): Promise<R> {
  if (isPreview) return { ok: false, error: "preview" };
  const { profile, expired } = await activeTrainee();
  if (expired) return { ok: false, error: "readonly" };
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
