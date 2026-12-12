import Link from "next/link";
import { Suspense } from "react";
import type { Metadata } from "next";
import {
  CalendarClock,
  Check,
  CircleCheck,
  Coins,
  History,
  Hourglass,
  Inbox,
  Pause,
  Play,
  Target,
  Trophy,
  X,
} from "lucide-react";
import { getI18n } from "@/i18n/server";
import type { Locale } from "@/i18n/config";
import { fmt, formatDate, formatNumber, localName } from "@/i18n/config";
import { cn } from "@/lib/cn";
import { db } from "@/lib/db";
import { staffGate } from "@/lib/data/admin";
import { reviewSubmission, saveChallenge, toggleChallenge } from "@/app/actions/admin";
import { AddPanel, F } from "@/components/admin/ui";
import { SubmitButton } from "@/components/ui/submit-button";
import { EmptyState, PageHeader, SectionHead, Skeleton, StatTile } from "@/components/ui/misc";
import { DateField } from "@/components/ui/date-field";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t.admin.nav.challenges };
}

export default async function ChallengesPage({ searchParams }: PageProps<"/[locale]/admin/challenges">) {
  const { t } = await getI18n();
  return (
    <div>
      <PageHeader title={t.admin.nav.challenges} sub={t.admin.challengesSub} />
      <Suspense
        fallback={
          <div className="grid gap-6">
            <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
              {[0, 1, 2, 3].map((i) => (
                <Skeleton key={i} className="h-24" />
              ))}
            </div>
            <Skeleton className="h-72" />
          </div>
        }
      >
        <Challenges searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

const DAY = 86_400_000;
type Status = "PENDING" | "APPROVED" | "REJECTED";

async function Challenges({ searchParams }: { searchParams: PageProps<"/[locale]/admin/challenges">["searchParams"] }) {
  const { locale, t } = await getI18n();
  const [{ live }, sp] = await Promise.all([staffGate(locale), searchParams]);
  const a = t.admin;
  const [challenges, pending, log, counts] = live
    ? await Promise.all([
        db.challenge.findMany({ orderBy: [{ isActive: "desc" }, { createdAt: "desc" }] }),
        db.challengeSubmission.findMany({
          where: { status: "PENDING" },
          include: { challenge: true, profile: { select: { id: true, fullName: true, fullNameEn: true } } },
          orderBy: { createdAt: "asc" },
        }),
        db.challengeSubmission.findMany({
          where: { status: { not: "PENDING" } },
          include: { challenge: true, profile: { select: { id: true, fullName: true, fullNameEn: true } } },
          orderBy: { reviewedAt: "desc" },
          take: 20,
        }),
        db.challengeSubmission.groupBy({ by: ["challengeId", "status"], _count: { _all: true } }),
      ])
    : [[], [], [], []];

  // per-challenge request counts by status, and the page totals
  const per = new Map<string, Record<Status, number>>();
  for (const row of counts) {
    const m = per.get(row.challengeId) ?? { PENDING: 0, APPROVED: 0, REJECTED: 0 };
    m[row.status as Status] = row._count._all;
    per.set(row.challengeId, m);
  }
  const approvedTotal = counts.filter((r) => r.status === "APPROVED").reduce((s, r) => s + r._count._all, 0);
  const awarded = challenges.reduce((s, c) => s + c.points * (per.get(c.id)?.APPROVED ?? 0), 0);
  const activeCount = challenges.filter((c) => c.isActive).length;

  const title = (c: { titleAr: string; titleEn: string }) => (locale === "ar" ? c.titleAr : c.titleEn || c.titleAr);
  const desc = (c: { descAr: string | null; descEn: string | null }) => (locale === "ar" ? c.descAr : c.descEn || c.descAr);
  const n = (v: number) => formatNumber(v, "en");
  const sub = `/${locale}/admin/subscribers`;
  const today = new Date();

  return (
    <div className="grid gap-12">
      {/* ── Summary ── */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatTile delay={40} label={a.chStats.active} value={n(activeCount)} icon={Target} />
        <StatTile delay={90} label={a.chStats.pending} value={n(pending.length)} icon={Hourglass} accent={pending.length > 0} />
        <StatTile delay={140} label={a.chStats.approved} value={n(approvedTotal)} icon={CircleCheck} />
        <StatTile delay={190} label={a.chStats.awarded} value={n(awarded)} icon={Coins} />
      </div>

      {/* ── 01 Requests waiting for review ── */}
      <section>
        <SectionHead
          index="01"
          icon={Inbox}
          title={a.requests}
          sub={a.chRequestsSub}
          action={pending.length > 0 ? <CountPill value={n(pending.length)} tone="accent" /> : undefined}
        />
        {pending.length === 0 ? (
          <div className="card flex items-center gap-4 p-5">
            <span className="grid size-11 shrink-0 place-items-center rounded-full bg-success-soft text-success">
              <CircleCheck className="size-5" />
            </span>
            <div>
              <p className="font-semibold">{a.noRequests}</p>
              <p className="text-[14px] text-ink-muted">{a.chNoRequestsSub}</p>
            </div>
          </div>
        ) : (
          <ul className="card divide-y divide-line">
            {pending.map((s) => (
              <li key={s.id} className="flex flex-col gap-4 p-4 sm:flex-row sm:items-center sm:px-5">
                <div className="flex min-w-0 flex-1 items-center gap-3">
                  <Avatar name={localName(s.profile.fullName, s.profile.fullNameEn, locale)} />
                  <div className="min-w-0 flex-1">
                    <Link
                      href={`${sub}/${s.profile.id}`}
                      className="block truncate text-[16px] font-semibold transition-colors duration-150 hover:text-accent"
                    >
                      {localName(s.profile.fullName, s.profile.fullNameEn, locale)}
                    </Link>
                    <p className="truncate text-[14px] text-ink-muted">{title(s.challenge)}</p>
                  </div>
                  <div className="shrink-0 text-end">
                    <PointsPill points={s.challenge.points} unit={a.chPointsUnit} />
                    <p className="mt-1 font-mono text-[12px] text-ink-muted">{formatDate(s.createdAt, locale)}</p>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2 sm:flex sm:shrink-0">
                  <form action={reviewSubmission} className="contents">
                    <input type="hidden" name="id" value={s.id} />
                    <SubmitButton name="status" value="APPROVED" size="sm" className="w-full sm:w-auto">
                      <Check className="size-4" />
                      {a.approve}
                    </SubmitButton>
                  </form>
                  <form action={reviewSubmission} className="contents">
                    <input type="hidden" name="id" value={s.id} />
                    <SubmitButton name="status" value="REJECTED" size="sm" variant="danger" className="w-full sm:w-auto">
                      <X className="size-4" />
                      {a.reject}
                    </SubmitButton>
                  </form>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* ── 02 Challenges ── */}
      <section>
        <SectionHead
          index="02"
          icon={Trophy}
          title={a.nav.challenges}
          sub={a.chListSub}
          action={<CountPill value={n(challenges.length)} />}
        />

        <AddPanel label={a.newChallenge} open={sp.new === "1" || (live && challenges.length === 0)} className="mb-5">
          <form action={saveChallenge} className="grid gap-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <F label={a.titleAr}>
                <input name="titleAr" required className="input" />
              </F>
              <F label={a.titleEn}>
                <input name="titleEn" dir="ltr" className="input text-start" />
              </F>
              <F label={a.descAr}>
                <textarea name="descAr" rows={2} className="input" />
              </F>
              <F label={a.descEn}>
                <textarea name="descEn" rows={2} dir="ltr" className="input" />
              </F>
              <F label={a.points}>
                <input name="points" type="number" min={1} defaultValue={10} dir="ltr" className="input font-mono" />
              </F>
              <F label={a.endsAt}>
                <DateField name="endsAt" />
              </F>
            </div>
            <SubmitButton className="justify-self-start">{a.newChallenge}</SubmitButton>
          </form>
        </AddPanel>

        {challenges.length === 0 ? (
          <EmptyState icon={Trophy} title={t.common.noData} />
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {challenges.map((c) => {
              const m = per.get(c.id) ?? { PENDING: 0, APPROVED: 0, REJECTED: 0 };
              const d = desc(c);
              return (
                <article key={c.id} className={cn("card flex flex-col overflow-hidden", !c.isActive && "bg-surface")}>
                  {/* head: points block + title */}
                  <div className="flex items-start gap-4 p-5">
                    <div
                      className={cn(
                        "grid size-18 shrink-0 place-content-center rounded-md text-center",
                        c.isActive ? "bg-volt-soft text-accent" : "bg-surface-sunken text-ink-muted",
                      )}
                    >
                      <span className="metric text-[26px] leading-none">{n(c.points)}</span>
                      <span className="mt-1 text-[12px] leading-none">{a.chPointsUnit}</span>
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-3">
                        <h3 className={cn("text-[19px] leading-snug font-bold", !c.isActive && "text-ink-muted")}>{title(c)}</h3>
                        <StatusPill active={c.isActive} label={c.isActive ? a.active : a.inactive} />
                      </div>
                      {d && <p className="mt-1.5 text-[15px] leading-relaxed text-ink-muted">{d}</p>}
                    </div>
                  </div>

                  {/* request counts */}
                  <dl className="grid grid-cols-3 divide-x divide-line border-y border-line bg-surface-sunken/50">
                    <Count label={a.chPending} value={n(m.PENDING)} tone={m.PENDING ? "ink" : "muted"} />
                    <Count label={a.approved} value={n(m.APPROVED)} tone={m.APPROVED ? "success" : "muted"} />
                    <Count label={a.rejected} value={n(m.REJECTED)} tone={m.REJECTED ? "danger" : "muted"} />
                  </dl>

                  {/* footer: deadline + toggle */}
                  <div className="mt-auto flex items-center justify-between gap-3 px-5 py-3">
                    <Deadline endsAt={c.endsAt} today={today} locale={locale} labels={a} />
                    <form action={toggleChallenge}>
                      <input type="hidden" name="id" value={c.id} />
                      <SubmitButton size="sm" variant="secondary">
                        {c.isActive ? <Pause className="size-4" /> : <Play className="size-4" />}
                        {c.isActive ? a.pause : a.resume}
                      </SubmitButton>
                    </form>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* ── 03 Review log ── */}
      {log.length > 0 && (
        <section>
          <SectionHead index="03" icon={History} title={a.log} sub={a.chLogSub} />
          <ul className="card divide-y divide-line">
            {log.map((s) => {
              const ok = s.status === "APPROVED";
              return (
                <li key={s.id} className="flex items-center gap-3 px-4 py-3 sm:px-5">
                  <Avatar name={localName(s.profile.fullName, s.profile.fullNameEn, locale)} />
                  <div className="min-w-0 flex-1">
                    <Link
                      href={`${sub}/${s.profile.id}`}
                      className="block truncate font-medium transition-colors duration-150 hover:text-accent"
                    >
                      {localName(s.profile.fullName, s.profile.fullNameEn, locale)}
                    </Link>
                    <p className="truncate text-[14px] text-ink-muted">{title(s.challenge)}</p>
                  </div>
                  {s.reviewedAt && (
                    <span className="hidden shrink-0 font-mono text-[12px] text-ink-muted sm:block">{formatDate(s.reviewedAt, locale)}</span>
                  )}
                  <span
                    className={cn(
                      "inline-flex min-w-20 shrink-0 items-center justify-center gap-1.5 rounded-full px-3 py-1 text-[13px] font-semibold",
                      ok ? "bg-success-soft text-success" : "bg-danger-soft text-danger",
                    )}
                  >
                    {ok ? <Check className="size-3.5" /> : <X className="size-3.5" />}
                    <span>{ok ? a.approved : a.rejected}</span>
                  </span>
                </li>
              );
            })}
          </ul>
        </section>
      )}
    </div>
  );
}

/* ───────────── small pieces ───────────── */

function Avatar({ name }: { name: string }) {
  return (
    <span className="grid size-10 shrink-0 place-items-center rounded-full border border-line-strong text-[15px] font-semibold">
      {name.charAt(0)}
    </span>
  );
}

function CountPill({ value, tone = "muted" }: { value: string; tone?: "accent" | "muted" }) {
  return (
    <span
      className={cn(
        "metric grid h-8 min-w-8 place-items-center rounded-full px-2.5 text-[15px] leading-none",
        tone === "accent" ? "bg-volt-soft text-accent" : "bg-surface-sunken text-ink-muted",
      )}
    >
      {value}
    </span>
  );
}

function PointsPill({ points, unit }: { points: number; unit: string }) {
  return (
    <span className="inline-flex items-baseline gap-1 rounded-sm bg-volt-soft px-2 py-1 text-accent">
      <span className="metric text-[15px] leading-none" dir="ltr">
        +{points}
      </span>
      <span className="text-[12px] leading-none">{unit}</span>
    </span>
  );
}

function StatusPill({ active, label }: { active: boolean; label: string }) {
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1 text-[12px] font-semibold",
        active ? "bg-success-soft text-success" : "bg-surface-sunken text-ink-muted",
      )}
    >
      <span className={cn("size-1.5 rounded-full", active ? "bg-success" : "bg-ink-muted")} />
      {label}
    </span>
  );
}

const countTone = { ink: "text-ink", success: "text-success", danger: "text-danger", muted: "text-ink-muted" } as const;

function Count({ label, value, tone }: { label: string; value: string; tone: keyof typeof countTone }) {
  return (
    <div className="px-4 py-3 text-center">
      <dd className={cn("metric text-[22px] leading-none", countTone[tone])}>{value}</dd>
      <dt className="mt-1.5 text-[12px] text-ink-muted">{label}</dt>
    </div>
  );
}

function Deadline({
  endsAt,
  today,
  locale,
  labels,
}: {
  endsAt: Date | null;
  today: Date;
  locale: Locale;
  labels: { chNoEnd: string; chEnded: string; chEndsToday: string; chDaysLeft: string };
}) {
  if (!endsAt) {
    return (
      <span className="flex items-center gap-1.5 text-[13px] text-ink-muted">
        <CalendarClock className="size-4" />
        {labels.chNoEnd}
      </span>
    );
  }
  const days = Math.ceil((endsAt.getTime() - today.getTime()) / DAY);
  const state = days < 0 ? labels.chEnded : days === 0 ? labels.chEndsToday : fmt(labels.chDaysLeft, { n: days });
  const soon = days >= 0 && days <= 3;
  return (
    <span className="flex min-w-0 items-center gap-2">
      <CalendarClock className={cn("size-4 shrink-0", soon ? "text-warn" : "text-ink-muted")} />
      <span className="min-w-0">
        <span className={cn("block text-[14px] font-semibold", days < 0 ? "text-ink-muted" : soon ? "text-warn" : "text-ink")}>{state}</span>
        <span className="block font-mono text-[12px] text-ink-muted">{formatDate(endsAt, locale)}</span>
      </span>
    </span>
  );
}
