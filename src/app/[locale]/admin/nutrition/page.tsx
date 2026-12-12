import Link from "next/link";
import { Suspense } from "react";
import type { Metadata } from "next";
import { ArrowUpRight, Layers, Plus, UserRound, Utensils } from "lucide-react";
import { getI18n } from "@/i18n/server";
import { fmt, formatDate, formatNumber, localName, type Locale } from "@/i18n/config";
import type { Dict } from "@/i18n/dictionaries/ar";
import { db } from "@/lib/db";
import { staffGate } from "@/lib/data/admin";
import { createDiet } from "@/app/actions/admin";
import { AddPanel, F } from "@/components/admin/ui";
import { CancelAdd } from "@/components/admin/cancel-add";
import { PlanNumberFields } from "@/components/admin/plan-fields";
import { SubmitButton } from "@/components/ui/submit-button";
import { PageHeader, Skeleton } from "@/components/ui/misc";
import { mealLabel, mealStyle } from "@/lib/meal-types";
import { cn } from "@/lib/cn";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t.admin.nav.nutrition };
}

type SP = PageProps<"/[locale]/admin/nutrition">["searchParams"];

export default async function NutritionPage({ searchParams }: PageProps<"/[locale]/admin/nutrition">) {
  const { t } = await getI18n();
  return (
    <div>
      <PageHeader title={t.admin.nav.nutrition} sub={t.admin.nutritionSub} />
      <Suspense
        fallback={
          <div className="grid gap-6">
            <div className="grid grid-cols-2 gap-3">
              <Skeleton className="h-28" />
              <Skeleton className="h-28" />
            </div>
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              <Skeleton className="h-64" />
              <Skeleton className="h-64" />
              <Skeleton className="h-64" />
            </div>
          </div>
        }
      >
        <Diets searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

type DietRow = {
  id: string;
  name: string;
  description: string | null;
  calories: number | null;
  proteinG: number | null;
  updatedAt: Date;
  forProfileId: string | null;
  optionsCount: number;
  meals: { name: string | null; type: string; option: number; order: number }[];
  _count: { meals: number; assigned: number };
};

async function Diets({ searchParams }: { searchParams: SP }) {
  const { locale, t } = await getI18n();
  const [{ live }, sp] = await Promise.all([staffGate(locale), searchParams]);
  const a = t.admin;
  const diets = live
    ? await db.dietPlan.findMany({
        include: { meals: { select: { name: true, type: true, option: true, order: true }, orderBy: { order: "asc" } }, _count: { select: { meals: true, assigned: true } } },
        orderBy: { updatedAt: "desc" },
      })
    : [];
  const owners = live
    ? await db.profile.findMany({ where: { id: { in: diets.map((d) => d.forProfileId).filter((x): x is string => !!x) } }, select: { id: true, fullName: true, fullNameEn: true } })
    : [];
  const ownerName = new Map(owners.map((o) => [o.id, localName(o.fullName, o.fullNameEn, locale)]));
  const templates = diets.filter((d) => d.isTemplate);
  const custom = diets.filter((d) => !d.isTemplate);
  const view = sp.view === "custom" ? "custom" : "templates";
  const list = view === "custom" ? custom : templates;
  const base = `/${locale}/admin/nutrition`;

  const tabs = [
    { key: "templates", label: a.templates, icon: Layers, n: templates.length },
    { key: "custom", label: a.custom, icon: UserRound, n: custom.length },
  ] as const;

  return (
    <div className="grid gap-6">
      <AddPanel label={a.newDiet} open={sp.new === "1" || (live && diets.length === 0)}>
        <form action={createDiet} className="grid gap-4">
          <input type="hidden" name="locale" value={locale} />
          <F label={a.dietName}>
            <input name="name" required className="input" />
          </F>
          <PlanNumberFields a={a} />
          <F label={a.optionsCountLabel} className="sm:max-w-60">
            <input name="optionsCount" type="number" min={1} max={6} defaultValue={2} dir="ltr" className="input font-mono" />
          </F>
          <F label={a.description}>
            <textarea name="description" rows={2} className="input" />
          </F>
          <div className="flex flex-wrap gap-3">
            <SubmitButton>
              <Plus className="size-4" />
              {a.newDiet}
            </SubmitButton>
            <CancelAdd label={t.common.cancel} />
          </div>
        </form>
      </AddPanel>

      {/* Templates / member copies */}
      <nav className="grid grid-cols-2 gap-3" aria-label={t.admin.nav.nutrition}>
        {tabs.map((tab) => {
          const on = tab.key === view;
          return (
            <Link
              key={tab.key}
              href={tab.key === "templates" ? base : `${base}?view=custom`}
              scroll={false}
              aria-current={on ? "page" : undefined}
              data-on={on || undefined}
              className="food-tab"
              style={{ "--cat": "var(--volt)" } as React.CSSProperties}
            >
              <span className="flex items-start justify-between gap-3">
                <span className="food-tab__icon grid size-10 place-items-center rounded-sm">
                  <tab.icon className="size-5" />
                </span>
                <span className="font-mono text-[22px] font-bold leading-none tabular-nums">{formatNumber(tab.n, locale)}</span>
              </span>
              <span className="mt-4 block text-[18px] font-bold">{tab.label}</span>
              <span className="mt-0.5 block text-[13px] text-ink-muted">{fmt(a.plansCount, { n: tab.n })}</span>
            </Link>
          );
        })}
      </nav>

      {list.length === 0 ? (
        <div className="card grid place-items-center gap-3 px-5 py-14 text-center">
          <span className="grid size-12 place-items-center rounded-sm bg-volt-soft text-accent">
            <Utensils className="size-6" />
          </span>
          <p className="text-[15px] text-ink-muted">{a.noDiets}</p>
        </div>
      ) : (
        <div key={view} className="grid animate-fade gap-4 md:grid-cols-2 xl:grid-cols-3">
          {list.map((d) => (
            <DietCard key={d.id} d={d} locale={locale} t={t} owner={d.forProfileId ? ownerName.get(d.forProfileId) : undefined} />
          ))}
        </div>
      )}
    </div>
  );
}

function DietCard({ d, locale, t, owner }: { d: DietRow; locale: Locale; t: Dict; owner?: string }) {
  const a = t.admin;
  const mealNames = d.meals.filter((m) => m.option === 1);
  const options = Math.max(d.optionsCount, ...d.meals.map((m) => m.option));
  const stats = [
    { label: a.calories, value: d.calories, unit: t.app.kcal },
    { label: t.app.protein, value: d.proteinG, unit: "g" },
    { label: a.optionsCountLabel, value: options, unit: "" },
  ];

  return (
    <Link href={`/${locale}/admin/nutrition/${d.id}`} className="diet-card group">
      <div className="flex items-start gap-3 p-5 pb-4">
        <span className="diet-card__icon grid size-11 shrink-0 place-items-center rounded-sm">
          <Utensils className="size-5" />
        </span>
        <div className="min-w-0 flex-1">
          <h3 className="truncate text-[19px] leading-tight">{d.name}</h3>
          <p className="mt-1 line-clamp-1 text-[13px] text-ink-muted">{d.description || (owner ? `${a.owner} ${owner}` : a.templates)}</p>
        </div>
        <ArrowUpRight className="diet-card__arrow rtl-flip size-5 shrink-0 text-ink-muted" />
      </div>

      <dl className="grid grid-cols-3 border-y border-line">
        {stats.map((s, i) => (
          <div key={i} className={cn("px-4 py-3", i > 0 && "border-s border-line")}>
            <dt className="text-[11px] text-ink-muted">{s.label}</dt>
            <dd className="mt-0.5 font-mono text-[18px] font-bold tabular-nums" dir="ltr">
              {s.value != null ? formatNumber(s.value, locale) : "—"}
              {s.value != null && s.unit && <span className="ms-1 text-[11px] font-normal text-ink-muted">{s.unit}</span>}
            </dd>
          </div>
        ))}
      </dl>

      <div className="flex items-center justify-between gap-3 p-5 pt-4">
        <div className="flex min-w-0 flex-wrap gap-1.5">
          {mealNames.slice(0, 4).map((m, i) => {
            const st = mealStyle(m, i);
            return (
              <span
                key={i}
                className="inline-flex max-w-32 items-center gap-1 truncate rounded-full border px-2 py-0.5 text-[11px]"
                style={{ color: st.color, borderColor: `color-mix(in oklab, ${st.color} 40%, transparent)`, background: `color-mix(in oklab, ${st.color} 10%, transparent)` }}
              >
                <st.icon className="size-3 shrink-0" />
                <span className="truncate">{mealLabel(m, t.app.meals)}</span>
              </span>
            );
          })}
          {mealNames.length > 4 && <span className="px-1 text-[11px] text-ink-muted">+{formatNumber(mealNames.length - 4, locale)}</span>}
        </div>
        <div className="text-end">
          {owner ? (
            <span className="inline-flex max-w-40 items-center gap-1.5 truncate rounded-full bg-volt-soft px-2.5 py-1 text-[12px] font-semibold text-accent">
              <UserRound className="size-3.5 shrink-0" />
              <span className="truncate">{owner}</span>
            </span>
          ) : d._count.assigned > 0 ? (
            <span className="text-[12px] text-ink-muted">{`${formatNumber(d._count.assigned, locale)} ${a.members}`}</span>
          ) : null}
          <p className="mt-1 text-[11px] text-ink-muted">{formatDate(d.updatedAt, locale)}</p>
        </div>
      </div>
    </Link>
  );
}
