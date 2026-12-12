import Link from "next/link";
import { Suspense } from "react";
import { Flame, MessageSquareText, Salad, UtensilsCrossed } from "lucide-react";
import { getI18n } from "@/i18n/server";
import { fmt, formatNumber, plural } from "@/i18n/config";
import { getDietFor, getTrainee, requireAppPage } from "@/lib/data/trainee";
import { PrintButton } from "@/components/app/print-button";
import { EmptyState, PageHeader, Skeleton } from "@/components/ui/misc";
import { cn } from "@/lib/cn";
import { mealLabel, mealStyle } from "@/lib/meal-types";
import { SubscriptionGate } from "@/components/app/subscription-gate";

export default function DietPage({ searchParams }: PageProps<"/[locale]/app/diet">) {
  return (
    <Suspense fallback={<DietSkeleton />}>
      <Diet searchParams={searchParams} />
    </Suspense>
  );
}

/** Energy and macros of a food amount (the food table holds them per 100 g). */
type Food = { kcal: number; protein: number; carbs: number; fat: number };
const amountOf = (f: Food, grams: number) => ({ kcal: (f.kcal * grams) / 100, protein: (f.protein * grams) / 100, carbs: (f.carbs * grams) / 100, fat: (f.fat * grams) / 100 });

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

  const d = t.app.diet;
  const n = (v: number) => formatNumber(Math.round(v), locale);
  const options = [...new Set(plan.meals.map((m) => m.option))].sort((x, y) => x - y);
  const option = options.includes(Number(opt)) ? Number(opt) : (options[0] ?? 1);
  const meals = plan.meals.filter((m) => m.option === option);

  // the plan's daily figures, as the coach wrote them
  const macros = [
    { l: t.app.protein, v: plan.proteinG, c: "bg-volt" },
    { l: t.app.carbs, v: plan.carbsG, c: "bg-accent" },
    { l: t.app.fat, v: plan.fatG, c: "bg-warn" },
  ].filter((x) => x.v != null);
  const hasTargets = plan.calories != null || macros.length > 0;
  const description = plan.description?.trim() && plan.description.trim() !== plan.name.trim() ? plan.description.trim() : null;

  return (
    <div className="grid gap-6 pt-6 lg:gap-8 lg:pt-10">
      {/* ── Header: the plan's name ── */}
      <header className="rule flex flex-wrap items-end justify-between gap-4 pb-5">
        <div className="intro min-w-0">
          <p className="text-[15px] font-medium text-ink-muted">{t.app.dietPlan}</p>
          <h1 className="mt-1 text-[30px] leading-tight font-bold md:text-[38px]" dir="auto">
            {plan.name}
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {meals.length > 0 && (
            <span className="inline-flex h-9 items-center gap-2 rounded-sm border border-line bg-surface-raised px-3 text-[14px] text-ink-muted">
              <UtensilsCrossed className="size-4" />
              {plural(meals.length, d.mealsN, locale)}
            </span>
          )}
          <PrintButton label={t.app.download} />
        </div>
      </header>

      {/* ── Daily target: calories first, then the macros ── */}
      {(hasTargets || description) && (
        <section className="card overflow-hidden border-volt/40 bg-linear-to-br from-volt-soft to-surface-raised to-70% p-4 md:p-5 rtl:bg-linear-to-bl">
          <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
            <div className="min-w-0">
              <p className="text-[14px] font-semibold text-ink-muted">{d.daily}</p>
              {plan.calories != null && (
                <p className="mt-1 flex items-baseline gap-2">
                  <Flame className="size-6 shrink-0 self-center text-volt" aria-hidden />
                  <span className="metric text-[40px] leading-none md:text-[46px]">{n(plan.calories)}</span>
                  <span className="text-[16px] font-semibold text-ink-muted">{t.app.kcal}</span>
                </p>
              )}
              {description && (
                <p className="mt-3 flex max-w-xl gap-2 text-[15px] text-ink-muted" dir="auto">
                  <MessageSquareText className="mt-1 size-4 shrink-0" aria-hidden />
                  {description}
                </p>
              )}
            </div>
            {macros.length > 0 && (
              <dl className={cn("grid shrink-0 divide-x divide-line rounded-md border border-line bg-surface/50", macros.length === 3 ? "grid-cols-3 md:min-w-80" : macros.length === 2 ? "grid-cols-2 md:min-w-60" : "grid-cols-1 md:min-w-36")}>
                {macros.map((x) => (
                  <div key={x.l} className="flex flex-col-reverse items-center gap-1.5 px-3 py-3 text-center">
                    <dt className="flex items-center gap-1.5 text-[13px] text-ink-muted">
                      <span className={cn("size-2 rounded-full", x.c)} aria-hidden />
                      {x.l}
                    </dt>
                    <dd className="text-[22px] leading-none">
                      <span className="metric">{n(x.v!)}</span>
                      <span className="ms-1 text-[13px] text-ink-muted">{t.app.grams}</span>
                    </dd>
                  </div>
                ))}
              </dl>
            )}
          </div>
        </section>
      )}

      {/* ── Options: each one is a full day of meals ── */}
      {options.length > 1 && (
        <nav aria-label={d.options} className="grid gap-2 print:hidden">
          <p className="text-[14px] text-ink-muted">{d.optionsHint}</p>
          <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 lg:mx-0 lg:px-0">
            {options.map((o) => {
              const active = o === option;
              const count = plan.meals.filter((m) => m.option === o).length;
              return (
                <Link
                  key={o}
                  href={`?opt=${o}`}
                  scroll={false}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "press flex min-w-32 shrink-0 flex-col gap-0.5 rounded-md border px-3.5 py-2.5 transition-colors duration-200",
                    active ? "border-volt bg-volt text-on-volt" : "border-line bg-surface-raised hover:border-line-strong",
                  )}
                >
                  <span className="text-[15px] leading-tight font-bold">{t.app.optionNames[o - 1] ?? `${o}`}</span>
                  <span className={cn("text-[13px]", active ? "text-on-volt/75" : "text-ink-muted")}>{plural(count, d.mealsN, locale)}</span>
                </Link>
              );
            })}
          </div>
        </nav>
      )}

      {/* ── Meals, in the order of the day ── */}
      {meals.length === 0 ? (
        <EmptyState icon={UtensilsCrossed} title={d.noMeals} sub={d.noMealsSub} />
      ) : (
        // one meal per row, in the order of the day: the number on each makes the order obvious
        <ol key={option} className="grid gap-4">
          {meals.map((meal, idx) => {
            const { icon: Icon, color } = mealStyle(meal, idx);
            const total = meal.items.reduce(
              (s, it) => {
                const a = amountOf(it.foodSource, it.grams);
                return { kcal: s.kcal + a.kcal, protein: s.protein + a.protein, carbs: s.carbs + a.carbs, fat: s.fat + a.fat };
              },
              { kcal: 0, protein: 0, carbs: 0, fat: 0 },
            );
            return (
              <li key={meal.id} className="card overflow-hidden animate-fade break-inside-avoid" style={{ animationDelay: `${idx * 50}ms` }}>
                {/* the meal's colour tints its whole header; its number leads */}
                <header className="flex items-center gap-3 px-4 py-3 sm:px-5" style={{ backgroundColor: `${color}1f` }}>
                  <span className="metric grid size-11 shrink-0 place-items-center rounded-md text-[20px] text-[#111]" style={{ backgroundColor: color }} aria-label={fmt(d.meal, { n: idx + 1 })}>
                    {idx + 1}
                  </span>
                  <h2 className="flex min-w-0 flex-1 items-center gap-2 text-[19px] leading-tight font-bold" dir="auto">
                    <Icon className="size-5 shrink-0" style={{ color }} aria-hidden />
                    <span className="truncate">{mealLabel(meal, t.app.meals)}</span>
                  </h2>
                  {meal.items.length > 0 && (
                    <p className="shrink-0 leading-none">
                      <span className="metric text-[22px]">{n(total.kcal)}</span>
                      <span className="ms-1 text-[13px] text-ink-muted">{t.app.kcal}</span>
                    </p>
                  )}
                </header>

                <div className="grid gap-3 p-4 sm:p-5">
                  {/* every food is the same size tile */}
                  <ul className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                    {meal.items.map((it) => {
                      const a = amountOf(it.foodSource, it.grams);
                      return (
                        <li key={it.id} className="flex min-h-[76px] items-center justify-between gap-3 rounded-md border border-line bg-surface-sunken/60 p-3">
                          <div className="min-w-0">
                            <p className="text-[16px] leading-snug font-semibold" dir="auto">
                              {locale === "ar" ? it.foodSource.nameAr : it.foodSource.nameEn}
                            </p>
                            <p className="mt-0.5 text-[13px] text-ink-muted">
                              {n(a.kcal)} {t.app.kcal}
                              <span aria-hidden> · </span>
                              {t.app.protein} {n(a.protein)}
                              {t.app.grams}
                            </p>
                            {it.note && (
                              <p className="mt-1 text-[13px] text-accent" dir="auto">
                                {it.note}
                              </p>
                            )}
                          </div>
                          {/* the amount is what the trainee needs at a glance */}
                          <span className="w-[4.5rem] shrink-0 rounded-sm bg-surface px-2 py-2 text-center leading-none">
                            <span className="metric block text-[20px]">{n(it.grams)}</span>
                            <span className="mt-1 block text-[12px] text-ink-muted">{t.app.grams}</span>
                          </span>
                        </li>
                      );
                    })}
                  </ul>

                  {meal.items.length > 0 && (
                    <p className="flex flex-wrap gap-x-4 gap-y-1 text-[13px] text-ink-muted">
                      <span>
                        {t.app.protein} <b className="font-semibold text-ink">{n(total.protein)}</b>
                        {t.app.grams}
                      </span>
                      <span>
                        {t.app.carbs} <b className="font-semibold text-ink">{n(total.carbs)}</b>
                        {t.app.grams}
                      </span>
                      <span>
                        {t.app.fat} <b className="font-semibold text-ink">{n(total.fat)}</b>
                        {t.app.grams}
                      </span>
                      <span className="ms-auto">{d.approx}</span>
                    </p>
                  )}

                  {meal.notes && (
                    <div className="flex gap-2.5 rounded-md bg-warn-soft px-3.5 py-3 text-[15px]">
                      <MessageSquareText className="mt-0.5 size-4 shrink-0 text-warn" aria-hidden />
                      <p dir="auto">
                        <span className="font-semibold text-warn">{d.coachNote}: </span>
                        {meal.notes}
                      </p>
                    </div>
                  )}
                </div>
              </li>
            );
          })}
        </ol>
      )}
    </div>
  );
}

function DietSkeleton() {
  return (
    <div className="grid gap-6 pt-6 lg:gap-8 lg:pt-10">
      <div className="grid gap-2 border-b border-line pb-5">
        <Skeleton className="h-4 w-32" />
        <Skeleton className="h-10 w-64" />
      </div>
      <Skeleton className="h-32" />
      <div className="grid gap-4">
        <Skeleton className="h-56" />
        <Skeleton className="h-56" />
      </div>
    </div>
  );
}
