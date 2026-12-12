import Link from "next/link";
import { Suspense } from "react";
import type { Metadata } from "next";
import { connection } from "next/server";
import {
  Activity,
  ArrowDownRight,
  ArrowUpRight,
  BookOpen,
  ChevronRight,
  CircleCheck,
  Dumbbell,
  Flame,
  Layers,
  Minus,
  MoonStar,
  Salad,
  Target,
  TrendingUp,
  UserPlus,
  Users,
  Wheat,
  type LucideIcon,
} from "lucide-react";
import { getI18n } from "@/i18n/server";
import { fmt, formatDate, formatNumber, numericMonth } from "@/i18n/config";
import { db } from "@/lib/db";
import { staffGate } from "@/lib/data/admin";
import { Badge, PageHeader, ProgressRing, SectionHead, Skeleton } from "@/components/ui/misc";
import { stateIcon, stateTone, toneClass, type SubState } from "@/components/admin/status-badge";
import { HoverHighlight } from "@/components/motion/hover-highlight";
import { cn } from "@/lib/cn";

const DAY = 86_400_000;
/** Order the states read in: running first, then what needs the coach, then the ended. */
const STATUSES: SubState[] = ["ACTIVE", "EXPIRING", "PENDING", "PREPARING", "PAUSED", "EXPIRED"];

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t.admin.nav.analytics };
}

export default async function AnalyticsPage() {
  const { t } = await getI18n();
  return (
    <div data-own-motion>
      <PageHeader
        title={t.admin.nav.analytics}
        sub={t.admin.analyticsSub}
        action={
          <Suspense fallback={null}>
            <Today />
          </Suspense>
        }
      />
      <Suspense fallback={<AnalyticsSkeleton />}>
        <Analytics />
      </Suspense>
    </div>
  );
}

async function Today() {
  await connection();
  const { locale } = await getI18n();
  return <Badge>{formatDate(new Date(), locale)}</Badge>;
}

const rise = (ms: number) => ({ className: "animate-rise", style: { animationDelay: `${ms}ms` } });
const n = (v: number) => formatNumber(v, "en");
const pct = (part: number, whole: number) => (whole ? Math.round((part / whole) * 100) : 0);

