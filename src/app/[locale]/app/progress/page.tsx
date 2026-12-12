import { Suspense } from "react";
import { ArrowDown, ArrowUp, Minus, TrendingDown, TrendingUp, Weight } from "lucide-react";
import { getI18n } from "@/i18n/server";
import { fmt, formatDate, formatNumber } from "@/i18n/config";
import { db } from "@/lib/db";
import { getTrainee, requireAppPage } from "@/lib/data/trainee";
import { AddWeightForm } from "@/components/app/add-weight";
import { WeightChart } from "@/components/app/weight-chart";
import { EmptyState, Skeleton } from "@/components/ui/misc";
import { cn } from "@/lib/cn";
import { SubscriptionGate } from "@/components/app/subscription-gate";

export default function ProgressPage() {
  return (
    <Suspense fallback={<ProgressSkeleton />}>
      <Progress />
    </Suspense>
  );
}

async function Progress() {
  const { locale, t } = await getI18n();
  await requireAppPage("progress", locale);
  const me = await getTrainee(locale);
  if (me?.blocked) return <SubscriptionGate me={me} />;
  const [entries, intake] = me
    ? await Promise.all([
        db.weightEntry.findMany({ where: { profileId: me.profile.id }, orderBy: [{ date: "asc" }, { id: "asc" }] }),
        db.intake.findUnique({ where: { profileId: me.profile.id }, select: { targetWeightKg: true, weightKg: true } }),
      ])
    : [[], null];

  const p = t.app.prog;
  const start = intake?.weightKg ?? entries[0]?.weightKg ?? null;
  const goal = intake?.targetWeightKg ?? null;
  const current = entries.at(-1)?.weightKg ?? null;
  const diff = start != null && current != null ? current - start : null;
  // which way is good: towards the goal (losing when the goal is lighter, gaining when heavier)
  const wantDown = goal != null && start != null ? goal < start : true;
  const good = (d: number) => (d === 0 ? null : wantDown ? d < 0 : d > 0);
  const kg = (v: number) => formatNumber(Number(v.toFixed(1)), locale);
  const signed = (v: number) => `${v > 0 ? "+" : v < 0 ? "−" : ""}${kg(Math.abs(v))}`;
  const remaining = goal != null && current != null ? Math.abs(current - goal) : null;
  const share =
    goal != null && start != null && current != null && start !== goal ? Math.min(100, Math.max(0, Math.round(((start - current) / (start - goal)) * 100))) : null;

  return (
    <div className="grid gap-6 pt-6 lg:gap-8 lg:pt-10">
      {/* ── Header ── */}
      <header className="rule pb-5">
        <p className="text-[15px] font-medium text-ink-muted">{t.app.nav.progress}</p>
        <h1 className="mt-1 text-[30px] leading-tight font-bold md:text-[38px]">{t.app.weightLog}</h1>
      </header>

      {/* ── Where the trainee is: current weight, how far it moved, and the way to the goal ── */}
      <section className="card overflow-hidden border-volt/40 bg-linear-to-br from-volt-soft to-surface-raised to-70% p-4 md:p-5 rtl:bg-linear-to-bl">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div className="min-w-0">
            <p className="text-[14px] font-semibold text-ink-muted">{t.app.currentWeight}</p>
            <p className="mt-1 flex items-baseline gap-2">
              <span className="metric text-[44px] leading-none md:text-[50px]">{current != null ? kg(current) : "—"}</span>
              <span className="text-[16px] font-semibold text-ink-muted">{t.common.kg}</span>
            </p>
            {diff != null && entries.length > 0 && (
              <p
                className={cn(
                  "mt-2 inline-flex items-center gap-1.5 rounded-sm px-2.5 py-1 text-[14px] font-semibold",
                  good(diff) === true ? "bg-success/15 text-success" : good(diff) === false ? "bg-danger/15 text-danger" : "bg-surface/60 text-ink-muted",
                )}
              >
                {diff < 0 ? <TrendingDown className="size-4" /> : diff > 0 ? <TrendingUp className="size-4" /> : <Minus className="size-4" />}
                <bdi dir="ltr">{signed(diff)}</bdi> {t.common.kg} {p.sinceStart}
              </p>
            )}
          </div>
          <dl className="grid shrink-0 grid-cols-3 divide-x divide-line rounded-md border border-line bg-surface/50 md:min-w-80">
            <Stat label={t.app.startWeight} value={start != null ? kg(start) : "—"} unit={t.common.kg} />
            <Stat label={t.app.targetWeight} value={goal != null ? kg(goal) : "—"} unit={t.common.kg} />
            <Stat label={p.remaining} value={remaining != null ? kg(remaining) : "—"} unit={t.common.kg} />
          </dl>
        </div>
        {share != null && (
          <div className="mt-4 grid gap-2">
            <p className="text-[14px] font-semibold">{share >= 100 ? p.reached : fmt(p.toGoal, { p: share })}</p>
            <div className="h-2 overflow-hidden rounded-full bg-surface/70" role="progressbar" aria-valuenow={share} aria-valuemin={0} aria-valuemax={100}>
              <div className="animate-grow-x h-full rounded-full ltr:origin-left rtl:origin-right bg-volt" style={{ width: `${share}%` }} />
            </div>
          </div>
        )}
      </section>

      {/* ── Log a reading ── */}
      <AddWeightForm disabled={me?.expired} />

      {/* ── The curve ── */}
      <section className="card p-4 md:p-5">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
          <h2 className="text-[18px] font-bold">{t.app.weightChart}</h2>
          {/* what the colours mean: the start weight is the middle line */}
          {start != null && entries.length > 0 && (
            <ul className="flex flex-wrap gap-x-4 gap-y-1 text-[13px] text-ink-muted">
              <li className="flex items-center gap-1.5">
                <span className="h-0.5 w-4 rounded-full bg-ink" aria-hidden />
                {p.base}
              </li>
              <li className="flex items-center gap-1.5">
                <span className="size-2.5 rounded-full bg-success" aria-hidden />
                {p.good}
              </li>
              <li className="flex items-center gap-1.5">
                <span className="size-2.5 rounded-full bg-danger" aria-hidden />
                {p.bad}
              </li>
            </ul>
          )}
        </div>
        {entries.length ? (
          <WeightChart
            base={start}
            goal={goal}
            wantDown={wantDown}
            baseLabel={p.base}
            goalLabel={p.goal}
            points={entries.map((e) => ({ v: e.weightKg, label: formatDate(e.date, locale, { year: undefined }) }))}
          />
        ) : (
          <EmptyState icon={Weight} title={t.app.noWeights} className="border-0" />
        )}
      </section>

      {/* ── Every reading, newest first, with how it moved from the one before ── */}
      {entries.length > 0 && (
        <section className="card overflow-hidden">
          <h2 className="px-4 pt-4 pb-2 text-[18px] font-bold md:px-5">{t.app.readings}</h2>
          <ul>
            {[...entries].reverse().map((e, i, list) => {
              const before = list[i + 1];
              const d = before ? e.weightKg - before.weightKg : null;
              const g = d == null ? null : good(d);
              return (
                <li key={e.id} className="flex items-center gap-3 border-t border-line px-4 py-3 md:px-5">
                  <span
                    className={cn(
                      "grid size-9 shrink-0 place-items-center rounded-md",
                      g === true ? "bg-success/15 text-success" : g === false ? "bg-danger/15 text-danger" : "bg-surface-sunken text-ink-muted",
                    )}
                    aria-hidden
                  >
                    {d == null || d === 0 ? <Minus className="size-4" /> : d < 0 ? <ArrowDown className="size-4" /> : <ArrowUp className="size-4" />}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="font-mono text-[15px] font-semibold">{formatDate(e.date, locale)}</p>
                    <p className="text-[13px] text-ink-muted">
                      {d == null ? (
                        p.first
                      ) : (
                        <>
                          <bdi dir="ltr">{signed(d)}</bdi> {t.common.kg} {p.fromPrev}
                        </>
                      )}
                    </p>
                  </div>
                  <p className="shrink-0">
                    <span className="metric text-[22px]">{kg(e.weightKg)}</span>
                    <span className="ms-1 text-[13px] text-ink-muted">{t.common.kg}</span>
                  </p>
                </li>
              );
            })}
          </ul>
        </section>
      )}
    </div>
  );
}

function Stat({ label, value, unit }: { label: string; value: string; unit: string }) {
  return (
    <div className="flex flex-col-reverse items-center gap-1.5 px-3 py-3 text-center">
      <dt className="text-[12px] text-ink-muted">{label}</dt>
      <dd className="text-[22px] leading-none">
        <span className="metric">{value}</span>
        <span className="ms-1 text-[12px] text-ink-muted">{unit}</span>
      </dd>
    </div>
  );
}

function ProgressSkeleton() {
  return (
    <div className="grid gap-6 pt-6 lg:gap-8 lg:pt-10">
      <div className="grid gap-2 border-b border-line pb-5">
        <Skeleton className="h-4 w-32" />
        <Skeleton className="h-10 w-64" />
      </div>
      <Skeleton className="h-40" />
      <Skeleton className="h-24" />
      <Skeleton className="h-72" />
    </div>
  );
}
