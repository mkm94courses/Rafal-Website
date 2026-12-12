import Link from "next/link";
import { Suspense } from "react";
import { ChevronLeft, ChevronRight, Dumbbell, PlayCircle } from "lucide-react";
import { getI18n } from "@/i18n/server";
import { dayName, fmt, localName } from "@/i18n/config";
import { getCourseFor, getTrainee, requireAppPage } from "@/lib/data/trainee";
import { SetLogger } from "@/components/app/set-logger";
import { Badge, EmptyState, PageHeader, Skeleton } from "@/components/ui/misc";
import { buttonClass } from "@/components/ui/button";
import { cn } from "@/lib/cn";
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
  const [{ day }, me] = await Promise.all([searchParams, getTrainee(locale)]);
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

  const idx = Math.max(0, course.days.findIndex((d) => String(d.order) === day));
  const current = course.days[idx] ?? course.days[0];
  const prev = course.days[idx - 1];
  const next = course.days[idx + 1];
  const Prev = locale === "ar" ? ChevronRight : ChevronLeft;
  const Next = locale === "ar" ? ChevronLeft : ChevronRight;

  return (
    <div className="pt-6 lg:pt-10">
      <PageHeader title={t.app.program} sub={localName(course.name, course.nameEn, locale)} action={me?.expired ? <Badge tone="danger">{t.app.readOnly}</Badge> : undefined} />

      {/* Day tabs */}
      <div className="no-scrollbar -mx-4 mb-6 flex gap-2 overflow-x-auto px-4 lg:mx-0 lg:px-0">
        {course.days.map((d) => {
          const active = d.id === current.id;
          return (
            <Link
              key={d.id}
              href={`${base}?day=${d.order}`}
              scroll={false}
              className={cn(
                "flex min-h-12 min-w-28 shrink-0 items-center justify-center rounded-sm border px-4 py-3 text-[15px] font-semibold transition-colors duration-150",
                active ? "border-ink bg-surface-inverse text-ink-inverse" : "border-line-strong text-ink-muted hover:border-ink hover:text-ink",
              )}
            >
              {dayName(d.order, locale)}
            </Link>
          );
        })}
      </div>

      <div className="mb-5 grid gap-3">
        <h2 className="text-[24px] font-bold">{dayName(current.order, locale)}</h2>
        {current.targets.length > 0 && (
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[14px] text-ink-muted">{t.admin.workoutPlan.targets}</span>
            {normalizeTargets(current.targets).map((m) => (
              <Badge key={m} tone="ink">
                {t.admin.workoutPlan.muscles[m]}
              </Badge>
            ))}
          </div>
        )}
      </div>

      <div className="grid gap-8">
        {SECTIONS.map((sec) => {
          const items = current.items.filter((it) => it.section === sec);
          if (!items.length) return null;
          const c = SECTION_COLORS[sec];
          return (
            <section key={sec} className="grid gap-3">
              {/* Stage header: same square + bar as the coach's plan */}
              <div className="flex h-[1cm] w-full">
                <div className="h-full w-[1cm] shrink-0" style={{ backgroundColor: c.dark }} />
                <div className="flex h-full flex-1 items-center ps-4" style={{ backgroundColor: c.light }}>
                  <h2 className="text-[17px] font-bold uppercase tracking-wide text-white">{t.admin.workoutPlan.sections[sec]}</h2>
                </div>
              </div>
              <div className="grid gap-4 lg:grid-cols-2">
                {items.map((it, i) => {
                  const values = rowValues(it);
                  const mu = muscleOf(it.exercise.muscle);
                  return (
                    <article key={it.id} className="card p-4 animate-fade" style={{ animationDelay: `${i * 50}ms` }}>
                      <div className="flex items-start gap-3">
                        <div className="relative shrink-0">
                          <MuscleFigure muscle={mu} label={t.muscles[mu]} sizes="64px" className="size-16 rounded-sm" />
                          <span className="metric absolute -top-2 -start-2 grid size-7 place-items-center rounded-sm border border-line bg-surface-raised text-[13px] leading-none">{i + 1}</span>
                        </div>
                        <div className="min-w-0 flex-1">
                          <h3 className="font-semibold leading-snug">{localName(it.exercise.nameAr, it.exercise.nameEn, locale)}</h3>
                          <div className="mt-1.5 flex flex-wrap gap-1.5">
                            <Badge tone="volt">{t.muscles[mu]}</Badge>
                            {it.exercise.type && <Badge>{t.exerciseTypes[it.exercise.type as keyof typeof t.exerciseTypes] ?? it.exercise.type}</Badge>}
                          </div>
                        </div>
                        {it.exercise.videoUrl && (
                          <a href={it.exercise.videoUrl} target="_blank" rel="noreferrer" className="grid size-11 place-items-center rounded-sm border border-line-strong text-ink hover:border-ink" aria-label={t.app.watchVideo}>
                            <PlayCircle className="size-5" />
                          </a>
                        )}
                      </div>
                      {/* What the coach wrote in each set */}
                      <dl className="mt-4 grid grid-cols-[repeat(auto-fill,minmax(4.5rem,1fr))] gap-2 text-center">
                        {values.map((v, k) => (
                          <div key={k} className="overflow-hidden rounded-md bg-surface-sunken">
                            <dt className="py-1 font-mono text-[11px] text-white" style={{ backgroundColor: c.dark }}>
                              {fmt(t.admin.workoutPlan.setN, { n: k + 1 })}
                            </dt>
                            <dd className="px-1 py-2 font-bold tabular-nums" dir="auto">
                              {v || "-"}
                            </dd>
                          </div>
                        ))}
                      </dl>
                      {it.notes && <p className="mt-3 rounded-sm bg-surface-sunken px-3 py-2 text-[15px] text-ink-muted">{it.notes}</p>}
                      <SetLogger itemId={it.id} sets={values.length} reps={it.reps} targets={values} readOnly={me?.expired} />
                    </article>
                  );
                })}
              </div>
            </section>
          );
        })}
      </div>

      <div className="mt-6 flex gap-3">
        {prev ? (
          <Link href={`${base}?day=${prev.order}`} className={buttonClass("secondary", "md", "flex-1")}>
            <Prev className="size-5" />
            {t.common.previous}
          </Link>
        ) : (
          <span className="flex-1" />
        )}
        {next && (
          <Link href={`${base}?day=${next.order}`} className={buttonClass("primary", "md", "flex-1")}>
            {t.common.next}
            <Next className="size-5" />
          </Link>
        )}
      </div>
    </div>
  );
}

function TrainSkeleton() {
  return (
    <div className="grid gap-4 pt-6 lg:pt-10">
      <Skeleton className="h-10 w-56" />
      <div className="flex gap-2">
        {Array.from({ length: 4 }, (_, i) => (
          <Skeleton key={i} className="h-16 w-24" />
        ))}
      </div>
      <Skeleton className="h-72" />
      <Skeleton className="h-72" />
    </div>
  );
}
