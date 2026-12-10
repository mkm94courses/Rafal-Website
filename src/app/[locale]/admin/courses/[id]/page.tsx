import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import type { Metadata } from "next";
import { ArrowLeft } from "lucide-react";
import { getI18n } from "@/i18n/server";
import { fmt } from "@/i18n/config";
import { db } from "@/lib/db";
import { staffGate } from "@/lib/data/admin";
import { deleteCourse, updateCourse } from "@/app/actions/admin";
import { AddPanel, F, Meta } from "@/components/admin/ui";
import { ConfirmSubmit } from "@/components/admin/confirm-submit";
import { SubmitButton } from "@/components/ui/submit-button";
import { Badge, Skeleton } from "@/components/ui/misc";
import { cn } from "@/lib/cn";
import { WorkoutPlanEditor } from "@/components/admin/workout-plan-editor";
import { toEditorDays } from "@/lib/workout-sections";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t.admin.builder };
}

export default function CourseBuilderPage({ params }: PageProps<"/[locale]/admin/courses/[id]">) {
  return (
    <Suspense fallback={<Skeleton className="h-96" />}>
      <Builder params={params} />
    </Suspense>
  );
}

async function Builder({ params }: { params: PageProps<"/[locale]/admin/courses/[id]">["params"] }) {
  const { locale, t } = await getI18n();
  const [{ live }, { id }] = await Promise.all([staffGate(locale), params]);
  if (!live) return null;
  const a = t.admin;
  const [course, exercises] = await Promise.all([
    db.course.findUnique({
      where: { id },
      include: { days: { orderBy: { order: "asc" }, include: { items: { orderBy: { order: "asc" }, include: { exercise: true } } } } },
    }),
    db.exercise.findMany({ orderBy: [{ muscle: "asc" }, { nameAr: "asc" }] }),
  ]);
  if (!course) notFound();
  const owner = course.forProfileId ? await db.profile.findUnique({ where: { id: course.forProfileId }, select: { id: true, fullName: true } }) : null;
  const exName = (e: { nameAr: string; nameEn: string }) => (locale === "ar" ? e.nameAr : e.nameEn);

  return (
    <div className="grid gap-6">
      <Link href={`/${locale}/admin/courses`} className="inline-flex min-h-11 w-fit items-center gap-1 text-[15px] text-ink-muted hover:text-ink">
        <ArrowLeft className={cn("size-4", locale === "ar" && "rotate-180")} />
        {t.admin.nav.courses}
      </Link>

      {/* Header */}
      <header className="rule flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <p className="mono-label text-ink-muted">{a.builder}</p>
          <h1 className="mt-1 text-[32px] md:text-[40px]">{course.name}</h1>
          <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1">
            <Meta>{fmt(a.daysCount, { n: course.days.length })}</Meta>
            {owner ? (
              <Link href={`/${locale}/admin/subscribers/${owner.id}`} className="underline underline-offset-4">
                <Badge tone="ink">{`${a.owner} ${owner.fullName}`}</Badge>
              </Link>
            ) : (
              <Badge>{a.general}</Badge>
            )}
            {course.createdBy && <Meta>{`${a.createdBy} ${course.createdBy}`}</Meta>}
          </div>
        </div>
      </header>

      <AddPanel label={a.editLabel} icon={false}>
        <form action={updateCourse} className="grid gap-4">
          <input type="hidden" name="id" value={course.id} />
          <F label={a.courseName}>
            <input name="name" required defaultValue={course.name} className="input" />
          </F>
          <F label={a.description}>
            <textarea name="description" rows={2} defaultValue={course.description ?? ""} className="input" />
          </F>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <SubmitButton>{t.common.save}</SubmitButton>
          </div>
        </form>
        <form action={deleteCourse} className="mt-4 border-t border-line pt-4">
          <input type="hidden" name="id" value={course.id} />
          <input type="hidden" name="locale" value={locale} />
          <ConfirmSubmit message={a.confirmDelete} label={t.common.delete} />
        </form>
      </AddPanel>

      <WorkoutPlanEditor
        courseId={course.id}
        initialDays={toEditorDays(course.days, locale)}
        exercises={exercises.map((e) => ({ id: e.id, name: exName(e), muscle: e.muscle }))}
      />
    </div>
  );
}
