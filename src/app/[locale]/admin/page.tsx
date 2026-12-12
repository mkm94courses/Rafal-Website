import Link from "next/link";
import { Suspense } from "react";
import {
  Activity,
  AlarmClock,
  BookOpen,
  ChevronRight,
  CircleCheck,
  ClipboardList,
  Dumbbell,
  Gauge,
  Hourglass,
  Medal,
  MoonStar,
  Plus,
  RefreshCw,
  Salad,
  TimerOff,
  UserPlus,
  Zap,
  type LucideIcon,
  Power,
} from "lucide-react";
import { getI18n } from "@/i18n/server";
import { fmt, formatDate, formatNumber, localName } from "@/i18n/config";
import { getDashboard, staffGate } from "@/lib/data/admin";
import { Badge, SectionHead, Skeleton, StatTile } from "@/components/ui/misc";
import { createCourse } from "@/app/actions/admin";
import { cn } from "@/lib/cn";
import { avatarSrcs } from "@/lib/avatar";
import { HoverHighlight } from "@/components/motion/hover-highlight";

export default function AdminDashboard() {
  return (
    <Suspense fallback={<DashSkeleton />}>
      <Dashboard />
    </Suspense>
  );
}

const rise = (ms: number) => ({
  className: "animate-rise",
  style: { animationDelay: `${ms}ms` },
});

