import { Suspense } from "react";
import type { Metadata } from "next";
import { getI18n } from "@/i18n/server";
import { db } from "@/lib/db";
import { staffGate } from "@/lib/data/admin";
import { Meta } from "@/components/admin/ui";
import { PageHeader, ProgressRing, SectionTitle, Skeleton } from "@/components/ui/misc";
import { cn } from "@/lib/cn";

const DAY = 86_400_000;
const STATUSES = ["ACTIVE", "EXPIRING", "PENDING", "PREPARING", "PAUSED", "EXPIRED"] as const;

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t.admin.nav.analytics };
}

export default async function AnalyticsPage() {
  const { t } = await getI18n();
  return (
    <div>
      <PageHeader title={t.admin.nav.analytics} sub={t.admin.analyticsSub} />
      <Suspense fallback={<Skeleton className="h-96" />}>
        <Analytics />
      </Suspense>
    </div>
  );
}

/** Horizontal bar row: label · bar · value. One accent bar max per chart. */
function Bar({ label, value, max, accent }: { label: string; value: number; max: number; accent?: boolean }) {
  const pct = max ? Math.max((value / max) * 100, value ? 2 : 0) : 0;
  return (
    <div className="grid grid-cols-[7.5rem_1fr_2.5rem] items-center gap-3 sm:grid-cols-[10rem_1fr_3rem]">
      <span className="truncate text-[15px]">{label}</span>
      <span className="h-2 overflow-hidden rounded-sm bg-surface-sunken">
        <span className={cn("block h-full rounded-sm", accent ? "bg-accent" : "bg-ink")} style={{ width: `${pct}%` }} />
      </span>
      <span className="text-end font-mono text-[13px]" dir="ltr">
        {value}
      </span>
    </div>
  );
}

