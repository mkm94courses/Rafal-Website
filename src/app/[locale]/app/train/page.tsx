import { Fragment, Suspense } from "react";
import { CalendarDays, Dumbbell, MessageSquareText, PlayCircle } from "lucide-react";
import { getI18n } from "@/i18n/server";
import { dayName, localName, plural } from "@/i18n/config";
import { getCourseFor, getSetsOn, getTrainee, pickWorkoutDate, requireAppPage, workoutDateBounds } from "@/lib/data/trainee";
import { SetLogger } from "@/components/app/set-logger";
import { ExerciseStepper } from "@/components/app/exercise-stepper";
import { DaySwitcher } from "@/components/app/day-switcher";
import { WorkoutDate } from "@/components/app/workout-date";
import { Badge, EmptyState, PageHeader, Skeleton } from "@/components/ui/misc";
import { MuscleFigure } from "@/components/ui/muscle-figure";
import { muscleOf } from "@/lib/muscles";
import { normalizeTargets, rowValues, SECTION_COLORS, SECTIONS } from "@/lib/workout-sections";
import { SubscriptionGate } from "@/components/app/subscription-gate";

export default function TrainPage({ searchParams }: PageProps<"/[locale]/app/train">) {
  return (
    <Suspense fallback={<TrainSkeleton />}>
      <Train searchParams={searchParams} />
    </Suspense>
  );
}

