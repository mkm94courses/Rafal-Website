import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import type { Metadata } from "next";
import { ArrowLeft, Flame, Layers, Plus, UserRound, Utensils } from "lucide-react";
import { getI18n } from "@/i18n/server";
import { fmt, formatNumber, localName } from "@/i18n/config";
import { db } from "@/lib/db";
import { staffGate } from "@/lib/data/admin";
import { addDietOption, addMeal, addMealItem, deleteDiet, deleteDietOption, deleteMeal, deleteMealItem, updateDiet, updateMeal } from "@/app/actions/admin";
import { AddPanel, F } from "@/components/admin/ui";
import { CancelAdd } from "@/components/admin/cancel-add";
import { PlanNumberFields } from "@/components/admin/plan-fields";
import { ConfirmSubmit } from "@/components/admin/confirm-submit";
import { SubmitButton } from "@/components/ui/submit-button";
import { buttonClass } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/misc";
import { Select } from "@/components/ui/select";
import { FOOD_CATS } from "@/lib/food-cats";
import { MAX_OPTIONS, mealLabel, mealStyle } from "@/lib/meal-types";
import { EditDialog } from "@/components/admin/edit-dialog";
import { MealNameField } from "@/components/admin/meal-name-field";
import { cn } from "@/lib/cn";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t.admin.nav.nutrition };
}

export default function DietBuilderPage({ params, searchParams }: PageProps<"/[locale]/admin/nutrition/[id]">) {
  return (
    <Suspense
      fallback={
        <div className="grid gap-6">
          <Skeleton className="h-36" />
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            {[0, 1, 2, 3].map((i) => (
              <Skeleton key={i} className="h-24" />
            ))}
          </div>
          <Skeleton className="h-72" />
        </div>
      }
    >
      <Builder params={params} searchParams={searchParams} />
    </Suspense>
  );
}

const style = (color: string) => ({ "--cat": color }) as React.CSSProperties;

