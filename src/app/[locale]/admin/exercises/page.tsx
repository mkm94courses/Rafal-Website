import Link from "next/link";
import { Suspense } from "react";
import type { Metadata } from "next";
import { Dumbbell, Layers, PlayCircle, Plus } from "lucide-react";
import { getI18n } from "@/i18n/server";
import { fmt } from "@/i18n/config";
import type { Dict } from "@/i18n/dictionaries/ar";
import { db } from "@/lib/db";
import { staffGate } from "@/lib/data/admin";
import { deleteExercise, saveExercise } from "@/app/actions/admin";
import { F } from "@/components/admin/ui";
import { ConfirmSubmit } from "@/components/admin/confirm-submit";
import { EditDialog } from "@/components/admin/edit-dialog";
import { MuscleTabs } from "@/components/admin/muscle-tabs";
import { SubmitButton } from "@/components/ui/submit-button";
import { buttonClass } from "@/components/ui/button";
import { Badge, EmptyState, PageHeader, Skeleton } from "@/components/ui/misc";
import { MuscleFigure } from "@/components/ui/muscle-figure";
import type { Exercise, ExerciseCategory } from "@/generated/prisma/client";
import { Select } from "@/components/ui/select";
import { EXERCISE_TYPES, MUSCLE_ANATOMY, MUSCLE_ORDER, MUSCLE_REGIONS, muscleOf, type MuscleKey } from "@/lib/muscles";

const CATS = ["GENERAL", "HOME", "INJURY", "STRETCH"] as const;

type Row = Exercise & { _count: { items: number } };

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t.admin.nav.exercises };
}

