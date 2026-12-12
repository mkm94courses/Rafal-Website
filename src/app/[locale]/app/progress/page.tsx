import { Suspense } from "react";
import { TrendingDown, TrendingUp, Weight } from "lucide-react";
import { getI18n } from "@/i18n/server";
import { dirOf, formatDate, formatNumber } from "@/i18n/config";
import { db } from "@/lib/db";
import { getTrainee, requireAppPage } from "@/lib/data/trainee";
import { AddWeightForm } from "@/components/app/add-weight";
import { WeightChart } from "@/components/app/weight-chart";
import { EmptyState, PageHeader, SectionTitle, Skeleton, StatTile } from "@/components/ui/misc";
import { cn } from "@/lib/cn";
import { SubscriptionGate } from "@/components/app/subscription-gate";

export default function ProgressPage() {
  return (
    <Suspense fallback={<div className="grid gap-4 pt-10"><Skeleton className="h-10 w-48" /><Skeleton className="h-24" /><Skeleton className="h-64" /></div>}>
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
        db.weightEntry.findMany({ where: { profileId: me.profile.id }, orderBy: { date: "asc" } }),
        db.intake.findUnique({ where: { profileId: me.profile.id }, select: { targetWeightKg: true, weightKg: true } }),
      ])
    : [[], null];

  const start = intake?.weightKg ?? entries[0]?.weightKg;
  const current = entries.at(-1)?.weightKg;
  const diff = start != null && current != null ? current - start : null;
  const fmtKg = (v?: number | null) => (v == null ? "—" : `${formatNumber(Number(v.toFixed(1)), locale)}`);

  return (
    <div className="grid gap-6 pt-6 lg:pt-10">
      <PageHeader title={t.app.weightLog} />

      <div className="grid grid-cols-3 gap-3">
        <StatTile label={t.app.startWeight} value={fmtKg(start)} hint={t.common.kg} />
        <StatTile label={t.app.currentWeight} value={fmtKg(current)} hint={t.common.kg} accent />
        <StatTile label={t.app.targetWeight} value={fmtKg(intake?.targetWeightKg)} hint={t.common.kg} />
      </div>

      <AddWeightForm disabled={me?.expired} />

      <section className="card p-5">
        <SectionTitle
          title={t.app.weightChart}
          action={
            diff != null && (
              <span className={cn("inline-flex items-center gap-1 text-sm font-semibold", diff <= 0 ? "text-success" : "text-ink")}>
                {diff <= 0 ? <TrendingDown className="size-4" /> : <TrendingUp className="size-4" />}
                {diff > 0 ? "+" : ""}
                {formatNumber(Number(diff.toFixed(1)), locale)} {t.common.kg}
              </span>
            )
          }
        />
        {entries.length ? (
          <WeightChart
            dir={dirOf(locale)}
            target={intake?.targetWeightKg}
            points={entries.map((e) => ({ v: e.weightKg, label: formatDate(e.date, locale) }))}
          />
        ) : (
          <EmptyState icon={Weight} title={t.app.noWeights} className="border-0" />
        )}
      </section>

      {entries.length > 0 && (
        <section className="card overflow-hidden">
          <div className="p-5 pb-2">
            <SectionTitle title={t.app.readings} className="mb-0" />
          </div>
          <table className="w-full text-sm">
            <thead className="text-xs text-ink-muted">
              <tr className="border-b border-line">
                <th className="px-5 py-3 text-start font-medium">{t.app.date}</th>
                <th className="px-5 py-3 text-start font-medium">{t.app.weightKg}</th>
                <th className="px-5 py-3 text-end font-medium">{t.app.change}</th>
              </tr>
            </thead>
            <tbody>
              {[...entries].reverse().map((e) => {
                const d = start != null ? e.weightKg - start : 0;
                return (
                  <tr key={e.id} className="border-b border-line/60 last:border-0">
                    <td className="px-5 py-3">{formatDate(e.date, locale)}</td>
                    <td className="px-5 py-3 font-semibold tabular-nums">{fmtKg(e.weightKg)}</td>
                    <td className={cn("px-5 py-3 text-end tabular-nums", d < 0 ? "text-success" : d > 0 ? "text-ink" : "text-ink-muted")}>
                      {d > 0 ? "+" : ""}
                      {formatNumber(Number(d.toFixed(1)), locale)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </section>
      )}
    </div>
  );
}