async function Builder({
  params,
  searchParams,
}: {
  params: PageProps<"/[locale]/admin/nutrition/[id]">["params"];
  searchParams: PageProps<"/[locale]/admin/nutrition/[id]">["searchParams"];
}) {
  const { locale, t } = await getI18n();
  const [{ live }, { id }, sp] = await Promise.all([staffGate(locale), params, searchParams]);
  if (!live) return null;
  const a = t.admin;
  const [diet, foods] = await Promise.all([
    db.dietPlan.findUnique({
      where: { id },
      include: { meals: { orderBy: [{ option: "asc" }, { order: "asc" }], include: { items: { include: { foodSource: true } } } } },
    }),
    db.foodSource.findMany({ orderBy: [{ category: "asc" }, { nameAr: "asc" }] }),
  ]);
  if (!diet) notFound();
  const optionsCount = Math.max(diet.optionsCount, ...diet.meals.map((m) => m.option));
  const option = Math.min(optionsCount, Math.max(1, Number(sp.opt) || 1));
  const optionName = (o: number) => t.app.optionNames[o - 1] ?? `${t.app.option1.split(" ")[0]} ${o}`;
  const owner = diet.forProfileId ? await db.profile.findUnique({ where: { id: diet.forProfileId }, select: { id: true, fullName: true, fullNameEn: true } }) : null;
  const meals = diet.meals.filter((m) => m.option === option);
  const catLabel = (c: string) => a.foodCats[c as keyof typeof a.foodCats] ?? c;
  const name = (f: { nameAr: string; nameEn: string }) => (locale === "ar" ? f.nameAr : f.nameEn || f.nameAr);
  const base = `/${locale}/admin/nutrition/${diet.id}`;
  const cat = (key: string) => FOOD_CATS.find((c) => c.key === key);
  const foodOptions = [...FOOD_CATS.map((c) => c.key as string), ...new Set(foods.map((f) => f.category))]
    .filter((c, i, all) => all.indexOf(c) === i)
    .flatMap((c) => foods.filter((f) => f.category === c).map((f) => ({ value: f.id, label: name(f), group: catLabel(c) })));

  // The plan's own figures, as the coach typed them
  const stats = [
    { key: "kcal", label: a.calories, value: diet.calories, unit: t.app.kcal, color: "var(--volt)", icon: Flame },
    { key: "protein", label: t.app.protein, value: diet.proteinG, unit: "g", color: cat("protein")!.color, icon: cat("protein")!.icon },
    { key: "carbs", label: t.app.carbs, value: diet.carbsG, unit: "g", color: cat("carbs")!.color, icon: cat("carbs")!.icon },
    { key: "fat", label: t.app.fat, value: diet.fatG, unit: "g", color: cat("fat")!.color, icon: cat("fat")!.icon },
  ];

  return (
    <div className="grid gap-6">
      <Link href={`/${locale}/admin/nutrition`} className="inline-flex min-h-11 w-fit items-center gap-1 text-[15px] text-ink-muted transition-colors hover:text-ink">
        <ArrowLeft className={cn("size-4", locale === "ar" && "rotate-180")} />
        {t.admin.nav.nutrition}
      </Link>

      {/* Plan identity */}
      <header className="card relative overflow-hidden p-5 md:p-6">
        <div className="grid-lines pointer-events-none absolute inset-0 opacity-40" aria-hidden />
        <div className="relative flex flex-wrap items-start gap-4">
          <span className="grid size-14 shrink-0 place-items-center rounded-md bg-volt text-on-volt">
            <Utensils className="size-7" />
          </span>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              {owner ? (
                <Link
                  href={`/${locale}/admin/subscribers/${owner.id}`}
                  className="inline-flex items-center gap-1.5 rounded-full bg-volt-soft px-2.5 py-1 text-[12px] font-semibold text-accent transition-colors hover:bg-volt hover:text-on-volt"
                >
                  <UserRound className="size-3.5" />
                  {`${a.owner} ${localName(owner.fullName, owner.fullNameEn, locale)}`}
                </Link>
              ) : (
                <span className="inline-flex items-center gap-1.5 rounded-full border border-line-strong px-2.5 py-1 text-[12px] text-ink-muted">
                  <Layers className="size-3.5" />
                  {a.templates}
                </span>
              )}
              <span className="text-[12px] text-ink-muted">{fmt(a.mealsCount, { n: diet.meals.length })}</span>
            </div>
            <h1 className="mt-2 text-[30px] leading-tight md:text-[38px]">{diet.name}</h1>
            {diet.description && <p className="mt-2 max-w-2xl text-[15px] text-ink-muted">{diet.description}</p>}
          </div>
        </div>
      </header>

      <AddPanel label={a.editDiet} icon={false}>
        <form action={updateDiet} className="grid gap-4">
          <input type="hidden" name="id" value={diet.id} />
          <F label={a.dietName}>
            <input name="name" required defaultValue={diet.name} className="input" />
          </F>
          <PlanNumberFields a={a} values={diet} />
          <F label={a.description}>
            <textarea name="description" rows={2} defaultValue={diet.description ?? ""} className="input" />
          </F>
          <div className="flex flex-wrap gap-3">
            <SubmitButton>{t.common.save}</SubmitButton>
            <CancelAdd label={t.common.cancel} />
          </div>
        </form>
        <form action={deleteDiet} className="mt-5 border-t border-line pt-4">
          <input type="hidden" name="id" value={diet.id} />
          <input type="hidden" name="locale" value={locale} />
          <ConfirmSubmit message={a.confirmDelete} label={t.common.delete} />
        </form>
      </AddPanel>

      {/* Totals for the option on screen, against the plan's targets */}
      {/* The plan's figures, typed by the coach in "Edit plan" */}
      <section className="grid gap-2">
        <p className="mono-label text-ink-muted">{a.planDetails}</p>
        <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {stats.map((s) => (
            <div key={s.key} className="stat-tile" style={style(s.color)}>
              <div className="flex items-center justify-between gap-2">
                <dt className="text-[13px] text-ink-muted">{s.label}</dt>
                <span className="stat-tile__icon grid size-8 place-items-center rounded-sm">
                  <s.icon className="size-4" />
                </span>
              </div>
              <dd className="mt-2 font-mono text-[26px] font-bold leading-none tabular-nums" dir="ltr">
                {s.value != null ? formatNumber(s.value, locale) : <span className="text-line-strong">—</span>}
                {s.value != null && <span className="ms-1 text-[12px] font-normal text-ink-muted">{s.unit}</span>}
              </dd>
            </div>
          ))}
        </dl>
      </section>

      {/* Options: alternative eating days — the coach decides how many */}
      <section className="grid gap-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="segmented max-w-full overflow-x-auto" role="tablist">
            {Array.from({ length: optionsCount }, (_, i) => i + 1).map((o) => {
              const n = diet.meals.filter((m) => m.option === o).length;
              return (
                <Link key={o} href={o === 1 ? base : `${base}?opt=${o}`} scroll={false} role="tab" aria-selected={option === o} data-on={option === o || undefined} className="segmented__item shrink-0">
                  {optionName(o)}
                  <span className="segmented__count">{formatNumber(n, locale)}</span>
                </Link>
              );
            })}
          </div>
          <div className="flex items-center gap-2">
            {optionsCount < MAX_OPTIONS && (
              <form action={addDietOption}>
                <input type="hidden" name="id" value={diet.id} />
                <input type="hidden" name="locale" value={locale} />
                <SubmitButton variant="secondary" size="sm">
                  <Plus className="size-4" />
                  {a.addOption}
                </SubmitButton>
              </form>
            )}
            {optionsCount > 1 && (
              <form action={deleteDietOption}>
                <input type="hidden" name="id" value={diet.id} />
                <input type="hidden" name="option" value={option} />
                <input type="hidden" name="locale" value={locale} />
                <ConfirmSubmit message={a.confirmDeleteOption} label={`${t.common.delete} ${optionName(option)}`} />
              </form>
            )}
          </div>
        </div>
        <p className="text-[13px] text-ink-muted">{a.optionsHint}</p>
      </section>

      {/* Meals */}
      {meals.length === 0 ? (
        <div className="card grid place-items-center gap-3 px-5 py-12 text-center">
          <span className="grid size-12 place-items-center rounded-sm bg-volt-soft text-accent">
            <Utensils className="size-6" />
          </span>
          <p className="text-[15px] text-ink-muted">{a.noMeals}</p>
        </div>
      ) : (
        <ol key={option} className="grid animate-fade gap-4 xl:grid-cols-2">
          {meals.map((m, idx) => {
            const mt = mealStyle(m, idx);
            const title = mealLabel(m, t.app.meals);
            return (
              <li key={m.id} className="meal-card" style={style(mt.color)}>
                <header className="flex items-center gap-3 p-4 ps-5">
                  <span className="meal-card__icon grid size-11 shrink-0 place-items-center rounded-sm">
                    <mt.icon className="size-5" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <h2 className="truncate text-[20px] leading-tight">{title}</h2>
                    <p className="mt-0.5 text-[12px] text-ink-muted">
                      {fmt(a.itemsCount, { n: m.items.length })}
                    </p>
                  </div>
                  <EditDialog label={a.editMeal} title={title}>
                    <form action={updateMeal} className="grid gap-4">
                      <input type="hidden" name="id" value={m.id} />
                      <MealNameField label={a.mealName} placeholder={a.mealNamePh} quickLabel={a.quickNames} names={t.app.meals} defaultValue={title} />
                      <F label={a.notesLabel}>
                        <input name="notes" defaultValue={m.notes ?? ""} className="input" />
                      </F>
                      <div className="flex flex-wrap gap-3">
                        <SubmitButton>{t.common.save}</SubmitButton>
                        <button type="button" data-close className={buttonClass("secondary", "md")}>
                          {t.common.cancel}
                        </button>
                      </div>
                    </form>
                  </EditDialog>
                  <form action={deleteMeal}>
                    <input type="hidden" name="id" value={m.id} />
                    <ConfirmSubmit iconOnly message={a.confirmDelete} label={t.common.delete} />
                  </form>
                </header>

                <div className="border-t border-line p-4 pt-3">
                  {m.notes && <p className="mb-3 rounded-sm bg-surface-sunken px-3 py-2 text-[14px] text-ink-muted">{m.notes}</p>}
                  {m.items.length === 0 ? (
                    <p className="py-4 text-center text-[14px] text-ink-muted">{a.noItemsYet}</p>
                  ) : (
                    <ul className="grid gap-1.5">
                      {m.items.map((it) => {
                        const fc = cat(it.foodSource.category);
                        const Icon = fc?.icon ?? Utensils;
                        return (
                          <li key={it.id} className="meal-item" style={style(fc?.color ?? "#9a9a96")}>
                            <span className="meal-item__icon grid size-9 shrink-0 place-items-center rounded-sm" title={catLabel(it.foodSource.category)}>
                              <Icon className="size-4" />
                            </span>
                            <div className="min-w-0 flex-1">
                              <p className="truncate text-[15px] font-semibold">{name(it.foodSource)}</p>
                              {it.note && <p className="truncate text-[12px] text-ink-muted">{it.note}</p>}
                            </div>
                            <span className="shrink-0 rounded-full border border-line-strong px-2.5 py-0.5 font-mono text-[12px]" dir="ltr">
                              {formatNumber(it.grams, locale)}g
                            </span>
                            <form action={deleteMealItem}>
                              <input type="hidden" name="id" value={it.id} />
                              <ConfirmSubmit iconOnly message={a.confirmDelete} label={t.common.delete} />
                            </form>
                          </li>
                        );
                      })}
                    </ul>
                  )}

                  <details className="add-item group mt-3">
                    <summary className="add-item__btn">
                      <Plus className="size-4 transition-transform duration-300 group-open:rotate-45" />
                      {a.addItem}
                    </summary>
                    {foods.length === 0 ? (
                      <p className="pt-3 text-[15px] text-ink-muted">
                        <Link href={`/${locale}/admin/foods`} className="underline underline-offset-4">
                          {t.admin.nav.foods}
                        </Link>
                      </p>
                    ) : (
                      <form action={addMealItem} className="grid gap-3 pt-3 sm:grid-cols-[minmax(0,1fr)_8rem] sm:items-end">
                        <input type="hidden" name="mealId" value={m.id} />
                        <F label={a.pickFood}>
                          <Select name="foodSourceId" required placeholder={a.pickFood} options={foodOptions} />
                        </F>
                        <F label={a.grams}>
                          <input name="grams" type="number" min={1} step={5} defaultValue={100} dir="ltr" className="input font-mono" />
                        </F>
                        <F label={a.notesLabel} className="sm:col-span-2">
                          <input name="note" className="input" />
                        </F>
                        <div className="flex flex-wrap gap-3 sm:col-span-2">
                          <SubmitButton>
                            <Plus className="size-4" />
                            {t.common.add}
                          </SubmitButton>
                          <CancelAdd label={t.common.cancel} />
                        </div>
                      </form>
                    )}
                  </details>
                </div>
              </li>
            );
          })}
        </ol>
      )}

      {/* Add a meal to this option — the coach names it */}
      <AddPanel label={`${a.addMeal} · ${optionName(option)}`} open={meals.length === 0}>
        <form key={option} action={addMeal} className="grid gap-5">
          <input type="hidden" name="dietPlanId" value={diet.id} />
          <input type="hidden" name="option" value={option} />
          <MealNameField label={a.mealName} placeholder={a.mealNamePh} quickLabel={a.quickNames} names={t.app.meals} />
          <F label={a.notesLabel}>
            <input name="notes" className="input" />
          </F>
          <div className="flex flex-wrap gap-3">
            <SubmitButton>
              <Plus className="size-4" />
              {a.addMeal}
            </SubmitButton>
            <CancelAdd label={t.common.cancel} />
          </div>
        </form>
      </AddPanel>
    </div>
  );
}
