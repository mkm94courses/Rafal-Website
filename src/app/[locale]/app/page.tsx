import Link from "next/link";
import { Suspense } from "react";
import { Apple, ArrowUpRight, BadgeCheck, CalendarCheck, CalendarDays, CircleAlert, Clock3, Dumbbell, Flame, Hourglass, ListChecks, Play, Trophy, Weight } from "lucide-react";
import { getI18n } from "@/i18n/server";
import { dayName, formatDate, formatNumber, localName } from "@/i18n/config";
import { db } from "@/lib/db";
import { getCourseFor, getPoints, getTrainee, getWorkoutDates, subscriptionProgress } from "@/lib/data/trainee";
import { MonthCalendar, monthLabel } from "@/components/app/calendar";
import { RenewButton } from "@/components/app/renew-button";
import { ProgressRing, Skeleton } from "@/components/ui/misc";
import { buttonClass } from "@/components/ui/button";
import { muscleOf } from "@/lib/muscles";
import { cn } from "@/lib/cn";
import { getSiteContent } from "@/lib/data/public";
import { isShown, type AppPart } from "@/lib/site-config";
import { avatarSrc } from "@/lib/avatar";
import { SubscriptionGate } from "@/components/app/subscription-gate";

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
  if (me?.blocked) return <SubscriptionGate me={me} />;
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
  const photo = await avatarSrc(profile?.avatarUrl);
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

  // The "file is with the captain" banner names only what the trainee is still missing, and goes away
  // once both a training program and a diet plan are assigned (whatever the subscription status says).
  const missingCourse = !!profile && !course;
  const missingDiet = !!profile && !profile.dietPlanId;
  const pendingSub = missingCourse && missingDiet ? t.app.pendingSub : missingCourse ? t.app.pendingSubCourse : t.app.pendingSubDiet;
  const todayLabel = formatDate(new Date(), locale, { weekday: "long", day: "numeric", month: "long", year: undefined });
  const statusTone = me?.expired ? "danger" : sub?.status === "ACTIVE" ? "success" : "muted";
  const muscles = nextDay ? [...new Set(nextDay.items.map((i) => muscleOf(i.exercise.muscle)))].slice(0, 4) : [];

  return (
    <div className="grid gap-6 pt-4 lg:gap-8 lg:pt-10">
      {/* Header — who, and what day it is */}
      <header className="flex items-center justify-between gap-4 border-b border-line pb-5">
        <div className="flex min-w-0 items-center gap-4">
          <Link
            href={`${base}/profile`}
            className="press grid size-14 shrink-0 place-items-center overflow-hidden rounded-full bg-volt-soft text-[22px] font-bold text-accent ring-2 ring-volt/60 ring-offset-2 ring-offset-surface"
            aria-label={t.app.nav.profile}
          >
            {photo ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={photo} alt="" className="size-full object-cover" />
            ) : (
              firstName.charAt(0)
            )}
          </Link>
          <div className="min-w-0">
            <p className="text-[15px] text-ink-muted">{t.app.hello}</p>
            <h1 className="truncate text-[30px] leading-tight font-bold md:text-[36px]">{firstName}</h1>
          </div>
        </div>
        <p className="hidden shrink-0 items-center gap-2 rounded-sm border border-line px-3 py-2 text-[14px] text-ink-muted sm:flex">
          <CalendarDays className="size-4" />
          {todayLabel}
        </p>
      </header>

      {/* State banners — the whole block is tinted, no edge stripes */}
      {me && !me.expired && (missingCourse || missingDiet) && (
        <div className="flex items-start gap-4 rounded-md bg-warn-soft p-5">
          <span className="grid size-11 shrink-0 place-items-center rounded-md bg-warn/15 text-warn">
            <Hourglass className="size-5" />
          </span>
          <div>
            <p className="text-[17px] font-bold">{t.app.pendingTitle}</p>
            <p className="mt-1 text-[15px] leading-relaxed text-ink/80">{pendingSub}</p>
          </div>
        </div>
      )}
      {me?.expired && (
        <div className="flex items-start gap-4 rounded-md bg-danger-soft p-5">
          <span className="grid size-11 shrink-0 place-items-center rounded-md bg-danger/15 text-danger">
            <CircleAlert className="size-5" />
          </span>
          <div>
            <p className="text-[17px] font-bold text-danger">{t.app.expiredTitle}</p>
            <p className="mb-4 mt-1 text-[15px] leading-relaxed text-ink/80">{t.app.expiredSub}</p>
            <RenewButton sent={!!renewalOpen} />
          </div>
        </div>
      )}

      {/* Today's workout — the hero and the one Volt action on this screen */}
      {showToday && (
        <section className="card overflow-hidden bg-linear-to-br rtl:bg-linear-to-bl from-volt-soft to-surface-raised to-70% p-5 md:p-7">
          <div className="flex items-center gap-3">
            <span className="grid size-11 place-items-center rounded-md bg-volt text-on-volt">
              <Dumbbell className="size-5" />
            </span>
            <p className="text-[15px] font-semibold text-ink-muted">{t.app.todayWorkout}</p>
          </div>
          {nextDay ? (
            <div className="mt-5 flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
              <div className="min-w-0">
                <h2 className="text-[32px] leading-tight font-bold md:text-[40px]">{dayName(nextDay.order, locale)}</h2>
                <div className="mt-4 flex flex-wrap items-center gap-2">
                  {muscles.map((mu) => (
                    <span key={mu} className="rounded-sm border border-line-strong/70 bg-surface/40 px-3 py-1.5 text-[14px] font-medium">
                      {t.muscles[mu]}
                    </span>
                  ))}
                  <span className="flex items-center gap-1.5 px-1 text-[15px] text-ink-muted">
                    <ListChecks className="size-4" />
                    <span className="font-mono font-semibold text-ink">{formatNumber(nextDay.items.length, "en")}</span> {t.app.exercises}
                  </span>
                </div>
              </div>
              <Link href={`${base}/train?day=${nextDay.order}`} className={buttonClass("primary", "lg", "w-full md:w-auto md:min-w-56")}>
                <Play className="size-5 fill-current" />
                {t.app.startWorkout}
              </Link>
            </div>
          ) : (
            <div className="mt-5 flex items-center gap-3 rounded-md border border-dashed border-line-strong/60 p-5">
              <Dumbbell className="size-6 shrink-0 text-ink-muted" />
              <p className="text-[16px] text-ink-muted">{t.app.noProgram}</p>
            </div>
          )}
        </section>
      )}

      <div className={on("tiles") && tiles.length > 0 ? "grid gap-4 lg:grid-cols-[1.15fr_1fr]" : "grid gap-4"}>
        {/* Subscription */}
        <section className="card p-5 md:p-6">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <span className="grid size-11 place-items-center rounded-md bg-surface text-ink-muted">
                <BadgeCheck className="size-5" />
              </span>
              <div>
                <p className="text-[14px] text-ink-muted">{t.app.subscription}</p>
                <p className="text-[19px] leading-tight font-bold">{sub ? (locale === "ar" ? sub.plan.nameAr : sub.plan.nameEn) : "—"}</p>
              </div>
            </div>
            {sub && <StatusPill tone={statusTone}>{me?.expired ? t.status.EXPIRED : t.status[sub.status]}</StatusPill>}
          </div>

          <div className="mt-6 flex flex-col items-center gap-6 sm:flex-row">
            <ProgressRing value={prog.total ? 1 - prog.ratio : 0} size={128} stroke={9}>
              <div>
                <p className="metric text-[38px] leading-none font-semibold">{formatNumber(prog.left, "en")}</p>
                <p className="mt-1.5 text-[13px] text-ink-muted">{t.app.daysLeftShort}</p>
              </div>
            </ProgressRing>
            <div className="grid w-full flex-1 gap-4">
              <dl className="grid gap-2">
                <DateRow icon={CalendarDays} label={t.app.started} value={sub?.startDate ? formatDate(sub.startDate, locale) : "—"} />
                <DateRow icon={Clock3} label={t.app.ends} value={sub?.endDate ? formatDate(sub.endDate, locale) : "—"} />
              </dl>
              <div>
                <div className="h-2 overflow-hidden rounded-full bg-line">
                  <div className="h-full rounded-full bg-volt transition-all duration-300" style={{ width: `${prog.ratio * 100}%` }} />
                </div>
                <p className="mt-2 text-[13px] text-ink-muted">
                  {t.app.elapsedOf.replace("{a}", formatNumber(prog.elapsed, "en")).replace("{b}", formatNumber(prog.total, "en"))}
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Quick tiles */}
        {on("tiles") && tiles.length > 0 && (
          <section aria-label={t.app.quickTitle} className={cn("grid gap-3", tiles.length === 1 ? "grid-cols-1" : "grid-cols-2", tiles.length === 3 && "[&>*:last-child]:col-span-2")}>
            {tiles}
          </section>
        )}
      </div>

      {/* Calendar */}
      {on("calendar") && (
        <section className="card p-5 md:p-6">
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3 border-b border-line pb-4">
            <div className="flex items-center gap-3">
              <span className="grid size-11 place-items-center rounded-md bg-surface text-ink-muted">
                <CalendarCheck className="size-5" />
              </span>
              <div>
                <h2 className="text-[20px] leading-tight font-bold">{t.app.trainingCalendar}</h2>
                <p className="mt-0.5 text-[14px] text-ink-muted">{monthLabel(y, m - 1, locale)}</p>
              </div>
            </div>
            <p className="flex items-baseline gap-1.5 rounded-sm bg-surface px-3 py-2 text-[14px] text-ink-muted">
              <span className="metric text-[20px] font-semibold text-ink">{formatNumber(done.size, "en")}</span>
              {t.app.monthWorkouts}
            </p>
          </div>
          <MonthCalendar year={y} month={m - 1} today={today} done={done} weekDays={t.app.weekDays} locale={locale} hideLabel />
          <div className="mt-5 flex flex-wrap items-center gap-x-6 gap-y-2 text-[14px] text-ink-muted">
            <span className="flex items-center gap-2">
              <span className="size-4 rounded-sm bg-volt" />
              {t.app.legendDone}
            </span>
            <span className="flex items-center gap-2">
              <span className="size-4 rounded-sm border-2 border-ink" />
              {t.app.legendToday}
            </span>
          </div>
        </section>
      )}
    </div>
  );
}

