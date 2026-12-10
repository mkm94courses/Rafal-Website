import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { Plus } from "lucide-react";
import { getI18n } from "@/i18n/server";
import { formatNumber } from "@/i18n/config";
import { db } from "@/lib/db";
import { staffGate } from "@/lib/data/admin";
import { saveFood } from "@/app/actions/admin";
import { AddPanel } from "@/components/admin/ui";
import { CancelAdd } from "@/components/admin/cancel-add";
import { FoodItem } from "@/components/admin/food-item";
import { SubmitButton } from "@/components/ui/submit-button";
import { PageHeader, Skeleton } from "@/components/ui/misc";
import { FOOD_CATS, isFoodCat, type FoodCat } from "@/lib/food-cats";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t.admin.nav.foods };
}

type SP = PageProps<"/[locale]/admin/foods">["searchParams"];

export default async function FoodsPage({ searchParams }: PageProps<"/[locale]/admin/foods">) {
  const { t } = await getI18n();
  return (
    <div>
      <PageHeader title={t.admin.nav.foods} sub={t.admin.foodsSub} />
      <Suspense
        fallback={
          <div className="grid gap-6">
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-6">
              {FOOD_CATS.map((c) => (
                <Skeleton key={c.key} className="h-28" />
              ))}
            </div>
            <Skeleton className="h-80" />
          </div>
        }
      >
        <Foods searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function Foods({ searchParams }: { searchParams: SP }) {
  const { locale, t } = await getI18n();
  const [{ live }, sp] = await Promise.all([staffGate(locale), searchParams]);
  const a = t.admin;
  const foods = live
    ? await db.foodSource.findMany({ select: { id: true, nameAr: true, nameEn: true, category: true, _count: { select: { items: true } } }, orderBy: { nameAr: "asc" } })
    : [];

  const active: FoodCat = isFoodCat(sp.cat) ? sp.cat : "protein";
  const cat = FOOD_CATS.find((c) => c.key === active)!;
  const label = (k: string) => a.foodCats[k as keyof typeof a.foodCats] ?? k;
  const count = (k: string) => foods.filter((f) => f.category === k).length;
  const list = foods.filter((f) => f.category === active);
  const base = `/${locale}/admin/foods`;
  const editLabels = {
    edit: t.common.edit,
    chooseCat: a.chooseCat,
    foodName: a.foodName,
    foodNameEn: a.foodNameEn,
    confirmDelete: a.confirmDelete,
    cats: Object.fromEntries(FOOD_CATS.map((c) => [c.key, label(c.key)])),
  };

  return (
    <div className="grid gap-6">
      {/* General add: pick the section it goes into */}
      <AddPanel label={a.newFood}>
        <form action={saveFood} className="grid gap-5">
          {/* keyed by section so the pre-selected section follows the one being viewed */}
          <fieldset key={active}>
            <legend className="label">{a.chooseCat}</legend>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-6">
              {FOOD_CATS.map((c) => (
                <label key={c.key} className="food-pick" style={{ "--cat": c.color } as React.CSSProperties}>
                  <input type="radio" name="category" value={c.key} defaultChecked={c.key === active} className="peer sr-only" />
                  <span className="food-pick__box">
                    <c.icon className="size-5" />
                    {label(c.key)}
                  </span>
                </label>
              ))}
            </div>
          </fieldset>
          <NameFields t={t} />
          <div className="flex flex-wrap gap-3">
            <SubmitButton>
              <Plus className="size-4" />
              {a.newFood}
            </SubmitButton>
            <CancelAdd label={t.common.cancel} />
          </div>
        </form>
      </AddPanel>

      {/* Section switcher: each section keeps its own colour column */}
      <nav className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-6" aria-label={a.foodCategory}>
        {FOOD_CATS.map((c) => {
          const on = c.key === active;
          return (
            <Link
              key={c.key}
              href={`${base}?cat=${c.key}`}
              scroll={false}
              aria-current={on ? "page" : undefined}
              data-on={on || undefined}
              className="food-tab group"
              style={{ "--cat": c.color } as React.CSSProperties}
            >
              <span className="flex items-start justify-between gap-3">
                <span className="food-tab__icon grid size-10 place-items-center rounded-sm">
                  <c.icon className="size-5" />
                </span>
                <span className="font-mono text-[12px] text-ink-muted" dir="ltr">
                  {String(FOOD_CATS.indexOf(c) + 1).padStart(2, "0")}
                </span>
              </span>
              <span className="mt-4 block text-[18px] font-bold">{label(c.key)}</span>
              <span className="mt-0.5 block text-[13px] text-ink-muted">
                {formatNumber(count(c.key), locale)} {a.sources}
              </span>
            </Link>
          );
        })}
      </nav>

      {/* The chosen section */}
      <section key={active} className="food-section card animate-fade overflow-hidden" style={{ "--cat": cat.color } as React.CSSProperties}>
        <header className="flex flex-wrap items-center gap-3 border-b border-line p-5">
          <span className="food-tab__icon grid size-11 place-items-center rounded-sm">
            <cat.icon className="size-5" />
          </span>
          <h2 className="flex-1 text-[22px]">{label(active)}</h2>
          <span className="font-mono text-[13px] text-ink-muted">{formatNumber(list.length, locale)}</span>
        </header>


        {list.length === 0 ? (
          <p className="px-5 py-12 text-center text-[15px] text-ink-muted">{a.noFoodsIn.replace("{cat}", label(active))}</p>
        ) : (
          <ul className="grid gap-2 p-5 sm:grid-cols-2 xl:grid-cols-3">
            {list.map((f) => (
              <FoodItem key={f.id} food={{ ...f, used: f._count.items > 0 }} labels={editLabels} />
            ))}
          </ul>
        )}
      </section>

      {/* Sources saved under older categories (fruit, dairy…) stay visible */}
      <Others foods={foods.filter((f) => !isFoodCat(f.category))} label={label} editLabels={editLabels} />
    </div>
  );
}

function NameFields({ t }: { t: Awaited<ReturnType<typeof getI18n>>["t"] }) {
  const a = t.admin;
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <label className="grid gap-1.5">
        <span className="label mb-0">{a.foodName}</span>
        <input name="nameAr" required dir="rtl" className="input" />
      </label>
      <label className="grid gap-1.5">
        <span className="label mb-0">{a.foodNameEn}</span>
        <input name="nameEn" dir="ltr" className="input text-start" />
      </label>
    </div>
  );
}

function Others({
  foods,
  label,
  editLabels,
}: {
  foods: { id: string; nameAr: string; nameEn: string; category: string; _count: { items: number } }[];
  label: (k: string) => string;
  editLabels: React.ComponentProps<typeof FoodItem>["labels"];
}) {
  if (!foods.length) return null;
  const cats = [...new Set(foods.map((f) => f.category))];
  return (
    <div className="grid gap-4">
      {cats.map((c) => (
        <section key={c} className="card overflow-hidden">
          <h2 className="border-b border-line p-5 text-[18px]">{label(c)}</h2>
          <ul className="grid gap-2 p-5 sm:grid-cols-2 xl:grid-cols-3">
            {foods
              .filter((f) => f.category === c)
              .map((f) => (
                <FoodItem key={f.id} food={{ ...f, used: f._count.items > 0 }} labels={editLabels} />
              ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
