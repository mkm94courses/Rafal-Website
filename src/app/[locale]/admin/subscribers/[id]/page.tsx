import Link from "next/link";
import { Suspense } from "react";
import {
  BookOpen,
  CalendarRange,
  Check,
  ChevronLeft,
  ClipboardList,
  Dumbbell,
  FileText,
  KeyRound,
  Pause,
  Phone,
  Play,
  RefreshCw,
  Salad,
  UserX,
  Zap,
} from "lucide-react";
import { getI18n } from "@/i18n/server";
import { formatDate, formatNumber } from "@/i18n/config";
import { db } from "@/lib/db";
import { staffGate } from "@/lib/data/admin";
import { signedUrls } from "@/lib/storage";
import { assignProgram, markRenewalDone, subscriptionAction } from "@/app/actions/admin";
import { LoginAccountForm } from "@/components/admin/login-account-form";
import { StatusBadge } from "@/components/admin/status-badge";
import { MemberIdCard } from "@/components/admin/member-id-card";
import { WhatsAppIcon } from "@/components/ui/brand-icons";
import { buttonClass } from "@/components/ui/button";
import { SubmitButton } from "@/components/ui/submit-button";
import { Badge, EmptyState, SectionTitle, Skeleton } from "@/components/ui/misc";
import { cn } from "@/lib/cn";
import { DateField } from "@/components/ui/date-field";
import { Select } from "@/components/ui/select";

export default function SubscriberPage({ params }: PageProps<"/[locale]/admin/subscribers/[id]">) {
  return (
    <Suspense fallback={<div className="grid gap-4"><Skeleton className="h-28" /><div className="grid gap-4 lg:grid-cols-2"><Skeleton className="h-64" /><Skeleton className="h-64" /></div></div>}>
      <Subscriber params={params} />
    </Suspense>
  );
}