export default async function ExercisesPage({ searchParams }: PageProps<"/[locale]/admin/exercises">) {
  const { t } = await getI18n();
  const a = t.admin;
  return (
    <div>
      <PageHeader
        title={a.nav.exercises}
        sub={a.exercisesSub}
        action={
          <EditDialog
            add
            wide
            label={a.newExercise}
            title={a.newExercise}
            buttonClassName={buttonClass("secondary", "sm")}
            button={
              <>
                <Plus className="size-4" />
                {a.newExercise}
              </>
            }
          >
            <ExerciseForm t={t} />
          </EditDialog>
        }
      />
      <Suspense fallback={<Skeleton className="h-96" />}>
        <Library searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

const regionOf = (m: MuscleKey) => MUSCLE_REGIONS.find((r) => (r.muscles as readonly string[]).includes(m))?.key;
const typeLabel = (t: Dict, type: string) => t.exerciseTypes[type as keyof Dict["exerciseTypes"]] ?? type;

async function Library({ searchParams }: { searchParams: PageProps<"/[locale]/admin/exercises">["searchParams"] }) {
  const { locale, t } = await getI18n();
  const [{ live }, sp] = await Promise.all([staffGate(locale), searchParams]);
  const a = t.admin;
  const cat = typeof sp.cat === "string" && (CATS as readonly string[]).includes(sp.cat) ? (sp.cat as ExerciseCategory) : undefined;
  const asked = typeof sp.m === "string" && (MUSCLE_ORDER as readonly string[]).includes(sp.m) ? (sp.m as MuscleKey) : undefined;
  const exercises: Row[] = live
    ? await db.exercise.findMany({
        where: cat ? { category: cat } : undefined,
        include: { _count: { select: { items: true } } },
        orderBy: locale === "ar" ? { nameAr: "asc" } : { nameEn: "asc" },
      })
    : [];
  const byMuscle = Map.groupBy(exercises, (e) => muscleOf(e.muscle));
  const muscles = MUSCLE_ORDER.filter((m) => m !== "OTHER" || byMuscle.has(m));
  // the muscle in the link, else the first one that has exercises
  const initial = asked ?? muscles.find((m) => byMuscle.has(m)) ?? muscles[0];
  const base = `/${locale}/admin/exercises`;
  const href = (c?: string) => {
    const q = new URLSearchParams();
    if (c) q.set("cat", c);
    if (asked) q.set("m", asked);
    return q.size ? `${base}?${q}` : base;
  };

  return (
    <div className="grid gap-6">
      <nav className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 md:mx-0 md:px-0">
        <Link href={href()} data-active={!cat} className="chip shrink-0">
          {t.common.all}
        </Link>
        {CATS.map((c) => (
          <Link key={c} href={href(c)} data-active={cat === c} className="chip shrink-0">
            {a.categories[c]}
          </Link>
        ))}
      </nav>

      {!live || (exercises.length === 0 && !cat) ? (
        <EmptyState icon={Dumbbell} title={a.noExercises} />
      ) : (
        <MuscleTabs
          label={a.muscleIndex}
          initial={initial}
          tabs={muscles.map((m) => ({
            key: m,
            name: t.muscles[m],
            count: byMuscle.get(m)?.length ?? 0,
            picture: <MuscleFigure muscle={m} sizes="(min-width: 1024px) 140px, (min-width: 640px) 20vw, 104px" className="aspect-square w-full" />,
          }))}
          panels={Object.fromEntries(muscles.map((m) => [m, <MusclePanel key={m} m={m} list={byMuscle.get(m) ?? []} t={t} locale={locale} />]))}
        />
      )}
    </div>
  );
}

/** One muscle: a banner with its picture and facts, then its exercises as cards, two per row. */
function MusclePanel({ m, list, t, locale }: { m: MuscleKey; list: Row[]; t: Dict; locale: string }) {
  const a = t.admin;
  const region = regionOf(m);
  const types = [...Map.groupBy(list.filter((e) => e.type), (e) => e.type!)].sort((x, y) => y[1].length - x[1].length);
  const videos = list.filter((e) => e.videoUrl).length;
  const compound = list.filter((e) => e.type === "compound").length;

  return (
    <section className="grid gap-4">
      <header className="card grid grid-cols-[120px_1fr] items-center gap-4 overflow-hidden p-3 sm:grid-cols-[220px_1fr] sm:gap-6 sm:p-4">
        <MuscleFigure muscle={m} label={t.muscles[m]} sizes="(min-width: 640px) 220px, 120px" className="aspect-square w-full rounded-sm" />
        <div className="min-w-0">
          <p className="font-mono text-[12px] text-ink-muted">
            <bdi>{MUSCLE_ANATOMY[m]}</bdi>
          </p>
          <h2 className="mt-1 text-[28px] font-bold leading-tight sm:text-[36px]">{t.muscles[m]}</h2>
          <dl className="mt-4 hidden max-w-md grid-cols-3 gap-px overflow-hidden rounded-sm border border-line bg-line sm:grid">
            <Stat value={list.length} label={t.app.exercises} />
            <Stat value={compound} label={t.exerciseTypes.compound} />
            <Stat value={videos} label={a.videos} />
          </dl>
          <div className="mt-3 flex flex-wrap gap-1.5">
            {region && <Badge tone="ink">{t.muscleRegions[region]}</Badge>}
            <Badge className="sm:hidden">{fmt(a.exercisesN, { n: list.length })}</Badge>
            {types.map(([type, l]) => (
              <Badge key={type}>
                {typeLabel(t, type)} <span className="tabular-nums">{l.length}</span>
              </Badge>
            ))}
          </div>
          {m === "OTHER" && <p className="mt-3 text-[14px] text-ink-muted">{a.otherHint}</p>}
        </div>
      </header>

      <div className="grid gap-3 sm:grid-cols-2">
        {list.map((e, i) => (
          <ExerciseCard key={e.id} e={e} n={i + 1} t={t} locale={locale} />
        ))}
        {m !== "OTHER" && (
          <EditDialog
            add
            wide
            label={a.newExercise}
            title={fmt(a.addToMuscle, { m: t.muscles[m] })}
            buttonClassName="press flex min-h-44 w-full flex-col items-center justify-center gap-3 rounded-md border border-dashed border-line-strong p-5 text-ink-muted transition-colors duration-150 hover:border-ink hover:text-ink"
            button={
              <>
                <span className="grid size-11 place-items-center rounded-sm border border-line-strong">
                  <Plus className="size-5" />
                </span>
                <span className="text-[15px] font-semibold">{fmt(a.addToMuscle, { m: t.muscles[m] })}</span>
              </>
            }
          >
            <ExerciseForm t={t} defaultMuscle={m} />
          </EditDialog>
        )}
      </div>
    </section>
  );
}

function Stat({ value, label }: { value: number; label: string }) {
  return (
    <div className="flex flex-col-reverse bg-surface-raised px-3 py-2">
      <dt className="truncate text-[12px] text-ink-muted">{label}</dt>
      <dd className="metric text-[22px] leading-tight">{value}</dd>
    </div>
  );
}

function ExerciseCard({ e, n, t, locale }: { e: Row; n: number; t: Dict; locale: string }) {
  const a = t.admin;
  const name = locale === "ar" ? e.nameAr : e.nameEn;
  const other = locale === "ar" ? e.nameEn : e.nameAr;
  return (
    <article className="card flex min-h-44 flex-col p-4 transition-colors duration-150 hover:border-line-strong sm:p-5">
      <div className="flex items-start gap-3">
        <span className="metric grid size-11 shrink-0 place-items-center rounded-sm bg-surface-sunken text-[17px] text-ink-muted">{String(n).padStart(2, "0")}</span>
        <div className="min-w-0 flex-1 pt-0.5">
          <h3 className="text-[18px] font-bold leading-snug">{name}</h3>
          {other && other !== name && (
            <p className="mt-0.5 truncate text-[13px] text-ink-muted">
              <bdi>{other}</bdi>
            </p>
          )}
        </div>
        <div className="-me-2 -mt-1.5 shrink-0">
          <EditDialog wide label={a.editExercise} title={name}>
            <ExerciseForm t={t} exercise={e} />
            {e._count.items === 0 && (
              <form action={deleteExercise} className="mt-4 border-t border-line pt-4">
                <input type="hidden" name="id" value={e.id} />
                <ConfirmSubmit message={a.confirmDelete} label={t.common.delete} />
              </form>
            )}
          </EditDialog>
        </div>
      </div>

      <div className="mt-4 flex flex-wrap gap-1.5">
        {e.type && <Badge tone="ink">{typeLabel(t, e.type)}</Badge>}
        <Badge>{a.categories[e.category]}</Badge>
      </div>
      {e.notes && <p className="mt-3 line-clamp-2 text-[14px] leading-relaxed text-ink-muted">{e.notes}</p>}

      <div className="flex-1" />
      <footer className="mt-4 flex items-center justify-between gap-3 border-t border-line pt-2">
        <span className="flex items-center gap-1.5 font-mono text-[12px] text-ink-muted">
          <Layers className="size-4" />
          {fmt(a.usedIn, { n: e._count.items })}
        </span>
        {e.videoUrl ? (
          <a href={e.videoUrl} target="_blank" rel="noreferrer" className="flex min-h-11 items-center gap-1.5 text-[14px] font-semibold hover:text-accent">
            <PlayCircle className="size-5" />
            {t.app.watchVideo}
          </a>
        ) : (
          <span className="flex min-h-11 items-center text-[13px] text-ink-muted/70">{a.noVideo}</span>
        )}
      </footer>
    </article>
  );
}

function ExerciseForm({ t, exercise, defaultMuscle }: { t: Dict; exercise?: Exercise; defaultMuscle?: MuscleKey }) {
  const a = t.admin;
  const current = exercise ? muscleOf(exercise.muscle) : defaultMuscle;
  const muscleOptions = MUSCLE_REGIONS.flatMap((r) => r.muscles.map((m) => ({ value: m, label: t.muscles[m], group: t.muscleRegions[r.key] })));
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
          <Select name="muscle" required placeholder={a.pickMuscle} defaultValue={current && current !== "OTHER" ? current : ""} options={muscleOptions} />
        </F>
        <F label={a.category}>
          <Select name="category" defaultValue={exercise?.category ?? "GENERAL"} options={CATS.map((c) => ({ value: c, label: a.categories[c] }))} />
        </F>
        <F label={a.type}>
          <Select name="type" defaultValue={exercise?.type ?? ""} options={[{ value: "", label: a.noType }, ...EXERCISE_TYPES.map((x) => ({ value: x, label: t.exerciseTypes[x] }))]} />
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
