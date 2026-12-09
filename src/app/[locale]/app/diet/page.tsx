import Link from "next/link";
import { Suspense } from "react";
import { Coffee, Cookie, Moon, Salad, Sun } from "lucide-react";
import { getI18n } from "@/i18n/server";
import { formatNumber } from "@/i18n/config";
import { getDietFor, getTrainee } from "@/lib/data/trainee";
import { PrintButton } from "@/components/app/print-button";
import { EmptyState, PageHeader, ProgressRing, Skeleton } from "@/components/ui/misc";
import { cn } from "@/lib/cn";

const mealIcon = { BREAKFAST: Coffee, SNACK: Cookie, LUNCH: Sun, DINNER: Moon } as const;

export default function DietPage({ searchParams }: PageProps<"/[locale]/app/diet">) {
  return (
    <Suspense fallback={<div className="grid gap-4 pt-10"><Skeleton className="h-10 w-48" /><Skeleton className="h-40" /><Skeleton className="h-64" /></div>}>
      <Diet searchParams={searchParams} />
    </Suspense>
  );
}

async function Diet({ searchParams }: { searchParams: PageProps<"/[locale]/app/diet">["searchParams"] }) {
  const { locale, t } = await getI18n();
  const [{ opt }, me] = await Promise.all([searchParams, getTrainee(locale)]);
  const plan = me ? await getDietFor(me.profile.dietPlanId) : null;

  if (!plan) {
    return (
      <div className="pt-6 lg:pt-10">
        <PageHeader title={t.app.dietPlan} />
        <EmptyState icon={Salad} title={t.app.noDiet} sub={t.app.pendingSub} />
      </div>
    );
  }

  const options = [...new Set(plan.meals.map((m) => m.option))].sort();
  const option = options.includes(Number(opt)) ? Number(opt) : options[0] ?? 1;
  const meals = plan.meals.filter((m) => m.option === option);
  const macro = (k: "kcal" | "protein" | "carbs" | "fat", items: (typeof meals)[number]["items"]) =>
    items.reduce((s, i) => s + (i.foodSource[k] * i.grams) / 100, 0);
  const totals = (["kcal", "protein", "carbs", "fat"] as const).map((k) => meals.reduce((s, m) => s + macro(k, m.items), 0));
  const target = plan.calories ?? totals[0];

  return (
    <div className="pt-6 lg:pt-10">
      <PageHeader title={t.app.dietPlan} sub={plan.name} action={<PrintButton label={t.app.download} />} />

      {options.length > 1 && (
        <div className="mb-5 inline-flex gap-2 print:hidden">
          {options.map((o) => (
            <Link
              key={o}
              href={`?opt=${o}`}
              scroll={false}
              data-active={o === option} className="chip"
            >
              {o === 1 ? t.app.option1 : t.app.option2}
            </Link>
          ))}
        </div>
      )}

      <section className="card mb-6 flex flex-wrap items-center gap-6 p-5">
        <ProgressRing value={target ? totals[0] / target : 0} size={120} stroke={10}>
          <div>
            <p className="metric text-[44px] leading-none">{formatNumber(Math.round(totals[0]), "en")}</p>
            <p className="text-[11px] text-ink-muted">{t.app.kcal}</p>
          </div>
        </ProgressRing>
        <div className="grid flex-1 grid-cols-3 gap-3">
          {[
            { l: t.app.protein, v: totals[1], c: "bg-ink" },
            { l: t.app.carbs, v: totals[2], c: "bg-steel" },
            { l: t.app.fat, v: totals[3], c: "bg-ink-muted" },
          ].map((x) => (
            <div key={x.l} className="rounded-md bg-surface-sunken p-3">
              <span className={cn("mb-2 block h-1 w-8", x.c)} />
              <p className="text-lg font-bold tabular-nums">
                {formatNumber(Math.round(x.v), locale)}
                <span className="ms-0.5 text-[12px] font-normal text-ink-muted">{t.app.grams}</span>
              </p>
              <p className="text-[13px] text-ink-muted">{x.l}</p>
            </div>
          ))}
        </div>
      </section>

      <div className="grid gap-4 lg:grid-cols-2">
        {meals.map((meal) => {
          const Icon = mealIcon[meal.type];
          return (
            <article key={meal.id} className="card p-5 break-inside-avoid">
              <header className="mb-4 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <span className="grid size-11 place-items-center rounded-sm border border-line text-ink-muted">
                    <Icon className="size-5" />
                  </span>
                  <h3 className="font-semibold">{t.app.meals[meal.type]}</h3>
                </div>
                <span className="font-mono text-[13px] text-ink-muted">
                  {formatNumber(Math.round(macro("kcal", meal.items)), locale)} {t.app.kcal}
                </span>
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
              {meal.notes && <p className="mt-3 border-s-2 border-line-strong ps-3 text-[15px] text-ink-muted">{meal.notes}</p>}
            </article>
          );
        })}
      </div>
    </div>
  );
}
