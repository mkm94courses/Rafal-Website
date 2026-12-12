import "server-only";
import { db } from "@/lib/db";
import type { Prisma } from "@/generated/prisma/client";

const DAY = 86_400_000;

export const SUBSCRIBER_FILTERS = ["awaiting", "ready", "ACTIVE", "expiring", "PAUSED", "EXPIRED"] as const;
export type SubscriberFilter = (typeof SUBSCRIBER_FILTERS)[number];

/** A trainee with both a course and a diet plan: nothing left to prepare. */
export const PROGRAM_READY: Prisma.ProfileWhereInput = { courseId: { not: null }, dietPlanId: { not: null } };
/** A trainee still missing a course or a diet plan. */
export const PROGRAM_MISSING: Prisma.ProfileWhereInput = { OR: [{ courseId: null }, { dietPlanId: null }] };

/** Profile condition behind a filter besides its subscription one: preparing vs. ready to activate. */
function programWhere(status: string | undefined): Prisma.ProfileWhereInput | undefined {
  if (status === "awaiting") return PROGRAM_MISSING;
  if (status === "ready") return PROGRAM_READY;
  return undefined;
}

/** Subscription condition behind each status filter (shared by the list and the counters). */
function statusWhere(status: string | undefined, now: Date): Prisma.SubscriptionWhereInput | undefined {
  switch (status) {
    case "awaiting": // still needs a course or a diet plan
    case "ready": // has both, waits on activation
      return { status: { in: ["PENDING", "PREPARING"] } };
    case "expiring":
      return { status: "ACTIVE", endDate: { gte: now, lte: new Date(now.getTime() + 7 * DAY) } };
    case "EXPIRED":
      return { OR: [{ status: "EXPIRED" }, { status: "ACTIVE", endDate: { lt: now } }] };
    case "ACTIVE":
    case "PAUSED":
      return { status };
    default:
      return undefined;
  }
}

export const SEARCH_FIELDS = ["name", "id", "phone"] as const;
export type SearchField = (typeof SEARCH_FIELDS)[number];

/** Condition for one search field; null when the query can't match that field at all. */
function searchWhere(q: string, by: SearchField): Prisma.ProfileWhereInput | null {
  // Arabic-Indic digits typed on an Arabic keyboard count as digits too
  const digits = q.replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660)).replace(/\D/g, "");
  switch (by) {
    case "id": {
      const n = Number(digits);
      return digits && Number.isSafeInteger(n) && n > 0 ? { memberCode: n } : null;
    }
    case "phone":
      return digits ? { phone: { contains: digits } } : null;
    default:
      return { fullName: { contains: q, mode: "insensitive" } };
  }
}

/** Status and plan filters, applied to the same subscription. */
function subWhere(status: string | undefined, plan: string | undefined, now: Date): Prisma.SubscriptionWhereInput | undefined {
  const s = statusWhere(status, now);
  if (!plan) return s;
  return { ...s, planId: plan };
}

export async function listSubscribers({
  q,
  by,
  status,
  plan,
  sort,
}: {
  q?: string;
  by?: string;
  status?: string;
  plan?: string;
  sort?: string;
}) {
  const now = new Date();
  const where: Prisma.ProfileWhereInput = { role: "TRAINEE" };
  const query = q?.trim();
  if (query) {
    const field = SEARCH_FIELDS.find((f) => f === by) ?? "name";
    const cond = searchWhere(query, field);
    if (!cond) return [];
    Object.assign(where, cond);
  }
  const subFilter = subWhere(status, plan, now);
  if (subFilter) where.subscriptions = { some: subFilter };
  const program = programWhere(status);
  if (program) where.AND = [program];

  const rows = await db.profile.findMany({
    where,
    include: { subscriptions: { orderBy: { createdAt: "desc" }, take: 1, include: { plan: true } } },
    orderBy: sort === "name" ? { fullName: "asc" } : { createdAt: "desc" },
    take: 300,
  });
  if (sort === "ending") {
    rows.sort((a, b) => (a.subscriptions[0]?.endDate?.getTime() ?? Infinity) - (b.subscriptions[0]?.endDate?.getTime() ?? Infinity));
  }
  return rows;
}

/** Number of trainees behind each status filter, plus the total (within one plan when given). */
export async function subscriberCounts(plan?: string) {
  const now = new Date();
  const count = (status?: string) => {
    const s = subWhere(status, plan, now);
    const program = programWhere(status);
    return db.profile.count({ where: { role: "TRAINEE", ...(s && { subscriptions: { some: s } }), ...(program && { AND: [program] }) } });
  };
  const [all, ...rest] = await Promise.all([count(), ...SUBSCRIBER_FILTERS.map((f) => count(f))]);
  return { all, ...Object.fromEntries(SUBSCRIBER_FILTERS.map((f, i) => [f, rest[i]])) } as Record<"all" | SubscriberFilter, number>;
}

/** Plans to filter the subscriber list by: active ones first, then retired ones still on file. */
export function planOptions() {
  return db.plan.findMany({
    select: { id: true, nameAr: true, nameEn: true, isActive: true },
    orderBy: [{ isActive: "desc" }, { sortOrder: "asc" }, { price: "asc" }],
  });
}
