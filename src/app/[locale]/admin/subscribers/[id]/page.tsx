import Link from "next/link";
import { Suspense } from "react";
import {
  ArrowDownRight,
  ArrowUpRight,
  BookOpen,
  CalendarRange,
  Check,
  ChevronDown,
  ChevronLeft,
  ClipboardList,
  Dumbbell,
  FileText,
  KeyRound,
  Pause,
  Phone,
  Play,
  Printer,
  RefreshCw,
  Salad,
  Scale,
  Target,
  UserX,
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
import { assignProgram, markRenewalDone, setMemberNameEn, subscriptionAction } from "@/app/actions/admin";
import { LoginAccountForm } from "@/components/admin/login-account-form";
import { StatusPill } from "@/components/admin/status-badge";
import { MemberIdCard } from "@/components/admin/member-id-card";
import { WhatsAppIcon } from "@/components/ui/brand-icons";
import { buttonClass } from "@/components/ui/button";
import { SubmitButton } from "@/components/ui/submit-button";
import { EmptyState, Skeleton } from "@/components/ui/misc";
import { cn } from "@/lib/cn";
import { DateField } from "@/components/ui/date-field";
import { Select } from "@/components/ui/select";

export default function SubscriberPage({ params }: PageProps<"/[locale]/admin/subscribers/[id]">) {
  return (
    <Suspense
      fallback={
        <div className="grid gap-4">
          <Skeleton className="h-44" />
          <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_22rem]">
            <Skeleton className="h-96" />
            <Skeleton className="h-96" />
          </div>
        </div>
      }
    >
      <Subscriber params={params} />
    </Suspense>
  );
}

