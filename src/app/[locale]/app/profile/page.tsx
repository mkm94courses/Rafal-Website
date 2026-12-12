import { Suspense } from "react";
import type { LucideIcon } from "lucide-react";
import {
  Activity,
  Beef,
  BicepsFlexed,
  BriefcaseBusiness,
  Cake,
  CalendarClock,
  Check,
  Coffee,
  Drumstick,
  Dumbbell,
  FileText,
  Fish,
  Flag,
  Flame,
  HeartPulse,
  House,
  KeyRound,
  MapPin,
  Mars,
  Paperclip,
  Ruler,
  Settings2,
  Shrink,
  TrendingDown,
  TrendingUp,
  UserRound,
  Utensils,
  Venus,
  Weight,
} from "lucide-react";
import type { CoffeeRate, Experience, Goal, MeatPreference, TrainingPlace } from "@/generated/prisma/client";
import { getI18n } from "@/i18n/server";
import { formatDate, formatNumber, localName } from "@/i18n/config";
import { db } from "@/lib/db";
import { getTrainee, subscriptionProgress } from "@/lib/data/trainee";
import { signedUrls } from "@/lib/storage";
import { ChangePasswordForm, LogoutButton } from "@/components/app/account-forms";
import { LangSwitch } from "@/components/ui/lang-switch";
import { WebsiteLink } from "@/components/ui/website-link";
import { ProgressRing, Skeleton } from "@/components/ui/misc";
import { CountUp } from "@/components/motion/count-up";
import { memberId } from "@/lib/member-id";
import { SubscriptionGate } from "@/components/app/subscription-gate";
import { AvatarEditor } from "@/components/app/avatar-editor";
import { avatarSrc } from "@/lib/avatar";
import { cn } from "@/lib/cn";

const GOAL_ICON: Record<Goal, LucideIcon> = { FAT_LOSS: Flame, BULK: BicepsFlexed, FITNESS: Activity, HEALTH: HeartPulse };
const MEAT_ICON: Record<MeatPreference, LucideIcon> = { CHICKEN: Drumstick, BEEF: Beef, FISH: Fish, MIXED: Utensils };
const EXPERIENCE: Experience[] = ["BEGINNER", "ONE_YEAR", "TWO_YEARS", "MORE"];
const PLACES: { key: TrainingPlace; icon: LucideIcon }[] = [
  { key: "GYM", icon: Dumbbell },
  { key: "HOME", icon: House },
];
const MEATS: MeatPreference[] = ["CHICKEN", "BEEF", "FISH", "MIXED"];
const CUPS: Record<CoffeeRate, number> = { ZERO: 0, ONE: 1, TWO: 2, MORE: 3 };

export default function ProfilePage() {
  return (
    <Suspense fallback={<ProfileSkeleton />}>
      <Profile />
    </Suspense>
  );
}

