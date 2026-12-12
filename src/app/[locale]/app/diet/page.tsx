import Link from "next/link";
import { Suspense } from "react";
import { Salad } from "lucide-react";
import { getI18n } from "@/i18n/server";
import { formatNumber } from "@/i18n/config";
import { getDietFor, getTrainee, requireAppPage } from "@/lib/data/trainee";
import { PrintButton } from "@/components/app/print-button";
import { EmptyState, PageHeader, Skeleton } from "@/components/ui/misc";
import { cn } from "@/lib/cn";
import { mealLabel, mealStyle } from "@/lib/meal-types";
import { SubscriptionGate } from "@/components/app/subscription-gate";


export default function DietPage({ searchParams }: PageProps<"/[locale]/app/diet">) {
  return (
    <Suspense fallback={<div className="grid gap-4 pt-10"><Skeleton className="h-10 w-48" /><Skeleton className="h-40" /><Skeleton className="h-64" /></div>}>
      <Diet searchParams={searchParams} />
    </Suspense>
  );
}

async function Diet({ searchParams }: { searchParams: PageProps<"/[locale]/app/diet">["searchParams"] }) {
  const { locale, t } = await getI18n();
  await requireAppPage("diet", locale);
  const [{ opt }, me] = await Promise.all([searchParams, getTrainee(locale)]);
  if (me?.blocked) return <SubscriptionGate me={me} />;
  const plan = me ? await getDietFor(me.profile.dietPlanId) : null;

  if (!plan) {
    return (
      <div className="pt-6 lg:pt-10">
        <PageHeader title={t.app.dietPlan} />
        <EmptyState icon={Salad} title={t.app.noDiet} sub={t.app.pendingSub} />
      </div>
    );
  }

  const options = [...new Set(plan.meals.map((m) => m.option))].sort((x, y) => x - y);
  const option = options.includes(Number(opt)) ? Number(opt) : options[0] ?? 1;
  const meals = plan.meals.filter((m) => m.option === option);
  // The plan's figures as the coach wrote them
  const figures = [
    { l: t.admin.calories, v: plan.calories, u: t.app.kcal, c: "bg-volt" },
    { l: t.app.protein, v: plan.proteinG, u: t.app.grams, c: "bg-ink" },
    { l: t.app.carbs, v: plan.carbsG, u: t.app.grams, c: "bg-steel" },
    { l: t.app.fat, v: plan.fatG, u: t.app.grams, c: "bg-ink-muted" },
  ].filter((x) => x.v != null);

  return (
    <div className="pt-6 lg:pt-10">
      <PageHeader title={t.app.dietPlan} sub={plan.name} action={<PrintButton label={t.app.download} />} />

      {options.length > 1 && (
        <div className="mb-5 flex flex-wrap gap-2 print:hidden">
          {options.map((o) => (
            <Link
              key={o}
              href={`?opt=${o}`}
              scroll={false}
              data-active={o === option} className="chip"
            >
              {t.app.optionNames[o - 1] ?? `${o}`}
            </Link>
          ))}
        </div>
      )}

      {figures.length > 0 && (
        <section className="card mb-6 p-5">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {figures.map((x) => (
              <div key={x.l} className="rounded-md bg-surface-sunken p-3">
                <span className={cn("mb-2 block h-1 w-8", x.c)} />
                <p className="text-lg font-bold tabular-nums">
                  {formatNumber(x.v!, locale)}
                  <span className="ms-0.5 text-[12px] font-normal text-ink-muted">{x.u}</span>
                </p>
                <p className="text-[13px] text-ink-muted">{x.l}</p>
              </div>
            ))}
          </div>
        </section>
      )}

      <div className="grid gap-4 lg:grid-cols-2">
        {meals.map((meal, idx) => {
          const Icon = mealStyle(meal, idx).icon;
          return (
            <article key={meal.id} className="card p-5 break-inside-avoid">
              <header className="mb-4 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <span className="grid size-11 place-items-center rounded-sm border border-line text-ink-muted">
                    <Icon className="size-5" />
                  </span>
                  <h3 className="font-semibold">{mealLabel(meal, t.app.meals)}</h3>
                </div>
              </header>
              <ul className="divide-y divide-line">
                {meal.items.map((it) => (
                  <li key={it.id} className="flex items-center justify-between gap-3 py-3 text-[15px]">
                    <div className="min-w-0">
                      <p className="font-medium">{locale === "ar" ? it.foodSource.nameAr : it.foodSource.nameEn}</p>
                      {it.note && <p className="text-[13px] text-ink-muted">{it.note}</p>}
                    </div>
                    <span className="shrink-0 font-mono text-[13px]">
                      {formatNumber(it.grams, locale)} {t.app.grams}
                    </span>
                  </li>
                ))}
              </ul>
              {meal.notes && <p className="mt-3 rounded-sm bg-surface-sunken px-3 py-2 text-[15px] text-ink-muted">{meal.notes}</p>}
            </article>
          );
        })}
      </div>
    </div>
  );
}
