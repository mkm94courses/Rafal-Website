import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import type { Metadata } from "next";
import { Apple, ArrowLeft } from "lucide-react";
import { getI18n } from "@/i18n/server";
import { fmt } from "@/i18n/config";
import { db } from "@/lib/db";
import { staffGate } from "@/lib/data/admin";
import { addMeal, addMealItem, deleteDiet, deleteMeal, deleteMealItem, updateDiet } from "@/app/actions/admin";
import { AddPanel, F, Meta } from "@/components/admin/ui";
import { ConfirmSubmit } from "@/components/admin/confirm-submit";
import { SubmitButton } from "@/components/ui/submit-button";
import { Badge, EmptyState, Skeleton } from "@/components/ui/misc";
import { cn } from "@/lib/cn";

const MEALS = ["BREAKFAST", "SNACK", "LUNCH", "DINNER"] as const;

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t.admin.nav.nutrition };
}

export default function DietBuilderPage({ params, searchParams }: PageProps<"/[locale]/admin/nutrition/[id]">) {
  return (
    <Suspense fallback={<Skeleton className="h-96" />}>
      <Builder params={params} searchParams={searchParams} />
    </Suspense>
  );
}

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
  const option = sp.opt === "2" ? 2 : 1;
  const [diet, foods] = await Promise.all([
    db.dietPlan.findUnique({
      where: { id },
      include: { meals: { orderBy: [{ option: "asc" }, { order: "asc" }], include: { items: { include: { foodSource: true } } } } },
    }),
    db.foodSource.findMany({ orderBy: [{ category: "asc" }, { nameAr: "asc" }] }),
  ]);
  if (!diet) notFound();
  const owner = diet.forProfileId ? await db.profile.findUnique({ where: { id: diet.forProfileId }, select: { id: true, fullName: true } }) : null;
  const meals = diet.meals.filter((m) => m.option === option);
  const foodsByCat = Map.groupBy(foods, (f) => f.category);
  const catLabel = (c: string) => a.foodCats[c as keyof typeof a.foodCats] ?? c;
  const name = (f: { nameAr: string; nameEn: string }) => (locale === "ar" ? f.nameAr : f.nameEn);
  const macros = (items: { grams: number; foodSource: { kcal: number; protein: number; carbs: number; fat: number } }[]) =>
    items.reduce(
      (s, i) => {
        const k = i.grams / 100;
        return { kcal: s.kcal + i.foodSource.kcal * k, protein: s.protein + i.foodSource.protein * k, carbs: s.carbs + i.foodSource.carbs * k, fat: s.fat + i.foodSource.fat * k };
      },
      { kcal: 0, protein: 0, carbs: 0, fat: 0 },
    );
  const total = macros(meals.flatMap((m) => m.items));
  const base = `/${locale}/admin/nutrition/${diet.id}`;
  const r = (n: number) => Math.round(n);

  return (
    <div className="grid gap-6">
      <Link href={`/${locale}/admin/nutrition`} className="inline-flex min-h-11 w-fit items-center gap-1 text-[15px] text-ink-muted hover:text-ink">
        <ArrowLeft className={cn("size-4", locale === "ar" && "rotate-180")} />
        {t.admin.nav.nutrition}
      </Link>

      <header className="rule">
        <p className="mono-label text-ink-muted">{t.admin.nav.nutrition}</p>
        <h1 className="mt-1 text-[32px] md:text-[40px]">{diet.name}</h1>
        <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1">
          {diet.calories != null && (
            <Meta>
              {a.calories}: <span dir="ltr">{diet.calories}</span>
            </Meta>
          )}
          {diet.proteinG != null && (
            <Meta>
              {a.proteinG}: <span dir="ltr">{diet.proteinG}</span>
            </Meta>
          )}
          {owner ? (
            <Link href={`/${locale}/admin/subscribers/${owner.id}`}>
              <Badge tone="ink">{`${a.owner} ${owner.fullName}`}</Badge>
            </Link>
          ) : (
            <Badge>{a.templates}</Badge>
          )}
        </div>
      </header>

      <AddPanel label={a.editLabel} icon={false}>
        <form action={updateDiet} className="grid gap-4">
          <input type="hidden" name="id" value={diet.id} />
          <div className="grid gap-4 sm:grid-cols-3">
            <F label={a.dietName} className="sm:col-span-3">
              <input name="name" required defaultValue={diet.name} className="input" />
            </F>
            <F label={a.calories}>
              <input name="calories" type="number" min={0} defaultValue={diet.calories ?? ""} dir="ltr" className="input font-mono" />
            </F>
            <F label={a.proteinG}>
              <input name="proteinG" type="number" min={0} defaultValue={diet.proteinG ?? ""} dir="ltr" className="input font-mono" />
            </F>
          </div>
          <F label={a.description}>
            <textarea name="description" rows={2} defaultValue={diet.description ?? ""} className="input" />
          </F>
          <SubmitButton className="justify-self-start">{t.common.save}</SubmitButton>
        </form>
        <form action={deleteDiet} className="mt-4 border-t border-line pt-4">
          <input type="hidden" name="id" value={diet.id} />
          <input type="hidden" name="locale" value={locale} />
          <ConfirmSubmit message={a.confirmDelete} label={t.common.delete} />
        </form>
      </AddPanel>

      {/* Option switch + totals */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex gap-2">
          {[1, 2].map((o) => (
            <Link key={o} href={o === 1 ? base : `${base}?opt=2`} scroll={false} data-active={option === o} className="chip">
              {o === 1 ? t.app.option1 : t.app.option2}
            </Link>
          ))}
        </div>
        <dl className="flex flex-wrap gap-x-5 gap-y-1">
          <div className="flex items-baseline gap-1.5">
            <dt className="mono-label text-ink-muted">{a.totals}</dt>
            <dd className="metric text-[20px]" dir="ltr">
              {r(total.kcal)}
            </dd>
            <span className="text-[12px] text-ink-muted">{t.app.kcal}</span>
          </div>
          {(["protein", "carbs", "fat"] as const).map((k) => (
            <div key={k} className="flex items-baseline gap-1.5">
              <dt className="text-[12px] text-ink-muted">{t.app[k]}</dt>
              <dd className="font-mono text-[15px]" dir="ltr">
                {r(total[k])}g
              </dd>
            </div>
          ))}
        </dl>
      </div>

      {meals.length === 0 && <EmptyState icon={Apple} title={a.noMeals} />}
      <ol className="grid gap-4">
        {meals.map((m) => {
          const mm = macros(m.items);
          return (
            <li key={m.id} className="card">
              <div className="flex items-center gap-3 border-b border-line px-5 py-3">
                <h2 className="min-w-0 flex-1 text-[20px]">{t.app.meals[m.type]}</h2>
                <Meta>
                  <span dir="ltr">
                    {r(mm.kcal)} {t.app.kcal} · {r(mm.protein)}g
                  </span>
                </Meta>
                <form action={deleteMeal}>
                  <input type="hidden" name="id" value={m.id} />
                  <ConfirmSubmit iconOnly message={a.confirmDelete} label={t.common.delete} />
                </form>
              </div>
              <div className="px-5 py-3">
                {m.notes && <p className="mb-2 border-s-2 border-line-strong ps-3 text-[15px] text-ink-muted">{m.notes}</p>}
                {m.items.length > 0 && (
                  <ul className="divide-y divide-line">
                    {m.items.map((it) => (
                      <li key={it.id} className="flex items-center gap-3 py-2.5">
                        <div className="min-w-0 flex-1">
                          <p className="truncate">{name(it.foodSource)}</p>
                          {it.note && <p className="text-[13px] text-ink-muted">{it.note}</p>}
                        </div>
                        <Meta className="shrink-0">
                          <span dir="ltr">
                            {it.grams}g · {r((it.foodSource.kcal * it.grams) / 100)} {t.app.kcal}
                          </span>
                        </Meta>
                        <form action={deleteMealItem}>
                          <input type="hidden" name="id" value={it.id} />
                          <ConfirmSubmit iconOnly message={a.confirmDelete} label={t.common.delete} />
                        </form>
                      </li>
                    ))}
                  </ul>
                )}
                <details className="group mt-2 border-t border-line pt-3">
                  <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 text-[15px] font-semibold [&::-webkit-details-marker]:hidden">
                    <span className="text-ink-muted transition-transform duration-150 group-open:rotate-45">+</span>
                    {a.addItem}
                  </summary>
                  {foods.length === 0 ? (
                    <p className="pb-2 text-[15px] text-ink-muted">
                      <Link href={`/${locale}/admin/foods`} className="underline underline-offset-4">
                        {t.admin.nav.foods}
                      </Link>
                    </p>
                  ) : (
                    <form action={addMealItem} className="grid gap-3 pb-2 pt-2 sm:grid-cols-[1fr_8rem] sm:items-end">
                      <input type="hidden" name="mealId" value={m.id} />
                      <F label={a.pickFood}>
                        <select name="foodSourceId" required defaultValue="" className="input">
                          <option value="" disabled>
                            {a.pickFood}
                          </option>
                          {[...foodsByCat].map(([cat, list]) => (
                            <optgroup key={cat} label={catLabel(cat)}>
                              {list.map((f) => (
                                <option key={f.id} value={f.id}>
                                  {name(f)}
                                </option>
                              ))}
                            </optgroup>
                          ))}
                        </select>
                      </F>
                      <F label={a.grams}>
                        <input name="grams" type="number" min={1} step={5} defaultValue={100} dir="ltr" className="input font-mono" />
                      </F>
                      <F label={a.notesLabel} className="sm:col-span-2">
                        <input name="note" className="input" />
                      </F>
                      <SubmitButton variant="secondary" className="justify-self-start">
                        {t.common.add}
                      </SubmitButton>
                    </form>
                  )}
                </details>
              </div>
            </li>
          );
        })}
      </ol>

      <AddPanel label={`${a.addMeal} · ${option === 1 ? t.app.option1 : t.app.option2}`} open={meals.length === 0}>
        <form action={addMeal} className="grid gap-4 sm:grid-cols-[12rem_1fr_auto] sm:items-end">
          <input type="hidden" name="dietPlanId" value={diet.id} />
          <input type="hidden" name="option" value={option} />
          <F label={a.mealType}>
            <select name="type" className="input">
              {MEALS.map((m) => (
                <option key={m} value={m}>
                  {t.app.meals[m]}
                </option>
              ))}
            </select>
          </F>
          <F label={a.notesLabel}>
            <input name="notes" className="input" />
          </F>
          <SubmitButton>{a.addMeal}</SubmitButton>
        </form>
      </AddPanel>
      <p className="text-[13px] text-ink-muted">{fmt(a.mealsCount, { n: diet.meals.length })}</p>
    </div>
  );
}