async function Profile() {
  const { locale, t } = await getI18n();
  const s = t.subscribe;
  const a = t.app;
  const me = await getTrainee(locale);
  if (me?.blocked) return <SubscriptionGate me={me} />;
  const [intake, attachments, lastWeight] = me
    ? await Promise.all([
        db.intake.findUnique({ where: { profileId: me.profile.id } }),
        db.attachment.findMany({ where: { profileId: me.profile.id }, orderBy: { createdAt: "asc" } }),
        db.weightEntry.findFirst({ where: { profileId: me.profile.id }, orderBy: [{ date: "desc" }, { id: "desc" }] }),
      ])
    : [null, [], null];
  const urls = await signedUrls(attachments.map((x) => x.path)).catch(() => ({}) as Record<string, string>);
  const name = me ? localName(me.profile.fullName, me.profile.fullNameEn, locale) : a.trainee;
  const photo = await avatarSrc(me?.profile.avatarUrl);
  const sub = me?.sub;
  const prog = subscriptionProgress(sub?.startDate, sub?.endDate);
  const statusTone = me?.expired ? "danger" : sub?.status === "ACTIVE" ? "success" : "muted";
  const statusLabel = sub ? (me?.expired ? t.status.EXPIRED : t.status[sub.status]) : null;
  const planName = sub ? (locale === "ar" ? sub.plan.nameAr : sub.plan.nameEn) : null;
  const num = (n: number) => formatNumber(Math.round(n * 10) / 10, "en");

  return (
    <div className="fx-enter grid gap-5 pt-4 lg:gap-6 lg:pt-10">
      {/* Identity — minimal: photo, name, one quiet line */}
      <section className="card px-5 py-6 md:px-8 md:py-8">
        <AvatarEditor src={photo} name={name} size="xl" menu className="min-w-0">
          <h1 className="truncate text-[28px] leading-tight font-bold sm:text-[36px]">{name}</h1>
          <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[15px] text-ink-muted">
            <span className="metric text-ink" dir="ltr" title={t.admin.memberId}>
              {me ? memberId(me.profile.memberCode) : "—"}
            </span>
            {planName && (
              <>
                <Dot />
                <span>{planName}</span>
              </>
            )}
            {statusLabel && (
              <>
                <Dot />
                <span className={cn("inline-flex items-center gap-1.5", statusTone === "success" && "text-success", statusTone === "danger" && "text-danger")}>
                  <span className="size-1.5 rounded-full bg-current" />
                  {statusLabel}
                </span>
              </>
            )}
          </div>
        </AvatarEditor>
      </section>

      {/* Weight journey + subscription */}
      <div className="grid gap-5 lg:grid-cols-[1.7fr_1fr] lg:gap-6">
        <Panel icon={Weight} title={a.journey} action={intake?.goals.length ? <Goals goals={intake.goals} labels={s.goals} /> : null}>
          {intake ? (
            <Journey
              start={intake.weightKg}
              now={lastWeight?.weightKg ?? intake.weightKg}
              target={intake.targetWeightKg}
              kg={t.common.kg}
              a={a}
              num={num}
            />
          ) : (
            <Empty icon={Weight} text={t.common.noData} />
          )}
        </Panel>

        <Panel icon={CalendarClock} title={a.subscription}>
          <div className="flex items-center gap-5">
            <ProgressRing value={prog.total ? 1 - prog.ratio : 0} size={116} stroke={8} animate>
              <div>
                <p className={cn("metric text-[34px] leading-none font-semibold", me?.expired && "text-danger")}>{prog.total ? <CountUp value={num(prog.left)} duration={1500} /> : "—"}</p>
                <p className="mt-1 text-[12px] text-ink-muted">{a.daysLeftShort}</p>
              </div>
            </ProgressRing>
            <dl className="grid min-w-0 flex-1 gap-3 text-[15px]">
              <div>
                <dt className="text-[13px] text-ink-muted">{a.started}</dt>
                <dd className="font-semibold">{sub?.startDate ? formatDate(sub.startDate, locale) : "—"}</dd>
              </div>
              <div>
                <dt className="text-[13px] text-ink-muted">{a.ends}</dt>
                <dd className="font-semibold">{sub?.endDate ? formatDate(sub.endDate, locale) : "—"}</dd>
              </div>
            </dl>
          </div>
        </Panel>
      </div>

      {/* Body card + training profile */}
      <div className="grid gap-5 lg:grid-cols-2 lg:gap-6">
        <Panel icon={UserRound} title={a.bodyCard}>
          {intake ? (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              <Spec i={0} icon={intake.gender === "FEMALE" ? Venus : Mars} label={s.gender} value={s.genders[intake.gender]} />
              <Spec i={1} icon={Cake} label={s.age} value={num(intake.age)} unit={a.years} metric />
              <Spec i={2} icon={Ruler} label={s.height} value={num(intake.heightCm)} unit={t.common.cm} metric />
              <Spec i={3} icon={MapPin} label={s.region} value={intake.region} />
              <Spec i={4} icon={BriefcaseBusiness} label={s.job} value={intake.job} />
              {intake.gender === "FEMALE" && (
                <Spec i={5} icon={Shrink} label={s.waist} value={intake.waistCm ? num(intake.waistCm) : "—"} unit={intake.waistCm ? t.common.cm : undefined} metric />
              )}
            </div>
          ) : (
            <Empty icon={UserRound} text={t.common.noData} />
          )}
        </Panel>

        <Panel icon={Dumbbell} title={a.trainingProfile}>
          {intake ? (
            <div className="grid gap-6">
              {/* experience — a four-step level */}
              <Block label={s.experience}>
                <div className="grid grid-cols-4 gap-1.5">
                  {EXPERIENCE.map((lvl, i) => {
                    const on = i <= EXPERIENCE.indexOf(intake.experience);
                    const current = lvl === intake.experience;
                    return (
                      <div key={lvl}>
                        <div className="h-2 overflow-hidden rounded-full bg-line">
                          {on && <div className="fx-grow-x h-full rounded-full bg-volt" style={{ "--d": `${450 + i * 220}ms` } as React.CSSProperties} />}
                        </div>
                        <p className={cn("mt-2 text-center text-[13px]", current ? "font-bold text-ink" : "text-ink-muted")}>{s.experiences[lvl]}</p>
                      </div>
                    );
                  })}
                </div>
              </Block>

              {/* days a week — seven blocks */}
              <Block
                label={a.trainDaysShort}
                value={
                  <span className="metric text-[20px] font-semibold" dir="ltr">
                    <CountUp value={num(intake.trainingDays)} />
                    <span className="text-[14px] text-ink-muted"> / 7</span>
                  </span>
                }
              >
                <div className="grid grid-cols-7 gap-1.5">
                  {Array.from({ length: 7 }, (_, i) => (
                    <div
                      key={i}
                      className={cn("h-9 rounded-sm", i < intake.trainingDays ? "fx-rise-y bg-volt" : "fx-pop border border-dashed border-line-strong")}
                      style={{ "--d": `${500 + i * 90}ms` } as React.CSSProperties}
                    />
                  ))}
                </div>
              </Block>

              {/* where — picked option lit */}
              <Block label={s.trainingPlace}>
                <div className="grid grid-cols-2 gap-2">
                  {PLACES.map(({ key, icon: Icon }, i) => (
                    <Choice key={key} icon={Icon} label={s.places[key]} on={intake.trainingPlace === key} delay={650 + i * 100} />
                  ))}
                </div>
              </Block>

              {intake.experienceTypes.length > 0 && (
                <Block label={s.experienceTypes}>
                  <div className="flex flex-wrap gap-1.5">
                    {intake.experienceTypes.map((x) => (
                      <span key={x} className="rounded-sm bg-surface px-2.5 py-1 text-[14px] font-medium">
                        {x}
                      </span>
                    ))}
                  </div>
                </Block>
              )}
            </div>
          ) : (
            <Empty icon={Dumbbell} text={t.common.noData} />
          )}
        </Panel>
      </div>

      {/* Nutrition + attachments */}
      <div className="grid gap-5 lg:grid-cols-2 lg:gap-6">
        <Panel icon={Utensils} title={a.nutrition}>
          {intake ? (
            <div className="grid gap-6">
              <Block label={s.meat}>
                <div className="grid grid-cols-4 gap-2">
                  {MEATS.map((m, i) => (
                    <Choice key={m} icon={MEAT_ICON[m]} label={s.meats[m]} on={intake.meatPreferences.includes(m)} stacked delay={450 + i * 90} />
                  ))}
                </div>
              </Block>
              <Block label={s.coffeeRate} value={<span className="text-[16px] font-semibold">{s.coffeeRates[intake.coffeeRate]}</span>}>
                <div className="flex items-center gap-2">
                  {Array.from({ length: 3 }, (_, i) => {
                    const on = i < CUPS[intake.coffeeRate];
                    return (
                      <span
                        key={i}
                        className={cn("fx-pop grid size-12 place-items-center rounded-md", on ? "bg-volt-soft text-accent" : "border border-dashed border-line-strong text-ink-muted/50")}
                        style={{ "--d": `${750 + i * 110}ms` } as React.CSSProperties}
                      >
                        <Coffee className="size-5" />
                      </span>
                    );
                  })}
                  {intake.coffeeRate === "MORE" && <span className="metric text-[18px] font-semibold text-accent">+</span>}
                </div>
              </Block>
            </div>
          ) : (
            <Empty icon={Utensils} text={t.common.noData} />
          )}
        </Panel>

        <Panel
          icon={Paperclip}
          title={a.attachments}
          action={attachments.length ? <span className="metric rounded-sm bg-surface px-2.5 py-1 text-[14px] text-ink-muted">{attachments.length}</span> : null}
        >
          {attachments.length === 0 ? (
            <Empty icon={Paperclip} text={t.common.noData} />
          ) : (
            <div className="grid grid-cols-3 gap-3">
              {attachments.map((x) => {
                const url = urls[x.path];
                const isPdf = x.path.endsWith(".pdf");
                return (
                  <a
                    key={x.id}
                    href={url}
                    target="_blank"
                    rel="noreferrer"
                    className="group flex flex-col overflow-hidden rounded-md border border-line bg-surface-sunken transition-colors hover:border-volt"
                  >
                    <span className="relative grid aspect-square place-items-center overflow-hidden">
                      {url && !isPdf ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={url} alt="" className="size-full object-cover transition duration-300 group-hover:scale-105" />
                      ) : (
                        <FileText className="size-8 text-ink-muted" />
                      )}
                    </span>
                    <span className="truncate border-t border-line px-2 py-1.5 text-center text-[13px] text-ink-muted group-hover:text-ink">
                      {x.kind === "RECEIPT" ? a.receipt : x.kind === "PROGRESS_PHOTO" ? a.progressPhotos : s.bodyPhotos}
                    </span>
                  </a>
                );
              })}
            </div>
          )}
        </Panel>
      </div>

      {/* Account — password, general links, sign out */}
      <Panel icon={Settings2} title={a.account}>
        <div className="grid gap-6 lg:grid-cols-[1.3fr_1fr] lg:gap-8">
          <div className="rounded-md bg-surface p-4 md:p-5">
            <p className="mb-3 flex items-center gap-2 text-[16px] font-semibold">
              <KeyRound className="size-4 text-accent" />
              {a.security}
            </p>
            <ChangePasswordForm />
          </div>
          <div className="flex flex-col">
            <p className="mb-1 text-[14px] text-ink-muted">{a.accountLinks}</p>
            <div className="divide-y divide-line border-y border-line">
              <LangSwitch className="w-full justify-start gap-3 px-0 text-[17px] text-ink hover:text-accent" />
              <WebsiteLink />
            </div>
            <LogoutButton className="mt-5 lg:mt-auto lg:pt-5" />
          </div>
        </div>
      </Panel>
    </div>
  );
}

