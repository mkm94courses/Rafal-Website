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
/**
 * Days with logged workouts in a month: YYYY-MM-DD (Baghdad) → the course day numbers trained that
 * date (day 1, day 2 …), sorted. Usually one; two when the trainee did two days on the same date.
 */
export async function getWorkoutDates(profileId: string, monthStart: Date, monthEnd: Date): Promise<Map<string, number[]>> {
  // a day counts when a set was logged on it or the trainee pressed "finish" (even with nothing typed)
  const [logs, finishes] = await Promise.all([
    db.workoutLog.findMany({
      where: { profileId, loggedAt: { gte: monthStart, lt: monthEnd } },
      select: { loggedAt: true, courseExercise: { select: { day: { select: { order: true } } } } },
    }),
    db.workoutFinish.findMany({ where: { profileId, at: { gte: monthStart, lt: monthEnd } }, select: { at: true, day: { select: { order: true } } } }),
  ]);
  const byDate = new Map<string, Set<number>>();
  const add = (at: Date, order: number) => {
    const key = at.toLocaleDateString("en-CA", { timeZone: "Asia/Baghdad" });
    const set = byDate.get(key) ?? new Set<number>();
    set.add(order);
    byDate.set(key, set);
  };
  for (const l of logs) add(l.loggedAt, l.courseExercise.day.order);
  for (const f of finishes) add(f.at, f.day.order);
  return new Map([...byDate].map(([k, s]) => [k, [...s].sort((a, b) => a - b)]));
}

/** Today's date in Baghdad as YYYY-MM-DD. */
export const baghdadKey = (at = new Date()) => at.toLocaleDateString("en-CA", { timeZone: "Asia/Baghdad" });

/** Start and end of a Baghdad calendar day (UTC+3 all year, no DST), as UTC instants. */
export function baghdadDay(key: string) {
  const [y, m, d] = key.split("-").map(Number);
  const start = new Date(Date.UTC(y, m - 1, d) - 3 * 3_600_000);
  return { start, end: new Date(start.getTime() + 86_400_000) };
}

/** Start and end of today in Baghdad, as UTC instants. */
export const baghdadToday = (now = new Date()) => baghdadDay(baghdadKey(now));

/** A trainee may log a workout on today or any earlier day (up to a year back), never a later day. */
const LOG_BACK_DAYS = 365;
// eslint-disable-next-line @typescript-eslint/no-unused-vars
export function workoutDateBounds(_subStart?: Date | null) {
  return { min: baghdadKey(new Date(Date.now() - LOG_BACK_DAYS * 86_400_000)), max: baghdadKey() };
}

/** A requested workout date (YYYY-MM-DD) if it is real and within the bounds, else today. */
export function pickWorkoutDate(raw: unknown, subStart: Date | null | undefined) {
  const { min, max } = workoutDateBounds(subStart);
  if (typeof raw !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(raw) || Number.isNaN(Date.parse(raw))) return max;
  return raw < min || raw > max ? max : raw;
}

export type SavedSet = { setIndex: number; reps: number; weightKg: number };

/** What the trainee logged on a day (YYYY-MM-DD) for these exercises (course exercise id → its sets). */
export async function getSetsOn(profileId: string, itemIds: string[], dateKey: string): Promise<Record<string, SavedSet[]>> {
  if (!itemIds.length) return {};
  const { start, end } = baghdadDay(dateKey);
  const logs = await db.workoutLog.findMany({
    // finished workouts are history: the page shows only the open one
    where: { profileId, courseExerciseId: { in: itemIds }, loggedAt: { gte: start, lt: end }, finishedAt: null },
    select: { courseExerciseId: true, setIndex: true, reps: true, weightKg: true },
    orderBy: { loggedAt: "asc" }, // the latest entry for a set wins
  });
  const out: Record<string, Map<number, SavedSet>> = {};
  for (const l of logs) (out[l.courseExerciseId] ??= new Map()).set(l.setIndex, { setIndex: l.setIndex, reps: l.reps, weightKg: l.weightKg });
  return Object.fromEntries(Object.entries(out).map(([k, m]) => [k, [...m.values()]]));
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