async function Analytics() {
  const { locale, t } = await getI18n();
  const { live } = await staffGate(locale);
  if (!live) return null;
  const a = t.admin;
  const an = a.an;
  const base = `/${locale}/admin`;
  const subsHref = `${base}/subscribers`;

  const now = new Date();
  const soon = new Date(now.getTime() + 7 * DAY);
  const weekAgo = new Date(now.getTime() - 7 * DAY);
  const from = new Date(now.getFullYear(), now.getMonth() - 5, 1);

  const [subs, plans, recentLogs, counts, courseMakers] = await Promise.all([
    db.subscription.findMany({ select: { status: true, endDate: true, createdAt: true, planId: true, profileId: true } }),
    db.plan.findMany({ select: { id: true, nameAr: true, nameEn: true }, orderBy: { sortOrder: "asc" } }),
    // trained this week: a set logged or a day finished
    Promise.all([
      db.workoutLog.findMany({ where: { loggedAt: { gte: weekAgo } }, select: { profileId: true }, distinct: ["profileId"] }),
      db.workoutFinish.findMany({ where: { at: { gte: weekAgo } }, select: { profileId: true }, distinct: ["profileId"] }),
    ]).then(([a, b]) => [...a, ...b]),
    Promise.all([
      db.exercise.count(),
      db.course.count({ where: { isTemplate: true } }),
      db.dietPlan.count({ where: { isTemplate: true } }),
      db.foodSource.count(),
      db.challenge.count(),
    ]),
    db.course.groupBy({ by: ["createdBy"], _count: { _all: true } }),
  ]);

  /* ── Status distribution (ACTIVE split into "ending soon", like the dashboard) ── */
  const state = (s: (typeof subs)[number]): SubState => {
    if (s.status !== "ACTIVE") return s.status;
    if (s.endDate && s.endDate < now) return "EXPIRED";
    if (s.endDate && s.endDate <= soon) return "EXPIRING";
    return "ACTIVE";
  };
  const byStatus = Object.fromEntries(STATUSES.map((k) => [k, 0])) as Record<SubState, number>;
  for (const s of subs) byStatus[state(s)]++;
  const total = subs.length;

  /* ── Monthly growth: new subscriptions per month, last 6 months ── */
  const months = Array.from({ length: 6 }, (_, i) => new Date(from.getFullYear(), from.getMonth() + i, 1));
  const growth = months.map((m) => {
    const next = new Date(m.getFullYear(), m.getMonth() + 1, 1);
    return { m, n: subs.filter((s) => s.createdAt >= m && s.createdAt < next).length };
  });
  const growthSum = growth.reduce((s, g) => s + g.n, 0);
  const growthTop = niceMax(Math.max(...growth.map((g) => g.n)));
  const thisMonth = growth[5].n;
  const lastMonth = growth[4].n;
  const delta = thisMonth - lastMonth;

  /* ── Active now, per plan ── */
  const activeSubs = subs.filter((s) => s.status === "ACTIVE" && (!s.endDate || s.endDate >= now));
  const perPlan = plans
    .map((p) => ({ id: p.id, name: locale === "ar" ? p.nameAr : p.nameEn, n: activeSubs.filter((s) => s.planId === p.id).length }))
    .sort((x, y) => y.n - x.n);
  const planMax = Math.max(0, ...perPlan.map((p) => p.n));

  /* ── Commitment: active subscribers who logged a workout in the last 7 days ── */
  const activeIds = new Set(activeSubs.map((s) => s.profileId));
  const logged = new Set(recentLogs.map((l) => l.profileId));
  const committed = [...activeIds].filter((id) => logged.has(id)).length;
  const dropped = activeIds.size - committed;
  const ratio = activeIds.size ? committed / activeIds.size : 0;

  const [exercises, courses, diets, foods, challenges] = counts;
  const library: { label: string; n: number; icon: LucideIcon; href: string }[] = [
    { label: a.nav.exercises, n: exercises, icon: Dumbbell, href: `${base}/exercises` },
    { label: a.nav.courses, n: courses, icon: BookOpen, href: `${base}/courses` },
    { label: a.nav.nutrition, n: diets, icon: Salad, href: `${base}/nutrition` },
    { label: a.nav.foods, n: foods, icon: Wheat, href: `${base}/foods` },
    { label: a.nav.challenges, n: challenges, icon: Target, href: `${base}/challenges` },
  ];
  const makers = [...courseMakers].sort((x, y) => y._count._all - x._count._all);
  const makersTotal = makers.reduce((s, m) => s + m._count._all, 0);

  const DeltaIcon = delta > 0 ? ArrowUpRight : delta < 0 ? ArrowDownRight : Minus;

  return (
    <div className="grid gap-12">
      {/* ── Key numbers ── */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Kpi
          delay={40}
          icon={Users}
          label={an.kpiTotal}
          value={n(total)}
          foot={<span>{an.allTime}</span>}
        />
        <Kpi
          delay={100}
          icon={CircleCheck}
          label={an.kpiActive}
          value={n(activeSubs.length)}
          foot={<span>{fmt(an.ofTotal, { n: pct(activeSubs.length, total) })}</span>}
        />
        <Kpi
          delay={160}
          icon={UserPlus}
          label={an.kpiNew}
          value={n(thisMonth)}
          foot={
            <span className={cn("inline-flex items-center gap-1", delta > 0 && "text-success", delta < 0 && "text-danger")}>
              <DeltaIcon className="size-4 shrink-0 rtl:-scale-x-100" strokeWidth={2.2} />
              {delta === 0 ? an.sameAsLast : fmt(an.vsLast, { n: `${delta > 0 ? "+" : "−"}${n(Math.abs(delta))}` })}
            </span>
          }
        />
        <Kpi
          delay={220}
          icon={Flame}
          label={an.kpiCommit}
          value={`${Math.round(ratio * 100)}%`}
          highlight
          foot={<span>{fmt(an.commitOf, { n: n(committed), m: n(activeIds.size) })}</span>}
        />
      </div>

      {/* ── 01 Subscriptions ── */}
      <section>
        <SectionHead index="01" icon={TrendingUp} title={an.secSubs} sub={an.secSubsSub} />
        <div className="grid gap-4 lg:grid-cols-5">
          {/* Status breakdown */}
          <div {...rise(280)} className="card animate-rise p-5 lg:col-span-2">
            <CardHead title={a.statusDist} aside={fmt(an.countSubs, { n: n(total) })} />

            {/* One stacked bar = the whole base, so shares read at a glance */}
            <div className="mb-5 flex h-3 gap-0.5 overflow-hidden rounded-sm bg-surface-sunken" role="img" aria-label={a.statusDist}>
              {STATUSES.filter((k) => byStatus[k]).map((k) => (
                <span
                  key={k}
                  className={cn("h-full first:rounded-s-sm last:rounded-e-sm", toneClass[stateTone[k]].bar)}
                  style={{ flexGrow: byStatus[k] }}
                  title={`${t.status[k]} · ${byStatus[k]}`}
                />
              ))}
            </div>

            <ul className="grid gap-1.5">
              {STATUSES.map((k) => {
                const c = toneClass[stateTone[k]];
                const Icon = stateIcon[k];
                const v = byStatus[k];
                return (
                  <li key={k} className={cn("flex min-h-11 items-center gap-3 rounded-md px-2.5", v ? "" : "opacity-55")}>
                    <span className={cn("grid size-8 shrink-0 place-items-center rounded-sm", c.soft, c.text)}>
                      <Icon className="size-4" strokeWidth={2.2} />
                    </span>
                    <span className="min-w-0 flex-1 truncate text-[15px]">{t.status[k]}</span>
                    <span className="w-10 text-end font-mono text-[12px] text-ink-muted" dir="ltr">
                      {pct(v, total)}%
                    </span>
                    <span className="metric w-8 text-end text-[18px]" dir="ltr">
                      {v}
                    </span>
                  </li>
                );
              })}
            </ul>
          </div>

          {/* Monthly growth */}
          <div {...rise(340)} className="card flex animate-rise flex-col p-5 lg:col-span-3">
            <CardHead title={a.monthlyGrowth} aside={a.last6} />
            <div className="mb-5 flex flex-wrap items-baseline gap-x-6 gap-y-1">
              <p className="flex items-baseline gap-2">
                <span className="metric text-[32px] leading-none">{n(growthSum)}</span>
                <span className="text-[14px] text-ink-muted">{an.newSubs}</span>
              </p>
              <p className="text-[14px] text-ink-muted">{fmt(an.growthAvg, { n: (growthSum / 6).toFixed(1).replace(/\.0$/, "") })}</p>
            </div>

            {/* Plot: gridlines and bars share one box, so values sit on the same scale */}
            <div className="mt-auto pt-6">
              <div className="relative h-52">
                <div className="pointer-events-none absolute inset-0" aria-hidden>
                  {[1, 0.5, 0].map((f) => (
                    <div key={f} className="absolute inset-x-0 flex items-center gap-2" style={{ top: `${(1 - f) * 100}%` }}>
                      <span className="w-6 -translate-y-1/2 text-end font-mono text-[11px] text-ink-muted">{Math.round(growthTop * f)}</span>
                      <span className={cn("h-px flex-1 -translate-y-1/2", f === 0 ? "bg-line-strong" : "border-t border-dashed border-line")} />
                    </div>
                  ))}
                </div>
                <HoverHighlight className="relative ms-8 flex h-full items-end gap-2" plateClassName="bg-volt-soft/60">
                  {growth.map((g, i) => {
                    const current = i === growth.length - 1;
                    const h = Math.max((g.n / growthTop) * 100, g.n ? 3 : 0);
                    return (
                      <div key={i} data-hl className="group relative z-10 flex h-full flex-1 items-end justify-center px-1">
                        <span
                          className={cn(
                            "absolute inset-x-0 text-center font-mono text-[13px] transition-colors",
                            current ? "font-bold text-ink" : "text-ink-muted group-hover:text-ink",
                          )}
                          style={{ bottom: `calc(${h}% + 6px)` }}
                        >
                          {g.n}
                        </span>
                        <div
                          className={cn(
                            "w-full max-w-14 origin-bottom animate-grow-y rounded-t-sm transition-colors duration-200",
                            current ? "bg-volt" : "bg-line-strong/70 group-hover:bg-ink",
                          )}
                          style={{ height: `${h}%`, animationDelay: `${420 + i * 60}ms` }}
                        />
                      </div>
                    );
                  })}
                </HoverHighlight>
              </div>
              <div className="ms-8 mt-2 flex gap-2">
                {growth.map((g, i) => {
                  const current = i === growth.length - 1;
                  return (
                    <span key={i} className={cn("flex-1 px-1 text-center text-[12px] whitespace-nowrap", current ? "font-bold text-ink" : "text-ink-muted")}>
                      {current ? an.thisMonth : numericMonth(g.m.getFullYear(), g.m.getMonth())}
                    </span>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ── 02 Commitment & plans ── */}
      <section>
        <SectionHead index="02" icon={Activity} title={an.secEngage} sub={an.secEngageSub} />
        <div className="grid gap-4 lg:grid-cols-2">
          <div {...rise(400)} className="card animate-rise p-5">
            <CardHead title={a.commitment} aside={a.commitmentHint} />
            {activeIds.size ? (
              <div className="flex flex-col items-center gap-6 sm:flex-row">
                <ProgressRing value={ratio} size={148} stroke={12}>
                  <span>
                    <span className="metric block text-[34px] leading-none" dir="ltr">
                      {Math.round(ratio * 100)}%
                    </span>
                    <span className="mt-1 block text-[12px] text-ink-muted">{a.committed}</span>
                  </span>
                </ProgressRing>
                <div className="grid w-full flex-1 gap-3">
                  <SplitStat icon={Flame} tone="success" label={a.committed} value={committed} total={activeIds.size} />
                  <SplitStat
                    icon={MoonStar}
                    tone="danger"
                    label={a.dropped}
                    value={dropped}
                    total={activeIds.size}
                    href={dropped ? `${subsHref}?status=ACTIVE` : undefined}
                  />
                </div>
              </div>
            ) : (
              <Empty text={an.noActive} />
            )}
          </div>

          <div {...rise(460)} className="card animate-rise p-5">
            <CardHead title={a.planDist} aside={fmt(a.dash.activeTotal, { n: n(activeSubs.length) })} />
            {perPlan.length ? (
              <ol className="grid gap-4">
                {perPlan.map((p, i) => {
                  const share = pct(p.n, activeSubs.length);
                  const top = i === 0 && p.n > 0;
                  return (
                    <li key={p.id} className="grid grid-cols-[2rem_1fr] items-center gap-x-3">
                      <span
                        className={cn(
                          "grid size-8 place-items-center rounded-sm font-mono text-[13px]",
                          top ? "bg-surface-inverse text-ink-inverse" : "bg-surface-sunken text-ink-muted",
                        )}
                      >
                        {i + 1}
                      </span>
                      <div className="min-w-0">
                        <div className="mb-1.5 flex items-baseline justify-between gap-3">
                          <span className={cn("truncate text-[15px]", top && "font-bold")}>{p.name}</span>
                          <span className="shrink-0 font-mono text-[13px] text-ink-muted" dir="ltr">
                            <span className="text-[15px] text-ink">{p.n}</span> · {share}%
                          </span>
                        </div>
                        <div className="h-2 overflow-hidden rounded-sm bg-surface-sunken">
                          <div
                            className={cn("h-full animate-grow-x rounded-sm ltr:origin-left rtl:origin-right", top ? "bg-ink" : "bg-line-strong")}
                            style={{ width: `${planMax ? Math.max((p.n / planMax) * 100, p.n ? 3 : 0) : 0}%`, animationDelay: `${560 + i * 60}ms` }}
                          />
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ol>
            ) : (
              <Empty text={t.common.noData} />
            )}
          </div>
        </div>
      </section>

      {/* ── 03 Content & team ── */}
      <section>
        <SectionHead index="03" icon={Layers} title={an.secContent} sub={an.secContentSub} />
        <div className="grid gap-4">
          {/* Library sizes: one even row of tiles (the odd fifth spans on phones) */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
            {library.map((x, i) => (
              <Link
                key={x.href}
                href={x.href}
                {...rise(520 + i * 50)}
                className="group card lift press flex min-h-28 animate-rise flex-col justify-between gap-4 p-4 last:col-span-2 sm:last:col-span-1"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="grid size-9 place-items-center rounded-sm bg-surface-sunken text-ink-muted transition-colors group-hover:text-accent">
                    <x.icon className="size-[18px]" />
                  </span>
                  <ChevronRight className="size-4 text-ink-muted opacity-0 transition-opacity group-hover:opacity-100 rtl:rotate-180" />
                </div>
                <div>
                  <p className="metric text-[30px] leading-none">{n(x.n)}</p>
                  <p className="mt-1.5 truncate text-[13px] text-ink-muted">{x.label}</p>
                </div>
              </Link>
            ))}
          </div>

          <div {...rise(780)} className="card animate-rise p-5">
            <CardHead title={a.whoMade} aside={fmt(an.countCourses, { n: n(makersTotal) })} />
            {makers.length ? (
              <ul className="grid gap-x-8 md:grid-cols-2">
                {makers.map((m) => {
                  const name = m.createdBy ?? an.unknown;
                  const v = m._count._all;
                  return (
                    <li key={m.createdBy ?? "—"} className="flex min-h-14 items-center gap-3 border-b border-line py-2 last:border-0 md:[&:nth-last-child(-n+2)]:border-0">
                      <span className="grid size-9 shrink-0 place-items-center rounded-full border border-line-strong text-[14px] font-semibold">
                        {m.createdBy ? name.charAt(0) : "—"}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className={cn("truncate text-[15px]", !m.createdBy && "text-ink-muted")}>{name}</p>
                        <div className="mt-1.5 h-1.5 overflow-hidden rounded-sm bg-surface-sunken">
                          <div className="h-full rounded-sm bg-line-strong" style={{ width: `${pct(v, makersTotal)}%` }} />
                        </div>
                      </div>
                      <span className="metric w-8 text-end text-[18px]" dir="ltr">
                        {v}
                      </span>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <Empty text={t.common.noData} />
            )}
          </div>
        </div>
      </section>
    </div>
  );
}

/* ───────────── Pieces ───────────── */

/** Rounds a chart's top up to a clean number so gridlines read 0 · half · top. */
function niceMax(v: number) {
  if (v <= 2) return 2;
  if (v <= 10) return Math.ceil(v / 2) * 2;
  const step = Math.pow(10, Math.floor(Math.log10(v))) / 2;
  return Math.ceil(v / step) * step;
}

function CardHead({ title, aside }: { title: string; aside?: string }) {
  return (
    <div className="mb-5 flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
      <h3 className="text-[18px] font-bold">{title}</h3>
      {aside && <span className="text-[13px] text-ink-muted">{aside}</span>}
    </div>
  );
}

/** Headline number. `highlight` is the page's single volt card. */
function Kpi({
  icon: Icon,
  label,
  value,
  foot,
  highlight,
  delay,
}: {
  icon: LucideIcon;
  label: string;
  value: string;
  foot: React.ReactNode;
  highlight?: boolean;
  delay: number;
}) {
  return (
    <div
      {...rise(delay)}
      className={cn("card flex animate-rise flex-col gap-4 p-5", highlight && "border-volt/50 bg-volt-soft/50")}
    >
      <div className="flex items-center justify-between gap-2">
        <p className="text-[14px] font-medium text-ink-muted">{label}</p>
        <span
          className={cn(
            "grid size-9 shrink-0 place-items-center rounded-sm",
            highlight ? "bg-volt text-on-volt" : "bg-surface-sunken text-ink-muted",
          )}
        >
          <Icon className="size-[18px]" />
        </span>
      </div>
      <p className="metric text-[40px] leading-none">
        <bdi dir="ltr">{value}</bdi>
      </p>
      <div className="mt-auto border-t border-line pt-3 text-[13px] text-ink-muted">{foot}</div>
    </div>
  );
}

function SplitStat({
  icon: Icon,
  tone,
  label,
  value,
  total,
  href,
}: {
  icon: LucideIcon;
  tone: "success" | "danger";
  label: string;
  value: number;
  total: number;
  href?: string;
}) {
  const c = toneClass[tone];
  const body = (
    <>
      <span className={cn("grid size-10 shrink-0 place-items-center rounded-sm", c.soft, c.text)}>
        <Icon className="size-5" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-[15px] font-medium">{label}</p>
        <p className="font-mono text-[12px] text-ink-muted">
          <bdi dir="ltr">{pct(value, total)}%</bdi>
        </p>
      </div>
      <span className={cn("metric text-[28px] leading-none", c.text)}>{value}</span>
      {href && <ChevronRight className="size-4 shrink-0 text-ink-muted rtl:rotate-180" />}
    </>
  );
  const cls = cn("flex min-h-16 items-center gap-3 rounded-md border px-3.5 py-3", c.tint);
  return href ? (
    <Link href={href} className={cn(cls, "press transition-colors hover:border-line-strong")}>
      {body}
    </Link>
  ) : (
    <div className={cls}>{body}</div>
  );
}

function Empty({ text }: { text: string }) {
  return <p className="rounded-md border border-dashed border-line-strong/60 py-10 text-center text-[15px] text-ink-muted">{text}</p>;
}

function AnalyticsSkeleton() {
  return (
    <div className="grid gap-12">
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {Array.from({ length: 4 }, (_, i) => (
          <Skeleton key={i} className="h-40" />
        ))}
      </div>
      {Array.from({ length: 3 }, (_, i) => (
        <div key={i} className="grid gap-4">
          <Skeleton className="h-16 w-72" />
          <div className="grid gap-4 lg:grid-cols-2">
            <Skeleton className="h-80" />
            <Skeleton className="h-80" />
          </div>
        </div>
      ))}
    </div>
  );
}
