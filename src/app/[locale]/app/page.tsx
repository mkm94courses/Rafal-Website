import Link from "next/link";
import { Suspense } from "react";
import { Apple, ArrowUpRight, CalendarDays, Clock3, Dumbbell, Flame, Hourglass, Play, Trophy, Weight } from "lucide-react";
import { getI18n } from "@/i18n/server";
import { dayName, formatDate, formatNumber, localName } from "@/i18n/config";
import { db } from "@/lib/db";
import { getCourseFor, getPoints, getTrainee, getWorkoutDates, subscriptionProgress } from "@/lib/data/trainee";
import { MonthCalendar } from "@/components/app/calendar";
import { RenewButton } from "@/components/app/renew-button";
import { Badge, ProgressRing, SectionTitle, Skeleton } from "@/components/ui/misc";
import { buttonClass } from "@/components/ui/button";
import { muscleOf } from "@/lib/muscles";
import { cn } from "@/lib/cn";
import { getSiteContent } from "@/lib/data/public";
import { isShown, type AppPart } from "@/lib/site-config";

export default function TraineeHome() {
  return (
    <Suspense fallback={<HomeSkeleton />}>
      <Home />
    </Suspense>
  );
}

async function Home() {
  const { locale, t } = await getI18n();
  const me = await getTrainee(locale);
  const profile = me?.profile;
  const sub = me?.sub;

  const today = new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Baghdad" });
  const [y, m] = today.split("-").map(Number);
  const monthStart = new Date(Date.UTC(y, m - 1, 1));
  const monthEnd = new Date(Date.UTC(y, m, 1));

  const [course, done, points, lastWeight, renewalOpen] = profile
    ? await Promise.all([
        getCourseFor(profile.courseId),
        getWorkoutDates(profile.id, monthStart, monthEnd),
        getPoints(profile.id),
        db.weightEntry.findFirst({ where: { profileId: profile.id }, orderBy: { date: "desc" } }),
        db.renewalRequest.findFirst({ where: { profileId: profile.id, status: "OPEN" } }),
      ])
    : [null, new Set<string>(), 0, null, null];

  const prog = subscriptionProgress(sub?.startDate, sub?.endDate);
  const nextDayIndex = course?.days.length ? done.size % course.days.length : 0;
  const nextDay = course?.days[nextDayIndex];
  const firstName = profile ? localName(profile.fullName, profile.fullNameEn, locale).split(" ")[0] : t.app.trainee;
  const base = `/${locale}/app`;
  // Settings → Show & hide: home widgets and whole sections the admin switched off
  const content = await getSiteContent();
  const on = (p: AppPart) => isShown(content, `app.${p}`);
  const showToday = on("today") && on("train");
  const tiles = [
    on("progress") && <QuickTile key="w" href={`${base}/progress`} icon={Weight} label={t.app.quick.weight} value={lastWeight ? formatNumber(lastWeight.weightKg, "en") : "—"} unit={lastWeight ? t.common.kg : undefined} />,
    on("diet") && <QuickTile key="d" href={`${base}/diet`} icon={Apple} label={t.app.quick.diet} value={profile?.dietPlanId ? "✓" : "—"} />,
    on("challenges") && <QuickTile key="c" href={`${base}/challenges`} icon={Trophy} label={t.app.quick.points} value={formatNumber(points, "en")} />,
    on("train") && <QuickTile key="t" href={`${base}/train`} icon={Flame} label={t.app.monthWorkouts} value={formatNumber(done.size, "en")} />,
  ].filter(Boolean);

  return (
    <div className="grid gap-6 pt-4 lg:pt-10">
      {/* Header */}
      <header className="rule flex items-end justify-between gap-3">
        <div>
          <p className="mono-label text-ink-muted">{t.app.hello}</p>
          <h1 className="mt-1 text-[32px] md:text-[40px]">{firstName}</h1>
        </div>
        <Link
          href={`${base}/profile`}
          className="grid size-11 place-items-center rounded-full border border-line-strong text-[17px] font-bold"
          aria-label={t.app.nav.profile}
        >
          {firstName.charAt(0)}
        </Link>
      </header>

      {/* State banners */}
      {me && !me.ready && (
        <div className="flex items-start gap-4 rounded-md bg-surface-raised p-4">
          <Hourglass className="mt-1 size-6 shrink-0 text-ink-muted" />
          <div>
            <p className="font-semibold">{t.app.pendingTitle}</p>
            <p className="mt-1 text-[15px] text-ink-muted">{t.app.pendingSub}</p>
          </div>
        </div>
      )}
      {me?.expired && (
        <div className="rounded-md border border-danger bg-danger-soft p-5">
          <p className="font-semibold text-danger">{t.app.expiredTitle}</p>
          <p className="mb-4 mt-1 text-[15px] text-ink-muted">{t.app.expiredSub}</p>
          <RenewButton sent={!!renewalOpen} />
        </div>
      )}

      <div className={showToday ? "grid gap-4 lg:grid-cols-[1.2fr_1fr]" : "grid gap-4"}>
        {/* Subscription */}
        <section className="card p-5">
          <div className="flex items-center justify-between gap-3">
            <p className="mono-label text-ink-muted">{t.app.subscription}</p>
            {sub && <Badge tone={me?.expired ? "danger" : sub.status === "ACTIVE" ? "success" : "muted"}>{me?.expired ? t.status.EXPIRED : t.status[sub.status]}</Badge>}
          </div>
          <p className="mt-2 text-[20px] font-bold">{sub ? (locale === "ar" ? sub.plan.nameAr : sub.plan.nameEn) : "—"}</p>
          <div className="mt-5 flex items-center gap-6">
            <ProgressRing value={prog.total ? 1 - prog.ratio : 0} size={120} stroke={6}>
              <div>
                <p className="metric text-[36px] leading-none">{formatNumber(prog.left, "en")}</p>
                <p className="mt-1 text-[12px] text-ink-muted">{t.app.remaining}</p>
              </div>
            </ProgressRing>
            <dl className="grid flex-1 divide-y divide-line text-[15px]">
              <div className="flex items-center justify-between gap-2 py-2.5">
                <dt className="flex items-center gap-2 text-ink-muted">
                  <CalendarDays className="size-4" />
                  {t.app.started}
                </dt>
                <dd className="font-mono text-[13px]">{sub?.startDate ? formatDate(sub.startDate, locale) : "—"}</dd>
              </div>
              <div className="flex items-center justify-between gap-2 py-2.5">
                <dt className="flex items-center gap-2 text-ink-muted">
                  <Clock3 className="size-4" />
                  {t.app.ends}
                </dt>
                <dd className="font-mono text-[13px]">{sub?.endDate ? formatDate(sub.endDate, locale) : "—"}</dd>
              </div>
              <div className="pt-3">
                <div className="mb-2 flex justify-between font-mono text-[12px] text-ink-muted">
                  <span>
                    {t.app.elapsed} {formatNumber(prog.elapsed, "en")}
                  </span>
                  <span>
                    {formatNumber(prog.total, "en")} {t.common.days}
                  </span>
                </div>
                <div className="h-1 bg-line">
                  <div className="h-full bg-ink transition-all duration-150" style={{ width: `${prog.ratio * 100}%` }} />
                </div>
              </div>
            </dl>
          </div>
        </section>

        {/* Today workout — the one Volt action on this screen */}
        {showToday && (
        <section className="card flex flex-col p-5">
          <div className="flex items-center justify-between">
            <p className="mono-label text-ink-muted">{t.app.todayWorkout}</p>
            <Dumbbell className="size-5 text-ink-muted" />
          </div>
          {nextDay ? (
            <div className="mt-2 flex flex-1 flex-col">
              <p className="mt-1 text-[24px] font-bold">{dayName(nextDay.order, locale)}</p>
              <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1">
                {[...new Set(nextDay.items.map((i) => muscleOf(i.exercise.muscle)))].slice(0, 4).map((mu) => (
                  <Badge key={mu}>{t.muscles[mu]}</Badge>
                ))}
              </div>
              <p className="mt-3 text-[15px] text-ink-muted">
                <span className="font-mono">{nextDay.items.length}</span> {t.app.exercises}
              </p>
              <Link href={`${base}/train?day=${nextDay.order}`} className={buttonClass("primary", "md", "mt-auto w-full")}>
                <Play className="size-5" />
                {t.app.startWorkout}
              </Link>
            </div>
          ) : (
            <div className="grid flex-1 place-items-center py-8 text-center">
              <div>
                <Dumbbell className="mx-auto size-8 text-ink-muted" />
                <p className="mt-3 text-[15px] text-ink-muted">{t.app.noProgram}</p>
              </div>
            </div>
          )}
        </section>
        )}
      </div>

      {/* Quick tiles */}
      {on("tiles") && tiles.length > 0 && (
        <section className={cn("grid grid-cols-2 border-y border-line", tiles.length >= 4 ? "sm:grid-cols-4" : tiles.length === 3 ? "sm:grid-cols-3" : "")}>{tiles}</section>
      )}

      {/* Calendar */}
      {on("calendar") && (
      <section className="card p-5">
        <SectionTitle
          title={t.app.trainingCalendar}
          ruled
          action={
            <span className="flex items-center gap-2 font-mono text-[12px] text-ink-muted">
              <span className="size-2 bg-ink" />
              {formatNumber(done.size, "en")}
            </span>
          }
        />
        <MonthCalendar year={y} month={m - 1} today={today} done={done} weekDays={t.app.weekDays} locale={locale} />
      </section>
      )}
    </div>
  );
}

