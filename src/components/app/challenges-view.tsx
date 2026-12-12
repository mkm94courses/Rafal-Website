import { CalendarClock, Check, CircleCheck, Flag, Gift, Hourglass, Medal, Target, Trophy, Video, X } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import type { Dict } from "@/i18n/dictionaries/ar";
import type { Locale } from "@/i18n/config";
import { fmt, formatDate, formatNumber, plural } from "@/i18n/config";
import { cn } from "@/lib/cn";
import { ChallengeButton } from "@/components/app/challenge-button";
import { WhatsAppIcon } from "@/components/ui/brand-icons";
import { EmptyState, PageHeader } from "@/components/ui/misc";

export type ChallengeStatus = "PENDING" | "APPROVED" | "REJECTED";
export type ChallengeItem = {
  id: string;
  title: string;
  desc: string | null;
  points: number;
  endsAt: Date | null;
  createdAt: Date;
  status: ChallengeStatus | null;
};

const DAY = 86_400_000;
const n = (v: number) => formatNumber(v, "en");

/** Days until the deadline (negative once it has passed), or null when there is none. */
function daysLeft(endsAt: Date | null, today: Date) {
  return endsAt ? Math.ceil((endsAt.getTime() - today.getTime()) / DAY) : null;
}

/** Trainee challenges page: points hero, how-to steps, then the challenges grouped by where they stand. */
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
  const today = new Date();
  const open = items.filter((c) => c.status === null);
  const review = items.filter((c) => c.status === "PENDING");
  const closed = items.filter((c) => c.status === "APPROVED" || c.status === "REJECTED");
  const done = items.filter((c) => c.status === "APPROVED").length;
  // points still on the table: open challenges whose deadline hasn't passed
  const upForGrabs = open.filter((c) => (daysLeft(c.endsAt, today) ?? 0) >= 0).reduce((s, c) => s + c.points, 0);
  const pct = items.length ? Math.round((done / items.length) * 100) : 0;

  const groups = [
    { key: "open", title: a.chAvailable, icon: Target, list: open },
    { key: "review", title: a.chInReview, icon: Hourglass, list: review },
    { key: "closed", title: a.chFinished, icon: Flag, list: closed },
  ].filter((g) => g.list.length > 0);

  return (
    <div className="grid gap-10 pt-6 lg:pt-10">
      <PageHeader title={a.nav.challenges} sub={a.challengesSub} />

      {/* ── Points hero ── */}
      <section aria-label={a.myPoints} className="card grid overflow-hidden lg:grid-cols-[1.3fr_1fr]">
        <div className="flex flex-col gap-6 p-6 sm:p-8">
          <div className="flex items-center gap-5">
            <span className="grid size-16 shrink-0 place-items-center rounded-md bg-volt text-on-volt">
              <Trophy className="size-8" />
            </span>
            <div className="min-w-0">
              <p className="text-[15px] font-semibold text-ink-muted">{a.myPoints}</p>
              <p className="mt-1 flex items-baseline gap-2">
                <span className="metric text-[56px] leading-none text-accent">{n(points)}</span>
                <span className="text-[17px] font-semibold">{a.points}</span>
              </p>
            </div>
          </div>

          <div>
            <div className="mb-2 flex items-center justify-between gap-3 text-[14px]">
              <span className="font-semibold">{fmt(a.chProgress, { done: n(done), total: n(items.length) })}</span>
              <span className="metric text-ink-muted">{n(pct)}%</span>
            </div>
            <div
              role="progressbar"
              aria-valuenow={pct}
              aria-valuemin={0}
              aria-valuemax={100}
              className="h-2.5 overflow-hidden rounded-full bg-surface-sunken"
            >
              <div className="animate-grow-x h-full origin-left rtl:origin-right rounded-full bg-volt" style={{ width: `${pct}%` }} />
            </div>
          </div>

          {upForGrabs > 0 && (
            <p className="inline-flex w-fit items-center gap-2 rounded-sm bg-volt-soft px-3 py-2 text-[14px] font-semibold text-accent">
              <Gift className="size-4 shrink-0" />
              {fmt(a.chUpForGrabs, { n: n(upForGrabs) })}
            </p>
          )}
        </div>

        <dl className="grid grid-cols-3 divide-x divide-line border-t border-line bg-surface-sunken/40 lg:grid-cols-1 lg:divide-x-0 lg:divide-y lg:border-t-0 lg:border-s">
          <Stat icon={Target} label={a.chAvailable} value={n(open.length)} />
          <Stat icon={Hourglass} label={a.pending} value={n(review.length)} tone={review.length ? "warn" : undefined} />
          <Stat icon={CircleCheck} label={a.chCompleted} value={n(done)} tone={done ? "success" : undefined} />
        </dl>
      </section>

      {/* ── How it works ── */}
      <section aria-labelledby="ch-how">
        <h2 id="ch-how" className="mb-4 text-[18px] font-bold">
          {a.chHowTitle}
        </h2>
        <ol className="grid gap-3 sm:grid-cols-3">
          {a.chSteps.map((step, i) => {
            const Icon = [Target, Video, WhatsAppIcon][i] ?? Target;
            return (
              <li key={i} className="card flex items-center gap-4 p-4 sm:flex-col sm:items-start sm:gap-3 sm:p-5">
                <div className="flex items-center gap-3">
                  <span className="grid size-11 shrink-0 place-items-center rounded-md bg-volt-soft text-accent">
                    <Icon className="size-5" />
                  </span>
                  <span className="metric hidden text-[13px] text-ink-muted sm:inline">0{i + 1}</span>
                </div>
                <p className="text-[16px] leading-relaxed font-semibold">{step}</p>
              </li>
            );
          })}
        </ol>
      </section>

      {/* ── Challenges, grouped ── */}
      {groups.length === 0 ? (
        <EmptyState icon={Medal} title={a.noChallenges} />
      ) : (
        groups.map((g) => (
          <section key={g.key} aria-labelledby={`ch-${g.key}`}>
            <div className="mb-5 flex items-center gap-3 border-b border-line pb-3">
              <g.icon className="size-5 text-accent" />
              <h2 id={`ch-${g.key}`} className="text-[22px] font-bold">
                {g.title}
              </h2>
              <span className="metric grid h-7 min-w-7 place-items-center rounded-sm bg-surface-raised px-2 text-[14px] text-ink-muted">
                {n(g.list.length)}
              </span>
            </div>
            <div className="grid gap-5 md:grid-cols-2">
              {g.list.map((c) => (
                <ChallengeCard key={c.id} c={c} t={t} locale={locale} today={today} whatsapp={whatsapp} readOnly={readOnly} />
              ))}
            </div>
          </section>
        ))
      )}
    </div>
  );
}