function StatusPill({ tone, children }: { tone: "success" | "danger" | "muted"; children: React.ReactNode }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 whitespace-nowrap rounded-sm px-2.5 py-1 text-[13px] font-semibold",
        tone === "success" && "bg-success-soft text-success",
        tone === "danger" && "bg-danger-soft text-danger",
        tone === "muted" && "bg-surface text-ink-muted",
      )}
    >
      <span className="size-1.5 rounded-full bg-current" />
      {children}
    </span>
  );
}

function DateRow({ icon: Icon, label, value }: { icon: React.ComponentType<{ className?: string }>; label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-3 rounded-sm bg-surface px-3 py-2.5 text-[15px]">
      <dt className="flex items-center gap-2 text-ink-muted">
        <Icon className="size-4" />
        {label}
      </dt>
      <dd className="font-semibold tabular-nums">{value}</dd>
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
    <Link href={href} className="card lift press group flex min-h-32 flex-col justify-between gap-4 p-4">
      <div className="flex items-center justify-between">
        <span className="grid size-10 place-items-center rounded-md bg-surface text-accent">
          <Icon className="size-5" />
        </span>
        <ArrowUpRight className="rtl-flip size-4 text-ink-muted transition-colors duration-150 group-hover:text-ink" />
      </div>
      <div>
        <p className="metric text-[30px] leading-none font-semibold">
          {value}
          {unit && <span className="ms-1.5 text-[14px] font-normal text-ink-muted">{unit}</span>}
        </p>
        <p className="mt-2 text-[14px] text-ink-muted">{label}</p>
      </div>
    </Link>
  );
}

function HomeSkeleton() {
  return (
    <div className="grid gap-6 pt-4 lg:gap-8 lg:pt-10">
      <div className="flex items-center gap-4 border-b border-line pb-5">
        <Skeleton className="size-14 rounded-full" />
        <Skeleton className="h-12 w-40" />
      </div>
      <Skeleton className="h-52" />
      <div className="grid gap-4 lg:grid-cols-[1.15fr_1fr]">
        <Skeleton className="h-64" />
        <div className="grid grid-cols-2 gap-3">
          {Array.from({ length: 4 }, (_, i) => (
            <Skeleton key={i} className="h-32" />
          ))}
        </div>
      </div>
      <Skeleton className="h-80" />
    </div>
  );
}
