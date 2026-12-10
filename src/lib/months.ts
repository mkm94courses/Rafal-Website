import "server-only";
import { db } from "@/lib/db";
import type { Intake, Prisma } from "@/generated/prisma/client";

/** A history month is 30 days; longer plans (e.g. 3 months) open one month per 30 days. */
export const MONTH_DAYS = 30;
const DAY = 86_400_000;

type Tx = Prisma.TransactionClient | typeof db;

/** The questionnaire answers as stored on a month (the Intake row without its keys). */
export type MonthAnswers = Omit<Intake, "id" | "profileId" | "createdAt" | "updatedAt">;

export function answersOf(intake: Intake): Prisma.InputJsonObject {
  const rest: Partial<Intake> = { ...intake };
  for (const k of ["id", "profileId", "createdAt", "updatedAt"] as const) delete rest[k];
  return JSON.parse(JSON.stringify(rest)) as Prisma.InputJsonObject;
}

/** Cut [start, end] into 30-day months; the last one ends exactly on `end`. */
function split(start: Date, end: Date) {
  const n = Math.max(1, Math.round((end.getTime() - start.getTime()) / DAY / MONTH_DAYS));
  return Array.from({ length: n }, (_, k) => ({
    startDate: new Date(start.getTime() + k * MONTH_DAYS * DAY),
    endDate: k === n - 1 ? end : new Date(start.getTime() + (k + 1) * MONTH_DAYS * DAY),
  }));
}

/** The course and diet the trainee follows now, carried into newly opened months. */
async function currentProgram(tx: Tx, profileId: string) {
  const p = await tx.profile.findUnique({
    where: { id: profileId },
    select: { courseId: true, course: { select: { name: true } }, dietPlanId: true, dietPlan: { select: { name: true } } },
  });
  return {
    courseId: p?.courseId ?? null,
    courseName: p?.course?.name ?? null,
    dietPlanId: p?.dietPlanId ?? null,
    dietName: p?.dietPlan?.name ?? null,
  };
}

/**
 * Open months for a period that starts now (activation) or continues the subscription (renewal).
 * On activation, a month opened at sign-up and not started yet takes the first slot.
 */
export async function openMonths(tx: Tx, profileId: string, planId: string, start: Date, end: Date) {
  const slots = split(start, end);
  const program = await currentProgram(tx, profileId);
  const waiting = await tx.trainingMonth.findFirst({ where: { profileId, startDate: null }, orderBy: { number: "asc" } });
  if (waiting) {
    const first = slots.shift()!;
    await tx.trainingMonth.update({
      where: { id: waiting.id },
      data: { ...first, planId, ...(waiting.courseId || waiting.dietPlanId ? {} : program) },
    });
  }
  const last = await tx.trainingMonth.aggregate({ where: { profileId }, _max: { number: true } });
  let number = last._max.number ?? 0;
  for (const slot of slots) {
    number += 1;
    await tx.trainingMonth.create({ data: { profileId, number, planId, ...slot, ...program } });
  }
}

/** Months still running or ahead: the ones a newly assigned course or diet applies to. */
function openWhere(profileId: string, now: Date): Prisma.TrainingMonthWhereInput {
  return { profileId, OR: [{ endDate: null }, { endDate: { gt: now } }] };
}

/** The coach assigned a course or diet: it becomes the program of the current and coming months. */
export async function setMonthProgram(profileId: string, kind: "course" | "diet", id: string) {
  const now = new Date();
  const data =
    kind === "course"
      ? { courseId: id, courseName: (await db.course.findUnique({ where: { id }, select: { name: true } }))?.name ?? null }
      : { dietPlanId: id, dietName: (await db.dietPlan.findUnique({ where: { id }, select: { name: true } }))?.name ?? null };
  const { count } = await db.trainingMonth.updateMany({ where: openWhere(profileId, now), data });
  // every month is in the past (expired member): the change belongs to the last one
  if (!count) {
    const last = await db.trainingMonth.findFirst({ where: { profileId }, orderBy: { number: "desc" } });
    if (last) await db.trainingMonth.update({ where: { id: last.id }, data });
  }
}

/** A paused subscription resumed: the current and coming months move forward by the pause. */
export async function shiftMonths(profileId: string, pausedAt: Date, shiftMs: number) {
  const months = await db.trainingMonth.findMany({ where: { profileId, endDate: { gt: pausedAt } } });
  await Promise.all(
    months.map((m) =>
      db.trainingMonth.update({
        where: { id: m.id },
        data: {
          startDate: m.startDate && m.startDate > pausedAt ? new Date(m.startDate.getTime() + shiftMs) : m.startDate,
          endDate: new Date(m.endDate!.getTime() + shiftMs),
        },
      }),
    ),
  );
}

/** The coach corrected the subscription dates: the first month starts and the last month ends with them. */
export async function alignMonthEdges(profileId: string, start: Date | null, end: Date | null) {
  const [first, last] = await Promise.all([
    db.trainingMonth.findFirst({ where: { profileId }, orderBy: { number: "asc" } }),
    db.trainingMonth.findFirst({ where: { profileId }, orderBy: { number: "desc" } }),
  ]);
  if (first && start) await db.trainingMonth.update({ where: { id: first.id }, data: { startDate: start } });
  if (last && end) await db.trainingMonth.update({ where: { id: last.id }, data: { endDate: end } });
}