const statTone = { warn: "text-warn", success: "text-success" } as const;

function Stat({ icon: Icon, label, value, tone }: { icon: LucideIcon; label: string; value: string; tone?: keyof typeof statTone }) {
  return (
    <div className="flex flex-col-reverse justify-center gap-2 px-4 py-5 sm:px-6 lg:flex-row lg:items-center lg:justify-between">
      <dt className="flex items-center gap-2 text-[14px] text-ink-muted">
        <Icon className="size-4 shrink-0" />
        {label}
      </dt>
      <dd className={cn("metric text-[32px] leading-none", tone ? statTone[tone] : "text-ink")}>{value}</dd>
    </div>
  );
}

const badgeTone = {
  open: "bg-volt-soft text-accent",
  warn: "bg-warn-soft text-warn",
  success: "bg-success-soft text-success",
  danger: "bg-danger-soft text-danger",
  muted: "bg-surface-sunken text-ink-muted",
} as const;

function Badge({ tone, icon: Icon, children }: { tone: keyof typeof badgeTone; icon: LucideIcon; children: React.ReactNode }) {
  return (
    <span className={cn("inline-flex h-8 items-center gap-1.5 rounded-sm px-3 text-[13px] font-bold", badgeTone[tone])}>
      <Icon className="size-4 shrink-0" />
      {children}
    </span>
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
  const days = daysLeft(c.endsAt, today);
  const ended = days !== null && days < 0;
  const soon = days !== null && days >= 0 && days <= 3;
  const finished = c.status === "APPROVED" || c.status === "REJECTED";

  const badge =
    c.status === "APPROVED" ? (
      <Badge tone="success" icon={Check}>{a.chDone}</Badge>
    ) : c.status === "REJECTED" ? (
      <Badge tone="danger" icon={X}>{a.rejected}</Badge>
    ) : c.status === "PENDING" ? (
      <Badge tone="warn" icon={Hourglass}>{a.pending}</Badge>
    ) : ended ? (
      <Badge tone="muted" icon={Flag}>{a.chEnded}</Badge>
    ) : (
      <Badge tone="open" icon={Target}>{a.chOpen}</Badge>
    );

  return (
    <article className={cn("card flex flex-col overflow-hidden transition-colors hover:border-line-strong", finished && "opacity-90")}>
      <div className="flex flex-1 flex-col gap-5 p-5 sm:p-6">
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0">
            <h3 className="text-[20px] leading-snug font-bold sm:text-[22px]">{c.title}</h3>
            {c.desc && <p className="mt-2 text-[15px] leading-relaxed text-ink-muted">{c.desc}</p>}
          </div>
          <div className="shrink-0">{badge}</div>
        </div>

        {/* reward | time left */}
        <div className="mt-auto grid grid-cols-2 divide-x divide-line overflow-hidden rounded-sm bg-surface-sunken">
          <div className="p-4">
            <p className="flex items-center gap-1.5 text-[13px] text-ink-muted">
              <Gift className="size-4 shrink-0" />
              {a.chReward}
            </p>
            <p className="mt-2 flex items-baseline gap-1.5">
              <span dir="ltr" className={cn("metric text-[28px] leading-none", c.status === "APPROVED" ? "text-success" : "text-accent")}>
                +{n(c.points)}
              </span>
              <span className="text-[14px] font-semibold">{a.points}</span>
            </p>
          </div>
          <TimeLeft c={c} days={days} soon={soon} ended={ended} today={today} locale={locale} t={t} />
        </div>
      </div>

      <div className="border-t border-line p-4">
        {c.status === null ? (
          <ChallengeButton id={c.id} title={c.title} whatsapp={whatsapp} disabled={readOnly || ended} />
        ) : c.status === "PENDING" ? (
          <StatusLine tone="warn" icon={Hourglass} text={a.chPendingNote} />
        ) : c.status === "APPROVED" ? (
          <StatusLine tone="success" icon={CircleCheck} text={fmt(a.chEarned, { n: c.points })} />
        ) : (
          <StatusLine tone="danger" icon={X} text={a.chRejectedNote} />
        )}
      </div>
    </article>
  );
}

function TimeLeft({
  c,
  days,
  soon,
  ended,
  today,
  locale,
  t,
}: {
  c: ChallengeItem;
  days: number | null;
  soon: boolean;
  ended: boolean;
  today: Date;
  locale: Locale;
  t: Dict;
}) {
  const a = t.app;
  const head = (
    <p className="flex items-center gap-1.5 text-[13px] text-ink-muted">
      <CalendarClock className="size-4 shrink-0" />
      {a.chTimeLeft}
    </p>
  );
  if (!c.endsAt || days === null) {
    return (
      <div className="p-4">
        {head}
        <p className="mt-2 text-[16px] leading-tight font-bold">{a.chNoDeadline}</p>
      </div>
    );
  }
  const label = ended ? a.chEnded : days === 0 ? a.chEndsToday : plural(days, a.chDaysLeft, locale);
  // share of the challenge window still left, for the bar
  const span = Math.max(c.endsAt.getTime() - c.createdAt.getTime(), DAY);
  const left = Math.min(100, Math.max(0, ((c.endsAt.getTime() - today.getTime()) / span) * 100));
  return (
    <div className="p-4">
      {head}
      <p className={cn("mt-2 text-[16px] leading-tight font-bold", soon ? "text-warn" : ended && "text-ink-muted")}>{label}</p>
      <div className="mt-2.5 h-1.5 overflow-hidden rounded-full bg-line">
        <div className={cn("h-full rounded-full", soon ? "bg-warn" : "bg-ink-muted")} style={{ width: `${left}%` }} />
      </div>
      <p className="metric mt-1.5 text-[12px] text-ink-muted">{formatDate(c.endsAt, locale)}</p>
    </div>
  );
}

const lineTone = {
  warn: "bg-warn-soft text-warn",
  success: "bg-success-soft text-success",
  danger: "bg-danger-soft text-danger",
} as const;

function StatusLine({ tone, icon: Icon, text }: { tone: keyof typeof lineTone; icon: LucideIcon; text: string }) {
  return (
    <p role="status" className={cn("flex min-h-11 items-center justify-center gap-2 rounded-sm px-4 text-[15px] font-semibold", lineTone[tone])}>
      <Icon className="size-5 shrink-0" />
      {text}
    </p>
  );
}
