import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import type { Metadata } from "next";
import { ArrowLeft, Copy, CopyPlus, FileDown, GitBranch } from "lucide-react";
import { getI18n } from "@/i18n/server";
import { fmt, localName } from "@/i18n/config";
import { db } from "@/lib/db";
import { staffGate } from "@/lib/data/admin";
import { assignProgram, createCourse, deleteCourse, updateCourse } from "@/app/actions/admin";
import { AddPanel, F, Meta } from "@/components/admin/ui";
import { ConfirmSubmit } from "@/components/admin/confirm-submit";
import { SubmitButton } from "@/components/ui/submit-button";
import { Badge, Skeleton } from "@/components/ui/misc";
import { cn } from "@/lib/cn";
import { WorkoutPlanEditor } from "@/components/admin/workout-plan-editor";
import { toEditorDays } from "@/lib/workout-sections";
import { ButtonLink } from "@/components/ui/button";
import { Select } from "@/components/ui/select";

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
  const ct = a.courseTools;
  const [owner, source, copies, trainees] = await Promise.all([
    course.forProfileId ? db.profile.findUnique({ where: { id: course.forProfileId }, select: { id: true, fullName: true } }) : null,
    course.sourceId ? db.course.findUnique({ where: { id: course.sourceId }, select: { id: true, name: true, nameEn: true } }) : null,
    db.course.findMany({ where: { sourceId: course.id, forProfileId: { not: null } }, orderBy: { createdAt: "desc" }, select: { id: true, forProfileId: true } }),
    db.profile.findMany({ where: { role: "TRAINEE" }, orderBy: { fullName: "asc" }, select: { id: true, fullName: true, memberCode: true } }),
  ]);
  const traineeName = new Map(trainees.map((p) => [p.id, p.fullName]));
  const printHref = `/${locale}/print/course/${course.id}${owner ? `?profile=${owner.id}` : ""}`;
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
          <h1 className="mt-1 text-[32px] md:text-[40px]">{localName(course.name, course.nameEn, locale)}</h1>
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
        <div className="flex flex-wrap items-center gap-2">
          <form action={createCourse}>
            <input type="hidden" name="locale" value={locale} />
            <input type="hidden" name="fromId" value={course.id} />
            <input type="hidden" name="name" value={`${course.name} (${t.admin.courseTools.copySuffix})`} />
            {course.nameEn && <input type="hidden" name="nameEn" value={`${course.nameEn} (copy)`} />}
            <SubmitButton variant="secondary" title={ct.duplicateHint}>
              <CopyPlus className="size-4" />
              <span>{ct.duplicate}</span>
            </SubmitButton>
          </form>
          <ButtonLink href={printHref} target="_blank" variant="primary">
            <FileDown className="size-4" />
            <span>{ct.print}</span>
          </ButtonLink>
        </div>
      </header>

      {/* Copy ⇄ original: which one is being edited */}
      {(course.sourceId || course.isTemplate) && (
        <div className="card grid gap-3 p-4 text-[15px]">
          {course.sourceId ? (
            <p className="flex flex-wrap items-center gap-2">
              <GitBranch className="size-4 text-ink-muted" />
              <span className="text-ink-muted">{ct.copyOf}</span>
              {source ? (
                <Link href={`/${locale}/admin/courses/${source.id}`} className="font-semibold underline underline-offset-4">
                  {localName(source.name, source.nameEn, locale)}
                </Link>
              ) : (
                <span>—</span>
              )}
              <span className="text-ink-muted">· {ct.copyNote}</span>
            </p>
          ) : (
            <p className="flex items-center gap-2 text-ink-muted">
              <Copy className="size-4" />
              {ct.originalNote}
            </p>
          )}
          {copies.length > 0 && (
            <div className="flex flex-wrap items-center gap-2">
              <Meta>{ct.copies}</Meta>
              {copies.map((c) => (
                <Link key={c.id} href={`/${locale}/admin/courses/${c.id}`} className="hover:opacity-80">
                  <Badge tone="ink">{traineeName.get(c.forProfileId ?? "") ?? "—"}</Badge>
                </Link>
              ))}
            </div>
          )}
        </div>
      )}

      <AddPanel label={ct.assignTitle}>
        <form action={assignProgram} className="grid gap-3">
          <input type="hidden" name="kind" value="course" />
          <input type="hidden" name="sourceId" value={course.id} />
          <input type="hidden" name="goto" value="builder" />
          <input type="hidden" name="locale" value={locale} />
          <div className="flex flex-wrap gap-2">
            <Select
              name="profileId"
              required
              placeholder={ct.pickTrainee}
              className="min-w-56 flex-1"
              buttonClassName="h-11"
              options={trainees.map((p) => ({ value: p.id, label: `${p.fullName} · RG-${String(p.memberCode).padStart(5, "0")}` }))}
            />
            <SubmitButton className="h-11 shrink-0">{a.assign}</SubmitButton>
          </div>
          <label className="flex min-h-11 items-center gap-2 text-[14px] text-ink-muted">
            <input type="checkbox" name="copy" defaultChecked />
            {a.copyAsCustom}
          </label>
          <p className="text-[13px] text-ink-muted">{ct.assignHint}</p>
        </form>
      </AddPanel>

      <AddPanel label={a.editLabel} icon={false}>
        <form action={updateCourse} className="grid gap-4">
          <input type="hidden" name="id" value={course.id} />
          <F label={a.courseName}>
            <input name="name" required defaultValue={course.name} className="input" dir="rtl" />
          </F>
          <F label={a.courseNameEn}>
            <input name="nameEn" defaultValue={course.nameEn ?? ""} className="input" dir="ltr" />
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
