import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import type { Metadata } from "next";
import { ArrowLeft, Moon, Play } from "lucide-react";
import { getI18n } from "@/i18n/server";
import { fmt } from "@/i18n/config";
import { db } from "@/lib/db";
import { staffGate } from "@/lib/data/admin";
import { addCourseDay, addCourseItem, deleteCourse, deleteCourseDay, deleteCourseItem, updateCourse } from "@/app/actions/admin";
import { AddPanel, F, Meta } from "@/components/admin/ui";
import { ConfirmSubmit } from "@/components/admin/confirm-submit";
import { SubmitButton } from "@/components/ui/submit-button";
import { Badge, EmptyState, Skeleton } from "@/components/ui/misc";
import { cn } from "@/lib/cn";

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
  const byMuscle = Map.groupBy(exercises, (e) => e.muscle);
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

      {/* Days */}
      {course.days.length === 0 && <EmptyState icon={Moon} title={a.noDays} />}
      <ol className="grid gap-4">
        {course.days.map((d) => (
          <li key={d.id} className="card">
            <div className="flex items-center gap-3 border-b border-line px-5 py-3">
              <span className="metric text-[24px] leading-none text-ink-muted">{String(d.order).padStart(2, "0")}</span>
              <h2 className="min-w-0 flex-1 truncate text-[20px]">{d.isRest ? t.app.restDay : d.title}</h2>
              {d.isRest && <Moon className="size-5 text-ink-muted" />}
              <form action={deleteCourseDay}>
                <input type="hidden" name="id" value={d.id} />
                <ConfirmSubmit iconOnly message={a.confirmDelete} label={t.common.delete} />
              </form>
            </div>

            {!d.isRest && (
              <div className="px-5 py-3">
                {d.items.length === 0 ? (
                  <p className="py-3 text-[15px] text-ink-muted">{a.noItems}</p>
                ) : (
                  <ul className="divide-y divide-line">
                    {d.items.map((it, i) => (
                      <li key={it.id} className="flex items-center gap-3 py-3">
                        <Meta className="w-6 shrink-0">{String(i + 1).padStart(2, "0")}</Meta>
                        <div className="min-w-0 flex-1">
                          <p className="truncate font-medium">{exName(it.exercise)}</p>
                          <Meta className="block">
                            <span dir="ltr">
                              {it.sets} × {it.reps} · {it.restSec}s
                            </span>
                            {" · "}
                            {it.exercise.muscle}
                          </Meta>
                          {it.notes && <p className="mt-1 text-[13px] text-ink-muted">{it.notes}</p>}
                        </div>
                        {it.exercise.videoUrl && (
                          <a href={it.exercise.videoUrl} target="_blank" rel="noreferrer" className="grid size-11 place-items-center text-ink-muted hover:text-ink" aria-label={t.app.watchVideo}>
                            <Play className="size-4" />
                          </a>
                        )}
                        <form action={deleteCourseItem}>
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
                    {a.addExercise}
                  </summary>
                  {exercises.length === 0 ? (
                    <p className="pb-2 text-[15px] text-ink-muted">
                      {a.emptyLibraryHint}{" "}
                      <Link href={`/${locale}/admin/exercises`} className="underline underline-offset-4">
                        {t.admin.nav.exercises}
                      </Link>
                    </p>
                  ) : (
                    <form action={addCourseItem} className="grid gap-4 pb-2 pt-2">
                      <input type="hidden" name="dayId" value={d.id} />
                      <F label={a.pickExercise}>
                        <select name="exerciseId" required defaultValue="" className="input">
                          <option value="" disabled>
                            {a.pickExercise}
                          </option>
                          {[...byMuscle].map(([muscle, list]) => (
                            <optgroup key={muscle} label={muscle}>
                              {list.map((e) => (
                                <option key={e.id} value={e.id}>
                                  {exName(e)}
                                </option>
                              ))}
                            </optgroup>
                          ))}
                        </select>
                      </F>
                      <div className="grid grid-cols-3 gap-3">
                        <F label={t.app.sets}>
                          <input name="sets" type="number" min={1} max={20} defaultValue={3} dir="ltr" className="input font-mono" />
                        </F>
                        <F label={t.app.reps}>
                          <input name="reps" defaultValue="10-12" dir="ltr" className="input font-mono" />
                        </F>
                        <F label={a.restSec}>
                          <input name="restSec" type="number" min={0} step={15} defaultValue={60} dir="ltr" className="input font-mono" />
                        </F>
                      </div>
                      <F label={a.notesLabel}>
                        <input name="notes" className="input" />
                      </F>
                      <SubmitButton variant="secondary" className="justify-self-start">
                        {t.common.add}
                      </SubmitButton>
                    </form>
                  )}
                </details>
              </div>
            )}
          </li>
        ))}
      </ol>

      <AddPanel label={a.addDay} open={course.days.length === 0}>
        <form action={addCourseDay} className="grid gap-4 sm:grid-cols-[1fr_auto_auto] sm:items-end">
          <input type="hidden" name="courseId" value={course.id} />
          <F label={a.dayTitle}>
            <input name="title" placeholder={a.dayTitlePh} className="input" />
          </F>
          <label className="flex min-h-12 items-center gap-3">
            <input type="checkbox" name="isRest" className="size-5 accent-[var(--ink)]" />
            {a.isRest}
          </label>
          <SubmitButton>{a.addDay}</SubmitButton>
        </form>
      </AddPanel>
    </div>
  );
}
