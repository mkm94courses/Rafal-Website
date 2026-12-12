import "server-only";
import { io } from "next/cache";
import { db } from "@/lib/db";
import { isPreview, requireStaff } from "@/lib/auth";
import type { Locale } from "@/i18n/config";
import { PROGRAM_MISSING, PROGRAM_READY } from "@/lib/data/subscribers";

const DAY = 86_400_000;

/** Guard + "is there data to read?" flag for admin pages. */
export async function staffGate(locale: Locale) {
  await io();
  const staff = await requireStaff(locale);
  return { staff, live: !isPreview };
}

export async function getDashboard() {
  const now = new Date();
  const soon = new Date(now.getTime() + 7 * DAY);
  const weekAgo = new Date(now.getTime() - 7 * DAY);

  const expiredWhere = { OR: [{ status: "EXPIRED" as const }, { status: "ACTIVE" as const, endDate: { lt: now } }] };
  const notActive = { status: { in: ["PENDING" as const, "PREPARING" as const] } };
  // still needs a course or a diet plan / has both and only waits on activation
  const prepareWhere = { ...notActive, profile: PROGRAM_MISSING };
  const activateWhere = { ...notActive, profile: PROGRAM_READY };
  const [active, expiring, renewals, fresh, expired, toPrepare, plans, setLogs, recentRenewals, activeProfiles, expiredCount, prepareCount, toActivate, activateCount] = await Promise.all([
    db.subscription.count({ where: { status: "ACTIVE", endDate: { gte: now } } }),
    db.subscription.count({ where: { status: "ACTIVE", endDate: { gte: now, lte: soon } } }),
    db.renewalRequest.count({ where: { status: "OPEN" } }),
    db.subscription.count({ where: { status: "PENDING" } }),
    db.subscription.findMany({
      where: expiredWhere,
      include: { profile: true },
      take: 5,
      orderBy: { endDate: "desc" },
    }),
    db.subscription.findMany({ where: prepareWhere, include: { profile: true, plan: true }, take: 6, orderBy: { createdAt: "asc" } }),
    db.plan.findMany({ include: { _count: { select: { subscriptions: { where: { status: "ACTIVE" } } } } }, orderBy: { sortOrder: "asc" } }),
    // trained = a set logged or a day finished (finish counts even with nothing typed)
    Promise.all([
      db.workoutLog.findMany({ where: { loggedAt: { gte: weekAgo } }, select: { loggedAt: true, profileId: true } }),
      db.workoutFinish.findMany({ where: { at: { gte: weekAgo } }, select: { at: true, profileId: true } }),
    ]),
    db.renewalRequest.findMany({ where: { status: "OPEN" }, include: { profile: true, plan: true }, take: 5, orderBy: { createdAt: "desc" } }),
    db.subscription.findMany({ where: { status: "ACTIVE", endDate: { gte: now } }, select: { profileId: true, profile: true } }),
    db.subscription.count({ where: expiredWhere }),
    db.subscription.count({ where: prepareWhere }),
    db.subscription.findMany({ where: activateWhere, include: { profile: true, plan: true }, take: 6, orderBy: { createdAt: "asc" } }),
    db.subscription.count({ where: activateWhere }),
  ]);

  const logs = [...setLogs[0], ...setLogs[1].map((f) => ({ loggedAt: f.at, profileId: f.profileId }))];
  const loggedRecently = new Set(logs.map((l) => l.profileId));
  const inactiveAll = activeProfiles.filter((s) => !loggedRecently.has(s.profileId));
  const inactive = inactiveAll.slice(0, 5);

  const week = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(now.getTime() - (6 - i) * DAY);
    const key = d.toLocaleDateString("en-CA", { timeZone: "Asia/Baghdad" });
    return { key, weekday: d.getDay(), count: new Set(logs.filter((l) => l.loggedAt.toLocaleDateString("en-CA", { timeZone: "Asia/Baghdad" }) === key).map((l) => l.profileId)).size };
  });

  return {
    active,
    expiring,
    renewals,
    fresh,
    expired,
    toPrepare,
    toActivate,
    plans,
    week,
    recentRenewals,
    inactive,
    counts: { renewals, prepare: prepareCount, activate: activateCount, expired: expiredCount, inactive: inactiveAll.length },
  };
}