async function Subscriber({ params }: { params: PageProps<"/[locale]/admin/subscribers/[id]">["params"] }) {
  const { locale, t } = await getI18n();
  const a = t.admin;
  const s = t.subscribe;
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
            attachments: { orderBy: { createdAt: "asc" } },
            course: { include: { _count: { select: { days: true } } } },
            dietPlan: { include: { _count: { select: { meals: true } } } },
            renewalRequests: { where: { status: "OPEN" }, include: { plan: true } },
            weights: { orderBy: { date: "desc" }, take: 5 },
            workoutLogs: { orderBy: { loggedAt: "desc" }, take: 12, include: { courseExercise: { include: { exercise: true } } } },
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

  const [courses, diets, urls] = await Promise.all([
    db.course.findMany({ where: { isTemplate: true }, orderBy: { name: "asc" }, select: { id: true, name: true } }),
    db.dietPlan.findMany({ where: { isTemplate: true }, orderBy: { name: "asc" }, select: { id: true, name: true } }),
    signedUrls(p.attachments.map((x) => x.path)).catch(() => ({}) as Record<string, string>),
  ]);
  const sub = p.subscriptions[0];
  const term = termProgress(sub);
  const i = p.intake;
  const toInput = (d?: Date | null) => (d ? d.toISOString().slice(0, 10) : "");

  const kv = (label: string, value?: string | number | null) => (
    <div className="flex justify-between gap-4 py-2.5 text-sm">
      <dt className="text-ink-muted">{label}</dt>
      <dd className="max-w-[60%] text-end font-medium">{value === undefined || value === null || value === "" ? "—" : value}</dd>
    </div>
  );

  return (
    <div className="grid gap-6">
      <BackLink href={back} locale={locale} label={a.nav.subscribers} />

      {/* Identity: the membership card, with contact and status beside it */}
      <section className="card relative overflow-hidden p-4 sm:p-5">
        <div className="relative grid items-center gap-6 lg:grid-cols-[minmax(0,30rem)_minmax(0,1fr)]">
          <MemberIdCard locale={locale} t={t} brand={t.brand.name} member={p} sub={sub} />
          <div className="grid content-center gap-5">
            <div>
              <p className="mono-label text-ink-muted">{a.file}</p>
              {term ? (
                <div className="mt-3">
                  <div className="flex items-baseline justify-between gap-3">
                    <span className="text-[28px] font-extrabold leading-none tabular-nums">
                      {formatNumber(term.left, locale)}
                      <span className="ms-2 text-[14px] font-normal text-ink-muted">{t.app.daysLeft.replace("{n}", "").trim()}</span>
                    </span>
                    <span className="font-mono text-[12px] text-ink-muted" dir="ltr">
                      {Math.round(term.pct)}%
                    </span>
                  </div>
                  <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-surface-sunken">
                    <span className="block h-full rounded-full bg-volt" style={{ width: `${term.pct}%` }} />
                  </div>
                  <div className="mt-2 flex justify-between text-[12px] text-ink-muted">
                    <span>{t.app.elapsed}</span>
                    <span>{t.app.remaining}</span>
                  </div>
                </div>
              ) : (
                <p className="mt-2 text-[15px] text-ink-muted">{sub ? (locale === "ar" ? sub.plan.nameAr : sub.plan.nameEn) : "—"}</p>
              )}
            </div>
            {p.phone && (
              <div className="flex flex-wrap gap-2">
                <a href={`tel:${p.phone}`} className={buttonClass("secondary", "sm")}>
                  <Phone className="size-4" />
                  {a.call}
                  <span className="font-mono text-[13px] text-ink-muted" dir="ltr">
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
        </div>
        {p.renewalRequests.length > 0 && (
          <div className="relative mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4 text-[15px]">
            <span className="flex items-center gap-2">
              <RefreshCw className="size-4 text-ink-muted" />
              {a.attentionItems.renewal}: {locale === "ar" ? p.renewalRequests[0].plan.nameAr : p.renewalRequests[0].plan.nameEn}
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

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Data & plan + start/end + renew/pause */}
        <section className="card p-5">
          <SectionTitle title={`${a.dataPlan} · ${a.renewPause}`} ruled action={<CalendarRange className="size-5 text-ink-muted" />} />
          {sub ? (
            <>
              <dl className="divide-y divide-line">
                {kv(a.colPlan, locale === "ar" ? sub.plan.nameAr : sub.plan.nameEn)}
                {kv(t.app.started, sub.startDate ? formatDate(sub.startDate, locale) : null)}
                {kv(t.app.ends, sub.endDate ? formatDate(sub.endDate, locale) : null)}
              </dl>
              <div className="mt-4 flex flex-wrap gap-2">
                {(sub.status === "PENDING" || sub.status === "PREPARING") && (
                  <ActionBtn subId={sub.id} action="activate" icon={Zap} label={a.activate} primary />
                )}
                {sub.status === "PENDING" && <ActionBtn subId={sub.id} action="prepare" icon={ClipboardList} label={t.status.PREPARING} />}
                {(sub.status === "ACTIVE" || sub.status === "EXPIRED") && <ActionBtn subId={sub.id} action="renew" icon={RefreshCw} label={a.renew} primary />}
                {sub.status === "ACTIVE" && <ActionBtn subId={sub.id} action="pause" icon={Pause} label={a.pause} />}
                {sub.status === "PAUSED" && <ActionBtn subId={sub.id} action="resume" icon={Play} label={a.resume} primary />}
              </div>
              <form action={subscriptionAction} className="mt-4 grid grid-cols-[1fr_1fr_auto] items-end gap-2 border-t border-line pt-4">
                <input type="hidden" name="subscriptionId" value={sub.id} />
                <input type="hidden" name="action" value="dates" />
                <label className="text-xs text-ink-muted">
                  {t.app.started}
                  <DateField name="startDate" defaultValue={toInput(sub.startDate)} className="mt-1" buttonClassName="h-10 px-3 text-[14px]" />
                </label>
                <label className="text-xs text-ink-muted">
                  {t.app.ends}
                  <DateField name="endDate" defaultValue={toInput(sub.endDate)} className="mt-1" buttonClassName="h-10 px-3 text-[14px]" />
                </label>
                <SubmitButton size="sm" variant="secondary" className="h-10">
                  {t.common.save}
                </SubmitButton>
              </form>
            </>
          ) : (
            <p className="py-6 text-center text-sm text-ink-muted">{t.common.noData}</p>
          )}
        </section>

        {/* Assign course + diet */}
        <section className="card grid gap-5 p-5">
          <AssignBlock
            kind="course"
            profileId={p.id}
            icon={BookOpen}
            title={a.assignCourse}
            current={p.course ? `${p.course.name} · ${p.course._count.days} ${t.common.days}` : null}
            options={courses}
            placeholder={a.selectCourse}
            assign={a.assign}
            copyLabel={a.copyAsCustom}
          />
          <div className="border-t border-line" />
          <AssignBlock
            kind="diet"
            profileId={p.id}
            icon={Salad}
            title={a.assignDiet}
            current={p.dietPlan ? `${p.dietPlan.name} · ${p.dietPlan._count.meals} ${t.app.meals.LUNCH === "غداء" ? "وجبات" : "meals"}` : null}
            options={diets}
            placeholder={a.selectDiet}
            assign={a.assign}
            copyLabel={a.copyAsCustom}
          />
        </section>

        {/* Login account */}
        <section className="card p-5">
          <SectionTitle title={a.loginAccount} ruled action={<KeyRound className="size-5 text-ink-muted" />} />
          <LoginAccountForm profileId={p.id} username={p.username} fullName={p.fullName} phone={p.phone} />
        </section>

        {/* Workout log */}
        <section className="card p-5">
          <SectionTitle title={a.workoutLog} ruled action={<Dumbbell className="size-5 text-ink-muted" />} />
          {p.workoutLogs.length ? (
            <ul className="-mx-3 divide-y divide-line text-sm">
              {p.workoutLogs.map((l) => (
                <li key={l.id} className="flex items-center justify-between gap-3 px-3 py-2.5">
                  <span className="truncate">{locale === "ar" ? l.courseExercise.exercise.nameAr : l.courseExercise.exercise.nameEn}</span>
                  <span className="shrink-0 tabular-nums text-ink-muted">
                    {l.reps}×{formatNumber(l.weightKg, locale)} {t.common.kg} · {formatDate(l.loggedAt, locale, { year: undefined })}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="py-6 text-center text-sm text-ink-muted">{t.common.noData}</p>
          )}
        </section>
      </div>

      {/* Questionnaire */}
      {i && (
        <section className="card p-5">
          <SectionTitle title={a.intake} />
          <div className="grid gap-x-10 md:grid-cols-2">
            <dl className="divide-y divide-line">
              {kv(s.gender, s.genders[i.gender])}
              {kv(s.age, i.age)}
              {kv(s.weight, `${i.weightKg} ${t.common.kg}`)}
              {kv(s.height, `${i.heightCm} ${t.common.cm}`)}
              {kv(s.activity, s.activities[i.activityLevel])}
              {kv(s.region, i.region)}
              {kv(s.job, i.job)}
              {kv(`${s.breakfast} / ${s.lunch} / ${s.dinner} — ${s.workDays}`, [i.breakfastWork, i.lunchWork, i.dinnerWork].map((x) => x || "—").join(" · "))}
              {kv(`${s.breakfast} / ${s.lunch} / ${s.dinner} — ${s.offDays}`, [i.breakfastOff, i.lunchOff, i.dinnerOff].map((x) => x || "—").join(" · "))}
              {kv(s.experience, s.experiences[i.experience])}
              {kv(s.experienceTypes, i.experienceTypes.join("، "))}
              {kv(s.experienceNotes, i.experienceNotes)}
              {kv(s.trainingPlace, s.places[i.trainingPlace])}
              {kv(s.gymDuration, i.gymDuration ? s.durations[i.gymDuration] : null)}
              {kv(s.trainingDays, i.trainingDays)}
            </dl>
            <dl className="divide-y divide-line">
              {kv(s.targetWeight, `${i.targetWeightKg} ${t.common.kg}`)}
              {kv(s.goal, i.goals.map((g) => s.goals[g]).join("، ") || null)}
              {kv(s.forbiddenFoods, i.forbiddenFoods)}
              {kv(s.favoriteFoods, i.favoriteFoods)}
              {kv(s.coffeeRate, s.coffeeRates[i.coffeeRate])}
              {kv(s.coffeeType, i.coffeeType)}
              {kv(s.meat, i.meatPreferences.map((m) => s.meats[m]).join("، ") || null)}
              {kv(s.supplements, i.canBuySupplements ? s.supplementsYes : s.supplementsNo)}
              {kv(s.injuries, i.injuries)}
              {i.gender === "FEMALE" && kv(s.measurements, [i.armCm, i.waistCm, i.hipCm, i.legCm].map((x) => x ?? "—").join(" / "))}
              {kv(s.supplementsNow, i.supplementsNow)}
              {kv(s.dietHistory, i.dietHistory)}
              {kv(s.lastDiet, i.lastDiet)}
              {kv(s.eatingReason, i.eatingReason)}
            </dl>
          </div>
        </section>
      )}

      {/* Attachments */}
      <section className="card p-5">
        <SectionTitle title={t.app.attachments} />
        {p.attachments.length ? (
          <div className="grid grid-cols-3 gap-2 sm:grid-cols-5 lg:grid-cols-7">
            {p.attachments.map((x) => {
              const url = urls[x.path];
              const pdf = x.path.endsWith(".pdf");
              return (
                <a key={x.id} href={url} target="_blank" rel="noreferrer" className="relative aspect-square overflow-hidden border border-line bg-surface-sunken">
                  {url && !pdf ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={url} alt="" className="size-full object-cover" />
                  ) : (
                    <FileText className="m-auto mt-[35%] size-6 text-ink-muted" />
                  )}
                  <Badge className="absolute bottom-1 start-1 bg-carbon/80 px-1.5 py-0.5 text-chalk">{x.kind.replace("_", " ").toLowerCase()}</Badge>
                </a>
              );
            })}
          </div>
        ) : (
          <p className="py-6 text-center text-[15px] text-ink-muted">{t.common.noData}</p>
        )}
      </section>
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

function ActionBtn({ subId, action, icon: Icon, label, primary }: { subId: string; action: string; icon: typeof Zap; label: string; primary?: boolean }) {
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
}: {
  kind: "course" | "diet";
  profileId: string;
  icon: typeof BookOpen;
  title: string;
  current: string | null;
  options: { id: string; name: string }[];
  placeholder: string;
  assign: string;
  copyLabel: string;
}) {
  return (
    <div>
      <div className="mb-3 flex items-center gap-3">
        <span className={cn("grid size-10 place-items-center rounded-sm border", current ? "border-ink text-ink" : "border-line text-ink-muted")}>
          <Icon className="size-5" />
        </span>
        <div className="min-w-0">
          <p className="font-semibold">{title}</p>
          <p className="truncate text-[13px] text-ink-muted">{current ?? "—"}</p>
        </div>
      </div>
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
        <label className="flex min-h-11 items-center gap-2 text-[13px] text-ink-muted">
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
