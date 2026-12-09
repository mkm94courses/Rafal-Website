import "server-only";
import { db } from "@/lib/db";
import type { Prisma } from "@/generated/prisma/client";

const DAY = 86_400_000;

export async function listSubscribers({ q, status, sort }: { q?: string; status?: string; sort?: string }) {
  const now = new Date();
  const where: Prisma.ProfileWhereInput = { role: "TRAINEE" };
  if (q) {
    const n = Number(q);
    where.OR = [
      { fullName: { contains: q, mode: "insensitive" } },
      { phone: { contains: q.replace(/\D/g, "") || q } },
      ...(Number.isInteger(n) && n > 0 ? [{ memberCode: n }] : []),
    ];
  }
  const subFilter: Prisma.SubscriptionWhereInput | undefined =
    status === "awaiting"
      ? { status: { in: ["PENDING", "PREPARING"] } }
      : status === "expiring"
        ? { status: "ACTIVE", endDate: { gte: now, lte: new Date(now.getTime() + 7 * DAY) } }
        : status === "EXPIRED"
          ? { OR: [{ status: "EXPIRED" }, { status: "ACTIVE", endDate: { lt: now } }] }
          : status
            ? { status: status as Prisma.SubscriptionWhereInput["status"] }
            : undefined;
  if (subFilter) where.subscriptions = { some: subFilter };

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
