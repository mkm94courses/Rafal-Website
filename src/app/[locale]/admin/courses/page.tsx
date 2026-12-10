import Link from "next/link";
import { Suspense } from "react";
import type { Metadata } from "next";
import { ArrowUpRight, BookOpen } from "lucide-react";
import { getI18n } from "@/i18n/server";
import { fmt, formatDate, localName } from "@/i18n/config";
import { db } from "@/lib/db";
import { staffGate } from "@/lib/data/admin";
import { createCourse } from "@/app/actions/admin";
import { AddPanel, F, Meta } from "@/components/admin/ui";
import { SubmitButton } from "@/components/ui/submit-button";
import { Badge, EmptyState, PageHeader, SectionTitle, Skeleton } from "@/components/ui/misc";
import { Select } from "@/components/ui/select";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t.admin.nav.courses };
}

export default async function CoursesPage({ searchParams }: PageProps<"/[locale]/admin/courses">) {
  const { t } = await getI18n();
  return (
    <div>
      <PageHeader title={t.admin.nav.courses} sub={t.admin.coursesSub} />
      <Suspense fallback={<Skeleton className="h-96" />}>
        <Courses searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function Courses({ searchParams }: { searchParams: PageProps<"/[locale]/admin/courses">["searchParams"] }) {
  const { locale, t } = await getI18n();
  const [{ live }, sp] = await Promise.all([staffGate(locale), searchParams]);
  const a = t.admin;
  const courses = live
    ? await db.course.findMany({
        include: { days: { select: { _count: { select: { items: true } } } }, _count: { select: { assigned: true } } },
        orderBy: { updatedAt: "desc" },
      })
    : [];
  const owners = live
    ? await db.profile.findMany({
        where: { id: { in: courses.map((c) => c.forProfileId).filter((x): x is string => !!x) } },
        select: { id: true, fullName: true },
      })
    : [];
  const ownerName = new Map(owners.map((o) => [o.id, o.fullName]));
  const templates = courses.filter((c) => c.isTemplate);
  const custom = courses.filter((c) => !c.isTemplate);
  const base = `/${locale}/admin/courses`;

  const Card = ({ c }: { c: (typeof courses)[number] }) => {
    const exercises = c.days.reduce((n, d) => n + d._count.items, 0);
    return (
      <Link href={`${base}/${c.id}`} className="group card flex min-h-32 flex-col justify-between gap-4 p-5 transition-colors duration-150 hover:border-ink">
        <div className="flex items-start justify-between gap-3">
          <h3 className="text-[20px]">{localName(c.name, c.nameEn, locale)}</h3>
          <ArrowUpRight className="rtl-flip size-5 shrink-0 text-ink-muted group-hover:text-ink" />
        </div>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
          <Meta>{fmt(a.daysCount, { n: c.days.length })}</Meta>
          <Meta>{fmt(a.exercisesCount, { n: exercises })}</Meta>
          {c.forProfileId && <Badge tone="ink">{`${a.owner} ${ownerName.get(c.forProfileId) ?? "—"}`}</Badge>}
          {c.isTemplate && c._count.assigned > 0 && <Meta>{`${c._count.assigned} ${a.members}`}</Meta>}
        </div>
        <Meta>
          {c.createdBy ? `${a.createdBy} ${c.createdBy} · ` : ""}
          {formatDate(c.updatedAt, locale)}
        </Meta>
      </Link>
    );
  };

  return (
    <div className="grid gap-8">
      <AddPanel label={a.newCourse} open={sp.new === "1" || (live && courses.length === 0)}>
        <form action={createCourse} className="grid gap-4">
          <input type="hidden" name="locale" value={locale} />
          <div className="grid gap-4 sm:grid-cols-2">
            <F label={a.courseName}>
              <input name="name" className="input" dir="rtl" />
            </F>
            <F label={a.courseNameEn}>
              <input name="nameEn" className="input" dir="ltr" />
            </F>
            <F label={a.startFrom}>
              <Select name="fromId" placeholder="—" options={[{ value: "", label: "—" }, ...courses.map((c) => ({ value: c.id, label: localName(c.name, c.nameEn, locale) }))]} />
            </F>
          </div>
          <F label={a.description}>
            <textarea name="description" rows={2} className="input" />
          </F>
          <SubmitButton className="justify-self-start">{a.newCourse}</SubmitButton>
        </form>
      </AddPanel>

      {courses.length === 0 ? (
        <EmptyState icon={BookOpen} title={a.noCourses} />
      ) : (
        <>
          <section>
            <SectionTitle ruled title={a.templates} action={<Meta>{templates.length}</Meta>} />
            {templates.length ? (
              <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                {templates.map((c) => (
                  <Card key={c.id} c={c} />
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
                {custom.map((c) => (
                  <Card key={c.id} c={c} />
                ))}
              </div>
            </section>
          )}
        </>
      )}
    </div>
  );
}
