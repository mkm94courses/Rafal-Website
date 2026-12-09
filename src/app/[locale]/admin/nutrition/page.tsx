import Link from "next/link";
import { Suspense } from "react";
import type { Metadata } from "next";
import { Apple, ArrowUpRight } from "lucide-react";
import { getI18n } from "@/i18n/server";
import { fmt, formatDate, type Locale } from "@/i18n/config";
import type { Dict } from "@/i18n/dictionaries/ar";
import { db } from "@/lib/db";
import { staffGate } from "@/lib/data/admin";
import { createDiet } from "@/app/actions/admin";
import { AddPanel, F, Meta } from "@/components/admin/ui";
import { SubmitButton } from "@/components/ui/submit-button";
import { Badge, EmptyState, PageHeader, SectionTitle, Skeleton } from "@/components/ui/misc";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t.admin.nav.nutrition };
}

export default async function NutritionPage({ searchParams }: PageProps<"/[locale]/admin/nutrition">) {
  const { t } = await getI18n();
  return (
    <div>
      <PageHeader title={t.admin.nav.nutrition} sub={t.admin.nutritionSub} />
      <Suspense fallback={<Skeleton className="h-96" />}>
        <Diets searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

type DietRow = {
  id: string;
  name: string;
  calories: number | null;
  proteinG: number | null;
  updatedAt: Date;
  forProfileId: string | null;
  _count: { meals: number; assigned: number };
};

async function Diets({ searchParams }: { searchParams: PageProps<"/[locale]/admin/nutrition">["searchParams"] }) {
  const { locale, t } = await getI18n();
  const [{ live }, sp] = await Promise.all([staffGate(locale), searchParams]);
  const a = t.admin;
  const diets = live
    ? await db.dietPlan.findMany({ include: { _count: { select: { meals: true, assigned: true } } }, orderBy: { updatedAt: "desc" } })
    : [];
  const owners = live
    ? await db.profile.findMany({ where: { id: { in: diets.map((d) => d.forProfileId).filter((x): x is string => !!x) } }, select: { id: true, fullName: true } })
    : [];
  const ownerName = new Map(owners.map((o) => [o.id, o.fullName]));
  const templates = diets.filter((d) => d.isTemplate);
  const custom = diets.filter((d) => !d.isTemplate);

  return (
    <div className="grid gap-8">
      <AddPanel label={a.newDiet} open={sp.new === "1" || (live && diets.length === 0)}>
        <form action={createDiet} className="grid gap-4">
          <input type="hidden" name="locale" value={locale} />
          <div className="grid gap-4 sm:grid-cols-3">
            <F label={a.dietName} className="sm:col-span-3">
              <input name="name" required className="input" />
            </F>
            <F label={a.calories}>
              <input name="calories" type="number" min={0} dir="ltr" className="input font-mono" />
            </F>
            <F label={a.proteinG}>
              <input name="proteinG" type="number" min={0} dir="ltr" className="input font-mono" />
            </F>
          </div>
          <F label={a.description}>
            <textarea name="description" rows={2} className="input" />
          </F>
          <SubmitButton className="justify-self-start">{a.newDiet}</SubmitButton>
        </form>
      </AddPanel>

      {diets.length === 0 ? (
        <EmptyState icon={Apple} title={a.noDiets} />
      ) : (
        <>
          <section>
            <SectionTitle ruled title={a.templates} action={<Meta>{templates.length}</Meta>} />
            {templates.length ? (
              <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                {templates.map((d) => (
                  <DietCard key={d.id} d={d} locale={locale} t={t} />
                ))}
              </div>
            ) : (
              <p className="text-[15px] text-ink-muted">{t.common.noData}</p>
            )}
          </section>
          {custom.length > 0 && (
            <section>
              <SectionTitle ruled title={a.custom} action={<Meta>{custom.length}</Meta>} />
              <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                {custom.map((d) => (
                  <DietCard key={d.id} d={d} locale={locale} t={t} owner={d.forProfileId ? ownerName.get(d.forProfileId) : undefined} />
                ))}
              </div>
            </section>
          )}
        </>
      )}
    </div>
  );
}

function DietCard({ d, locale, t, owner }: { d: DietRow; locale: Locale; t: Dict; owner?: string }) {
  const a = t.admin;
  return (
    <Link href={`/${locale}/admin/nutrition/${d.id}`} className="group card flex min-h-32 flex-col justify-between gap-4 p-5 transition-colors duration-150 hover:border-ink">
      <div className="flex items-start justify-between gap-3">
        <h3 className="text-[20px]">{d.name}</h3>
        <ArrowUpRight className="rtl-flip size-5 shrink-0 text-ink-muted group-hover:text-ink" />
      </div>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
        {d.calories != null && (
          <Meta>
            <span dir="ltr">{d.calories}</span> {t.app.kcal}
          </Meta>
        )}
        {d.proteinG != null && (
          <Meta>
            <span dir="ltr">{d.proteinG}g</span> {t.app.protein}
          </Meta>
        )}
        <Meta>{fmt(a.mealsCount, { n: d._count.meals })}</Meta>
        {owner && <Badge tone="ink">{`${a.owner} ${owner}`}</Badge>}
        {!d.forProfileId && d._count.assigned > 0 && <Meta>{`${d._count.assigned} ${a.members}`}</Meta>}
      </div>
      <Meta>{formatDate(d.updatedAt, locale)}</Meta>
    </Link>
  );
}