/* ——— weight journey: start → now → target on one track ——— */

function Journey({
  start,
  now,
  target,
  kg,
  a,
  num,
}: {
  start: number;
  now: number;
  target: number;
  kg: string;
  a: { startW: string; nowW: string; targetShort: string; toGoal: string; goalReached: string; changed: string; pctWay: string };
  num: (n: number) => string;
}) {
  const span = start - target;
  const p = span === 0 ? 1 : Math.max(0, Math.min(1, (start - now) / span));
  const left = Math.abs(now - target);
  const moved = now - start;
  const Trend = moved <= 0 ? TrendingDown : TrendingUp;

  return (
    <div className="pt-1">
      <div className="grid grid-cols-3 items-end gap-2">
        <Point label={a.startW} value={num(start)} unit={kg} />
        <Point label={a.nowW} value={num(now)} unit={kg} align="center" strong />
        <Point label={a.targetShort} value={num(target)} unit={kg} align="end" />
      </div>

      <div className="relative mt-6 h-2.5 rounded-full bg-line">
        <div className="absolute inset-y-0 start-0 rounded-full" style={{ width: `${p * 100}%` }}>
          <div className="fx-grow-x size-full rounded-full bg-volt" />
        </div>
        <span className="absolute top-1/2 start-0 size-3.5 -translate-y-1/2 rounded-full border-2 border-surface-raised bg-volt" />
        <span className="fx-pop absolute top-1/2 end-0 grid size-7 -translate-y-1/2 place-items-center rounded-full border border-line-strong bg-surface-raised text-ink-muted">
          <Flag className="size-3.5" />
        </span>
        <span
          className="fx-marker absolute top-1/2 size-6 -translate-y-1/2 rounded-full border-4 border-volt bg-surface-raised shadow-[0_0_0_4px_color-mix(in_oklab,var(--volt)_22%,transparent)]"
          style={{ insetInlineStart: `calc(${p * 100}% - 12px)` }}
        />
      </div>

      <p className="metric mt-3 text-end text-[13px] text-ink-muted">{a.pctWay.replace("{n}", num(Math.round(p * 100)))}</p>

      <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-line pt-4">
        <span className="rounded-sm bg-volt-soft px-3 py-1.5 text-[14px] font-semibold text-accent">
          {left < 0.05 ? a.goalReached : a.toGoal.replace("{n}", num(left))}
        </span>
        {Math.abs(moved) >= 0.05 && (
          <span className="inline-flex items-center gap-1.5 rounded-sm bg-surface px-3 py-1.5 text-[14px] text-ink-muted">
            <Trend className="size-4" />
            {a.changed.replace("{n}", num(Math.abs(moved)))}
          </span>
        )}
      </div>
    </div>
  );
}

