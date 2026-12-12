import Link from "next/link";
import { Suspense } from "react";
import {
  ArrowDownRight,
  ArrowUpRight,
  BookOpen,
  CalendarCheck,
  CalendarClock,
  CalendarRange,
  Check,
  ChevronDown,
  CircleCheck,
  ChevronLeft,
  ClipboardList,
  Dumbbell,
  FileText,
  HeartPulse,
  Hourglass,
  IdCard,
  KeyRound,
  Languages,
  LayoutGrid,
  Pause,
  Phone,
  Play,
  Printer,
  RefreshCw,
  Salad,
  Target,
  UserRound,
  UserX,
  Utensils,
  Weight,
  X,
  Zap,
  type LucideIcon,
} from "lucide-react";
import { getI18n } from "@/i18n/server";
import { fmt, formatDate, formatNumber, localName, monthName, type Locale } from "@/i18n/config";
import type { Dict } from "@/i18n/dictionaries/ar";
import { db } from "@/lib/db";
import { staffGate } from "@/lib/data/admin";
import { traineeHistory, type HistoryMonth, type MonthState } from "@/lib/data/history";
import type { MonthAnswers } from "@/lib/months";
import { signedUrls } from "@/lib/storage";
import { createSupabaseAdmin } from "@/lib/supabase/admin";
import { assignProgram, markRenewalDone, setMemberNameEn, subscriptionAction } from "@/app/actions/admin";
import { LoginAccountForm } from "@/components/admin/login-account-form";
import { StatusPill, toneClass } from "@/components/admin/status-badge";
import { MemberIdCard } from "@/components/admin/member-id-card";
import { WhatsAppIcon } from "@/components/ui/brand-icons";
import { buttonClass } from "@/components/ui/button";
import { SubmitButton } from "@/components/ui/submit-button";
import { EmptyState, SectionHead, Skeleton } from "@/components/ui/misc";
import { cn } from "@/lib/cn";
import { DateField } from "@/components/ui/date-field";
import { Select } from "@/components/ui/select";
import { memberId } from "@/lib/member-id";
import { avatarSrc } from "@/lib/avatar";

type Tab = "overview" | "history" | "account";
const TABS: Tab[] = ["overview", "history", "account"];

