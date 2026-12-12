import "server-only";
import { redirect } from "next/navigation";
import { getSiteContent } from "@/lib/data/public";
import { isShown, type AppPart } from "@/lib/site-config";
import { cache } from "react";
import { io } from "next/cache";
import { db } from "@/lib/db";
import { requireTrainee } from "@/lib/auth";
import type { Locale } from "@/i18n/config";

const DAY = 86_400_000;

/** Current trainee + latest subscription. null in preview mode. */
export const getTrainee = cache(async (locale: Locale) => {
  await io();
  const profile = await requireTrainee(locale);
  if (!profile) return null;
  const sub = await db.subscription.findFirst({
    where: { profileId: profile.id },
    orderBy: { createdAt: "desc" },
    include: { plan: true },
  });
  const now = Date.now();
  const expired = sub?.status === "EXPIRED" || (!!sub?.endDate && sub.endDate.getTime() < now);
  // Only an active subscription opens the app. An expired one stays open read-only (so the trainee can
  // still see their history and ask to renew); pending, preparing, paused or none shows the gate screen.
  const blocked = !expired && sub?.status !== "ACTIVE";
  return { profile, sub, expired, blocked };
});

export function subscriptionProgress(start?: Date | null, end?: Date | null) {
  if (!start || !end) return { total: 0, elapsed: 0, left: 0, ratio: 0 };
  const total = Math.max(1, Math.round((end.getTime() - start.getTime()) / DAY));
  const elapsed = Math.min(total, Math.max(0, Math.round((Date.now() - start.getTime()) / DAY)));
  return { total, elapsed, left: total - elapsed, ratio: elapsed / total };
}

/** The trainee's course with training days only (rest / empty days are left out), numbered 1…n. */
export async function getCourseFor(courseId: string | null) {
  if (!courseId) return null;
  const course = await db.course.findUnique({
    where: { id: courseId },
    include: {
      days: {
        orderBy: { order: "asc" },
        include: { items: { orderBy: { order: "asc" }, include: { exercise: true } } },
      },
    },
  });
  if (!course) return null;
  const days = course.days.filter((d) => !d.isRest && d.items.length > 0).map((d, i) => ({ ...d, order: i + 1 }));
  return { ...course, days };
}

export async function getDietFor(dietId: string | null) {
  if (!dietId) return null;
  return db.dietPlan.findUnique({
    where: { id: dietId },
    include: {
      meals: { orderBy: [{ option: "asc" }, { order: "asc" }], include: { items: { include: { foodSource: true } } } },
    },
  });
}

/** Distinct workout dates (YYYY-MM-DD, Baghdad) for a month. */
export async function getWorkoutDates(profileId: string, monthStart: Date, monthEnd: Date) {
  const logs = await db.workoutLog.findMany({
    where: { profileId, loggedAt: { gte: monthStart, lt: monthEnd } },
    select: { loggedAt: true },
  });
  return new Set(logs.map((l) => l.loggedAt.toLocaleDateString("en-CA", { timeZone: "Asia/Baghdad" })));
}

export async function getPoints(profileId: string) {
  const subs = await db.challengeSubmission.findMany({
    where: { profileId, status: "APPROVED" },
    include: { challenge: { select: { points: true } } },
  });
  return subs.reduce((s, x) => s + x.challenge.points, 0);
}

/** A trainee page the admin hid (Settings → Show & hide) sends the trainee back to their home screen. */
export async function requireAppPage(part: AppPart, locale: Locale) {
  if (!isShown(await getSiteContent(), `app.${part}`)) redirect(`/${locale}/app`);
}
