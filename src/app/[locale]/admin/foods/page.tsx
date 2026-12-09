import { Suspense } from "react";
import type { Metadata } from "next";
import { Apple } from "lucide-react";
import { getI18n } from "@/i18n/server";
import { db } from "@/lib/db";
import { staffGate } from "@/lib/data/admin";
import { deleteFood, saveFood } from "@/app/actions/admin";
import { AddPanel, F, Meta } from "@/components/admin/ui";
import { ConfirmSubmit } from "@/components/admin/confirm-submit";
import { SubmitButton } from "@/components/ui/submit-button";
import { EmptyState, PageHeader, Skeleton } from "@/components/ui/misc";

const CATS = ["protein", "carbs", "fat", "veg", "fruit", "dairy"] as const;

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t.admin.nav.foods };
}

export default async function FoodsPage() {
  const { t } = await getI18n();
  return (
    <div>
      <PageHeader title={t.admin.nav.foods} sub={t.admin.foodsSub} />
      <Suspense fallback={<Skeleton className="h-96" />}>
        <Foods />
      </Suspense>
    </div>
  );
}

async function Foods() {
  const { locale, t } = await getI18n();
  const { live } = await staffGate(locale);
  const a = t.admin;
  const foods = live ? await db.foodSource.findMany({ include: { _count: { select: { items: true } } }, orderBy: { nameAr: "asc" } }) : [];
  const catLabel = (c: string) => a.foodCats[c as keyof typeof a.foodCats] ?? c;
  const cats = [...new Set<string>([...CATS, ...foods.map((f) => f.category)])];
  const groups = cats.map((c) => [c, foods.filter((f) => f.category === c)] as const).filter(([, list]) => list.length);

  return (
    <div className="grid gap-8">
      <AddPanel label={a.newFood} open={live && foods.length === 0}>
        <form action={saveFood} className="grid gap-4">
          <div className="grid gap-4 sm:grid-cols-3">
            <F label={a.nameAr}>
              <input name="nameAr" required className="input" />
            </F>
            <F label={a.nameEn}>
              <input name="nameEn" dir="ltr" className="input text-start" />
            </F>
            <F label={a.foodCategory}>
              <select name="category" className="input">
                {CATS.map((c) => (
                  <option key={c} value={c}>
                    {catLabel(c)}
                  </option>
                ))}
              </select>
            </F>
          </div>
          <p className="mono-label text-ink-muted">{a.per100}</p>
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
            {(["kcal", "protein", "carbs", "fat"] as const).map((k) => (
              <F key={k} label={k === "kcal" ? a.calories : t.app[k]}>
                <input name={k} type="number" min={0} step="0.1" required dir="ltr" className="input font-mono" />
              </F>
            ))}
          </div>
          <SubmitButton className="justify-self-start">{a.newFood}</SubmitButton>
        </form>
      </AddPanel>

      {foods.length === 0 ? (
        <EmptyState icon={Apple} title={a.noFoods} />
      ) : (
        groups.map(([cat, list]) => (
          <section key={cat}>
            <h2 className="rule mb-3 flex items-baseline justify-between text-[20px]">
              {catLabel(cat)}
              <Meta>{list.length}</Meta>
            </h2>
            <div className="card overflow-x-auto">
              <table className="w-full min-w-[520px] text-[15px]">
                <thead>
                  <tr className="border-b border-line text-start">
                    <th className="mono-label px-4 py-3 text-start text-ink-muted">{a.nameAr}</th>
                    <th className="mono-label px-3 py-3 text-end text-ink-muted">{a.calories}</th>
                    <th className="mono-label px-3 py-3 text-end text-ink-muted">{t.app.protein}</th>
                    <th className="mono-label px-3 py-3 text-end text-ink-muted">{t.app.carbs}</th>
                    <th className="mono-label px-3 py-3 text-end text-ink-muted">{t.app.fat}</th>
                    <th className="w-12" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {list.map((f) => (
                    <tr key={f.id}>
                      <td className="px-4 py-2">{locale === "ar" ? f.nameAr : f.nameEn}</td>
                      {[f.kcal, f.protein, f.carbs, f.fat].map((v, i) => (
                        <td key={i} className="px-3 py-2 text-end font-mono text-[13px]">
                          {v}
                        </td>
                      ))}
                      <td className="px-1 py-1">
                        {f._count.items === 0 && (
                          <form action={deleteFood}>
                            <input type="hidden" name="id" value={f.id} />
                            <ConfirmSubmit iconOnly message={a.confirmDelete} label={t.common.delete} />
                          </form>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        ))
      )}
    </div>
  );
}