async function Dashboard() {
  const { locale, t } = await getI18n();
  const { staff, live } = await staffGate(locale);
  const d = live ? await getDashboard() : null;
  const a = t.admin;
  const g = a.dash.groups;
  const base = `/${locale}/admin`;
  const subs = `${base}/subscribers`;
  // trainees' own photos for the lists below (one signing request for all of them)
  const photos = await avatarSrcs(
    [...(d?.recentRenewals ?? []), ...(d?.toPrepare ?? []), ...(d?.toActivate ?? []), ...(d?.expired ?? []), ...(d?.inactive ?? [])].map((x) => x.profile.avatarUrl),
  );
  const photoOf = (path: string | null) => (path ? photos[path] : undefined);

  const groups: TaskGroupProps[] = [
    {
      id: "renewal",
      title: g.renewal.title,
      sub: g.renewal.sub,
      empty: g.renewal.empty,
      icon: RefreshCw,
      tone: "accent",
      count: d?.counts.renewals ?? 0,
      href: subs,
      items: (d?.recentRenewals ?? []).map((r) => ({
        id: r.id,
        name: localName(r.profile.fullName, r.profile.fullNameEn, locale),
        photo: photoOf(r.profile.avatarUrl),
        meta: locale === "ar" ? r.plan.nameAr : r.plan.nameEn,
        href: `${subs}/${r.profileId}`,
      })),
    },
    {
      id: "prepare",
      title: g.prepare.title,
      sub: g.prepare.sub,
      empty: g.prepare.empty,
      icon: Hourglass,
      tone: "ink",
      count: d?.counts.prepare ?? 0,
      href: `${subs}?status=awaiting`,
      items: (d?.toPrepare ?? []).map((s) => ({
        id: s.id,
        name: localName(s.profile.fullName, s.profile.fullNameEn, locale),
        photo: photoOf(s.profile.avatarUrl),
        meta: formatDate(s.createdAt, locale),
        href: `${subs}/${s.profileId}`,
      })),
    },
    {
      id: "activate",
      title: g.activate.title,
      sub: g.activate.sub,
      empty: g.activate.empty,
      icon: Power,
      tone: "accent",
      count: d?.counts.activate ?? 0,
      href: `${subs}?status=ready`,
      items: (d?.toActivate ?? []).map((s) => ({
        id: s.id,
        name: localName(s.profile.fullName, s.profile.fullNameEn, locale),
        photo: photoOf(s.profile.avatarUrl),
        meta: locale === "ar" ? s.plan.nameAr : s.plan.nameEn,
        href: `${subs}/${s.profileId}`,
      })),
    },
    {
      id: "expired",
      title: g.expired.title,
      sub: g.expired.sub,
      empty: g.expired.empty,
      icon: TimerOff,
      tone: "danger",
      count: d?.counts.expired ?? 0,
      href: `${subs}?status=EXPIRED`,
      items: (d?.expired ?? []).map((s) => ({
        id: s.id,
        name: localName(s.profile.fullName, s.profile.fullNameEn, locale),
        photo: photoOf(s.profile.avatarUrl),
        meta: s.endDate ? formatDate(s.endDate, locale) : undefined,
        href: `${subs}/${s.profileId}`,
      })),
    },
    {
      id: "inactive",
      title: g.inactive.title,
      sub: g.inactive.sub,
      empty: g.inactive.empty,
      icon: MoonStar,
      tone: "muted",
      count: d?.counts.inactive ?? 0,
      href: `${subs}?status=ACTIVE`,
      items: (d?.inactive ?? []).map((s) => ({
        id: s.profileId,
        name: localName(s.profile.fullName, s.profile.fullNameEn, locale),
        photo: photoOf(s.profile.avatarUrl),
        href: `${subs}/${s.profileId}`,
      })),
    },
  ];

  const week =
    d?.week ??
    Array.from({ length: 7 }, (_, i) => ({ key: String(i), weekday: i, count: 0 }));
  const maxWeek = Math.max(1, ...week.map((w) => w.count));
  const weekTotal = week.reduce((s, w) => s + w.count, 0);
  const planTotal = d?.plans.reduce((s, p) => s + p._count.subscriptions, 0) ?? 0;

  // Greeting by Baghdad time
  const hour = Number(
    new Intl.DateTimeFormat("en-GB", {
      hour: "2-digit",
      hourCycle: "h23",
      timeZone: "Asia/Baghdad",
    }).format(new Date()),
  );
  const greeting = hour >= 4 && hour < 12 ? a.goodMorning : a.goodEvening;

  return (
    <div data-own-motion className="grid gap-12">
      {/* ── Greeting ── */}
      <header className="intro rule flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="mono-label text-ink-muted">{greeting}</p>
          <h1 className="mt-1 text-[32px] md:text-[40px]">
            {staff?.fullName ?? a.panel}
          </h1>
          <p className="mt-1 text-[15px] text-ink-muted">{a.overview}</p>
        </div>
        <Badge>
          {formatDate(new Date(), locale, { weekday: "long", year: undefined })}
        </Badge>
      </header>

      {/* ── 01 Numbers ── */}
      <section>
        <SectionHead
          index="01"
          icon={Gauge}
          title={a.dash.numbers}
          sub={a.dash.numbersSub}
        />
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          <StatTile
            delay={60}
            href={`${subs}?status=ACTIVE`}
            label={a.cards.active}
            value={formatNumber(d?.active ?? 0, "en")}
            icon={CircleCheck}
          />
          <StatTile
            delay={120}
            href={`${subs}?status=expiring`}
            label={a.cards.expiring}
            value={formatNumber(d?.expiring ?? 0, "en")}
            icon={AlarmClock}
          />
          <StatTile
            delay={180}
            href={subs}
            label={a.cards.renewal}
            value={formatNumber(d?.renewals ?? 0, "en")}
            icon={RefreshCw}
          />
          <StatTile
            delay={240}
            href={`${subs}?status=awaiting`}
            label={a.cards.new}
            value={formatNumber(d?.fresh ?? 0, "en")}
            icon={UserPlus}
          />
        </div>
      </section>

      {/* ── 02 Tasks, one card per kind ── */}
      <section>
        <SectionHead
          index="02"
          icon={ClipboardList}
          title={a.dash.tasks}
          sub={a.dash.tasksSub}
        />
        {/* an odd last card takes the full row instead of leaving a hole */}
        <div className="grid gap-4 md:grid-cols-2 md:[&>*:last-child:nth-child(odd)]:col-span-2">
          {groups.map((grp, i) => (
            <TaskGroup
              {...grp}
              key={grp.id}
              delay={300 + i * 60}
              moreLabel={a.dash.more}
              openLabel={a.dash.openList}
            />
          ))}
        </div>
      </section>

      {/* ── 03 Activity & packages ── */}
      <section>
        <SectionHead
          index="03"
          icon={Activity}
          title={a.dash.activity}
          sub={a.dash.activitySub}
        />
        <div className="grid gap-4 lg:grid-cols-2">
          <div {...rise(520)} className="card animate-rise p-5">
            <CardHead
              title={a.weekWorkouts}
              aside={fmt(a.dash.weekTotal, { n: formatNumber(weekTotal, "en") })}
            />
            <HoverHighlight
              className="-mx-1 flex h-44 items-end gap-1"
              plateClassName="bg-volt-soft/70"
            >
              {week.map((w, i, arr) => (
                <div
                  key={w.key}
                  data-hl
                  className="group relative z-10 flex h-full flex-1 flex-col items-center justify-end gap-2 px-1 pb-1"
                >
                  <span className="font-mono text-[11px] text-ink-muted transition-colors duration-200 group-hover:text-ink">
                    {w.count}
                  </span>
                  <div
                    className={cn(
                      "w-full origin-bottom animate-grow-y rounded-t-sm transition-colors duration-200",
                      i === arr.length - 1
                        ? "bg-volt"
                        : "bg-line-strong/60 group-hover:bg-ink",
                    )}
                    style={{
                      height: `${Math.max(6, (w.count / maxWeek) * 100)}%`,
                      animationDelay: `${600 + i * 60}ms`,
                    }}
                  />
                  <span className="text-[11px] text-ink-muted">
                    {t.app.weekDays[w.weekday].slice(0, 3)}
                  </span>
                </div>
              ))}
            </HoverHighlight>
          </div>

          <div {...rise(580)} className="card animate-rise p-5">
            <CardHead
              title={a.packages}
              aside={fmt(a.dash.activeTotal, { n: formatNumber(planTotal, "en") })}
            />
            {d?.plans.length ? (
              <ul className="grid gap-4">
                {d.plans.map((p) => {
                  const n = p._count.subscriptions;
                  const pct = planTotal ? Math.round((n / planTotal) * 100) : 0;
                  return (
                    <li key={p.id}>
                      <div className="mb-1.5 flex items-baseline justify-between gap-3 text-[15px]">
                        <span className="truncate font-medium">
                          {locale === "ar" ? p.nameAr : p.nameEn}
                        </span>
                        <span className="shrink-0 font-mono text-[13px] text-ink-muted">
                          <span className="text-ink">{n}</span> · {pct}%
                        </span>
                      </div>
                      <div className="h-1.5 overflow-hidden rounded-sm bg-line">
                        <div
                          className="h-full animate-grow-x bg-volt ltr:origin-left rtl:origin-right"
                          style={{ width: `${pct}%`, animationDelay: "700ms" }}
                        />
                      </div>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <p className="py-4 text-center text-[15px] text-ink-muted">
                {t.common.noData}
              </p>
            )}
          </div>
        </div>
      </section>

      {/* ── 04 Quick actions ── */}
      <section {...rise(640)}>
        <SectionHead
          index="04"
          icon={Zap}
          title={a.dash.quick}
          sub={a.dash.quickSub}
        />
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
          {[
            { href: `${base}/courses`, icon: BookOpen, label: a.shortcutItems.newCourse, create: true },
            { href: `${base}/nutrition?new=1`, icon: Salad, label: a.shortcutItems.newDiet },
            { href: `${base}/challenges`, icon: Medal, label: a.shortcutItems.newChallenge },
            { href: `${base}/exercises`, icon: Dumbbell, label: a.shortcutItems.exercise },
          ].map((s) => {
            const cls = "group card lift press flex min-h-16 w-full items-center gap-3 p-4 text-start hover:bg-volt-soft";
            const body = (
              <>
                <span className="grid size-10 shrink-0 place-items-center rounded-md bg-surface-sunken text-ink-muted transition-colors duration-200 group-hover:bg-volt group-hover:text-on-volt">
                  <s.icon className="size-5" />
                </span>
                <span className="min-w-0 flex-1 text-[15px] font-medium">{s.label}</span>
                <Plus className="size-4 shrink-0 text-ink-muted transition-[rotate,color] duration-300 group-hover:rotate-90 group-hover:text-accent" />
              </>
            );
            // "New course" makes the course right away and opens its page
            return "create" in s ? (
              <form key={s.href} action={createCourse}>
                <input type="hidden" name="locale" value={locale} />
                <input type="hidden" name="name" value={a.newCourse} />
                <input type="hidden" name="fresh" value="1" />
                <button type="submit" className={cls}>
                  {body}
                </button>
              </form>
            ) : (
              <Link key={s.href} href={s.href} className={cls}>
                {body}
              </Link>
            );
          })}
        </div>
      </section>
    </div>
  );
}

/* ───────────── Pieces ───────────── */

function CardHead({ title, aside }: { title: string; aside?: string }) {
  return (
    <div className="mb-5 flex flex-wrap items-baseline justify-between gap-2">
      <h3 className="text-[17px] font-bold">{title}</h3>
      {aside && <span className="font-mono text-[12px] text-ink-muted">{aside}</span>}
    </div>
  );
}

type GroupTone = "accent" | "ink" | "danger" | "muted";
const chip: Record<GroupTone, string> = {
  accent: "bg-volt-soft text-accent",
  ink: "bg-surface-sunken text-ink",
  danger: "bg-danger-soft text-danger",
  muted: "bg-surface-sunken text-ink-muted",
};

type TaskGroupProps = {
  id: string;
  title: string;
  sub: string;
  empty: string;
  icon: LucideIcon;
  tone: GroupTone;
  count: number;
  href: string;
  items: { id: string; name: string; photo?: string; meta?: string; href: string }[];
};

function TaskGroup({
  title,
  sub,
  empty,
  icon: Icon,
  tone,
  count,
  href,
  items,
  delay,
  moreLabel,
  openLabel,
}: Omit<TaskGroupProps, "id"> & { delay: number; moreLabel: string; openLabel: string }) {
  const shown = items.slice(0, 5);
  const rest = Math.max(0, count - shown.length);
  return (
    <div {...rise(delay)} className="card flex animate-rise flex-col p-5">
      <div className="flex items-start gap-3 border-b border-line pb-4">
        <span className={cn("grid size-10 shrink-0 place-items-center rounded-md", chip[tone])}>
          <Icon className="size-5" />
        </span>
        <div className="min-w-0 flex-1">
          <h3 className="text-[17px] leading-snug font-bold">{title}</h3>
          <p className="text-[13px] text-ink-muted">{sub}</p>
        </div>
        <span
          className={cn(
            "metric grid h-8 min-w-8 place-items-center rounded-full px-2.5 text-[15px] leading-none",
            count ? chip[tone] : "bg-surface-sunken text-ink-muted",
          )}
        >
          {count}
        </span>
      </div>

      {shown.length === 0 ? (
        <div className="grid flex-1 place-items-center gap-2 py-8 text-center">
          <CircleCheck className="size-6 text-success" />
          <p className="text-[14px] text-ink-muted">{empty}</p>
        </div>
      ) : (
        <>
          <HoverHighlight className="-mx-3 mt-1 flex-1">
            <ul className="divide-y divide-line">
              {shown.map((it) => (
                <li key={it.id}>
                  <Link
                    href={it.href}
                    data-hl
                    className="press group relative z-10 flex min-h-13 items-center gap-3 px-3 py-2.5"
                  >
                    <span className="grid size-9 shrink-0 place-items-center overflow-hidden rounded-full border border-line-strong text-[14px] font-semibold">
                      {it.photo ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={it.photo} alt="" loading="lazy" className="size-full object-cover" />
                      ) : (
                        it.name.charAt(0)
                      )}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[15px] font-medium">{it.name}</p>
                      {it.meta && (
                        <p className="truncate font-mono text-[12px] text-ink-muted">{it.meta}</p>
                      )}
                    </div>
                    <ChevronRight className="size-4 shrink-0 text-ink-muted transition-colors group-hover:text-ink rtl:rotate-180" />
                  </Link>
                </li>
              ))}
            </ul>
          </HoverHighlight>
          <div className="mt-3 flex items-center justify-between gap-3 border-t border-line pt-3">
            <span className="text-[13px] text-ink-muted">
              {rest > 0 ? fmt(moreLabel, { n: rest }) : ""}
            </span>
            <Link
              href={href}
              className="flex min-h-10 items-center text-[14px] font-medium text-ink underline underline-offset-4 hover:text-accent"
            >
              {openLabel}
            </Link>
          </div>
        </>
      )}
    </div>
  );
}

function DashSkeleton() {
  return (
    <div className="grid gap-12">
      <Skeleton className="h-20 w-72" />
      <div className="grid gap-4">
        <Skeleton className="h-16 w-64" />
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          {Array.from({ length: 4 }, (_, i) => (
            <Skeleton key={i} className="h-28" />
          ))}
        </div>
      </div>
      <div className="grid gap-4">
        <Skeleton className="h-16 w-64" />
        <div className="grid gap-4 md:grid-cols-2">
          {Array.from({ length: 4 }, (_, i) => (
            <Skeleton key={i} className="h-64" />
          ))}
        </div>
      </div>
    </div>
  );
}
