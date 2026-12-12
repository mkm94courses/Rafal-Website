import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import type { Metadata } from "next";
import {
  ArrowLeft,
  CalendarDays,
  ClipboardList,
  CopyPlus,
  Dumbbell,
  FileDown,
  GitBranch,
  Info,
  LayoutTemplate,
  PencilLine,
  Settings2,
  Trash2,
  UserPlus,
  UserRound,
  Users,
  type LucideIcon,
} from "lucide-react";
import { getI18n } from "@/i18n/server";
import { muscleOf } from "@/lib/muscles";
import { formatNumber, localName } from "@/i18n/config";
import { db } from "@/lib/db";
import { staffGate } from "@/lib/data/admin";
import { assignProgram, createCourse, deleteCourse, updateCourse } from "@/app/actions/admin";
import { F } from "@/components/admin/ui";
import { ConfirmSubmit } from "@/components/admin/confirm-submit";
import { SubmitButton } from "@/components/ui/submit-button";
import { SectionHead, Skeleton } from "@/components/ui/misc";
import { cn } from "@/lib/cn";
import { WorkoutPlanEditor } from "@/components/admin/workout-plan-editor";
import { toEditorDays } from "@/lib/workout-sections";
import { ButtonLink } from "@/components/ui/button";
import { Select } from "@/components/ui/select";
import { memberId } from "@/lib/member-id";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t.admin.builder };
}

type Props = PageProps<"/[locale]/admin/courses/[id]">;