function Point({ label, value, unit, align = "start", strong }: { label: string; value: string; unit: string; align?: "start" | "center" | "end"; strong?: boolean }) {
  return (
    <div className={cn(align === "center" && "text-center", align === "end" && "text-end")}>
      <p className={cn("text-[13px]", strong ? "font-semibold text-accent" : "text-ink-muted")}>{label}</p>
      <p className={cn("metric mt-1 leading-none font-semibold", strong ? "text-[40px]" : "text-[24px] text-ink/85")}>
        <CountUp value={value} duration={strong ? 1400 : 1100} />
        <span className="ms-1 font-sans text-[13px] font-normal text-ink-muted">{unit}</span>
      </p>
    </div>
  );
}

function Goals({ goals, labels }: { goals: Goal[]; labels: Record<Goal, string> }) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {goals.map((g) => {
        const Icon = GOAL_ICON[g];
        return (
          <span key={g} className="inline-flex items-center gap-1.5 rounded-sm bg-volt-soft px-2.5 py-1 text-[13px] font-semibold text-accent">
            <Icon className="size-3.5" />
            {labels[g]}
          </span>
        );
      })}
    </div>
  );
}

/* ——— shared pieces ——— */

function Panel({ icon: Icon, title, action, children }: { icon: LucideIcon; title: string; action?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section className="card p-5 md:p-6">
      <div className="mb-5 flex flex-wrap items-center gap-3 border-b border-line pb-4">
        <span className="grid size-10 shrink-0 place-items-center rounded-md bg-surface text-accent">
          <Icon className="size-5" />
        </span>
        <h2 className="min-w-0 flex-1 text-[19px] leading-tight font-bold">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}

function Block({ label, value, children }: { label: string; value?: React.ReactNode; children: React.ReactNode }) {
  return (
    <div>
      <div className="mb-2.5 flex items-baseline justify-between gap-3">
        <p className="text-[14px] text-ink-muted">{label}</p>
        {value}
      </div>
      {children}
    </div>
  );
}

function Spec({ i, icon: Icon, label, value, unit, metric }: { i: number; icon: LucideIcon; label: string; value: string; unit?: string; metric?: boolean }) {
  return (
    <div className="fx-pop flex min-w-0 flex-col gap-3 rounded-md bg-surface p-3.5" style={{ "--d": `${400 + i * 80}ms` } as React.CSSProperties}>
      <div className="flex items-center gap-2 text-ink-muted">
        <Icon className="size-4 shrink-0 text-accent" />
        <span className="truncate text-[13px]">{label}</span>
      </div>
      <p className={cn("truncate leading-none font-semibold", metric ? "metric text-[24px]" : "text-[18px]")}>
        {metric ? <CountUp value={value} /> : value}
        {unit && <span className="ms-1 font-sans text-[13px] font-normal text-ink-muted">{unit}</span>}
      </p>
    </div>
  );
}

function Choice({ icon: Icon, label, on, stacked, delay }: { icon: LucideIcon; label: string; on: boolean; stacked?: boolean; delay?: number }) {
  return (
    <div
      style={delay != null ? ({ "--d": `${delay}ms` } as React.CSSProperties) : undefined}
      className={cn(
        "fx-pop relative flex items-center gap-2.5 rounded-md border px-3 py-3 text-[14px]",
        stacked && "flex-col justify-center gap-2 px-1.5 text-center",
        on ? "border-volt/70 bg-volt-soft/50 font-semibold text-ink" : "border-line text-ink-muted/60",
      )}
    >
      <Icon className={cn("size-5 shrink-0", on && "text-accent")} />
      <span className="min-w-0 truncate">{label}</span>
      {on && (
        <span className="absolute -end-1.5 -top-1.5 grid size-4.5 place-items-center rounded-full bg-volt text-on-volt">
          <Check className="size-3" strokeWidth={3} />
        </span>
      )}
    </div>
  );
}

function Empty({ icon: Icon, text }: { icon: LucideIcon; text: string }) {
  return (
    <div className="flex flex-col items-center justify-center gap-2 rounded-md border border-dashed border-line-strong/60 px-6 py-10 text-center">
      <Icon className="size-7 text-ink-muted" />
      <p className="text-[15px] text-ink-muted">{text}</p>
    </div>
  );
}

function Dot() {
  return <span aria-hidden className="size-1 rounded-full bg-line-strong" />;
}

function ProfileSkeleton() {
  return (
    <div className="grid gap-5 pt-4 lg:gap-6 lg:pt-10">
      <Skeleton className="h-44" />
      <div className="grid gap-5 lg:grid-cols-[1.7fr_1fr]">
        <Skeleton className="h-60" />
        <Skeleton className="h-60" />
      </div>
      <div className="grid gap-5 lg:grid-cols-2">
        <Skeleton className="h-72" />
        <Skeleton className="h-72" />
      </div>
    </div>
  );
}