async function Analytics() {
  const { locale, t } = await getI18n();
  const { live } = await staffGate(locale);
  if (!live) return null;
  const a = t.admin;
  const now = new Date();
  const soon = new Date(now.getTime() + 7 * DAY);
  const weekAgo = new Date(now.getTime() - 7 * DAY);
  const from = new Date(now.getFullYear(), now.getMonth() - 5, 1);

  const [subs, plans, recentLogs, counts, courseMakers] = await Promise.all([
    db.subscription.findMany({ select: { status: true, endDate: true, createdAt: true, planId: true, profileId: true } }),
    db.plan.findMany({ select: { id: true, nameAr: true, nameEn: true }, orderBy: { sortOrder: "asc" } }),
    db.workoutLog.findMany({ where: { loggedAt: { gte: weekAgo } }, select: { profileId: true }, distinct: ["profileId"] }),
    Promise.all([db.exercise.count(), db.course.count({ where: { isTemplate: true } }), db.dietPlan.count({ where: { isTemplate: true } }), db.foodSource.count(), db.challenge.count()]),
    db.course.groupBy({ by: ["createdBy"], _count: { _all: true } }),
  ]);

  // Status distribution (ACTIVE split into "ending soon" like the dashboard)
  const state = (s: (typeof subs)[number]) => {
    if (s.status !== "ACTIVE") return s.status;
    if (s.endDate && s.endDate < now) return "EXPIRED";
    if (s.endDate && s.endDate <= soon) return "EXPIRING";
    return "ACTIVE";
  };
  const byStatus = Object.fromEntries(STATUSES.map((k) => [k, 0])) as Record<(typeof STATUSES)[number], number>;
  for (const s of subs) byStatus[state(s)]++;
  const statusMax = Math.max(...Object.values(byStatus));

  // Monthly growth: new subscriptions per month, last 6 months
  const months = Array.from({ length: 6 }, (_, i) => new Date(from.getFullYear(), from.getMonth() + i, 1));
  const growth = months.map((m) => {
    const next = new Date(m.getFullYear(), m.getMonth() + 1, 1);
    return { m, n: subs.filter((s) => s.createdAt >= m && s.createdAt < next).length };
  });
  const growthMax = Math.max(1, ...growth.map((g) => g.n));
  const monthFmt = new Intl.DateTimeFormat(locale === "ar" ? "ar-IQ-u-nu-latn" : "en-GB", { month: "short" });

  // Plan distribution: currently active subscriptions
  const activeSubs = subs.filter((s) => s.status === "ACTIVE" && (!s.endDate || s.endDate >= now));
  const perPlan = plans.map((p) => ({ name: locale === "ar" ? p.nameAr : p.nameEn, n: activeSubs.filter((s) => s.planId === p.id).length }));
  const planMax = Math.max(0, ...perPlan.map((p) => p.n));

  // Commitment: active members who logged a workout in the last 7 days
  const activeIds = new Set(activeSubs.map((s) => s.profileId));
  const logged = new Set(recentLogs.map((l) => l.profileId));
  const committed = [...activeIds].filter((id) => logged.has(id)).length;
  const dropped = activeIds.size - committed;
  const ratio = activeIds.size ? committed / activeIds.size : 0;

  const [exercises, courses, diets, foods, challenges] = counts;
  const library = [
    { l: a.nav.exercises, n: exercises },
    { l: a.nav.courses, n: courses },
    { l: a.nav.nutrition, n: diets },
    { l: a.nav.foods, n: foods },
    { l: a.nav.challenges, n: challenges },
  ];

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <section className="card p-5">
        <SectionTitle title={a.statusDist} action={<Meta>{`${a.total} ${subs.length}`}</Meta>} />
        <div className="grid gap-3">
          {STATUSES.map((k) => (
            <Bar key={k} label={t.status[k]} value={byStatus[k]} max={statusMax} accent={k === "EXPIRING"} />
          ))}
        </div>
      </section>

      <section className="card p-5">
        <SectionTitle title={a.monthlyGrowth} action={<Meta>{a.last6}</Meta>} />
        <div className="flex h-44 items-end gap-3" dir="ltr">
          {growth.map((g, i) => (
            <div key={i} className="flex h-full flex-1 flex-col items-center justify-end gap-2">
              <span className="font-mono text-[12px] text-ink-muted">{g.n}</span>
              <span
                className={cn("w-full max-w-12 rounded-t-sm", i === growth.length - 1 ? "bg-accent" : "bg-ink")}
                style={{ height: `${Math.max((g.n / growthMax) * 100, g.n ? 4 : 1)}%` }}
              />
              <span className="mono-label text-ink-muted">{monthFmt.format(g.m)}</span>
            </div>
          ))}
        </div>
      </section>

      <section className="card p-5">
        <SectionTitle title={a.planDist} action={<Meta>{`${activeSubs.length} ${a.members}`}</Meta>} />
        {perPlan.length ? (
          <div className="grid gap-3">
            {perPlan.map((p, i) => (
              <Bar key={i} label={p.name} value={p.n} max={planMax} />
            ))}
          </div>
        ) : (
          <p className="text-[15px] text-ink-muted">{t.common.noData}</p>
        )}
      </section>

      <section className="card p-5">
        <SectionTitle title={a.commitment} />
        <div className="flex items-center gap-6">
          <ProgressRing value={ratio} size={112}>
            <span className="metric text-[24px]" dir="ltr">
              {Math.round(ratio * 100)}%
            </span>
          </ProgressRing>
          <dl className="grid flex-1 gap-3">
            <div className="flex items-baseline justify-between gap-3 border-b border-line pb-2">
              <dt>{a.committed}</dt>
              <dd className="metric text-[20px]">{committed}</dd>
            </div>
            <div className="flex items-baseline justify-between gap-3">
              <dt className="text-ink-muted">{a.dropped}</dt>
              <dd className="metric text-[20px] text-ink-muted">{dropped}</dd>
            </div>
            <p className="text-[13px] text-ink-muted">{a.commitmentHint}</p>
          </dl>
        </div>
      </section>

      <section className="card p-5">
        <SectionTitle title={a.libraryStats} />
        <dl className="grid grid-cols-2 gap-x-6 gap-y-4 sm:grid-cols-3">
          {library.map((x) => (
            <div key={x.l}>
              <dd className="metric text-[28px] leading-none">{x.n}</dd>
              <dt className="mt-1.5 text-[13px] text-ink-muted">{x.l}</dt>
            </div>
          ))}
        </dl>
      </section>

      <section className="card p-5">
        <SectionTitle title={a.whoMade} />
        {courseMakers.length ? (
          <div className="grid gap-3">
            {courseMakers
              .sort((x, y) => y._count._all - x._count._all)
              .map((c) => (
                <Bar key={c.createdBy ?? "—"} label={c.createdBy ?? "—"} value={c._count._all} max={Math.max(...courseMakers.map((m) => m._count._all))} />
              ))}
          </div>
        ) : (
          <p className="text-[15px] text-ink-muted">{t.common.noData}</p>
        )}
      </section>
    </div>
  );
}
