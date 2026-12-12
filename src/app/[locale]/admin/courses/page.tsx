import Link from "next/link";
import { Suspense } from "react";
import type { Metadata } from "next";
import { ArrowUpRight, BookOpen, CalendarDays, Dumbbell, LayoutTemplate, Layers, Plus, Search, UserRound, Users, X, type LucideIcon } from "lucide-react";
import type { TargetMuscle } from "@/generated/prisma/client";
import { getI18n } from "@/i18n/server";
import { formatDate, formatNumber, localName } from "@/i18n/config";
import { db } from "@/lib/db";
import { staffGate } from "@/lib/data/admin";
import { createCourse } from "@/app/actions/admin";
import { SubmitButton } from "@/components/ui/submit-button";
import { EmptyState, PageHeader, SectionHead, Skeleton } from "@/components/ui/misc";
import { cn } from "@/lib/cn";

type SP = PageProps<"/[locale]/admin/courses">["searchParams"];
type View = "all" | "templates" | "custom";
const one = (v: string | string[] | undefined) => (typeof v === "string" ? v : undefined);

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t.admin.nav.courses };
}

export default async function CoursesPage({ searchParams }: PageProps<"/[locale]/admin/courses">) {
  const { locale, t } = await getI18n();
  return (
    <div>
      <PageHeader
        title={t.admin.nav.courses}
        sub={t.admin.coursesSub}
        action={<NewCourseButton locale={locale} label={t.admin.newCourse} />}
      />
      <Suspense fallback={<Skeleton className="h-96" />}>
        <Courses searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

/** Makes a blank course and opens its page, where the coach names it and builds the plan. */
function NewCourseButton({ locale, label }: { locale: string; label: string }) {
  return (
    <form action={createCourse}>
      <input type="hidden" name="locale" value={locale} />
      <input type="hidden" name="name" value={label} />
      <input type="hidden" name="fresh" value="1" />
      <SubmitButton size="sm">
        <Plus className="size-4" />
        <span>{label}</span>
      </SubmitButton>
    </form>
  );
}

async function Courses({ searchParams }: { searchParams: SP }) {
  const { locale, t } = await getI18n();
  const [{ live }, sp] = await Promise.all([staffGate(locale), searchParams]);
  const a = t.admin;
  const cp = a.coursesPage;
  const courses = live
    ? await db.course.findMany({
        include: { days: { select: { targets: true, _count: { select: { items: true } } } }, _count: { select: { assigned: true } } },
        orderBy: { updatedAt: "desc" },
      })
    : [];
  const owners = live
    ? await db.profile.findMany({
        where: { id: { in: courses.map((c) => c.forProfileId).filter((x): x is string => !!x) } },
        select: { id: true, fullName: true, fullNameEn: true },
      })
    : [];
  const ownerName = new Map(owners.map((o) => [o.id, localName(o.fullName, o.fullNameEn, locale)]));

  const view: View = one(sp.view) === "templates" ? "templates" : one(sp.view) === "custom" ? "custom" : "all";
  const q = (one(sp.q) ?? "").trim();
  const needle = q.toLowerCase();
  const matches = (c: (typeof courses)[number]) =>
    !needle ||
    [c.name, c.nameEn, c.description, c.forProfileId ? ownerName.get(c.forProfileId) : null].some((v) => v?.toLowerCase().includes(needle));

  const allTemplates = courses.filter((c) => c.isTemplate);
  const allCustom = courses.filter((c) => !c.isTemplate);
  const templates = allTemplates.filter(matches);
  const custom = allCustom.filter(matches);
  const base = `/${locale}/admin/courses`;
  const href = (v: View) => {
    const p = new URLSearchParams();
    if (v !== "all") p.set("view", v);
    if (q) p.set("q", q);
    const s = p.toString();
    return `${base}${s ? `?${s}` : ""}`;
  };

  const tabs: { key: View; label: string; icon: LucideIcon; n: number }[] = [
    { key: "all", label: cp.all, icon: Layers, n: courses.length },
    { key: "templates", label: a.templates, icon: LayoutTemplate, n: allTemplates.length },
    { key: "custom", label: a.custom, icon: UserRound, n: allCustom.length },
  ];

  const showTemplates = view !== "custom";
  const showCustom = view !== "templates";
  const shown = (showTemplates ? templates.length : 0) + (showCustom ? custom.length : 0);

  return (
    <div className="grid gap-8">
      {/* ───────── Filter tiles: counters that double as the view switch ───────── */}
      <nav aria-label={a.nav.courses} className="grid grid-cols-3 gap-3">
        {tabs.map((tb) => {
          const on = view === tb.key;
          return (
            <Link
              key={tb.key}
              href={href(tb.key)}
              scroll={false}
              aria-current={on ? "page" : undefined}
              className={cn(
                "press flex flex-col justify-between gap-4 rounded-md border p-4 transition-colors duration-200",
                on ? "border-surface-inverse bg-surface-inverse text-ink-inverse" : "border-line bg-surface-raised hover:border-line-strong",
              )}
            >
              <span className="flex items-start justify-between gap-2">
                <span className={cn("mono-label", on ? "text-ink-inverse-muted" : "text-ink-muted")}>{tb.label}</span>
                <tb.icon className={cn("size-[18px] shrink-0", on ? "text-ink-inverse" : "text-ink-muted")} />
              </span>
              <span className={cn("metric text-[30px] leading-none", on ? "text-ink-inverse" : tb.n === 0 ? "text-ink-muted" : "text-ink")}>
                {formatNumber(tb.n, "en")}
              </span>
            </Link>
          );
        })}
      </nav>

      {/* ───────── Search ───────── */}
      <form action={base} className="flex flex-wrap items-center gap-2" role="search">
        {view !== "all" && <input type="hidden" name="view" value={view} />}
        <label className="relative min-w-60 flex-1">
          <span className="sr-only">{t.common.search}</span>
          <Search className="pointer-events-none absolute top-1/2 size-4.5 -translate-y-1/2 text-ink-muted ltr:left-3.5 rtl:right-3.5" />
          <input name="q" defaultValue={q} placeholder={cp.searchPh} className="input h-12 ps-11" />
        </label>
        <SubmitButton variant="secondary" className="h-12">
          {t.common.search}
        </SubmitButton>
        {q && (
          <Link href={view === "all" ? base : `${base}?view=${view}`} className="inline-flex h-12 items-center gap-1.5 px-2 text-[14px] text-ink-muted hover:text-ink">
            <X className="size-4" />
            {cp.clear}
          </Link>
        )}
      </form>

      {courses.length === 0 ? (
        <EmptyState icon={BookOpen} title={a.noCourses} sub={cp.nameFirst} action={<NewCourseButton locale={locale} label={a.newCourse} />} />
      ) : shown === 0 && q ? (
        <EmptyState icon={Search} title={cp.noResults} sub={`“${q}”`} />
      ) : (
        <div className="grid gap-12">
          {showTemplates && (
            <section aria-labelledby="templates-title">
              <SectionHead id="templates-title" icon={LayoutTemplate} title={a.templates} sub={cp.templatesSub} action={<Count n={templates.length} />} />
              {templates.length ? (
                <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                  {templates.map((c) => (
                    <li key={c.id}>
                      <CourseCard c={c} href={`${base}/${c.id}`} />
                    </li>
                  ))}
                </ul>
              ) : (
                <EmptyState icon={LayoutTemplate} title={q ? cp.noResults : t.common.noData} />
              )}
            </section>
          )}
          {showCustom && (custom.length > 0 || view === "custom") && (
            <section aria-labelledby="custom-title">
              <SectionHead id="custom-title" icon={UserRound} title={a.custom} sub={cp.customSub} action={<Count n={custom.length} />} />
              {custom.length ? (
                <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                  {custom.map((c) => (
                    <li key={c.id}>
                      <CourseCard c={c} href={`${base}/${c.id}`} owner={ownerName.get(c.forProfileId ?? "") ?? "—"} />
                    </li>
                  ))}
                </ul>
              ) : (
                <EmptyState icon={UserRound} title={q ? cp.noResults : t.common.noData} />
              )}
            </section>
          )}
        </div>
      )}
    </div>
  );

  function Count({ n }: { n: number }) {
    return <span className="metric rounded-sm border border-line px-2.5 py-1 text-[15px] text-ink-muted">{formatNumber(n, "en")}</span>;
  }

  function CourseCard({ c, href, owner }: { c: (typeof courses)[number]; href: string; owner?: string }) {
    const exercises = c.days.reduce((n, d) => n + d._count.items, 0);
    // every muscle the course's days target, in first-seen order
    const muscles = [...new Set(c.days.flatMap((d) => d.targets))] as TargetMuscle[];
    const shownMuscles = muscles.slice(0, 4);
    const stats: { icon: LucideIcon; n: number; label: string }[] = [
      { icon: CalendarDays, n: c.days.length, label: cp.days },
      { icon: Dumbbell, n: exercises, label: cp.exercises },
      ...(c.isTemplate ? [{ icon: Users, n: c._count.assigned, label: cp.using }] : []),
    ];
    return (
      <Link href={href} className="group card lift flex h-full flex-col overflow-hidden">
        <div className="flex flex-1 flex-col gap-3 p-5">
          <div className="flex items-center justify-between gap-3">
            {owner ? (
              <span className="inline-flex min-w-0 items-center gap-1.5 rounded-sm bg-volt-soft px-2 py-1 text-[13px] font-semibold text-accent">
                <UserRound className="size-3.5 shrink-0" />
                <span className="truncate">
                  {cp.customFor} {owner}
                </span>
              </span>
            ) : (
              <span className="mono-label inline-flex items-center gap-1.5 text-ink-muted">
                <LayoutTemplate className="size-3.5" />
                {cp.template}
              </span>
            )}
            <ArrowUpRight className="rtl-flip size-5 shrink-0 text-ink-muted transition-colors group-hover:text-accent" />
          </div>
          <h3 className="line-clamp-2 text-[21px] leading-snug font-bold">{localName(c.name, c.nameEn, locale)}</h3>
          {c.description && <p className="line-clamp-2 text-[14px] leading-relaxed text-ink-muted">{c.description}</p>}
          {shownMuscles.length > 0 && (
            <ul className="mt-auto flex flex-wrap gap-1.5 pt-1" aria-label={t.admin.workoutPlan.targets}>
              {shownMuscles.map((m) => (
                <li key={m} className="rounded-sm border border-line px-2 py-0.5 text-[12px] text-ink-muted">
                  {t.admin.workoutPlan.muscles[m]}
                </li>
              ))}
              {muscles.length > shownMuscles.length && (
                <li className="px-1 py-0.5 font-mono text-[12px] text-ink-muted">+{muscles.length - shownMuscles.length}</li>
              )}
            </ul>
          )}
        </div>
        <dl className={cn("grid divide-x divide-line border-t border-line rtl:divide-x-reverse", stats.length === 3 ? "grid-cols-3" : "grid-cols-2")}>
          {stats.map((s) => (
            <div key={s.label} className="px-4 py-3">
              <dt className="flex items-center gap-1.5 text-[12px] text-ink-muted">
                <s.icon className="size-3.5" />
                {s.label}
              </dt>
              <dd className={cn("metric mt-1 text-[22px] leading-none", s.n === 0 && "text-ink-muted")}>{formatNumber(s.n, "en")}</dd>
            </div>
          ))}
        </dl>
        <p className="flex items-center justify-between gap-3 border-t border-line bg-surface-sunken/40 px-5 py-2.5 text-[12px] text-ink-muted">
          <span className="truncate">{c.createdBy ? `${a.createdBy} ${c.createdBy}` : ""}</span>
          <span className="shrink-0">
            {cp.updated} · {formatDate(c.updatedAt, locale)}
          </span>
        </p>
      </Link>
    );
  }
}
