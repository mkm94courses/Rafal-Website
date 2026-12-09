import Link from "next/link";
import { Suspense } from "react";
import type { Metadata } from "next";
import { Dumbbell, Play } from "lucide-react";
import { getI18n } from "@/i18n/server";
import { fmt } from "@/i18n/config";
import type { Dict } from "@/i18n/dictionaries/ar";
import { db } from "@/lib/db";
import { staffGate } from "@/lib/data/admin";
import { deleteExercise, saveExercise } from "@/app/actions/admin";
import { AddPanel, F, Meta } from "@/components/admin/ui";
import { ConfirmSubmit } from "@/components/admin/confirm-submit";
import { SubmitButton } from "@/components/ui/submit-button";
import { Badge, EmptyState, PageHeader, Skeleton } from "@/components/ui/misc";
import type { Exercise, ExerciseCategory } from "@/generated/prisma/client";

const CATS = ["GENERAL", "HOME", "INJURY", "STRETCH"] as const;

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t.admin.nav.exercises };
}

export default async function ExercisesPage({ searchParams }: PageProps<"/[locale]/admin/exercises">) {
  const { t } = await getI18n();
  return (
    <div>
      <PageHeader title={t.admin.nav.exercises} sub={t.admin.exercisesSub} />
      <Suspense fallback={<Skeleton className="h-96" />}>
        <Library searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function Library({ searchParams }: { searchParams: PageProps<"/[locale]/admin/exercises">["searchParams"] }) {
  const { locale, t } = await getI18n();
  const [{ live }, sp] = await Promise.all([staffGate(locale), searchParams]);
  const a = t.admin;
  const cat = typeof sp.cat === "string" && (CATS as readonly string[]).includes(sp.cat) ? (sp.cat as ExerciseCategory) : undefined;
  const exercises = live
    ? await db.exercise.findMany({
        where: cat ? { category: cat } : undefined,
        include: { _count: { select: { items: true } } },
        orderBy: [{ muscle: "asc" }, { nameAr: "asc" }],
      })
    : [];
  const byMuscle = Map.groupBy(exercises, (e) => e.muscle);
  const base = `/${locale}/admin/exercises`;

  return (
    <div className="grid gap-6">
      <AddPanel label={a.newExercise} open={live && exercises.length === 0 && !cat}>
        <ExerciseForm t={t} />
      </AddPanel>

      <nav className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 md:mx-0 md:px-0">
        <Link href={base} data-active={!cat} className="chip shrink-0">
          {t.common.all}
        </Link>
        {CATS.map((c) => (
          <Link key={c} href={`${base}?cat=${c}`} data-active={cat === c} className="chip shrink-0">
            {a.categories[c]}
          </Link>
        ))}
      </nav>

      {exercises.length === 0 ? (
        <EmptyState icon={Dumbbell} title={a.noExercises} />
      ) : (
        [...byMuscle].map(([muscle, list]) => (
          <section key={muscle}>
            <h2 className="rule mb-3 flex items-baseline justify-between text-[20px]">
              {muscle}
              <Meta>{list.length}</Meta>
            </h2>
            <div className="grid gap-2">
              {list.map((e) => (
                <AddPanel key={e.id} icon={false} label={locale === "ar" ? e.nameAr : e.nameEn}>
                  <div className="mb-5 flex flex-wrap items-center gap-x-4 gap-y-2">
                    <Badge>{a.categories[e.category]}</Badge>
                    {e.type && <Meta>{e.type}</Meta>}
                    <Meta>{fmt(a.usedIn, { n: e._count.items })}</Meta>
                    {e.videoUrl && (
                      <a href={e.videoUrl} target="_blank" rel="noreferrer" className="flex min-h-11 items-center gap-1.5 text-[15px] underline underline-offset-4 hover:text-accent">
                        <Play className="size-4" />
                        {t.app.watchVideo}
                      </a>
                    )}
                  </div>
                  <ExerciseForm t={t} exercise={e} />
                  {e._count.items === 0 && (
                    <form action={deleteExercise} className="mt-4 border-t border-line pt-4">
                      <input type="hidden" name="id" value={e.id} />
                      <ConfirmSubmit message={a.confirmDelete} label={t.common.delete} />
                    </form>
                  )}
                </AddPanel>
              ))}
            </div>
          </section>
        ))
      )}
    </div>
  );
}

function ExerciseForm({ t, exercise }: { t: Dict; exercise?: Exercise }) {
  const a = t.admin;
  const listId = exercise ? `muscles-${exercise.id}` : "muscles-new";
  return (
    <form action={saveExercise} className="grid gap-4">
      {exercise && <input type="hidden" name="id" value={exercise.id} />}
      <div className="grid gap-4 sm:grid-cols-2">
        <F label={a.nameAr}>
          <input name="nameAr" required defaultValue={exercise?.nameAr} className="input" />
        </F>
        <F label={a.nameEn}>
          <input name="nameEn" defaultValue={exercise?.nameEn} dir="ltr" className="input text-start" />
        </F>
        <F label={a.muscle}>
          <input name="muscle" required list={listId} defaultValue={exercise?.muscle} className="input" />
          <datalist id={listId}>
            {a.muscleGroups.map((m) => (
              <option key={m} value={m} />
            ))}
          </datalist>
        </F>
        <F label={a.category}>
          <select name="category" defaultValue={exercise?.category ?? "GENERAL"} className="input">
            {CATS.map((c) => (
              <option key={c} value={c}>
                {a.categories[c]}
              </option>
            ))}
          </select>
        </F>
        <F label={a.type}>
          <input name="type" defaultValue={exercise?.type ?? ""} className="input" />
        </F>
        <F label={a.video}>
          <input name="videoUrl" type="url" defaultValue={exercise?.videoUrl ?? ""} dir="ltr" placeholder="https://" className="input text-start" />
        </F>
      </div>
      <F label={a.notesLabel}>
        <textarea name="notes" rows={2} defaultValue={exercise?.notes ?? ""} className="input" />
      </F>
      <SubmitButton className="justify-self-start">{exercise ? t.common.save : a.newExercise}</SubmitButton>
    </form>
  );
}