export default function SubscriberPage({ params, searchParams }: PageProps<"/[locale]/admin/subscribers/[id]">) {
  return (
    <Suspense
      fallback={
        <div className="grid gap-6">
          <Skeleton className="h-11 w-40" />
          <Skeleton className="h-64" />
          <Skeleton className="h-12 w-96" />
          <div className="grid gap-4 md:grid-cols-2">
            <Skeleton className="h-72" />
            <Skeleton className="h-72" />
          </div>
        </div>
      }
    >
      <Subscriber params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function Subscriber({
  params,
  searchParams,
}: {
  params: PageProps<"/[locale]/admin/subscribers/[id]">["params"];
  searchParams: PageProps<"/[locale]/admin/subscribers/[id]">["searchParams"];
}) {
  const { locale, t } = await getI18n();
  const a = t.admin;
  const h = a.history;
  const mb = a.member;
  const [{ id }, { live }, sp] = await Promise.all([params, staffGate(locale), searchParams]);
  const back = `/${locale}/admin/subscribers`;
  const rawTab = Array.isArray(sp.tab) ? sp.tab[0] : sp.tab;
  const tab: Tab = TABS.includes(rawTab as Tab) ? (rawTab as Tab) : "overview";

  const isUuid = /^[0-9a-f-]{36}$/i.test(id);
  const p =
    live && isUuid
      ? await db.profile.findUnique({
          where: { id },
          include: {
            subscriptions: { orderBy: { createdAt: "desc" }, include: { plan: true } },
            intake: true,
            course: { include: { _count: { select: { days: true } } } },
            dietPlan: { include: { _count: { select: { meals: true } } } },
            renewalRequests: { where: { status: "OPEN" }, include: { plan: true } },
            workoutLogs: { orderBy: { loggedAt: "desc" }, take: 8, include: { courseExercise: { include: { exercise: true } } } },
          },
        })
      : null;

  if (!p) {
    return (
      <div>
        <BackLink href={back} locale={locale} label={a.nav.subscribers} />
        <EmptyState icon={UserX} title={a.notFound} />
      </div>
    );
  }

  const [history, courses, diets, hasLogin] = await Promise.all([
    traineeHistory(p.id, p.intake?.weightKg ?? null),
    db.course.findMany({ where: { isTemplate: true }, orderBy: { name: "asc" }, select: { id: true, name: true, nameEn: true } }),
    db.dietPlan.findMany({ where: { isTemplate: true }, orderBy: { name: "asc" }, select: { id: true, name: true } }),
    hasLoginAccount(p.id, p.username),
  ]);
  const photo = await avatarSrc(p.avatarUrl);
  const urls = tab === "history" ? await signedUrls(history.attachments.map((x) => x.path)).catch(() => ({}) as Record<string, string>) : {};

  const sub = p.subscriptions[0];
  const term = termProgress(sub);
  const months = history.months;
  const current = months.find((m) => m.state === "current") ?? months.findLast((m) => m.state === "done") ?? months[0];
  const target = p.intake?.targetWeightKg ?? null;
  const startWeight = p.intake?.weightKg ?? null;
  const nowWeight = history.latestWeight;
  const toInput = (d?: Date | null) => (d ? d.toISOString().slice(0, 10) : "");
  const kg = (n: number) => `${formatNumber(Math.round(n * 10) / 10, locale)} ${t.common.kg}`;
  // isolated left-to-right so the sign stays in front of the number inside Arabic text
  const signed = (n: number) => `⁦${n > 0 ? "+" : n < 0 ? "−" : ""}${formatNumber(Math.abs(Math.round(n * 10) / 10), locale)}⁩`;
  const self = `${back}/${p.id}`;
  const tabHref = (k: Tab) => (k === "overview" ? self : `${self}?tab=${k}`);
  const planName = (pl: { nameAr: string; nameEn: string }) => (locale === "ar" ? pl.nameAr : pl.nameEn);

  const readiness = [
    { key: "course", label: mb.ready.course, ok: !!p.course, href: tabHref("overview") },
    { key: "diet", label: mb.ready.diet, ok: !!p.dietPlan, href: tabHref("overview") },
    { key: "login", label: mb.ready.login, ok: hasLogin, href: tabHref("account") },
  ];
  const tabMeta: { key: Tab; label: string; icon: LucideIcon; count?: number }[] = [
    { key: "overview", label: mb.tabs.overview, icon: LayoutGrid },
    { key: "history", label: mb.tabs.history, icon: CalendarRange, count: months.length },
    { key: "account", label: mb.tabs.account, icon: KeyRound },
  ];

  return (
    <div className="grid gap-6">
      <BackLink href={back} locale={locale} label={a.nav.subscribers} />

      {/* ───────── Header: who, how to reach them, where they stand ───────── */}
      <section className="card overflow-hidden">
        <div className="flex flex-wrap items-center gap-5 p-5 sm:p-6">
          {photo ? (
            <a href={photo} target="_blank" rel="noreferrer" aria-label={localName(p.fullName, p.fullNameEn, locale)} className="press block size-16 shrink-0 overflow-hidden rounded-full ring-2 ring-volt ring-offset-2 ring-offset-surface-raised">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={photo} alt="" className="size-full object-cover" />
            </a>
          ) : (
            <span className="grid size-16 shrink-0 place-items-center rounded-full bg-volt text-[26px] font-bold text-on-volt">
              {p.fullName.charAt(0)}
            </span>
          )}
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
              <h1 className="text-[26px] leading-tight font-extrabold sm:text-[32px]">{localName(p.fullName, p.fullNameEn, locale)}</h1>
              <StatusPill sub={sub} t={t} ready={!!p.courseId && !!p.dietPlanId} />
            </div>
            <p className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-[14px] text-ink-muted">
              <span className="font-mono text-ink" dir="ltr">
                {memberId(p.memberCode)}
              </span>
              {sub && (
                <>
                  <span aria-hidden>·</span>
                  <span>{planName(sub.plan)}</span>
                </>
              )}
              <span aria-hidden>·</span>
              <span>
                {a.memberSince} {formatDate(p.createdAt, locale)}
              </span>
            </p>
          </div>
          {p.phone && (
            <div className="flex flex-wrap gap-2">
              <a href={`tel:${p.phone}`} className={buttonClass("secondary", "sm")}>
                <Phone className="size-4" />
                <span className="font-mono text-[13px]" dir="ltr">
                  {p.phone}
                </span>
              </a>
              <a href={`https://wa.me/964${p.phone.slice(1)}`} target="_blank" rel="noreferrer" className={buttonClass("primary", "sm", "btn-whatsapp")}>
                <WhatsAppIcon className="size-4" />
                {t.common.whatsapp}
              </a>
            </div>
          )}
        </div>

        {/* key figures */}
        <dl className="grid grid-cols-2 border-t border-line lg:grid-cols-4 [&>div]:border-line [&>div:nth-child(n+3)]:border-t lg:[&>div:nth-child(n+3)]:border-t-0 [&>div:nth-child(even)]:border-s lg:[&>div:not(:first-child)]:border-s">
          <Figure label={h.title} icon={CalendarRange}>
            {current ? (
              <>
                <dd className="text-[22px] font-bold">{monthName(current.number, locale)}</dd>
                <dd className="text-[13px] text-ink-muted">{fmt(h.monthOf, { n: current.number, total: months.length })}</dd>
              </>
            ) : (
              <dd className="text-[15px] text-ink-muted">{h.noMonths}</dd>
            )}
          </Figure>
          <Figure label={h.daysLeft} icon={RefreshCw}>
            {term ? (
              <>
                <dd className="metric text-[30px] leading-none">{formatNumber(term.left, "en")}</dd>
                <dd className="mt-2.5 h-1.5 overflow-hidden rounded-full bg-surface-sunken">
                  <span className="block h-full rounded-full bg-volt" style={{ width: `${term.pct}%` }} />
                </dd>
              </>
            ) : (
              <dd className="text-[15px] text-ink-muted">{a.notStarted}</dd>
            )}
          </Figure>
          <Figure label={h.weightNow} icon={Weight}>
            {nowWeight !== null ? (
              <>
                <dd className="metric text-[30px] leading-none">{kg(nowWeight)}</dd>
                {startWeight !== null && nowWeight !== startWeight && (
                  <dd className="mt-1.5 text-[13px] text-ink-muted">{fmt(h.sinceStart, { d: signed(nowWeight - startWeight) })}</dd>
                )}
              </>
            ) : (
              <dd className="text-[15px] text-ink-muted">—</dd>
            )}
          </Figure>
          <Figure label={h.target} icon={Target}>
            {target !== null ? (
              <>
                <dd className="metric text-[30px] leading-none">{kg(target)}</dd>
                {nowWeight !== null && (
                  <dd className="mt-1.5 text-[13px] text-ink-muted">
                    {Math.abs(nowWeight - target) < 0.5 ? h.reached : fmt(h.toGo, { n: formatNumber(Math.round(Math.abs(nowWeight - target) * 10) / 10, locale) })}
                  </dd>
                )}
              </>
            ) : (
              <dd className="text-[15px] text-ink-muted">—</dd>
            )}
          </Figure>
        </dl>

        {/* readiness: what the coach still has to set up */}
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-line px-5 py-3.5 sm:px-6">
          <span className="mono-label text-ink-muted">{mb.readiness}</span>
          <ul className="flex flex-wrap gap-2">
            {readiness.map((r) => (
              <li key={r.key}>
                <Link
                  href={r.href}
                  scroll={false}
                  className={cn(
                    "inline-flex h-8 items-center gap-1.5 rounded-sm border px-2.5 text-[13px] font-medium transition-opacity hover:opacity-80",
                    r.ok ? toneClass.success.tint : toneClass.danger.tint,
                    r.ok ? "text-success" : "text-danger",
                  )}
                >
                  {r.ok ? <Check className="size-3.5" strokeWidth={2.6} /> : <X className="size-3.5" strokeWidth={2.6} />}
                  {r.label}
                  <span className="text-ink-muted">· {r.ok ? a.prepReady : a.prepMissing}</span>
                </Link>
              </li>
            ))}
          </ul>
        </div>

        {p.renewalRequests.length > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-volt/35 bg-volt-soft/60 px-5 py-3.5 sm:px-6">
            <span className="flex items-center gap-3 text-[15px]">
              <span className="grid size-9 shrink-0 place-items-center rounded-md bg-volt text-on-volt">
                <RefreshCw className="size-4.5" />
              </span>
              <span>
                <span className="font-bold">{mb.renewalAsk}</span>
                <span className="text-ink-muted"> · </span>
                {planName(p.renewalRequests[0].plan)}
              </span>
            </span>
            <form action={markRenewalDone}>
              <input type="hidden" name="id" value={p.renewalRequests[0].id} />
              <SubmitButton size="sm">
                <Check className="size-4" />
                {a.markDone}
              </SubmitButton>
            </form>
          </div>
        )}
      </section>

      {/* ───────── Tabs ───────── */}
      <nav className="segmented max-w-full overflow-x-auto" role="tablist" aria-label={a.file}>
        {tabMeta.map((tb) => (
          <Link
            key={tb.key}
            href={tabHref(tb.key)}
            scroll={false}
            role="tab"
            aria-selected={tab === tb.key}
            data-on={tab === tb.key || undefined}
            className="segmented__item shrink-0"
          >
            <tb.icon className="size-4" />
            {tb.label}
            {tb.count ? <span className="segmented__count">{formatNumber(tb.count, "en")}</span> : null}
          </Link>
        ))}
      </nav>

      {tab === "overview" && (
        <div className="grid gap-12 pt-2">
          {/* Subscription */}
          <section aria-labelledby="sub-title">
            <SectionHead id="sub-title" icon={CalendarRange} title={mb.subscription} sub={mb.subscriptionSub} action={<StatusPill sub={sub} t={t} ready={!!p.courseId && !!p.dietPlanId} />} />
            {sub ? (
              <div className="card grid overflow-hidden md:grid-cols-2">
                <div className="p-5 sm:p-6">
                  <dl className="grid gap-3 text-[15px]">
                    <Row label={a.colPlan}>{planName(sub.plan)}</Row>
                    <Row label={t.app.started}>{sub.startDate ? formatDate(sub.startDate, locale) : "—"}</Row>
                    <Row label={t.app.ends}>{sub.endDate ? formatDate(sub.endDate, locale) : "—"}</Row>
                    <Row label={h.daysLeft}>{term ? formatNumber(term.left, "en") : a.notStarted}</Row>
                  </dl>
                  <div className="mt-5 flex flex-wrap gap-2 border-t border-line pt-5">
                    {(sub.status === "PENDING" || sub.status === "PREPARING") && <ActionBtn subId={sub.id} action="activate" icon={Zap} label={a.activate} primary />}
                    {sub.status === "PENDING" && <ActionBtn subId={sub.id} action="prepare" icon={ClipboardList} label={t.status.PREPARING} />}
                    {(sub.status === "ACTIVE" || sub.status === "EXPIRED") && <ActionBtn subId={sub.id} action="renew" icon={RefreshCw} label={a.renew} primary />}
                    {sub.status === "ACTIVE" && <ActionBtn subId={sub.id} action="pause" icon={Pause} label={a.pause} />}
                    {sub.status === "PAUSED" && <ActionBtn subId={sub.id} action="resume" icon={Play} label={a.resume} primary />}
                  </div>
                </div>
                <form action={subscriptionAction} className="grid content-start gap-3 border-t border-line bg-surface-sunken/40 p-5 sm:p-6 md:border-t-0 md:border-s">
                  <CardTitle icon={CalendarRange} title={mb.editDates} />
                  <input type="hidden" name="subscriptionId" value={sub.id} />
                  <input type="hidden" name="action" value="dates" />
                  <div className="grid grid-cols-2 gap-3">
                    <label className="text-[13px] text-ink-muted">
                      {t.app.started}
                      <DateField name="startDate" defaultValue={toInput(sub.startDate)} className="mt-1" buttonClassName="h-11 px-3 text-[14px]" />
                    </label>
                    <label className="text-[13px] text-ink-muted">
                      {t.app.ends}
                      <DateField name="endDate" defaultValue={toInput(sub.endDate)} className="mt-1" buttonClassName="h-11 px-3 text-[14px]" />
                    </label>
                  </div>
                  <SubmitButton size="sm" variant="secondary" className="h-11">
                    {t.common.save}
                  </SubmitButton>
                </form>
              </div>
            ) : (
              <EmptyState icon={CalendarRange} title={t.common.noData} />
            )}
          </section>

          {/* Program */}
          <section aria-labelledby="program-title">
            <SectionHead id="program-title" icon={BookOpen} title={mb.program} sub={h.programHint} />
            <div className="grid gap-4 md:grid-cols-2">
              <div className="card p-5 sm:p-6">
                <AssignBlock
                  kind="course"
                  profileId={p.id}
                  icon={BookOpen}
                  title={a.assignCourse}
                  current={p.course ? `${localName(p.course.name, p.course.nameEn, locale)} · ${p.course._count.days} ${t.common.days}` : null}
                  options={courses.map((c) => ({ id: c.id, name: localName(c.name, c.nameEn, locale) }))}
                  placeholder={a.selectCourse}
                  assign={a.assign}
                  copyLabel={a.copyAsCustom}
                  links={
                    p.course
                      ? [
                          { href: `/${locale}/admin/courses/${p.course.id}`, label: a.courseTools.editCourse },
                          { href: `/${locale}/print/course/${p.course.id}?profile=${p.id}`, label: a.courseTools.print, newTab: true },
                        ]
                      : undefined
                  }
                />
              </div>
              <div className="card p-5 sm:p-6">
                <AssignBlock
                  kind="diet"
                  profileId={p.id}
                  icon={Salad}
                  title={a.assignDiet}
                  current={p.dietPlan ? `${p.dietPlan.name}${p.dietPlan.calories ? ` · ${fmt(h.kcal, { n: formatNumber(p.dietPlan.calories, locale) })}` : ""}` : null}
                  options={diets}
                  placeholder={a.selectDiet}
                  assign={a.assign}
                  copyLabel={a.copyAsCustom}
                  links={p.dietPlan ? [{ href: `/${locale}/admin/nutrition/${p.dietPlan.id}`, label: h.open }] : undefined}
                />
              </div>
            </div>
          </section>

          {/* Recent workouts */}
          <section aria-labelledby="workouts-title">
            <SectionHead id="workouts-title" icon={Dumbbell} title={mb.workouts} sub={mb.workoutsSub} />
            {p.workoutLogs.length ? (
              <div className="card overflow-hidden">
                <ul className="grid divide-y divide-line md:grid-cols-2 md:divide-y-0 md:[&>li]:border-b md:[&>li]:border-line md:[&>li:nth-child(even)]:border-s md:[&>li:nth-last-child(-n+2)]:border-b-0">
                  {p.workoutLogs.map((l) => (
                    <li key={l.id} className="flex items-center gap-3 px-5 py-3.5">
                      <span className="grid size-9 shrink-0 place-items-center rounded-md bg-surface-sunken text-ink-muted">
                        <Dumbbell className="size-4" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[15px] font-medium">{locale === "ar" ? l.courseExercise.exercise.nameAr : l.courseExercise.exercise.nameEn}</p>
                        <p className="text-[12px] text-ink-muted">{formatDate(l.loggedAt, locale, { year: undefined })}</p>
                      </div>
                      <span className="metric shrink-0 text-[15px]" dir="ltr">
                        {l.reps}×{formatNumber(l.weightKg, "en")}
                        <span className="ms-1 text-[12px] text-ink-muted">{t.common.kg}</span>
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            ) : (
              <EmptyState icon={Dumbbell} title={mb.noWorkouts} />
            )}
          </section>
        </div>
      )}

      {tab === "history" && (
        <section aria-labelledby="history-title" className="min-w-0 pt-2">
          <SectionHead
            id="history-title"
            icon={CalendarRange}
            title={h.title}
            sub={h.sub}
            action={
              months.length > 1 ? (
                <nav aria-label={h.jump} className="flex flex-wrap gap-1.5">
                  {months.map((m) => (
                    <a
                      key={m.id}
                      href={`#month-${m.number}`}
                      className={cn(
                        "grid h-9 min-w-9 place-items-center rounded-sm border px-2 font-mono text-[13px] transition-colors",
                        m.state === "current"
                          ? "border-volt bg-volt text-on-volt"
                          : m.state === "upcoming"
                            ? "border-dashed border-line-strong text-ink-muted hover:text-ink"
                            : "border-line-strong text-ink hover:bg-surface-sunken",
                      )}
                    >
                      {m.number}
                    </a>
                  ))}
                </nav>
              ) : undefined
            }
          />
          {months.length ? (
            <ol className="grid gap-4">
              {months.map((m) => (
                <MonthCard key={m.id} m={m} total={months.length} open={m.id === current?.id || m.state === "pending"} locale={locale} t={t} urls={urls} />
              ))}
            </ol>
          ) : (
            <EmptyState icon={CalendarRange} title={h.noMonths} />
          )}
        </section>
      )}

      {tab === "account" && (
        <section aria-labelledby="account-title" className="pt-2">
          <SectionHead id="account-title" icon={KeyRound} title={h.account} sub={mb.accountSub} />
          <div className="grid items-start gap-4 lg:grid-cols-2">
            <div className="card p-5 sm:p-6">
              <CardTitle icon={IdCard} title={mb.card} />
              <MemberIdCard locale={locale} t={t} brand={t.brand.name} member={p} sub={sub} photo={photo} ready={!!p.courseId && !!p.dietPlanId} />
            </div>
            <div className="grid gap-4">
              <div className="card p-5 sm:p-6">
                <CardTitle icon={KeyRound} title={mb.loginTitle} />
                <LoginAccountForm profileId={p.id} username={p.username} hasAccount={hasLogin} fullName={p.fullName} phone={p.phone} />
              </div>
              <form action={setMemberNameEn} className="card grid gap-2 p-5 sm:p-6">
                <CardTitle icon={Languages} title={mb.nameTitle} />
                <input type="hidden" name="id" value={p.id} />
                <label htmlFor="fullNameEn" className="sr-only">
                  {a.memberNameEn}
                </label>
                <div className="flex gap-2">
                  <input
                    id="fullNameEn"
                    name="fullNameEn"
                    defaultValue={p.fullNameEn ?? ""}
                    placeholder="Ali Hassan Kadhim"
                    pattern="[A-Za-z][A-Za-z .'\-]{2,119}"
                    data-hint={a.memberNameEnHint}
                    dir="ltr"
                    className="input h-11 min-w-0 flex-1"
                  />
                  <button type="submit" className={buttonClass("secondary", "md", "h-11 shrink-0")}>
                    {a.saveName}
                  </button>
                </div>
                <p className="text-[13px] text-ink-muted">{a.memberNameEnHint}</p>
              </form>
            </div>
          </div>
        </section>
      )}
    </div>
  );
}

/* ───────────── One month of the history ───────────── */

/** Number chip per month state: volt = the month running now. */
const STATE_CHIP: Record<MonthState, string> = {
  current: "bg-volt text-on-volt",
  done: "border border-line-strong bg-surface-sunken text-ink",
  upcoming: "border border-dashed border-line-strong text-ink-muted",
  pending: "border border-dashed border-line-strong text-ink-muted",
};
/** State pill: the whole pill is tinted (never an edge stripe). */
const STATE_PILL: Record<MonthState, { cls: string; icon: LucideIcon }> = {
  current: { cls: "border-volt/40 bg-volt-soft/60 text-accent", icon: Zap },
  done: { cls: "border-success/30 bg-success-soft/40 text-success", icon: CircleCheck },
  upcoming: { cls: "border-dashed border-line-strong text-ink-muted", icon: CalendarClock },
  pending: { cls: "border-line bg-surface-sunken/60 text-ink-muted", icon: Hourglass },
};

function MonthCard({
  m,
  total,
  open,
  locale,
  t,
  urls,
}: {
  m: HistoryMonth;
  total: number;
  open: boolean;
  locale: Locale;
  t: Dict;
  urls: Record<string, string>;
}) {
  const h = t.admin.history;
  const range =
    m.startDate && m.endDate
      ? `${formatDate(m.startDate, locale, { year: undefined })} – ${formatDate(m.endDate, locale)}`
      : h.pendingNote;
  const upcoming = m.state === "upcoming";
  const kg = (n: number) => `${formatNumber(Math.round(n * 10) / 10, locale)} ${t.common.kg}`;
  const delta = m.weight.start !== null && m.weight.end !== null ? Math.round((m.weight.end - m.weight.start) * 10) / 10 : null;
  const pill = STATE_PILL[m.state];

  return (
    <li id={`month-${m.number}`} className="scroll-mt-6">
      <details open={open} className={cn("group card overflow-hidden", upcoming && "opacity-70")}>
        {/* ── Month header ── */}
        <summary className="flex cursor-pointer list-none items-center gap-4 p-5 sm:p-6 [&::-webkit-details-marker]:hidden">
          <span className={cn("grid size-14 shrink-0 place-items-center rounded-md font-mono text-[20px] font-bold", STATE_CHIP[m.state])}>
            {String(m.number).padStart(2, "0")}
          </span>
          <span className="min-w-0 flex-1">
            <span className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
              <span className="text-[22px] leading-tight font-bold">{monthName(m.number, locale)}</span>
              <span className={cn("inline-flex h-7 items-center gap-1.5 rounded-sm border px-2.5 text-[13px] font-semibold", pill.cls)}>
                <pill.icon className="size-3.5" />
                {h.states[m.state]}
              </span>
            </span>
            <span className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-[14px] text-ink-muted">
              <CalendarRange className="size-4 shrink-0" />
              <span>{range}</span>
              {m.plan && (
                <>
                  <span aria-hidden>·</span>
                  <span className="text-ink">{locale === "ar" ? m.plan.nameAr : m.plan.nameEn}</span>
                </>
              )}
            </span>
          </span>
          <span className="sr-only">{fmt(h.monthOf, { n: m.number, total })}</span>
          <span className="grid size-10 shrink-0 place-items-center rounded-full border border-line text-ink-muted transition-colors group-hover:text-ink">
            <ChevronDown className="size-5 transition-transform duration-300 group-open:rotate-180" />
          </span>
        </summary>

        <div className="grid gap-8 border-t border-line p-5 sm:p-6">
          {/* ── The month at a glance ── */}
          <section>
            <SubHead icon={LayoutGrid} title={t.admin.member.monthGlance} />
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
              <Glance icon={Weight} label={h.weight}>
                {m.weight.end !== null ? (
                  <>
                    <p className="metric text-[26px] leading-none">{kg(m.weight.end)}</p>
                    {delta !== null && delta !== 0 && (
                      <p className="mt-2 flex items-center gap-1 text-[13px] text-ink-muted">
                        {delta < 0 ? <ArrowDownRight className="size-3.5" /> : <ArrowUpRight className="size-3.5" />}
                        <span dir="ltr">
                          {delta > 0 ? "+" : "−"}
                          {formatNumber(Math.abs(delta), "en")}
                        </span>
                        <span>{t.common.kg}</span>
                      </p>
                    )}
                  </>
                ) : m.weight.start !== null && !upcoming ? (
                  <p className="metric text-[26px] leading-none">{kg(m.weight.start)}</p>
                ) : (
                  <p className="text-[14px] text-ink-muted">{h.noWeight}</p>
                )}
              </Glance>
              <Glance
                icon={BookOpen}
                label={h.course}
                meta={m.course ? `${m.course._count.days} ${t.common.days}` : undefined}
                href={m.course ? `/${locale}/admin/courses/${m.course.id}` : undefined}
                open={h.open}
              >
                {m.courseName || m.course ? (
                  <p className="line-clamp-2 text-[17px] font-bold">{m.course ? localName(m.course.name, m.course.nameEn, locale) : m.courseName}</p>
                ) : (
                  <p className="text-[14px] text-ink-muted">{h.notAssigned}</p>
                )}
              </Glance>
              <Glance
                icon={Salad}
                label={h.diet}
                meta={m.dietPlan?.calories ? fmt(h.kcal, { n: formatNumber(m.dietPlan.calories, locale) }) : undefined}
                href={m.dietPlan ? `/${locale}/admin/nutrition/${m.dietPlan.id}` : undefined}
                open={h.open}
              >
                {m.dietName || m.dietPlan ? (
                  <p className="line-clamp-2 text-[17px] font-bold">{m.dietPlan?.name ?? m.dietName}</p>
                ) : (
                  <p className="text-[14px] text-ink-muted">{h.notAssigned}</p>
                )}
              </Glance>
              <Glance icon={Dumbbell} label={h.training} meta={m.training.days ? fmt(h.sets, { n: formatNumber(m.training.sets, locale) }) : undefined}>
                {m.training.days ? (
                  <p className="text-[17px] font-bold">{fmt(h.trainingDays, { n: formatNumber(m.training.days, locale) })}</p>
                ) : (
                  <p className="text-[14px] text-ink-muted">{upcoming ? fmt(h.upcomingNote, { date: formatDate(m.startDate!, locale) }) : h.noTraining}</p>
                )}
              </Glance>
            </div>
          </section>

          {/* ── Questionnaire answers ── */}
          {!upcoming && (
            <section>
              <SubHead
                icon={ClipboardList}
                title={h.answers}
                aside={
                  m.answers ? (
                    <div className="flex flex-wrap items-center gap-2 text-[13px]">
                      {m.changed.size > 0 && (
                        <span className="inline-flex h-7 items-center gap-1.5 rounded-sm border border-volt/40 bg-volt-soft/60 px-2.5 font-semibold text-accent">
                          <RefreshCw className="size-3.5" />
                          {fmt(h.changedCount, { n: formatNumber(m.changed.size, locale) })}
                        </span>
                      )}
                      {m.answeredAt && (
                        <span className="inline-flex h-7 items-center gap-1.5 rounded-sm border border-line bg-surface-sunken/60 px-2.5 text-ink-muted">
                          <CalendarCheck className="size-3.5" />
                          {fmt(h.answeredOn, { date: formatDate(m.answeredAt, locale) })}
                        </span>
                      )}
                    </div>
                  ) : undefined
                }
              />
              {m.answers ? (
                <Answers answers={m.answers} previous={m.previousAnswers} changed={m.changed} t={t} locale={locale} />
              ) : (
                <p className="rounded-md border border-dashed border-line-strong px-4 py-8 text-center text-[14px] text-ink-muted">{h.noAnswers}</p>
              )}
            </section>
          )}

          {/* ── Files ── */}
          {!upcoming && m.files.length > 0 && (
            <section>
              <SubHead icon={FileText} title={h.files} aside={<span className="font-mono text-[13px] text-ink-muted">{m.files.length}</span>} />
              <div className="grid grid-cols-3 gap-3 sm:grid-cols-5 xl:grid-cols-6">
                {m.files.map((x) => {
                  const url = urls[x.path];
                  const pdf = x.path.endsWith(".pdf");
                  return (
                    <a key={x.id} href={url} target="_blank" rel="noreferrer" className="group/file overflow-hidden rounded-md border border-line bg-surface-raised">
                      <span className="relative block aspect-square bg-surface-sunken">
                        {url && !pdf ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={url} alt="" className="size-full object-cover transition-transform duration-300 group-hover/file:scale-105" />
                        ) : (
                          <FileText className="absolute inset-0 m-auto size-6 text-ink-muted" />
                        )}
                      </span>
                      <span className="block truncate px-2.5 py-2 text-[12px] text-ink-muted">{h.attachmentKinds[x.kind]}</span>
                    </a>
                  );
                })}
              </div>
            </section>
          )}
        </div>
      </details>
    </li>
  );
}

/* ───────────── Questionnaire answers, in the form's own four groups ───────────── */

type Field = { key: keyof MonthAnswers; label: string; value: (i: MonthAnswers) => string | null };

const GROUP_ICONS: LucideIcon[] = [UserRound, Utensils, Target, HeartPulse];

function answerGroups(t: Dict, locale: Locale): { title: string; fields: Field[] }[] {
  const s = t.subscribe;
  const n = (v: number | null | undefined, unit: string) => (v === null || v === undefined ? null : `${formatNumber(v, locale)} ${unit}`);
  const list = (v: string[]) => (v.length ? v.join(locale === "ar" ? "، " : ", ") : null);
  return [
    {
      title: s.formSteps[0],
      fields: [
        { key: "gender", label: s.gender, value: (i) => s.genders[i.gender] },
        { key: "age", label: s.age, value: (i) => n(i.age, s.years) },
        { key: "weightKg", label: s.weight, value: (i) => n(i.weightKg, t.common.kg) },
        { key: "heightCm", label: s.height, value: (i) => n(i.heightCm, t.common.cm) },
        { key: "activityLevel", label: s.activity, value: (i) => s.activities[i.activityLevel] },
        { key: "region", label: s.region, value: (i) => i.region },
        { key: "job", label: s.job, value: (i) => i.job },
      ],
    },
    {
      title: s.formSteps[1],
      fields: [
        { key: "breakfastWork", label: `${s.breakfast} · ${s.workDays}`, value: (i) => i.breakfastWork },
        { key: "lunchWork", label: `${s.lunch} · ${s.workDays}`, value: (i) => i.lunchWork },
        { key: "dinnerWork", label: `${s.dinner} · ${s.workDays}`, value: (i) => i.dinnerWork },
        { key: "breakfastOff", label: `${s.breakfast} · ${s.offDays}`, value: (i) => i.breakfastOff },
        { key: "lunchOff", label: `${s.lunch} · ${s.offDays}`, value: (i) => i.lunchOff },
        { key: "dinnerOff", label: `${s.dinner} · ${s.offDays}`, value: (i) => i.dinnerOff },
        { key: "experience", label: s.experience, value: (i) => s.experiences[i.experience] },
        { key: "experienceTypes", label: s.experienceTypes, value: (i) => list(i.experienceTypes) },
        { key: "experienceNotes", label: s.experienceNotes, value: (i) => i.experienceNotes },
        { key: "trainingPlace", label: s.trainingPlace, value: (i) => s.places[i.trainingPlace] },
        { key: "gymDuration", label: s.gymDuration, value: (i) => (i.gymDuration ? s.durations[i.gymDuration] : null) },
        { key: "trainingDays", label: s.trainingDays, value: (i) => n(i.trainingDays, t.common.days) },
      ],
    },
    {
      title: s.formSteps[2],
      fields: [
        { key: "targetWeightKg", label: s.targetWeight, value: (i) => n(i.targetWeightKg, t.common.kg) },
        { key: "goals", label: s.goal, value: (i) => list(i.goals.map((g) => s.goals[g])) },
        { key: "forbiddenFoods", label: s.forbiddenFoods, value: (i) => i.forbiddenFoods },
        { key: "favoriteFoods", label: s.favoriteFoods, value: (i) => i.favoriteFoods },
        { key: "coffeeRate", label: s.coffeeRate, value: (i) => s.coffeeRates[i.coffeeRate] },
        { key: "coffeeType", label: s.coffeeType, value: (i) => i.coffeeType },
        { key: "meatPreferences", label: s.meat, value: (i) => list(i.meatPreferences.map((m) => s.meats[m])) },
        { key: "canBuySupplements", label: s.supplements, value: (i) => (i.canBuySupplements ? s.supplementsYes : s.supplementsNo) },
      ],
    },
    {
      title: s.formSteps[3],
      fields: [
        { key: "injuries", label: s.injuries, value: (i) => i.injuries },
        { key: "armCm", label: s.arm, value: (i) => n(i.armCm, t.common.cm) },
        { key: "waistCm", label: s.waist, value: (i) => n(i.waistCm, t.common.cm) },
        { key: "hipCm", label: s.hip, value: (i) => n(i.hipCm, t.common.cm) },
        { key: "legCm", label: s.leg, value: (i) => n(i.legCm, t.common.cm) },
        { key: "supplementsNow", label: s.supplementsNow, value: (i) => i.supplementsNow },
        { key: "dietHistory", label: s.dietHistory, value: (i) => i.dietHistory },
        { key: "lastDiet", label: s.lastDiet, value: (i) => i.lastDiet },
        { key: "eatingReason", label: s.eatingReason, value: (i) => i.eatingReason },
      ],
    },
  ];
}

function Answers({
  answers,
  previous,
  changed,
  t,
  locale,
}: {
  answers: MonthAnswers;
  previous: MonthAnswers | null;
  changed: Set<string>;
  t: Dict;
  locale: Locale;
}) {
  const h = t.admin.history;
  return (
    <div className="grid gap-4">
      {answerGroups(t, locale).map((g, gi) => {
        // empty optional answers are left out so each group reads as what the trainee actually said
        const rows = g.fields.map((f) => ({ ...f, v: f.value(answers) })).filter((f) => f.v !== null && f.v !== "");
        if (!rows.length) return null;
        const Icon = GROUP_ICONS[gi] ?? ClipboardList;
        const changedHere = rows.filter((f) => changed.has(f.key)).length;
        return (
          <section key={g.title} className="overflow-hidden rounded-md border border-line">
            <header className="flex items-center gap-3 border-b border-line bg-surface-sunken/50 px-4 py-3">
              <span className="grid size-9 shrink-0 place-items-center rounded-md bg-volt-soft text-accent">
                <Icon className="size-4.5" />
              </span>
              <h4 className="min-w-0 flex-1 text-[16px] font-bold">
                <span className="me-2 font-mono text-[13px] text-ink-muted">{String(gi + 1).padStart(2, "0")}</span>
                {g.title}
              </h4>
              {changedHere > 0 && (
                <span className="mono-label rounded-sm bg-volt px-2 py-1 text-on-volt">
                  {formatNumber(changedHere, locale)} {h.changed}
                </span>
              )}
            </header>
            <dl className="grid gap-2 p-3 sm:grid-cols-2 lg:grid-cols-3">
              {rows.map((f) => {
                const isChanged = changed.has(f.key);
                const was = isChanged && previous ? f.value(previous) : null;
                const wide = (f.v ?? "").length > 48;
                return (
                  <div
                    key={f.key}
                    className={cn(
                      "min-w-0 rounded-sm px-3.5 py-3",
                      wide && "sm:col-span-2 lg:col-span-3",
                      isChanged ? "border border-volt/40 bg-volt-soft/45" : "bg-surface-sunken/50",
                    )}
                  >
                    <dt className="text-[13px] leading-snug text-ink-muted">{f.label}</dt>
                    <dd className="mt-1 min-w-0 text-[16px] leading-relaxed font-semibold break-words whitespace-pre-line">
                      {f.v}
                      {isChanged && (
                        <span className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-[12px] font-normal text-ink-muted">
                          <span className="mono-label rounded-sm bg-volt px-1.5 py-0.5 text-on-volt">{h.changed}</span>
                          {was && (
                            <span>
                              {h.was}: <span className="line-through">{was}</span>
                            </span>
                          )}
                        </span>
                      )}
                    </dd>
                  </div>
                );
              })}
            </dl>
          </section>
        );
      })}
    </div>
  );
}

/* ───────────── Small pieces ───────────── */

function Figure({ label, icon: Icon, children }: { label: string; icon: LucideIcon; children: React.ReactNode }) {
  return (
    <div className="min-w-0 px-5 py-4 sm:px-6">
      <dt className="mono-label mb-2 flex items-center gap-1.5 text-ink-muted">
        <Icon className="size-3.5" />
        {label}
      </dt>
      {children}
    </div>
  );
}

/** Sub-section heading inside a card: tinted chip + title, optional detail at the end. */
function SubHead({ icon: Icon, title, aside }: { icon: LucideIcon; title: string; aside?: React.ReactNode }) {
  return (
    <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
      <h3 className="flex items-center gap-2.5 text-[18px] font-bold">
        <span className="grid size-9 shrink-0 place-items-center rounded-md bg-volt-soft text-accent">
          <Icon className="size-4.5" />
        </span>
        {title}
      </h3>
      {aside}
    </div>
  );
}

/** One fact of the month: icon chip + label, the value, then a quiet meta line and an open link. */
function Glance({
  icon: Icon,
  label,
  meta,
  href,
  open,
  children,
}: {
  icon: LucideIcon;
  label: string;
  meta?: string;
  href?: string;
  open?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex min-w-0 flex-col rounded-md border border-line bg-surface-sunken/40 p-4">
      <p className="mb-3 flex items-center gap-2 text-[13px] text-ink-muted">
        <span className="grid size-8 shrink-0 place-items-center rounded-md bg-surface-raised text-ink">
          <Icon className="size-4" />
        </span>
        {label}
      </p>
      <div className="flex-1">{children}</div>
      {(meta || href) && (
        <div className="mt-3 flex items-center justify-between gap-2 border-t border-line pt-3 text-[13px]">
          <span className="text-ink-muted">{meta}</span>
          {href && (
            <Link
              href={href}
              className="press inline-flex h-9 shrink-0 items-center gap-1.5 rounded-sm bg-volt px-3.5 text-[14px] font-bold text-on-volt transition-colors duration-150 hover:bg-volt-hover"
            >
              {open}
              <ArrowUpRight className="size-4 rtl:-scale-x-100" strokeWidth={2.4} />
            </Link>
          )}
        </div>
      )}
    </div>
  );
}

/** Small card heading: tinted icon chip + title. */
function CardTitle({ title, icon: Icon, hint }: { title: string; icon: LucideIcon; hint?: string }) {
  return (
    <div className="mb-4 flex items-center gap-3">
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

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex justify-between gap-4">
      <dt className="text-ink-muted">{label}</dt>
      <dd className="text-end font-medium">{children}</dd>
    </div>
  );
}

function BackLink({ href, locale, label }: { href: string; locale: string; label: string }) {
  return (
    <Link href={href} className="inline-flex min-h-11 w-fit items-center gap-1 text-[15px] text-ink-muted transition-colors duration-150 hover:text-ink">
      <ChevronLeft className={cn("size-4", locale === "ar" && "rotate-180")} />
      {label}
    </Link>
  );
}

function ActionBtn({ subId, action, icon: Icon, label, primary }: { subId: string; action: string; icon: LucideIcon; label: string; primary?: boolean }) {
  return (
    <form action={subscriptionAction}>
      <input type="hidden" name="subscriptionId" value={subId} />
      <input type="hidden" name="action" value={action} />
      <SubmitButton size="sm" variant={primary ? "primary" : "secondary"}>
        <Icon className="size-4" />
        {label}
      </SubmitButton>
    </form>
  );
}

function AssignBlock({
  kind,
  profileId,
  icon: Icon,
  title,
  current,
  options,
  placeholder,
  assign,
  copyLabel,
  links,
}: {
  kind: "course" | "diet";
  profileId: string;
  icon: LucideIcon;
  title: string;
  current: string | null;
  options: { id: string; name: string }[];
  placeholder: string;
  assign: string;
  copyLabel: string;
  links?: { href: string; label: string; newTab?: boolean }[];
}) {
  return (
    <div>
      <div className="mb-4 flex items-center gap-3 border-b border-line pb-4">
        <span
          className={cn(
            "grid size-11 shrink-0 place-items-center rounded-md",
            current ? "bg-volt-soft text-accent" : "border border-dashed border-line-strong text-ink-muted",
          )}
        >
          <Icon className="size-5" />
        </span>
        <div className="min-w-0">
          <p className="text-[13px] text-ink-muted">{title}</p>
          <p className={cn("truncate text-[17px] font-bold", !current && "text-ink-muted")}>{current ?? "—"}</p>
        </div>
      </div>
      {links && (
        <div className="mb-4 flex flex-wrap gap-2">
          {links.map((l) => (
            <Link key={l.href} href={l.href} target={l.newTab ? "_blank" : undefined} className={buttonClass("secondary", "sm")}>
              {l.newTab && <Printer className="size-4" />}
              {l.label}
            </Link>
          ))}
        </div>
      )}
      <form action={assignProgram} className="grid gap-2">
        <input type="hidden" name="profileId" value={profileId} />
        <input type="hidden" name="kind" value={kind} />
        <div className="flex gap-2">
          <Select
            name="sourceId"
            required
            placeholder={placeholder}
            className="min-w-0 flex-1"
            buttonClassName="h-11"
            options={options.map((o) => ({ value: o.id, label: o.name }))}
          />
          <SubmitButton className="h-11 shrink-0">{assign}</SubmitButton>
        </div>
        <label className="flex min-h-9 items-center gap-2 text-[13px] text-ink-muted">
          <input type="checkbox" name="copy" defaultChecked />
          {copyLabel}
        </label>
      </form>
    </div>
  );
}

/**
 * Whether the trainee can really sign in: a username on the profile is not enough,
 * the Supabase sign-in account with the same id must exist (seeded/imported data may lack it).
 */
async function hasLoginAccount(id: string, username: string | null) {
  if (!username) return false;
  try {
    const { data, error } = await createSupabaseAdmin().auth.admin.getUserById(id);
    if (error) return error.code === "user_not_found" ? false : true; // unknown failure: don't flag a false alarm
    return !!data.user;
  } catch {
    return true;
  }
}

/** How far through the current term the member is (only once it has real dates). */
function termProgress(sub?: { startDate: Date | null; endDate: Date | null }) {
  if (!sub?.startDate || !sub.endDate) return null;
  const total = sub.endDate.getTime() - sub.startDate.getTime();
  if (total <= 0) return null;
  const now = Date.now();
  return {
    pct: Math.min(100, Math.max(0, ((now - sub.startDate.getTime()) / total) * 100)),
    left: Math.max(0, Math.ceil((sub.endDate.getTime() - now) / 86_400_000)),
  };
}