async function Train({ searchParams }: { searchParams: PageProps<"/[locale]/app/train">["searchParams"] }) {
  const { locale, t } = await getI18n();
  await requireAppPage("train", locale);
  const [{ day, date: rawDate }, me] = await Promise.all([searchParams, getTrainee(locale)]);
  if (me?.blocked) return <SubscriptionGate me={me} />;
  const course = me ? await getCourseFor(me.profile.courseId) : null;
  const base = `/${locale}/app/train`;

  if (!course || course.days.length === 0) {
    return (
      <div className="pt-6 lg:pt-10">
        <PageHeader title={t.app.program} />
        <EmptyState icon={Dumbbell} title={t.app.noProgram} sub={t.app.pendingSub} />
      </div>
    );
  }

  const idx = Math.max(
    0,
    course.days.findIndex((d) => String(d.order) === day),
  );
  // the training date: today, or an earlier day the trainee picked to log a late workout
  const bounds = workoutDateBounds(me?.sub?.startDate);
  const today = bounds.max;
  const date = pickWorkoutDate(rawDate, me?.sub?.startDate);
  const pastDate = date === today ? undefined : date;
  // sets already logged on that date, so they show (and stay editable) after a reload
  const savedSets = me
    ? await getSetsOn(
        me.profile.id,
        course.days.flatMap((d) => d.items.map((it) => it.id)),
        date,
      )
    : {};
  const tr = t.app.train;

  // one panel per day; the switcher shows the open one and slides between them
  const panels = course.days.map((current) => {
    const items = current.items;
    const totalSets = items.reduce((n, it) => n + rowValues(it).length, 0);
    const stages = SECTIONS.filter((sec) => items.some((it) => it.section === sec));
    const targets = normalizeTargets(current.targets);
    // exercise numbers run across the stages (1, 2, 3 … for the whole day)
    const ordered = SECTIONS.flatMap((sec) => items.filter((it) => it.section === sec));
    const numberOf = new Map(ordered.map((it, i) => [it.id, i + 1]));
    // phones walk through these one at a time (warm-up → workout → cardio)
    const steps = ordered.map((it) => ({ stage: it.section, stageLabel: t.admin.workoutPlan.sections[it.section] }));

    return (
      <Fragment key={current.id}>
        {/* ── The open day: name, target muscles, training date and what it holds ── */}
        <section className="card overflow-hidden border-volt/40 bg-linear-to-br from-volt-soft to-surface-raised to-70% p-4 md:p-5 rtl:bg-linear-to-bl">
          <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
            <div className="min-w-0">
              <h2 className="text-[24px] leading-tight font-bold md:text-[28px]">{dayName(current.order, locale)}</h2>
              {targets.length > 0 && (
                <ul aria-label={t.admin.workoutPlan.targets} className="mt-4 flex flex-wrap items-center gap-1.5">
                  {/* each target muscle with its body picture (the muscle glowing in volt) */}
                  {targets.map((m) => (
                    <li
                      key={m}
                      className="flex items-center gap-2 rounded-sm border border-line-strong/70 bg-surface/50 py-1 ps-1 pe-3 text-[13px] font-semibold"
                    >
                      <MuscleFigure muscle={m} sizes="32px" className="size-8 shrink-0 rounded-[3px]" />
                      {t.admin.workoutPlan.muscles[m]}
                    </li>
                  ))}
                </ul>
              )}
            </div>
            <div className="grid shrink-0 gap-3 md:w-80">
              {me && !me.expired && <WorkoutDate key={date} date={date} today={today} min={bounds.min} max={bounds.max} />}
              <dl className="grid grid-cols-3 divide-x divide-line rounded-md border border-line bg-surface/50">
                <DayStat label={tr.exercises} value={items.length} />
                <DayStat label={tr.sets} value={totalSets} />
                <DayStat label={tr.stages} value={stages.length} />
              </dl>
            </div>
          </div>
        </section>

        {/* ── Stages: warm-up, workout, cardio (one exercise per screen on phones) ── */}
        <ExerciseStepper steps={steps} finish={me && !me.expired ? { dayId: current.id, dayLabel: dayName(current.order, locale), date: pastDate } : undefined}>
          {stages.map((sec) => {
            const list = items.filter((it) => it.section === sec);
            const c = SECTION_COLORS[sec];
            return (
              <section key={sec} data-stage={sec} aria-labelledby={`stage-${sec}`} className="grid gap-4">
                <div className="flex items-center gap-3 overflow-hidden rounded-md text-white" style={{ backgroundColor: c.light }}>
                  <span className="grid size-12 shrink-0 place-items-center font-mono text-[15px] font-bold" style={{ backgroundColor: c.dark }}>
                    {String(stages.indexOf(sec) + 1).padStart(2, "0")}
                  </span>
                  <h2 id={`stage-${sec}`} className="flex-1 text-[18px] font-bold tracking-wide">
                    {t.admin.workoutPlan.sections[sec]}
                  </h2>
                  <span className="me-3 rounded-sm bg-black/25 px-2.5 py-1 text-[13px] font-semibold">{plural(list.length, tr.exercisesN, locale)}</span>
                </div>

                {/* an odd last card takes the full row instead of leaving half of it empty */}
                <div className="grid gap-4 xl:grid-cols-2 xl:[&>*:last-child:nth-child(odd)]:col-span-2">
                  {list.map((it, i) => {
                    const values = rowValues(it);
                    const mu = muscleOf(it.exercise.muscle);
                    const type = it.exercise.type ? (t.exerciseTypes[it.exercise.type as keyof typeof t.exerciseTypes] ?? it.exercise.type) : null;
                    return (
                      <article
                        key={it.id}
                        data-step={(numberOf.get(it.id) ?? 1) - 1}
                        className="card flex flex-col p-4 animate-fade sm:p-5"
                        style={{ animationDelay: `${i * 50}ms` }}
                      >
                        <div className="flex items-start gap-3.5">
                          <div className="relative shrink-0">
                            <MuscleFigure muscle={mu} label={t.muscles[mu]} sizes="72px" className="size-[72px] rounded-md" />
                            <span className="metric absolute -top-2 -start-2 grid size-7 place-items-center rounded-full bg-volt text-[13px] leading-none text-on-volt">
                              {numberOf.get(it.id)}
                            </span>
                          </div>
                          <div className="min-w-0 flex-1">
                            <h3 className="text-[18px] leading-snug font-bold">{localName(it.exercise.nameAr, it.exercise.nameEn, locale)}</h3>
                            <p className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-[14px] text-ink-muted">
                              <span className="font-semibold text-accent">{t.muscles[mu]}</span>
                              {type && (
                                <>
                                  <span aria-hidden>·</span>
                                  <span>{type}</span>
                                </>
                              )}
                              <span aria-hidden>·</span>
                              <span>{plural(values.length, tr.setsN, locale)}</span>
                            </p>
                          </div>
                          {it.exercise.videoUrl && (
                            <a
                              href={it.exercise.videoUrl}
                              target="_blank"
                              rel="noreferrer"
                              aria-label={t.app.watchVideo}
                              className="press inline-flex h-11 shrink-0 items-center gap-1.5 rounded-sm border border-line-strong px-3 text-[14px] font-semibold hover:border-ink"
                            >
                              <PlayCircle className="size-5" />
                              <span className="hidden sm:inline">{tr.video}</span>
                            </a>
                          )}
                        </div>

                        {it.notes && (
                          <div className="mt-4 flex gap-2.5 rounded-md bg-warn-soft px-3.5 py-3 text-[15px]">
                            <MessageSquareText className="mt-0.5 size-4 shrink-0 text-warn" aria-hidden />
                            <p>
                              <span className="font-semibold text-warn">{tr.coachNote}: </span>
                              {it.notes}
                            </p>
                          </div>
                        )}

                        <SetLogger
                          // the saved count is in the key: after "finish" the reloaded (empty) sets replace what was typed
                          key={`${it.id}:${date}:${savedSets[it.id]?.length ?? 0}`}
                          itemId={it.id}
                          sets={values.length}
                          reps={it.reps}
                          targets={values}
                          saved={savedSets[it.id]}
                          date={pastDate}
                          readOnly={me?.expired}
                        />
                      </article>
                    );
                  })}
                </div>
              </section>
            );
          })}
        </ExerciseStepper>
      </Fragment>
    );
  });

  return (
    <div className="grid gap-6 pt-6 lg:gap-8 lg:pt-10">
      {/* ── Header: the program and how many days it has ── */}
      <header className="rule flex flex-wrap items-end justify-between gap-4 pb-5">
        <div className="intro min-w-0">
          <p className="text-[15px] font-medium text-ink-muted">{t.app.program}</p>
          <h1 className="mt-1 text-[30px] leading-tight font-bold md:text-[38px]">{localName(course.name, course.nameEn, locale)}</h1>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {me?.expired && <Badge tone="danger">{t.app.readOnly}</Badge>}
          <span className="inline-flex h-9 items-center gap-2 rounded-sm border border-line bg-surface-raised px-3 text-[14px] text-ink-muted">
            <CalendarDays className="size-4" />
            {plural(course.days.length, tr.days, locale)}
          </span>
        </div>
      </header>

      {/* ── Day cards, the open day's details and the previous / next day ── */}
      <DaySwitcher
        days={course.days.map((d) => ({ id: d.id, order: d.order, count: d.items.length }))}
        initial={idx}
        base={base}
        date={pastDate}
        panels={panels}
      />
    </div>
  );
}

function DayStat({ label, value }: { label: string; value: number }) {
  return (
    <div className="flex flex-col-reverse items-center gap-1 px-3 py-2.5 text-center">
      <dt className="text-[12px] text-ink-muted">{label}</dt>
      <dd className="metric text-[22px] leading-none">{value}</dd>
    </div>
  );
}

function TrainSkeleton() {
  return (
    <div className="grid gap-6 pt-6 lg:gap-8 lg:pt-10">
      <div className="grid gap-2 border-b border-line pb-5">
        <Skeleton className="h-4 w-32" />
        <Skeleton className="h-10 w-64" />
      </div>
      <div className="flex gap-2.5">
        {Array.from({ length: 4 }, (_, i) => (
          <Skeleton key={i} className="h-24 w-36" />
        ))}
      </div>
      <Skeleton className="h-60" />
      <Skeleton className="h-12" />
      <div className="grid gap-4 xl:grid-cols-2">
        <Skeleton className="h-96" />
        <Skeleton className="h-96" />
      </div>
    </div>
  );
}
