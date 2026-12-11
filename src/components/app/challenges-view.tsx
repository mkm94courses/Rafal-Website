import { CalendarClock, Check, CircleCheck, Hourglass, Medal, Trophy, X } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import type { Dict } from "@/i18n/dictionaries/ar";
import type { Locale } from "@/i18n/config";
import { fmt, formatDate, formatNumber } from "@/i18n/config";
import { cn } from "@/lib/cn";
import { ChallengeButton } from "@/components/app/challenge-button";
import { EmptyState, PageHeader, SectionTitle } from "@/components/ui/misc";

export type ChallengeStatus = "PENDING" | "APPROVED" | "REJECTED";
export type ChallengeItem = {
  id: string;
  title: string;
  desc: string | null;
  points: number;
  endsAt: Date | null;
  status: ChallengeStatus | null;
};

const DAY = 86_400_000;
// open challenges first, then the ones waiting on the coach, then the closed ones
const order = (s: ChallengeStatus | null) => (s === null ? 0 : s === "PENDING" ? 1 : s === "REJECTED" ? 2 : 3);

/** Trainee challenges page: points summary, how-to steps, and the challenge cards. */
export function ChallengesView({
  locale,
  t,
  points,
  items,
  whatsapp,
  readOnly,
}: {
  locale: Locale;
  t: Dict;
  points: number;
  items: ChallengeItem[];
  whatsapp: string;
  readOnly?: boolean;
}) {
  const a = t.app;
  const n = (v: number) => formatNumber(v, "en");
  const done = items.filter((c) => c.status === "APPROVED").length;
  const waiting = items.filter((c) => c.status === "PENDING").length;
  const sorted = [...items].sort((x, y) => order(x.status) - order(y.status));
  const today = new Date();

  return (
    <div className="grid gap-8 pt-6 lg:pt-10">
      <PageHeader title={a.nav.challenges} sub={a.challengesSub} />

      {/* ── Points summary ── */}
      <section className="card grid overflow-hidden sm:grid-cols-[1fr_auto]">
        <div className="flex items-center gap-5 p-6">
          <span className="grid size-16 shrink-0 place-items-center rounded-md bg-volt-soft text-accent">
            <Trophy className="size-8" />
          </span>
          <div>
            <p className="mono-label text-ink-muted">{a.myPoints}</p>
            <p className="mt-2 flex items-baseline gap-2">
              <span className="metric text-[52px] leading-none">{n(points)}</span>
              <span className="text-[16px] text-ink-muted">{a.points}</span>
            </p>
          </div>
        </div>
        <dl className="grid grid-cols-2 divide-x divide-line border-t border-line sm:border-t-0 sm:border-s">
          <MiniStat icon={CircleCheck} label={a.chCompleted} value={n(done)} />
          <MiniStat icon={Hourglass} label={a.pending} value={n(waiting)} />
        </dl>
      </section>

      {/* ── How it works ── */}
      <section aria-labelledby="ch-how">
        <h2 id="ch-how" className="mono-label mb-3 text-ink-muted">
          {a.chHowTitle}
        </h2>
        <ol className="grid gap-2 sm:grid-cols-3 sm:gap-3">
          {a.chSteps.map((step, i) => (
            <li key={i} className="flex items-start gap-3 rounded-md bg-surface-sunken px-4 py-3 sm:py-4">
              <span className="metric grid size-8 shrink-0 place-items-center rounded-full border border-line-strong text-[14px]">{i + 1}</span>
              <span className="pt-1 text-[15px] leading-relaxed">{step}</span>
            </li>
          ))}
        </ol>
      </section>

      {/* ── Challenges ── */}
      <section>
        <SectionTitle ruled title={a.activeChallenges} action={<span className="metric text-[14px] text-ink-muted">{n(items.length)}</span>} />
        {sorted.length === 0 ? (
          <EmptyState icon={Medal} title={a.noChallenges} />
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {sorted.map((c) => (
              <ChallengeCard key={c.id} c={c} t={t} locale={locale} today={today} whatsapp={whatsapp} readOnly={readOnly} />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

function MiniStat({ icon: Icon, label, value }: { icon: LucideIcon; label: string; value: string }) {
  return (
    <div className="flex flex-col justify-center gap-2 px-6 py-5 sm:min-w-40">
      <dt className="flex items-center gap-1.5 text-[13px] text-ink-muted">
        <Icon className="size-4" />
        {label}
      </dt>
      <dd className="metric text-[28px] leading-none">{value}</dd>
    </div>
  );
}

function ChallengeCard({
  c,
  t,
  locale,
  today,
  whatsapp,
  readOnly,
}: {
  c: ChallengeItem;
  t: Dict;
  locale: Locale;
  today: Date;
  whatsapp: string;
  readOnly?: boolean;
}) {
  const a = t.app;
  const approved = c.status === "APPROVED";
  return (
    <article className="card flex flex-col overflow-hidden">
      <div className="flex items-start gap-4 p-5">
        <div
          className={cn(
            "grid size-18 shrink-0 place-content-center rounded-md text-center",
            approved ? "bg-success-soft text-success" : "bg-volt-soft text-accent",
          )}
        >
          <span className="metric text-[26px] leading-none">{c.points}</span>
          <span className="mt-1 text-[12px] leading-none">{a.points}</span>
        </div>
        <div className="min-w-0 flex-1">
          <h3 className="text-[19px] leading-snug font-bold">{c.title}</h3>
          {c.desc && <p className="mt-1.5 text-[15px] leading-relaxed text-ink-muted">{c.desc}</p>}
          <Deadline endsAt={c.endsAt} today={today} locale={locale} t={t} />
        </div>
      </div>

      <div className="mt-auto border-t border-line bg-surface-sunken/50 p-4">
        {c.status === null ? (
          <>
            <ChallengeButton id={c.id} title={c.title} whatsapp={whatsapp} disabled={readOnly} />
            <p className="mt-2 text-center text-[13px] text-ink-muted">{a.completeHint}</p>
          </>
        ) : c.status === "PENDING" ? (
          <StatusBox tone="warn" icon={Hourglass} title={a.pending} note={a.chPendingNote} />
        ) : approved ? (
          <StatusBox tone="success" icon={Check} title={a.chDone} note={fmt(a.chEarned, { n: c.points })} />
        ) : (
          <StatusBox tone="danger" icon={X} title={a.rejected} note={a.chRejectedNote} />
        )}
      </div>
    </article>
  );
}

const boxTone = {
  warn: "bg-warn-soft text-warn",
  success: "bg-success-soft text-success",
  danger: "bg-danger-soft text-danger",
} as const;

function StatusBox({ tone, icon: Icon, title, note }: { tone: keyof typeof boxTone; icon: LucideIcon; title: string; note: string }) {
  return (
    <div role="status" className={cn("flex min-h-11 items-center gap-3 rounded-sm px-4 py-2.5", boxTone[tone])}>
      <Icon className="size-5 shrink-0" />
      <div className="min-w-0">
        <p className="text-[15px] leading-snug font-bold">{title}</p>
        <p className="text-[13px] leading-snug opacity-85">{note}</p>
      </div>
    </div>
  );
}

function Deadline({ endsAt, today, locale, t }: { endsAt: Date | null; today: Date; locale: Locale; t: Dict }) {
  const a = t.app;
  if (!endsAt) {
    return (
      <p className="mt-3 flex items-center gap-1.5 text-[13px] text-ink-muted">
        <CalendarClock className="size-4" />
        {a.chNoEnd}
      </p>
    );
  }
  const days = Math.ceil((endsAt.getTime() - today.getTime()) / DAY);
  const state = days < 0 ? a.chEnded : days === 0 ? a.chEndsToday : fmt(a.daysLeft, { n: days });
  const soon = days >= 0 && days <= 3;
  return (
    <p className={cn("mt-3 flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px]", soon ? "text-warn" : "text-ink-muted")}>
      <CalendarClock className="size-4 shrink-0" />
      <span className="font-semibold">{state}</span>
      <span aria-hidden>·</span>
      <span className="font-mono text-[12px]">{formatDate(endsAt, locale)}</span>
    </p>
  );
}
