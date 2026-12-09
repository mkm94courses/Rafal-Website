import Link from "next/link";
import { Suspense } from "react";
import {
  AlarmClock,
  BookOpen,
  CircleCheck,
  Dumbbell,
  Medal,
  Plus,
  RefreshCw,
  Salad,
  UserPlus,
} from "lucide-react";
import { getI18n } from "@/i18n/server";
import { formatDate, formatNumber } from "@/i18n/config";
import { getDashboard, staffGate } from "@/lib/data/admin";
import {
  Badge,
  SectionTitle,
  Skeleton,
  StatTile,
  type Tone,
} from "@/components/ui/misc";
import { cn } from "@/lib/cn";
import { HoverHighlight } from "@/components/motion/hover-highlight";

export default function AdminDashboard() {
  return (
    <Suspense fallback={<DashSkeleton />}>
      <Dashboard />
    </Suspense>
  );
}

async function Dashboard() {
  const { locale, t } = await getI18n();
  const { staff, live } = await staffGate(locale);
  const d = live ? await getDashboard() : null;
  const a = t.admin;
  const base = `/${locale}/admin`;

  type Item = {
    id: string;
    name: string;
    tag: string;
    tone: Tone;
    href: string;
    meta?: string;
  };
  const attention: Item[] = d
    ? [
        ...d.recentRenewals.map((r) => ({
          id: "r" + r.id,
          name: r.profile.fullName,
          tag: a.attentionItems.renewal,
          tone: "accent" as Tone,
          href: `${base}/subscribers/${r.profileId}`,
          meta: locale === "ar" ? r.plan.nameAr : r.plan.nameEn,
        })),
        ...d.toPrepare.map((s) => ({
          id: "p" + s.id,
          name: s.profile.fullName,
          tag: a.attentionItems.prepare,
          tone: "ink" as Tone,
          href: `${base}/subscribers/${s.profileId}`,
          meta: formatDate(s.createdAt, locale),
        })),
        ...d.expired.map((s) => ({
          id: "e" + s.id,
          name: s.profile.fullName,
          tag: a.attentionItems.expired,
          tone: "danger" as Tone,
          href: `${base}/subscribers/${s.profileId}`,
          meta: s.endDate ? formatDate(s.endDate, locale) : "",
        })),
        ...d.inactive.map((s) => ({
          id: "i" + s.profileId,
          name: s.profile.fullName,
          tag: a.attentionItems.inactive,
          tone: "muted" as Tone,
          href: `${base}/subscribers/${s.profileId}`,
        })),
      ]
    : [];
  const maxWeek = Math.max(1, ...(d?.week.map((w) => w.count) ?? [1]));
  const totalPlan = Math.max(
    1,
    d?.plans.reduce((s, p) => s + p._count.subscriptions, 0) ?? 1,
  );
  // Greeting by Baghdad time
  const hour = Number(
    new Intl.DateTimeFormat("en-GB", {
      hour: "2-digit",
      hourCycle: "h23",
      timeZone: "Asia/Baghdad",
    }).format(new Date()),
  );
  const greeting = hour >= 4 && hour < 12 ? a.goodMorning : a.goodEvening;
  const rise = (ms: number) => ({
    className: "animate-rise",
    style: { animationDelay: `${ms}ms` },
  });

  return (
    <div data-own-motion className="grid gap-6">
      <header className="intro rule flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="mono-label text-ink-muted">{greeting}</p>
          <h1 className="mt-1 text-[32px] md:text-[40px]">
            {staff?.fullName ?? a.panel}
          </h1>
        </div>
        <Badge>
          {formatDate(new Date(), locale, {
            weekday: "long",
            day: "numeric",
            month: "long",
          })}
        </Badge>
      </header>

      <section className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatTile
          delay={60}
          href={`${base}/subscribers?status=ACTIVE`}
          label={a.cards.active}
          value={formatNumber(d?.active ?? 0, "en")}
          icon={CircleCheck}
        />
        <StatTile
          delay={120}
          href={`${base}/subscribers?status=expiring`}
          label={a.cards.expiring}
          value={formatNumber(d?.expiring ?? 0, "en")}
          icon={AlarmClock}
        />
        <StatTile
          delay={180}
          href={`${base}/subscribers`}
          label={a.cards.renewal}
          value={formatNumber(d?.renewals ?? 0, "en")}
          icon={RefreshCw}
        />
        <StatTile
          delay={240}
          href={`${base}/subscribers?status=awaiting`}
          label={a.cards.new}
          value={formatNumber(d?.fresh ?? 0, "en")}
          icon={UserPlus}
        />
      </section>

      <div className="grid gap-6 lg:grid-cols-[1.4fr_1fr]">
        <section {...rise(300)} className="card animate-rise p-5">
          <SectionTitle
            ruled
            title={a.attention}
            action={
              <Link
                href={`${base}/subscribers`}
                className="flex min-h-11 items-center text-[15px] text-ink underline underline-offset-4 hover:text-accent"
              >
                {t.common.seeAll}
              </Link>
            }
          />
          {attention.length === 0 ? (
            <div className="grid place-items-center gap-2 py-10 text-center">
              <CircleCheck className="size-8 text-ink-muted" />
              <p className="text-[15px] text-ink-muted">{a.allClear}</p>
            </div>
          ) : (
            <HoverHighlight className="-mx-3">
              <ul className="divide-y divide-line">
                {attention.slice(0, 8).map((it, i) => (
                  <li key={it.id} {...rise(360 + i * 50)}>
                    <Link
                      href={it.href}
                      data-hl
                      className="press relative z-10 flex min-h-14 items-center gap-3 px-3 py-3"
                    >
                      <span className="grid size-10 shrink-0 place-items-center rounded-full border border-line-strong font-semibold">
                        {it.name.charAt(0)}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[15px] font-medium">
                          {it.name}
                        </p>
                        {it.meta && (
                          <p className="truncate font-mono text-[12px] text-ink-muted">
                            {it.meta}
                          </p>
                        )}
                      </div>
                      <Badge tone={it.tone}>{it.tag}</Badge>
                    </Link>
                  </li>
                ))}
              </ul>
            </HoverHighlight>
          )}
        </section>

        <div className="grid gap-6">
          <section {...rise(380)} className="card animate-rise p-5">
            <SectionTitle ruled title={a.weekWorkouts} />
            <HoverHighlight
              className="-mx-1 flex h-40 items-end gap-1"
              plateClassName="bg-volt-soft/70"
            >
              {(
                d?.week ??
                Array.from({ length: 7 }, (_, i) => ({
                  key: String(i),
                  weekday: i,
                  count: 0,
                }))
              ).map((w, i, arr) => (
                <div
                  key={w.key}
                  data-hl
                  className="group relative z-10 flex h-full flex-1 flex-col items-center justify-end gap-2 px-1 pb-1"
                >
                  <span className="font-mono text-[11px] text-ink-muted transition-colors duration-200 group-hover:text-ink">
                    {w.count}
                  </span>
                  <div
                    className={cn(
                      "w-full origin-bottom animate-grow-y rounded-t-sm transition-colors duration-200",
                      i === arr.length - 1
                        ? "bg-ink"
                        : "bg-line-strong/60 group-hover:bg-ink",
                    )}
                    style={{
                      height: `${Math.max(6, (w.count / maxWeek) * 100)}%`,
                      animationDelay: `${450 + i * 60}ms`,
                    }}
                  />
                  <span className="text-[11px] text-ink-muted">
                    {t.app.weekDays[w.weekday].slice(0, 3)}
                  </span>
                </div>
              ))}
            </HoverHighlight>
          </section>

          <section {...rise(460)} className="card animate-rise p-5">
            <SectionTitle ruled title={a.packages} />
            {d?.plans.length ? (
              <ul className="grid gap-3">
                {d.plans.map((p) => (
                  <li key={p.id}>
                    <div className="mb-1.5 flex justify-between text-[15px]">
                      <span className="truncate">
                        {locale === "ar" ? p.nameAr : p.nameEn}
                      </span>
                      <span className="font-mono text-ink-muted">
                        {p._count.subscriptions}
                      </span>
                    </div>
                    <div className="h-1 overflow-hidden rounded-sm bg-line">
                      <div
                        className="h-full animate-grow-x bg-ink ltr:origin-left rtl:origin-right"
                        style={{
                          width: `${(p._count.subscriptions / totalPlan) * 100}%`,
                          animationDelay: "600ms",
                        }}
                      />
                    </div>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="py-4 text-center text-[15px] text-ink-muted">
                {t.common.noData}
              </p>
            )}
          </section>
        </div>
      </div>

      <section {...rise(520)} className="animate-rise">
        <SectionTitle ruled title={a.shortcuts} />
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
          {[
            {
              href: `${base}/courses?new=1`,
              icon: BookOpen,
              label: a.shortcutItems.newCourse,
            },
            {
              href: `${base}/nutrition?new=1`,
              icon: Salad,
              label: a.shortcutItems.newDiet,
            },
            {
              href: `${base}/challenges`,
              icon: Medal,
              label: a.shortcutItems.newChallenge,
            },
            {
              href: `${base}/exercises`,
              icon: Dumbbell,
              label: a.shortcutItems.exercise,
            },
          ].map((s) => (
            <Link
              key={s.href}
              href={s.href}
              className="group card lift press flex min-h-16 items-center gap-3 p-4 hover:bg-volt-soft"
            >
              <Plus className="size-5 shrink-0 text-ink-muted transition-[rotate,color] duration-300 group-hover:rotate-90 group-hover:text-accent" />
              <span className="text-[15px] font-medium">{s.label}</span>
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}

function DashSkeleton() {
  return (
    <div className="grid gap-6">
      <Skeleton className="h-14 w-64" />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {Array.from({ length: 4 }, (_, i) => (
          <Skeleton key={i} className="h-28" />
        ))}
      </div>
      <div className="grid gap-6 lg:grid-cols-2">
        <Skeleton className="h-80" />
        <Skeleton className="h-80" />
      </div>
    </div>
  );
}