function QuickTile({
  href,
  icon: Icon,
  label,
  value,
  unit,
}: {
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  value: string;
  unit?: string;
}) {
  return (
    <Link
      href={href}
      className="group flex min-h-28 flex-col justify-between gap-3 border-line p-4 transition-colors duration-150 odd:border-e hover:bg-surface-raised sm:border-e sm:last:border-e-0 [&:nth-child(-n+2)]:border-b sm:[&:nth-child(-n+2)]:border-b-0"
    >
      <div className="flex items-center justify-between text-ink-muted">
        <Icon className="size-5" />
        <ArrowUpRight className="rtl-flip size-4 transition-colors duration-150 group-hover:text-ink" />
      </div>
      <div>
        <p className="metric text-[28px] leading-none">
          {value}
          {unit && <span className="ms-1 text-[13px] text-ink-muted">{unit}</span>}
        </p>
        <p className="mt-1.5 text-[13px] text-ink-muted">{label}</p>
      </div>
    </Link>
  );
}

function HomeSkeleton() {
  return (
    <div className="grid gap-6 pt-6 lg:pt-10">
      <div className="flex items-center justify-between">
        <Skeleton className="h-12 w-40" />
        <Skeleton className="size-11" />
      </div>
      <div className="grid gap-6 lg:grid-cols-2">
        <Skeleton className="h-56" />
        <Skeleton className="h-56" />
      </div>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {Array.from({ length: 4 }, (_, i) => (
          <Skeleton key={i} className="h-28" />
        ))}
      </div>
      <Skeleton className="h-72" />
    </div>
  );
}