export default function CourseBuilderPage({ params, searchParams }: Props) {
  return (
    <Suspense fallback={<Skeleton className="h-96" />}>
      <Builder params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function Builder({ params, searchParams }: { params: Props["params"]; searchParams: Props["searchParams"] }) {
  const { locale, t } = await getI18n();
  const [{ live }, { id }, sp] = await Promise.all([staffGate(locale), params, searchParams]);
  if (!live) return null;
  // just made from "New course": the name card comes first
  const isNew = sp.new === "1";
  const a = t.admin;
  const cp = a.coursesPage;
  const ct = a.courseTools;
  const [course, exercises] = await Promise.all([
    db.course.findUnique({
      where: { id },
      include: {
        days: { orderBy: { order: "asc" }, include: { items: { orderBy: { order: "asc" }, include: { exercise: true } } } },
        _count: { select: { assigned: true } },
      },
    }),
    db.exercise.findMany({ orderBy: [{ muscle: "asc" }, { nameAr: "asc" }] }),
  ]);
  if (!course) notFound();
  const [owner, source, copies, trainees] = await Promise.all([
    course.forProfileId ? db.profile.findUnique({ where: { id: course.forProfileId }, select: { id: true, fullName: true, fullNameEn: true } }) : null,
    course.sourceId ? db.course.findUnique({ where: { id: course.sourceId }, select: { id: true, name: true, nameEn: true } }) : null,
    db.course.findMany({ where: { sourceId: course.id, forProfileId: { not: null } }, orderBy: { createdAt: "desc" }, select: { id: true, forProfileId: true } }),
    db.profile.findMany({ where: { role: "TRAINEE" }, orderBy: { fullName: "asc" }, select: { id: true, fullName: true, fullNameEn: true, memberCode: true } }),
  ]);
  const traineeName = new Map(trainees.map((p) => [p.id, localName(p.fullName, p.fullNameEn, locale)]));
  const printHref = `/${locale}/print/course/${course.id}${owner ? `?profile=${owner.id}` : ""}`;
  const exName = (e: { nameAr: string; nameEn: string }) => (locale === "ar" ? e.nameAr : e.nameEn);
  const exerciseCount = course.days.reduce((n, d) => n + d.items.length, 0);

  const stats: { icon: LucideIcon; n: number; label: string }[] = [
    { icon: CalendarDays, n: course.days.length, label: cp.days },
    { icon: Dumbbell, n: exerciseCount, label: cp.exercises },
    ...(course.isTemplate ? [{ icon: Users, n: course._count.assigned, label: cp.using }] : []),
  ];

  const infoCard = (
    <div className={cn("card overflow-hidden", isNew && "border-volt")}>
      <form action={updateCourse} className="grid gap-4 p-5 sm:p-6">
        <CardTitle icon={PencilLine} title={cp.info} hint={isNew ? cp.nameFirst : cp.infoSub} />
        <input type="hidden" name="id" value={course.id} />
        <input type="hidden" name="locale" value={locale} />
        {isNew && <input type="hidden" name="fresh" value="1" />}
        <div className="grid gap-4 sm:grid-cols-2">
          <F label={a.courseName}>
            <input
              name="name"
              required
              defaultValue={isNew ? "" : course.name}
              placeholder={course.name}
              autoFocus={isNew}
              className="input"
              dir="rtl"
            />
          </F>
          <F label={a.courseNameEn}>
            <input name="nameEn" defaultValue={course.nameEn ?? ""} className="input" dir="ltr" />
          </F>
        </div>
        <F label={a.description}>
          <textarea name="description" rows={3} defaultValue={course.description ?? ""} className="input" />
        </F>
        <SubmitButton size="sm" className="justify-self-start">
          {t.common.save}
        </SubmitButton>
      </form>
      <form action={deleteCourse} className="flex flex-wrap items-center justify-between gap-3 border-t border-line bg-danger-soft/40 px-5 py-4 sm:px-6">
        <input type="hidden" name="id" value={course.id} />
        <input type="hidden" name="locale" value={locale} />
        <span className="flex items-center gap-3">
          <Trash2 className="size-4.5 shrink-0 text-danger" />
          <span>
            <span className="block text-[15px] font-semibold">{cp.danger}</span>
            <span className="block text-[12px] text-ink-muted">{cp.dangerSub}</span>
          </span>
        </span>
        <ConfirmSubmit message={a.confirmDelete} label={t.common.delete} />
      </form>
    </div>
  );

  return (
    <div className="grid gap-10">
      <div className="grid gap-4">
        <Link href={`/${locale}/admin/courses`} className="inline-flex min-h-11 w-fit items-center gap-1.5 text-[15px] text-ink-muted hover:text-ink">
          <ArrowLeft className={cn("size-4", locale === "ar" && "rotate-180")} />
          {t.admin.nav.courses}
        </Link>

        {/* ───────── Header ───────── */}
        <header className="card overflow-hidden">
          <div className="flex flex-wrap items-start justify-between gap-6 p-5 sm:p-6">
            <div className="min-w-0 flex-1">
              {owner ? (
                <Link
                  href={`/${locale}/admin/subscribers/${owner.id}`}
                  className="inline-flex max-w-full items-center gap-1.5 rounded-sm bg-volt-soft px-2 py-1 text-[13px] font-semibold text-accent transition-colors duration-150 hover:bg-volt-soft/60"
                >
                  <UserRound className="size-3.5 shrink-0" />
                  <span className="truncate">
                    {cp.customFor} {localName(owner.fullName, owner.fullNameEn, locale)}
                  </span>
                </Link>
              ) : (
                <span className="mono-label inline-flex items-center gap-1.5 text-ink-muted">
                  <LayoutTemplate className="size-3.5" />
                  {cp.template}
                </span>
              )}
              <h1 className="mt-2 text-[30px] leading-tight font-bold md:text-[40px]">{localName(course.name, course.nameEn, locale)}</h1>
              {course.description && <p className="mt-2 max-w-(--container-text) text-[15px] leading-relaxed text-ink-muted">{course.description}</p>}
              {course.createdBy && <p className="mt-2 text-[13px] text-ink-muted">{`${a.createdBy} ${course.createdBy}`}</p>}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <form action={createCourse}>
                <input type="hidden" name="locale" value={locale} />
                <input type="hidden" name="fromId" value={course.id} />
                <input type="hidden" name="name" value={`${course.name} (${ct.copySuffix})`} />
                {course.nameEn && <input type="hidden" name="nameEn" value={`${course.nameEn} (copy)`} />}
                <SubmitButton variant="secondary" size="sm" title={ct.duplicateHint}>
                  <CopyPlus className="size-4" />
                  <span>{ct.duplicate}</span>
                </SubmitButton>
              </form>
              <ButtonLink href={printHref} target="_blank" variant="primary" size="sm">
                <FileDown className="size-4" />
                <span>{ct.print}</span>
              </ButtonLink>
            </div>
          </div>

          {/* Key numbers */}
          <dl className={cn("grid divide-x divide-line border-t border-line rtl:divide-x-reverse", stats.length === 3 ? "grid-cols-3" : "grid-cols-2")}>
            {stats.map((s) => (
              <div key={s.label} className="px-5 py-4 sm:px-6">
                <dt className="flex items-center gap-1.5 text-[13px] text-ink-muted">
                  <s.icon className="size-4" />
                  {s.label}
                </dt>
                <dd className={cn("metric mt-1.5 text-[28px] leading-none", s.n === 0 && "text-ink-muted")}>{formatNumber(s.n, "en")}</dd>
              </div>
            ))}
          </dl>

          {/* Copy ⇄ original: which one is being edited */}
          {(course.sourceId || course.isTemplate) && (
            <div className="grid gap-3 border-t border-line bg-surface-sunken/50 px-5 py-4 text-[14px] sm:px-6">
              {course.sourceId ? (
                <p className="flex flex-wrap items-center gap-2">
                  <GitBranch className="size-4 shrink-0 text-ink-muted" />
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
                  <Info className="size-4 shrink-0" />
                  {ct.originalNote}
                </p>
              )}
              {copies.length > 0 && (
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-[13px] text-ink-muted">{ct.copies}:</span>
                  {copies.map((c) => (
                    <Link
                      key={c.id}
                      href={`/${locale}/admin/courses/${c.id}`}
                      className="inline-flex items-center gap-1 rounded-sm border border-line-strong bg-surface-raised px-2 py-1 text-[13px] font-medium transition-colors hover:border-ink"
                    >
                      <UserRound className="size-3.5 text-ink-muted" />
                      {traineeName.get(c.forProfileId ?? "") ?? "—"}
                    </Link>
                  ))}
                </div>
              )}
            </div>
          )}
        </header>
      </div>

      {isNew && infoCard}

      {/* ───────── 01 Training plan ───────── */}
      <section aria-labelledby="plan-title">
        <SectionHead id="plan-title" index="01" icon={ClipboardList} title={cp.plan} sub={cp.planSub} />
        <WorkoutPlanEditor
          courseId={course.id}
          showTitle={false}
          initialDays={toEditorDays(course.days, locale)}
          exercises={exercises.map((e) => ({ id: e.id, name: exName(e), muscle: muscleOf(e.muscle), muscleName: t.muscles[muscleOf(e.muscle)] }))}
        />
      </section>

      {/* ───────── 02 Assign & settings ───────── */}
      <section aria-labelledby="settings-title">
        <SectionHead id="settings-title" index="02" icon={Settings2} title={cp.settings} sub={cp.settingsSub} />
        <div className="grid items-start gap-4 lg:grid-cols-2">
          <form action={assignProgram} className="card grid gap-4 p-5 sm:p-6">
            <CardTitle icon={UserPlus} title={ct.assignTitle} hint={cp.assignSub} />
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
                options={trainees.map((p) => ({ value: p.id, label: `${localName(p.fullName, p.fullNameEn, locale)} · ${memberId(p.memberCode)}` }))}
              />
              <SubmitButton size="sm" className="h-11 shrink-0">
                {a.assign}
              </SubmitButton>
            </div>
            <label className="flex min-h-11 items-center gap-2.5 rounded-sm border border-line bg-surface-sunken/40 px-3 text-[14px]">
              <input type="checkbox" name="copy" defaultChecked className="size-4" />
              {a.copyAsCustom}
            </label>
            <p className="text-[13px] leading-relaxed text-ink-muted">{ct.assignHint}</p>
          </form>

          {!isNew && infoCard}
        </div>
      </section>
    </div>
  );
}

function CardTitle({ title, icon: Icon, hint }: { title: string; icon: LucideIcon; hint?: string }) {
  return (
    <div className="flex items-center gap-3">
      <span className="grid size-9 shrink-0 place-items-center rounded-md bg-volt-soft text-accent">
        <Icon className="size-4.5" />
      </span>
      <div className="min-w-0">
        <h3 className="text-[17px] font-bold">{title}</h3>
        {hint && <p className="text-[12px] text-ink-muted">{hint}</p>}
      </div>
    </div>
  );
}
