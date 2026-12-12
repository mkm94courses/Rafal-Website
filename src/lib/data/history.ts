import "server-only";
import { db } from "@/lib/db";
import type { MonthAnswers } from "@/lib/months";

const DAY_KEY = (d: Date) => d.toISOString().slice(0, 10);

export type MonthState = "pending" | "upcoming" | "current" | "done";

/**
 * A trainee's history month by month: the dates, plan, course, diet and questionnaire of each month,
 * with what happened in it (weight, training days, uploads) read from the dated records.
 */
export async function traineeHistory(profileId: string, signUpWeight: number | null) {
  const [months, weights, logs, finishes, attachments] = await Promise.all([
    db.trainingMonth.findMany({
      where: { profileId },
      orderBy: { number: "asc" },
      include: {
        plan: { select: { nameAr: true, nameEn: true } },
        course: { select: { id: true, name: true, nameEn: true, _count: { select: { days: true } } } },
        dietPlan: { select: { id: true, name: true, calories: true, _count: { select: { meals: true } } } },
      },
    }),
    db.weightEntry.findMany({ where: { profileId }, orderBy: [{ date: "asc" }, { id: "asc" }], select: { weightKg: true, date: true } }),
    db.workoutLog.findMany({ where: { profileId }, select: { loggedAt: true } }),
    // "finish" pressed with nothing typed still makes it a training day
    db.workoutFinish.findMany({ where: { profileId }, select: { at: true } }),
    db.attachment.findMany({ where: { profileId }, orderBy: { createdAt: "asc" } }),
  ]);

  const now = new Date();
  const started = months.filter((m) => m.startDate);
  /** Which month a dated record belongs to: before the first month → month 1, after the last → the last. */
  const monthOf = (d: Date) => {
    if (!started.length) return months[0]?.number ?? null;
    const hit = started.find((m) => m.startDate! <= d && (!m.endDate || d < m.endDate));
    if (hit) return hit.number;
    return d < started[0].startDate! ? started[0].number : started[started.length - 1].number;
  };

  const byMonth = <T,>(rows: T[], at: (r: T) => Date) => {
    const map = new Map<number, T[]>();
    for (const r of rows) {
      const n = monthOf(at(r));
      if (n === null) continue;
      map.set(n, [...(map.get(n) ?? []), r]);
    }
    return map;
  };
  const weightsBy = byMonth(weights, (w) => w.date);
  const logsBy = byMonth(logs, (l) => l.loggedAt);
  const finishesBy = byMonth(finishes, (f) => f.at);
  const filesBy = byMonth(attachments, (a) => a.createdAt);

  let previousEnd: number | null = signUpWeight;
  let previousAnswers: MonthAnswers | null = null;

  const rows = months.map((m) => {
    const state: MonthState = !m.startDate ? "pending" : m.startDate > now ? "upcoming" : m.endDate && m.endDate <= now ? "done" : "current";
    const ws = weightsBy.get(m.number) ?? [];
    const startWeight = previousEnd ?? ws[0]?.weightKg ?? null;
    const endWeight = ws.length ? ws[ws.length - 1].weightKg : null;
    if (endWeight !== null) previousEnd = endWeight;

    const answers = (m.answers ?? null) as MonthAnswers | null;
    // fields that differ from the last month that was answered
    const changed = new Set<string>();
    if (answers && previousAnswers) {
      for (const k of Object.keys(answers) as (keyof MonthAnswers)[]) {
        if (JSON.stringify(answers[k] ?? null) !== JSON.stringify(previousAnswers[k] ?? null)) changed.add(k);
      }
    }
    const prev = previousAnswers;
    if (answers) previousAnswers = answers;

    const monthLogs = logsBy.get(m.number) ?? [];
    const monthDays = new Set([...monthLogs.map((l) => DAY_KEY(l.loggedAt)), ...(finishesBy.get(m.number) ?? []).map((f) => DAY_KEY(f.at))]);
    return {
      ...m,
      state,
      answers,
      previousAnswers: prev,
      changed,
      weight: { start: startWeight, end: endWeight, entries: ws.length },
      training: { days: monthDays.size, sets: monthLogs.length },
      files: filesBy.get(m.number) ?? [],
    };
  });

  return { months: rows, attachments, latestWeight: weights.at(-1)?.weightKg ?? signUpWeight };
}

export type HistoryMonth = Awaited<ReturnType<typeof traineeHistory>>["months"][number];
