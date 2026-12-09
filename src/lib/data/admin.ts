import "server-only";
import { io } from "next/cache";
import { db } from "@/lib/db";
import { isPreview, requireStaff } from "@/lib/auth";
import type { Locale } from "@/i18n/config";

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

  const [active, expiring, renewals, fresh, expired, toPrepare, plans, logs, recentRenewals, activeProfiles] = await Promise.all([
    db.subscription.count({ where: { status: "ACTIVE", endDate: { gte: now } } }),
    db.subscription.count({ where: { status: "ACTIVE", endDate: { gte: now, lte: soon } } }),
    db.renewalRequest.count({ where: { status: "OPEN" } }),
    db.subscription.count({ where: { status: "PENDING" } }),
    db.subscription.findMany({
      where: { OR: [{ status: "EXPIRED" }, { status: "ACTIVE", endDate: { lt: now } }] },
      include: { profile: true },
      take: 5,
      orderBy: { endDate: "desc" },
    }),
    db.subscription.findMany({ where: { status: { in: ["PENDING", "PREPARING"] } }, include: { profile: true, plan: true }, take: 6, orderBy: { createdAt: "asc" } }),
    db.plan.findMany({ include: { _count: { select: { subscriptions: { where: { status: "ACTIVE" } } } } }, orderBy: { sortOrder: "asc" } }),
    db.workoutLog.findMany({ where: { loggedAt: { gte: weekAgo } }, select: { loggedAt: true, profileId: true } }),
    db.renewalRequest.findMany({ where: { status: "OPEN" }, include: { profile: true, plan: true }, take: 5, orderBy: { createdAt: "desc" } }),
    db.subscription.findMany({ where: { status: "ACTIVE", endDate: { gte: now } }, select: { profileId: true, profile: true } }),
  ]);

  const loggedRecently = new Set(logs.map((l) => l.profileId));
  const inactive = activeProfiles.filter((s) => !loggedRecently.has(s.profileId)).slice(0, 5);

  const week = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(now.getTime() - (6 - i) * DAY);
    const key = d.toLocaleDateString("en-CA", { timeZone: "Asia/Baghdad" });
    return { key, weekday: d.getDay(), count: new Set(logs.filter((l) => l.loggedAt.toLocaleDateString("en-CA", { timeZone: "Asia/Baghdad" }) === key).map((l) => l.profileId)).size };
  });

  return { active, expiring, renewals, fresh, expired, toPrepare, plans, week, recentRenewals, inactive };
}