async function Subscriber({ params }: { params: PageProps<"/[locale]/admin/subscribers/[id]">["params"] }) {
  const { locale, t } = await getI18n();
  const a = t.admin;
  const h = a.history;
  const [{ id }, { live }] = await Promise.all([params, staffGate(locale)]);
  const back = `/${locale}/admin/subscribers`;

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

  const [history, courses, diets] = await Promise.all([
    traineeHistory(p.id, p.intake?.weightKg ?? null),
    db.course.findMany({ where: { isTemplate: true }, orderBy: { name: "asc" }, select: { id: true, name: true, nameEn: true } }),
    db.dietPlan.findMany({ where: { isTemplate: true }, orderBy: { name: "asc" }, select: { id: true, name: true } }),
  ]);
  const urls = await signedUrls(history.attachments.map((x) => x.path)).catch(() => ({}) as Record<string, string>);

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
  const signed = (n: number) => `\u2066${n > 0 ? "+" : n < 0 ? "−" : ""}${formatNumber(Math.abs(Math.round(n * 10) / 10), locale)}\u2069`;

  return (
    <div className="grid gap-6">
      <BackLink href={back} locale={locale} label={a.nav.subscribers} />

      {/* ───────── Header: who, how to reach them, where they stand ───────── */}
      <section className="card overflow-hidden">
        <div className="flex flex-wrap items-center gap-5 p-5 sm:p-6">
          <span className="grid size-16 shrink-0 place-items-center rounded-full border border-line-strong bg-surface-sunken text-[26px] font-bold text-ink">
            {p.fullName.charAt(0)}
          </span>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
              <h1 className="text-[26px] leading-tight font-extrabold sm:text-[30px]">{localName(p.fullName, p.fullNameEn, locale)}</h1>
              <StatusPill sub={sub} t={t} />
            </div>
            <p className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-[14px] text-ink-muted">
              <span className="font-mono text-ink" dir="ltr">
                #{p.memberCode}
              </span>
              {sub && (
                <>
                  <span aria-hidden>·</span>
                  <span>{locale === "ar" ? sub.plan.nameAr : sub.plan.nameEn}</span>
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
          <Figure label={a.history.title} icon={CalendarRange}>
            {current ? (
              <>
                <dd className="text-[20px] font-bold">{monthName(current.number, locale)}</dd>
                <dd className="text-[13px] text-ink-muted">{fmt(h.monthOf, { n: current.number, total: months.length })}</dd>
              </>
            ) : (
              <dd className="text-[15px] text-ink-muted">{h.noMonths}</dd>
            )}
          </Figure>
          <Figure label={h.daysLeft} icon={RefreshCw}>
            {term ? (
              <>
                <dd className="metric text-[26px] leading-none">{formatNumber(term.left, "en")}</dd>
                <dd className="mt-2 h-1 overflow-hidden rounded-full bg-surface-sunken">
                  <span className="block h-full rounded-full bg-ink" style={{ width: `${term.pct}%` }} />
                </dd>
              </>
            ) : (
              <dd className="text-[15px] text-ink-muted">{a.notStarted}</dd>
            )}
          </Figure>
          <Figure label={h.weightNow} icon={Scale}>
            {nowWeight !== null ? (
              <>
                <dd className="metric text-[26px] leading-none">{kg(nowWeight)}</dd>
                {startWeight !== null && nowWeight !== startWeight && (
                  <dd className="mt-1.5 text-[13px] text-ink-muted">
                    {fmt(h.sinceStart, { d: signed(nowWeight - startWeight) })}
                  </dd>
                )}
              </>
            ) : (
              <dd className="text-[15px] text-ink-muted">—</dd>
            )}
          </Figure>
          <Figure label={h.target} icon={Target}>
            {target !== null ? (
              <>
                <dd className="metric text-[26px] leading-none">{kg(target)}</dd>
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

        {p.renewalRequests.length > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line bg-surface-sunken/60 px-5 py-3.5 text-[15px] sm:px-6">
            <span className="flex items-center gap-2">
              <RefreshCw className="size-4 text-ink-muted" />
              {a.attentionItems.renewal}: <strong>{locale === "ar" ? p.renewalRequests[0].plan.nameAr : p.renewalRequests[0].plan.nameEn}</strong>
            </span>
            <form action={markRenewalDone}>
              <input type="hidden" name="id" value={p.renewalRequests[0].id} />
              <SubmitButton size="sm" variant="secondary">
                <Check className="size-4" />
                {a.markDone}
              </SubmitButton>
            </form>
          </div>
        )}
      </section>

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
        {/* ───────── Monthly history ───────── */}
        <section aria-labelledby="history-title" className="min-w-0">
          <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
            <div>
              <h2 id="history-title" className="text-[22px] font-bold">
                {h.title}
              </h2>
              <p className="mt-1 text-[14px] text-ink-muted">{h.sub}</p>
            </div>
            {months.length > 1 && (
              <nav aria-label={h.jump} className="flex flex-wrap gap-1.5">
                {months.map((m) => (
                  <a
                    key={m.id}
                    href={`#month-${m.number}`}
                    className={cn(
                      "grid h-8 min-w-8 place-items-center rounded-sm border px-2 font-mono text-[13px] transition-colors",
                      m.state === "current"
                        ? "border-surface-inverse bg-surface-inverse text-ink-inverse"
                        : m.state === "upcoming"
                          ? "border-dashed border-line-strong text-ink-muted hover:text-ink"
                          : "border-line-strong text-ink hover:bg-surface-sunken",
                    )}
                  >
                    {m.number}
                  </a>
                ))}
              </nav>
            )}
          </div>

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

        {/* ───────── Admin tools ───────── */}
        <aside className="grid min-w-0 grid-cols-1 gap-4 lg:sticky lg:top-6">
          <Panel title={h.manage} icon={CalendarRange}>
            {sub ? (
              <>
                <dl className="grid gap-2 text-[14px]">
                  <Row label={a.colPlan}>{locale === "ar" ? sub.plan.nameAr : sub.plan.nameEn}</Row>
                  <Row label={t.app.started}>{sub.startDate ? formatDate(sub.startDate, locale) : "—"}</Row>
                  <Row label={t.app.ends}>{sub.endDate ? formatDate(sub.endDate, locale) : "—"}</Row>
                </dl>
                <div className="mt-4 flex flex-wrap gap-2">
                  {(sub.status === "PENDING" || sub.status === "PREPARING") && <ActionBtn subId={sub.id} action="activate" icon={Zap} label={a.activate} primary />}
                  {sub.status === "PENDING" && <ActionBtn subId={sub.id} action="prepare" icon={ClipboardList} label={t.status.PREPARING} />}
                  {(sub.status === "ACTIVE" || sub.status === "EXPIRED") && <ActionBtn subId={sub.id} action="renew" icon={RefreshCw} label={a.renew} primary />}
                  {sub.status === "ACTIVE" && <ActionBtn subId={sub.id} action="pause" icon={Pause} label={a.pause} />}
                  {sub.status === "PAUSED" && <ActionBtn subId={sub.id} action="resume" icon={Play} label={a.resume} primary />}
                </div>
                <form action={subscriptionAction} className="mt-4 grid grid-cols-2 gap-2 border-t border-line pt-4">
                  <input type="hidden" name="subscriptionId" value={sub.id} />
                  <input type="hidden" name="action" value="dates" />
                  <label className="text-[12px] text-ink-muted">
                    {t.app.started}
                    <DateField name="startDate" defaultValue={toInput(sub.startDate)} className="mt-1" buttonClassName="h-10 px-3 text-[14px]" />
                  </label>
                  <label className="text-[12px] text-ink-muted">
                    {t.app.ends}
                    <DateField name="endDate" defaultValue={toInput(sub.endDate)} className="mt-1" buttonClassName="h-10 px-3 text-[14px]" />
                  </label>
                  <SubmitButton size="sm" variant="secondary" className="col-span-2 h-10">
                    {t.common.save}
                  </SubmitButton>
                </form>
              </>
            ) : (
              <p className="py-4 text-center text-sm text-ink-muted">{t.common.noData}</p>
            )}
          </Panel>

          <Panel title={h.program} icon={BookOpen} hint={h.programHint}>
            <div className="grid grid-cols-1 gap-5">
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
              <div className="border-t border-line" />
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
              />
            </div>
          </Panel>

          <Panel title={h.account} icon={KeyRound}>
            <MemberIdCard locale={locale} t={t} brand={t.brand.name} member={p} sub={sub} />
            <div className="mt-5 border-t border-line pt-5">
              <LoginAccountForm profileId={p.id} username={p.username} fullName={p.fullName} phone={p.phone} />
            </div>
            <form action={setMemberNameEn} className="mt-5 grid gap-2 border-t border-line pt-5">
              <input type="hidden" name="id" value={p.id} />
              <label htmlFor="fullNameEn" className="text-[14px] font-semibold">
                {a.memberNameEn}
              </label>
              <div className="flex gap-2">
                <input
                  id="fullNameEn"
                  name="fullNameEn"
                  defaultValue={p.fullNameEn ?? ""}
                  placeholder="Ali Hassan Kadhim"
                  pattern="[A-Za-z][A-Za-z .'\-]{2,119}"
                  dir="ltr"
                  className="input h-11 min-w-0 flex-1"
                />
                <button type="submit" className={buttonClass("secondary", "md", "h-11 shrink-0")}>
                  {a.saveName}
                </button>
              </div>
              <p className="text-[13px] text-ink-muted">{a.memberNameEnHint}</p>
            </form>
          </Panel>

          {p.workoutLogs.length > 0 && (
            <Panel title={h.recentWorkouts} icon={Dumbbell}>
              <ul className="-mx-2 divide-y divide-line text-[14px]">
                {p.workoutLogs.map((l) => (
                  <li key={l.id} className="flex items-center justify-between gap-3 px-2 py-2">
                    <span className="truncate">{locale === "ar" ? l.courseExercise.exercise.nameAr : l.courseExercise.exercise.nameEn}</span>
                    <span className="shrink-0 font-mono text-[12px] text-ink-muted" dir="ltr">
                      {l.reps}×{formatNumber(l.weightKg, "en")} · {formatDate(l.loggedAt, locale, { year: undefined })}
                    </span>
                  </li>
                ))}
              </ul>
            </Panel>
          )}
        </aside>
      </div>
    </div>
  );
}

/* ───────────── One month of the history ───────────── */

const STATE_STYLE: Record<MonthState, string> = {
  current: "border-surface-inverse bg-surface-inverse text-ink-inverse",
  done: "border-line-strong text-ink",
  upcoming: "border-dashed border-line-strong text-ink-muted",
  pending: "border-dashed border-line-strong text-ink-muted",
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

  return (
    <li id={`month-${m.number}`} className="scroll-mt-6">
      <details open={open} className={cn("group card overflow-hidden", upcoming && "opacity-70")}>
        <summary className="flex cursor-pointer list-none items-center gap-4 p-4 sm:p-5 [&::-webkit-details-marker]:hidden">
          <span className={cn("grid size-12 shrink-0 place-items-center rounded-md border font-mono text-[18px] font-bold", STATE_STYLE[m.state])}>
            {String(m.number).padStart(2, "0")}
          </span>
          <span className="min-w-0 flex-1">
            <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <span className="text-[19px] font-bold">{monthName(m.number, locale)}</span>
              <span className={cn("mono-label rounded-sm border px-2 py-1", m.state === "current" ? "border-ink text-ink" : "border-line text-ink-muted")}>
                {h.states[m.state]}
              </span>
            </span>
            <span className="mt-1 block text-[14px] text-ink-muted">
              {range}
              {m.plan && (
                <>
                  {" · "}
                  {locale === "ar" ? m.plan.nameAr : m.plan.nameEn}
                </>
              )}
            </span>
          </span>
          <span className="sr-only">{fmt(h.monthOf, { n: m.number, total })}</span>
          <ChevronDown className="size-5 shrink-0 text-ink-muted transition-transform duration-300 group-open:rotate-180" />
        </summary>

        {/* the month at a glance */}
        <div className="grid border-t border-line sm:grid-cols-2 xl:grid-cols-4">
          <Glance icon={Scale} label={h.weight}>
            {m.weight.end !== null ? (
              <>
                <p className="metric text-[22px] leading-none">{kg(m.weight.end)}</p>
                {delta !== null && delta !== 0 && (
                  <p className="mt-1.5 flex items-center gap-1 text-[13px] text-ink-muted">
                    {delta < 0 ? <ArrowDownRight className="size-3.5" /> : <ArrowUpRight className="size-3.5" />}
                    <span dir="ltr">
                      {delta > 0 ? "+" : "−"}
                      {formatNumber(Math.abs(delta), "en")}
                    </span>
                    <span>{t.common.kg}</span>
                  </p>
                )}
              </>
            ) : (
              <p className="text-[14px] text-ink-muted">{m.weight.start !== null && !upcoming ? kg(m.weight.start) : h.noWeight}</p>
            )}
          </Glance>
          <Glance icon={BookOpen} label={h.course}>
            {m.courseName || m.course ? (
              <>
                <p className="line-clamp-2 text-[15px] font-semibold">{m.course ? localName(m.course.name, m.course.nameEn, locale) : m.courseName}</p>
                {m.course && (
                  <p className="mt-1.5 flex flex-wrap gap-x-3 text-[13px]">
                    <span className="text-ink-muted">
                      {m.course._count.days} {t.common.days}
                    </span>
                    <Link href={`/${locale}/admin/courses/${m.course.id}`} className="font-medium underline underline-offset-4">
                      {h.open}
                    </Link>
                  </p>
                )}
              </>
            ) : (
              <p className="text-[14px] text-ink-muted">{h.notAssigned}</p>
            )}
          </Glance>
          <Glance icon={Salad} label={h.diet}>
            {m.dietName || m.dietPlan ? (
              <>
                <p className="line-clamp-2 text-[15px] font-semibold">{m.dietPlan?.name ?? m.dietName}</p>
                {m.dietPlan && (
                  <p className="mt-1.5 flex flex-wrap gap-x-3 text-[13px]">
                    {m.dietPlan.calories ? <span className="text-ink-muted">{fmt(h.kcal, { n: formatNumber(m.dietPlan.calories, locale) })}</span> : null}
                    <Link href={`/${locale}/admin/nutrition/${m.dietPlan.id}`} className="font-medium underline underline-offset-4">
                      {h.open}
                    </Link>
                  </p>
                )}
              </>
            ) : (
              <p className="text-[14px] text-ink-muted">{h.notAssigned}</p>
            )}
          </Glance>
          <Glance icon={Dumbbell} label={h.training}>
            {m.training.days ? (
              <>
                <p className="text-[15px] font-semibold">{fmt(h.trainingDays, { n: formatNumber(m.training.days, locale) })}</p>
                <p className="mt-1.5 text-[13px] text-ink-muted">{fmt(h.sets, { n: formatNumber(m.training.sets, locale) })}</p>
              </>
            ) : (
              <p className="text-[14px] text-ink-muted">{upcoming ? fmt(h.upcomingNote, { date: formatDate(m.startDate!, locale) }) : h.noTraining}</p>
            )}
          </Glance>
        </div>

        {/* answers and files */}
        {!upcoming && (
          <div className="grid gap-5 border-t border-line bg-surface-sunken/40 p-4 sm:p-5">
            <div>
              <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
                <h3 className="flex items-center gap-2 text-[16px] font-bold">
                  <ClipboardList className="size-4 text-ink-muted" />
                  {h.answers}
                </h3>
                {m.answers && (
                  <p className="text-[13px] text-ink-muted">
                    {m.changed.size > 0 && <span className="text-ink">{fmt(h.changedCount, { n: formatNumber(m.changed.size, locale) })} · </span>}
                    {m.answeredAt && fmt(h.answeredOn, { date: formatDate(m.answeredAt, locale) })}
                  </p>
                )}
              </div>
              {m.answers ? (
                <Answers answers={m.answers} previous={m.previousAnswers} changed={m.changed} t={t} locale={locale} />
              ) : (
                <p className="rounded-md border border-dashed border-line-strong px-4 py-6 text-center text-[14px] text-ink-muted">{h.noAnswers}</p>
              )}
            </div>

            {m.files.length > 0 && (
              <div>
                <h3 className="mb-3 flex items-center gap-2 text-[16px] font-bold">
                  <FileText className="size-4 text-ink-muted" />
                  {h.files}
                </h3>
                <div className="grid grid-cols-3 gap-2 sm:grid-cols-5 xl:grid-cols-6">
                  {m.files.map((x) => {
                    const url = urls[x.path];
                    const pdf = x.path.endsWith(".pdf");
                    return (
                      <a key={x.id} href={url} target="_blank" rel="noreferrer" className="group/file overflow-hidden rounded-sm border border-line bg-surface-raised">
                        <span className="relative block aspect-square bg-surface-sunken">
                          {url && !pdf ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img src={url} alt="" className="size-full object-cover transition-transform duration-300 group-hover/file:scale-105" />
                          ) : (
                            <FileText className="absolute inset-0 m-auto size-6 text-ink-muted" />
                          )}
                        </span>
                        <span className="block truncate px-2 py-1.5 text-[12px] text-ink-muted">{h.attachmentKinds[x.kind]}</span>
                      </a>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}
      </details>
    </li>
  );
}

/* ───────────── Questionnaire answers, in the form's own four groups ───────────── */

type Field = { key: keyof MonthAnswers; label: string; value: (i: MonthAnswers) => string | null };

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
    <div className="gap-3 xl:columns-2 [&>section]:mb-3 [&>section]:break-inside-avoid">
      {answerGroups(t, locale).map((g) => {
        // empty optional answers are left out so each group reads as what the trainee actually said
        const rows = g.fields.map((f) => ({ ...f, v: f.value(answers) })).filter((f) => f.v !== null && f.v !== "");
        if (!rows.length) return null;
        return (
          <section key={g.title} className="rounded-md border border-line bg-surface-raised">
            <h4 className="border-b border-line px-4 py-2.5 text-[14px] font-bold">{g.title}</h4>
            <dl className="divide-y divide-line/70">
              {rows.map((f) => {
                const isChanged = changed.has(f.key);
                const was = isChanged && previous ? f.value(previous) : null;
                return (
                  <div key={f.key} className={cn("grid gap-1 px-4 py-2.5 sm:grid-cols-[minmax(0,10rem)_minmax(0,1fr)] sm:gap-4", isChanged && "bg-volt-soft/40")}>
                    <dt className="text-[13px] leading-snug text-ink-muted">{f.label}</dt>
                    <dd className="min-w-0 text-[14px] leading-relaxed font-medium break-words whitespace-pre-line">
                      {f.v}
                      {isChanged && (
                        <span className="mt-1 flex flex-wrap items-center gap-x-2 text-[12px] font-normal text-ink-muted">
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

function Glance({ icon: Icon, label, children }: { icon: LucideIcon; label: string; children: React.ReactNode }) {
  return (
    <div className="min-w-0 border-line px-4 py-3.5 not-first:border-t sm:px-5 sm:[&:nth-child(2)]:border-t-0 sm:[&:nth-child(even)]:border-s xl:not-first:border-t-0 xl:not-first:border-s">
      <p className="mono-label mb-2 flex items-center gap-1.5 text-ink-muted">
        <Icon className="size-3.5" />
        {label}
      </p>
      {children}
    </div>
  );
}

function Panel({ title, icon: Icon, hint, children }: { title: string; icon: LucideIcon; hint?: string; children: React.ReactNode }) {
  return (
    <section className="card min-w-0 p-5">
      <div className="mb-4 border-b border-line pb-3">
        <h2 className="flex items-center gap-2 text-[17px] font-bold">
          <Icon className="size-4.5 text-ink-muted" />
          {title}
        </h2>
        {hint && <p className="mt-1 text-[12px] text-ink-muted">{hint}</p>}
      </div>
      {children}
    </section>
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
      <div className="mb-3 flex items-center gap-3">
        <span className={cn("grid size-10 shrink-0 place-items-center rounded-sm border", current ? "border-ink text-ink" : "border-dashed border-line-strong text-ink-muted")}>
          <Icon className="size-5" />
        </span>
        <div className="min-w-0">
          <p className="text-[13px] text-ink-muted">{title}</p>
          <p className="truncate font-semibold">{current ?? "—"}</p>
        </div>
      </div>
      {links && (
        <div className="mb-3 flex flex-wrap gap-2">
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
