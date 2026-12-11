import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowDownUp,
  AtSign,
  CalendarDays,
  ChartSpline,
  ChevronDown,
  Clapperboard,
  Dumbbell,
  ExternalLink,
  Eye,
  Footprints,
  Gauge,
  Hash,
  Images,
  KeyRound,
  Layers,
  LayoutGrid,
  ListChecks,
  Loader,
  Mail,
  MessageSquareQuote,
  MousePointer2,
  MoveHorizontal,
  PenLine,
  Phone,
  Play,
  ScanEye,
  ShieldAlert,
  Smartphone,
  Sparkles,
  Tag,
  Target,
  UserCog,
  UserRound,
  Utensils,
  type LucideIcon,
} from "lucide-react";
import { getI18n } from "@/i18n/server";
import { fmt, formatIQD, formatNumber } from "@/i18n/config";
import type { Dict } from "@/i18n/dictionaries/ar";
import { db } from "@/lib/db";
import { staffGate } from "@/lib/data/admin";
import { isSeason, SEASONS, SEASON_KEY } from "@/lib/seasons";
import { APP_PARTS, EFFECTS, fxKey, fxOn, isShown, LANDING_PARTS, visKey, type AppPart, type Effect, type LandingPart } from "@/lib/site-config";
import { EDITOR_FIELDS, EDITOR_VIS_KEYS, splitRows } from "@/lib/site-editor";
import { SeasonSwitches } from "@/components/admin/season-switches";
import { FlagRow, PlanSwitch } from "@/components/admin/setting-switch";
import { SettingsNav } from "@/components/admin/settings-nav";
import { addSupervisor, deleteTestimonial, savePlan, saveTestimonial } from "@/app/actions/admin";
import { saveContactInfo } from "@/app/actions/site";
import { ConfirmSubmit } from "@/components/admin/confirm-submit";
import { ChangePasswordForm } from "@/components/app/account-forms";
import { AddPanel, F, Meta } from "@/components/admin/ui";
import { SubmitButton } from "@/components/ui/submit-button";
import { buttonClass } from "@/components/ui/button";
import { Badge, PageHeader, Skeleton } from "@/components/ui/misc";
import type { Plan } from "@/generated/prisma/client";
import { Select } from "@/components/ui/select";
import { cn } from "@/lib/cn";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t.admin.nav.settings };
}

export default async function SettingsPage() {
  const { t } = await getI18n();
  return (
    <div>
      <PageHeader title={t.admin.nav.settings} sub={t.admin.settingsSub} />
      <Suspense fallback={<Skeleton className="h-96" />}>
        <Settings />
      </Suspense>
    </div>
  );
}

const LANDING_ICONS: Record<LandingPart, LucideIcon> = {
  pillars: ListChecks,
  marquee: MoveHorizontal,
  coach: UserRound,
  stats: Hash,
  services: LayoutGrid,
  gallery: Images,
  results: MessageSquareQuote,
  plans: Tag,
  steps: Footprints,
  offers: Sparkles,
  contact: Phone,
  floatingCta: Smartphone,
};
const APP_ICONS: Record<AppPart, LucideIcon> = {
  train: Dumbbell,
  diet: Utensils,
  progress: ChartSpline,
  challenges: Target,
  today: Play,
  tiles: LayoutGrid,
  calendar: CalendarDays,
};
const FX_ICONS: Record<Effect, LucideIcon> = {
  loader: Loader,
  hero: Clapperboard,
  reveal: ScanEye,
  parallax: Layers,
  marquee: MoveHorizontal,
  countup: Gauge,
  smooth: ArrowDownUp,
  hover: MousePointer2,
};
const CONTACT_FIELDS = [
  { key: "whatsapp", icon: Phone, type: "tel" },
  { key: "phone", icon: Phone, type: "tel" },
  { key: "email", icon: Mail, type: "email" },
  { key: "instagram", icon: AtSign, type: "text" },
  { key: "stat_years", icon: Hash, type: "text" },
  { key: "stat_clients", icon: Hash, type: "text" },
  { key: "stat_mode", icon: Hash, type: "text" },
] as const;

async function Settings() {
  const { locale, t } = await getI18n();
  const { staff, live } = await staffGate(locale);
  const a = t.admin;
  const S = a.site;
  const isAdmin = staff?.role === "ADMIN";
  // Prices, plans, site content, switches and success stories are the admin's (shown in preview for design review).
  // Supervisors only get their own password here.
  const canManage = !live || isAdmin;
  const [plans, rows, supervisors, stories, events] =
    live && isAdmin
      ? await Promise.all([
          db.plan.findMany({ orderBy: [{ sortOrder: "asc" }, { price: "asc" }] }),
          db.siteContent.findMany(),
          db.profile.findMany({ where: { role: { in: ["ADMIN", "SUPERVISOR"] } }, orderBy: { createdAt: "asc" } }),
          db.testimonial.findMany({ orderBy: [{ sortOrder: "asc" }, { createdAt: "desc" }] }),
          db.securityEvent.findMany({ orderBy: { createdAt: "desc" }, take: 30 }),
        ])
      : [[], [], [], [], []];
  const { published: content, drafts } = splitRows(rows);
  const pending = Object.keys(drafts).filter((k) => EDITOR_FIELDS[k] || EDITOR_VIS_KEYS.has(k)).length;
  const seasonValue = content[SEASON_KEY]?.en;
  const activeSeason = isSeason(seasonValue) ? seasonValue : null;
  const regular = plans.filter((p) => !p.isOffer);
  const offers = plans.filter((p) => p.isOffer);
  const landingShown = LANDING_PARTS.filter((p) => isShown(content, `landing.${p}`)).length;
  const appShown = APP_PARTS.filter((p) => isShown(content, `app.${p}`)).length;
  const fxShown = EFFECTS.filter((e) => fxOn(content, e)).length;
  const count = (n: number, total: number) => fmt(S.shownCount, { n: formatNumber(n, locale), total: formatNumber(total, locale) });

  const nav = [
    ...(canManage
      ? [
          { id: "editor", label: S.nav.editor, icon: <PenLine />, badge: pending ? formatNumber(pending, locale) : undefined },
          { id: "visibility", label: S.nav.visibility, icon: <Eye /> },
          { id: "effects", label: S.nav.effects, icon: <Sparkles /> },
          { id: "plans", label: S.nav.plans, icon: <Tag /> },
          { id: "contact", label: S.nav.contact, icon: <Phone /> },
          { id: "stories", label: S.nav.stories, icon: <MessageSquareQuote /> },
        ]
      : []),
    ...(isAdmin
      ? [
          { id: "team", label: S.nav.team, icon: <UserCog /> },
          { id: "security", label: S.nav.security, icon: <ShieldAlert /> },
        ]
      : []),
    { id: "password", label: S.nav.password, icon: <KeyRound /> },
  ];

  return (
    <div className="grid gap-6 lg:grid-cols-[232px_minmax(0,1fr)] lg:gap-12">
      <SettingsNav items={nav} label={S.navLabel} />

      <div className="grid min-w-0 gap-14">
        {!canManage && <p className="card p-5 text-[15px] text-ink-muted">{a.adminOnlySettings}</p>}

        {canManage && (
          <>
            {/* ── Live editor: the main way to change the public site ── */}
            <section id="editor" className="scroll-mt-24">
              <div className="card relative overflow-hidden">
                <div className="grid-lines absolute inset-0" aria-hidden />
                <div className="relative grid gap-8 p-6 md:p-8 xl:grid-cols-[minmax(0,1fr)_auto] xl:items-end">
                  <div>
                    <p className="mono-label flex items-center gap-2 text-ink-muted">
                      <PenLine className="size-4 text-accent" />
                      {S.nav.editor}
                    </p>
                    <h2 className="mt-3 text-[28px] font-bold leading-tight md:text-[34px]">{S.editorTitle}</h2>
                    <p className="mt-3 max-w-2xl text-[16px] leading-relaxed text-ink-muted">{S.editorSub}</p>
                    <p
                      className={cn(
                        "mt-5 inline-flex min-h-9 items-center gap-2.5 rounded-sm border px-3 text-[15px] font-medium",
                        pending ? "border-warn/35 bg-warn-soft/45 text-warn" : "border-success/30 bg-success-soft/40 text-success",
                      )}
                    >
                      <span className={cn("size-2 rounded-full", pending ? "animate-pulse-soft bg-warn" : "bg-success")} aria-hidden />
                      {pending ? fmt(S.pending, { n: formatNumber(pending, locale) }) : S.allLive}
                    </p>
                  </div>
                  <div className="flex flex-col gap-3 sm:flex-row xl:flex-col">
                    <Link href={`/${locale}/editor`} className={buttonClass("primary", "lg")}>
                      <PenLine className="size-5" />
                      {S.openEditor}
                    </Link>
                    <a href={`/${locale}`} target="_blank" rel="noreferrer" className={buttonClass("secondary", "lg")}>
                      <ExternalLink className="rtl-flip size-5" />
                      {S.viewSite}
                    </a>
                  </div>
                </div>
                <ol className="relative grid divide-y divide-line border-t border-line bg-surface/40 sm:grid-cols-3 sm:divide-x sm:divide-y-0 rtl:sm:divide-x-reverse">
                  {S.steps.map((s, i) => (
                    <li key={i} className="flex gap-4 px-6 py-5 md:px-8">
                      <span className="font-mono text-[13px] text-accent" dir="ltr">
                        {String(i + 1).padStart(2, "0")}
                      </span>
                      <div>
                        <p className="text-[16px] font-semibold">{s.t}</p>
                        <p className="mt-0.5 text-[14px] text-ink-muted">{s.d}</p>
                      </div>
                    </li>
                  ))}
                </ol>
              </div>
            </section>

            {/* ── Show & hide ── */}
            <Group id="visibility" icon={Eye} title={S.visibilityTitle} sub={S.visibilitySub}>
              <div className="grid gap-5 xl:grid-cols-2 xl:items-start">
                <Panel title={S.landingGroup} meta={count(landingShown, LANDING_PARTS.length)}>
                  <ul className="divide-y divide-line">
                    {LANDING_PARTS.map((p) => {
                      const Icon = LANDING_ICONS[p];
                      return (
                        <FlagRow
                          key={p}
                          flagKey={visKey(`landing.${p}`)}
                          on={isShown(content, `landing.${p}`)}
                          icon={<Icon />}
                          title={S.vis.landing[p].t}
                          sub={S.vis.landing[p].d}
                          onText={S.shown}
                          offText={S.hidden}
                        />
                      );
                    })}
                  </ul>
                </Panel>
                <Panel title={S.appGroup} meta={count(appShown, APP_PARTS.length)}>
                  <ul className="divide-y divide-line">
                    {APP_PARTS.map((p) => {
                      const Icon = APP_ICONS[p];
                      return (
                        <FlagRow
                          key={p}
                          flagKey={visKey(`app.${p}`)}
                          on={isShown(content, `app.${p}`)}
                          icon={<Icon />}
                          title={S.vis.app[p].t}
                          sub={S.vis.app[p].d}
                          onText={S.shown}
                          offText={S.hidden}
                        />
                      );
                    })}
                  </ul>
                </Panel>
              </div>
            </Group>

            {/* ── Effects & seasons ── */}
            <Group id="effects" icon={Sparkles} title={S.effectsTitle} sub={S.effectsSub}>
              <div className="grid gap-5 xl:grid-cols-2 xl:items-start">
                <Panel title={S.motionGroup} meta={count(fxShown, EFFECTS.length)}>
                  <ul className="divide-y divide-line">
                    {EFFECTS.map((e) => {
                      const Icon = FX_ICONS[e];
                      return (
                        <FlagRow key={e} flagKey={fxKey(e)} on={fxOn(content, e)} icon={<Icon />} title={S.fx[e].t} sub={S.fx[e].d} onText={S.on} offText={S.off} />
                      );
                    })}
                  </ul>
                </Panel>
                <Panel title={S.seasonsGroup} sub={a.seasons.sub}>
                  <SeasonSwitches items={SEASONS.map((id) => ({ id, ...a.seasons.items[id] }))} active={activeSeason} onText={S.on} offText={S.off} />
                </Panel>
              </div>
            </Group>

            {/* ── Plans & offers ── */}
            <Group id="plans" icon={Tag} title={S.plansTitle} sub={S.plansSub}>
              <div className="grid gap-5">
                <Panel title={S.regularPlans} meta={formatNumber(regular.length, locale)}>
                  <ul className="divide-y divide-line">
                    {regular.map((p) => (
                      <PlanRow key={p.id} plan={p} t={t} locale={locale} />
                    ))}
                  </ul>
                </Panel>
                <Panel title={S.offersGroup} meta={formatNumber(offers.length, locale)}>
                  <ul className="divide-y divide-line">
                    <FlagRow
                      flagKey={visKey("landing.offers")}
                      on={isShown(content, "landing.offers")}
                      icon={<Sparkles />}
                      title={S.offersSection}
                      sub={S.vis.landing.offers.d}
                      onText={S.shown}
                      offText={S.hidden}
                    />
                    {offers.map((p) => (
                      <PlanRow key={p.id} plan={p} t={t} locale={locale} />
                    ))}
                    {offers.length === 0 && <li className="px-5 py-4 text-[15px] text-ink-muted">{S.noOffers}</li>}
                  </ul>
                </Panel>
                <AddPanel label={a.addPlan} open={plans.length === 0}>
                  <PlanForm t={t} />
                </AddPanel>
              </div>
            </Group>

            {/* ── Contact & numbers ── */}
            <Group id="contact" icon={Phone} title={S.contactTitle} sub={S.contactSub}>
              <form action={saveContactInfo} className="card grid gap-5 p-5 md:p-6">
                <div className="grid gap-4 sm:grid-cols-2">
                  {CONTACT_FIELDS.slice(0, 4).map(({ key, icon: Icon, type }) => (
                    <F key={key} label={a.contentKeys[key]}>
                      <span className="relative block">
                        <Icon className="pointer-events-none absolute start-4 top-1/2 size-[18px] -translate-y-1/2 text-ink-muted" aria-hidden />
                        <input name={key} type={type} defaultValue={content[key]?.en ?? ""} dir="ltr" className="input ps-11 text-start font-mono" />
                      </span>
                    </F>
                  ))}
                </div>
                <div className="grid gap-4 border-t border-line pt-5 sm:grid-cols-3">
                  {CONTACT_FIELDS.slice(4).map(({ key }) => (
                    <F key={key} label={a.contentKeys[key]}>
                      <input name={key} defaultValue={content[key]?.en ?? ""} dir="ltr" className="input text-start font-mono" />
                    </F>
                  ))}
                </div>
                <SubmitButton variant="secondary" className="justify-self-start">
                  {S.saveContact}
                </SubmitButton>
              </form>
            </Group>

            {/* ── Success stories ── */}
            <Group id="stories" icon={MessageSquareQuote} title={a.stories} sub={a.storiesSub}>
              <div className="grid gap-3">
                {stories.length ? (
                  <ul className="card divide-y divide-line">
                    {stories.map((r) => (
                      <li key={r.id} className="flex items-start gap-4 px-5 py-4">
                        <span className="grid size-10 shrink-0 place-items-center rounded-full border border-line-strong text-[15px] font-bold">{r.name.trim().charAt(0)}</span>
                        <div className="min-w-0 flex-1">
                          <p className="text-[16px] font-semibold">{r.name}</p>
                          <p className="mt-1 line-clamp-2 text-[15px] text-ink-muted">{locale === "ar" ? r.textAr : r.textEn}</p>
                          {r.beforeKg != null && r.afterKg != null && (
                            <Meta className="mt-1.5 block">
                              <span dir="ltr">
                                {r.beforeKg} → {r.afterKg} {t.common.kg}
                                {r.weeks ? ` · ${r.weeks}w` : ""}
                              </span>
                            </Meta>
                          )}
                        </div>
                        <form action={deleteTestimonial}>
                          <input type="hidden" name="id" value={r.id} />
                          <ConfirmSubmit iconOnly message={a.confirmDelete} label={t.common.delete} />
                        </form>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="card px-5 py-4 text-[15px] text-ink-muted">{a.noStories}</p>
                )}
                <AddPanel label={a.addStory}>
                  <form action={saveTestimonial} className="grid gap-4">
                    <F label={a.storyName}>
                      <input name="name" required className="input" />
                    </F>
                    <div className="grid gap-4 sm:grid-cols-2">
                      <F label={a.storyTextAr}>
                        <textarea name="textAr" required rows={3} className="input" />
                      </F>
                      <F label={a.storyTextEn}>
                        <textarea name="textEn" rows={3} dir="ltr" className="input" />
                      </F>
                    </div>
                    <div className="grid grid-cols-3 gap-4">
                      <F label={a.beforeKg}>
                        <input name="beforeKg" type="number" step="0.1" min={0} dir="ltr" className="input font-mono" />
                      </F>
                      <F label={a.afterKg}>
                        <input name="afterKg" type="number" step="0.1" min={0} dir="ltr" className="input font-mono" />
                      </F>
                      <F label={a.weeks}>
                        <input name="weeks" type="number" min={1} dir="ltr" className="input font-mono" />
                      </F>
                    </div>
                    <SubmitButton variant="secondary" className="justify-self-start">
                      {a.addStory}
                    </SubmitButton>
                  </form>
                </AddPanel>
              </div>
            </Group>
          </>
        )}

        {/* ── Supervisors (admin only) ── */}
        {isAdmin && (
          <Group id="team" icon={UserCog} title={a.supervisors} sub={a.supervisorsSub}>
            <div className="grid gap-3">
              {supervisors.length ? (
                <ul className="card divide-y divide-line">
                  {supervisors.map((s) => (
                    <li key={s.id} className="flex min-h-16 items-center gap-4 px-5 py-3">
                      <span className="grid size-10 shrink-0 place-items-center rounded-full border border-line-strong text-[15px] font-bold">{s.fullName.trim().charAt(0)}</span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[16px] font-semibold">{s.fullName}</p>
                        {s.username && (
                          <Meta className="block truncate">
                            <span dir="ltr">{s.username}</span>
                          </Meta>
                        )}
                      </div>
                      <Badge tone={s.role === "ADMIN" ? "ink" : "muted"}>{a.roles[s.role]}</Badge>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="card px-5 py-4 text-[15px] text-ink-muted">{a.noSupervisors}</p>
              )}
              <AddPanel label={a.addSupervisor}>
                <form action={addSupervisor} className="grid gap-4 sm:grid-cols-3 sm:items-end">
                  <F label={a.fullName}>
                    <input name="fullName" required className="input" />
                  </F>
                  <F label={a.login.username} hint={a.login.usernameHint}>
                    <input name="username" required dir="ltr" autoCapitalize="none" spellCheck={false} pattern="[a-z0-9._\-]{3,32}" data-hint={a.login.usernameHint} className="input text-start font-mono" />
                  </F>
                  <F label={a.login.password}>
                    <input name="password" type="password" required minLength={8} dir="ltr" autoComplete="new-password" className="input" />
                  </F>
                  <SubmitButton variant="secondary" className="sm:col-span-3 sm:justify-self-start">
                    {a.addSupervisor}
                  </SubmitButton>
                </form>
              </AddPanel>
            </div>
          </Group>
        )}

        {/* ── Security log (admin only) ── */}
        {isAdmin && (
          <Group id="security" icon={ShieldAlert} title={a.security.title} sub={a.security.sub}>
            {events.length ? (
              <ul className="card max-h-[480px] divide-y divide-line overflow-y-auto">
                {events.map((e) => {
                  const label = a.security.types[e.type as keyof typeof a.security.types] ?? e.type;
                  const alarm = e.type === "unauthorized" || e.type === "login_blocked" || e.type === "rate_limited";
                  return (
                    <li key={e.id} className={cn("flex min-h-14 items-center gap-3 px-5 py-3", alarm && "bg-danger-soft/25")}>
                      <ShieldAlert className={alarm ? "size-5 shrink-0 text-danger" : "size-5 shrink-0 text-ink-muted"} />
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-medium">
                          {label}
                          {e.target && (
                            <span dir="ltr" className="ms-2 font-mono text-[13px] text-ink-muted">
                              {e.target}
                            </span>
                          )}
                        </p>
                        <Meta className="block truncate">
                          <span dir="ltr">
                            {e.createdAt.toLocaleString("en-GB", { timeZone: "Asia/Baghdad", dateStyle: "short", timeStyle: "short" })} · {e.ip ?? "—"}
                            {e.detail ? ` · ${e.detail}` : ""}
                          </span>
                        </Meta>
                      </div>
                      <Badge tone={alarm ? "danger" : "muted"}>{alarm ? a.security.alert : a.security.info}</Badge>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <p className="card px-5 py-4 text-[15px] text-ink-muted">{a.security.empty}</p>
            )}
          </Group>
        )}

        {/* ── My password ── */}
        <Group id="password" icon={KeyRound} title={a.myPassword} sub={S.passwordSub}>
          <div className="card p-5 md:p-6">
            <ChangePasswordForm />
          </div>
        </Group>
      </div>
    </div>
  );
}

/** One settings group: icon, title and a plain-language line on what it controls, then its controls. */
function Group({ id, icon: Icon, title, sub, children }: { id: string; icon: LucideIcon; title: string; sub?: string; children: React.ReactNode }) {
  return (
    <section id={id} className="scroll-mt-24">
      <header className="mb-5 flex items-start gap-4">
        <span className="grid size-11 shrink-0 place-items-center rounded-sm border border-line-strong bg-surface-raised" aria-hidden>
          <Icon className="size-5" />
        </span>
        <div className="min-w-0 flex-1 pt-0.5">
          <h2 className="text-[22px] font-bold leading-tight">{title}</h2>
          {sub && <p className="mt-1 max-w-2xl text-[15px] leading-relaxed text-ink-muted">{sub}</p>}
        </div>
      </header>
      {children}
    </section>
  );
}

/** A titled card inside a group (e.g. "Home page" / "Trainee dashboard"). */
function Panel({ title, meta, sub, children }: { title: string; meta?: string; sub?: string; children: React.ReactNode }) {
  return (
    <div className="card overflow-hidden">
      <div className="border-b border-line bg-surface-sunken/50 px-4 py-3 sm:px-5">
        <div className="flex items-center justify-between gap-3">
          <h3 className="text-[16px] font-bold">{title}</h3>
          {meta && <span className="font-mono text-[12px] text-ink-muted">{meta}</span>}
        </div>
        {sub && <p className="mt-0.5 text-[14px] text-ink-muted">{sub}</p>}
      </div>
      {children}
    </div>
  );
}

/** A plan or offer: name, price and duration at a glance; switch for visitors; opens to edit. */
function PlanRow({ plan: p, t, locale }: { plan: Plan; t: Dict; locale: "ar" | "en" }) {
  const a = t.admin;
  return (
    <li>
      <details className="group">
        <summary className="flex cursor-pointer list-none items-center gap-4 px-4 py-3.5 transition-colors duration-200 select-none hover:bg-surface-sunken/40 sm:px-5 [&::-webkit-details-marker]:hidden">
          <span className={cn("grid size-10 shrink-0 place-items-center rounded-sm border", p.isActive ? "border-line-strong" : "border-line text-ink-muted")} aria-hidden>
            {p.isOffer ? <Sparkles className="size-[18px]" /> : <Tag className="size-[18px]" />}
          </span>
          <div className="min-w-0 flex-1">
            <p className={cn("truncate text-[16px] font-semibold", !p.isActive && "text-ink-muted")}>{locale === "ar" ? p.nameAr : p.nameEn}</p>
            <p className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[14px] text-ink-muted">
              <span dir="ltr" className="font-mono text-[13px] text-ink">
                {formatIQD(p.price, "en")}
              </span>
              {p.oldPrice ? (
                <s dir="ltr" className="font-mono text-[12px]">
                  {formatIQD(p.oldPrice, "en")}
                </s>
              ) : null}
              <span>
                {formatNumber(p.durationDays, locale)} {t.common.days}
              </span>
            </p>
          </div>
          <PlanSwitch id={p.id} on={p.isActive} label={locale === "ar" ? p.nameAr : p.nameEn} onText={a.site.shown} offText={a.site.hidden} />
          <ChevronDown className="size-5 shrink-0 text-ink-muted transition-[rotate] duration-300 group-open:rotate-180" aria-hidden />
        </summary>
        <div className="border-t border-line bg-surface-sunken/30 p-5">
          <PlanForm plan={p} t={t} />
        </div>
      </details>
    </li>
  );
}

function PlanForm({ plan, t }: { plan?: Plan; t: Dict }) {
  const a = t.admin;
  return (
    <form action={savePlan} className="grid gap-4">
      {plan && <input type="hidden" name="id" value={plan.id} />}
      <div className="grid gap-4 sm:grid-cols-2">
        <F label={a.planKind}>
          <Select
            name="kind"
            defaultValue={plan?.kind ?? "SELF_GUIDED"}
            options={(["SELF_GUIDED", "WEEKLY_FOLLOWUP", "DAILY_FOLLOWUP"] as const).map((k) => ({ value: k, label: t.planKinds[k] }))}
          />
        </F>
        <label className="flex min-h-12 items-center gap-3 self-end">
          <input type="checkbox" name="isOffer" defaultChecked={plan?.isOffer} />
          <span>{a.isOffer}</span>
        </label>
        <F label={a.nameAr}>
          <input name="nameAr" required minLength={2} defaultValue={plan?.nameAr} className="input" />
        </F>
        <F label={a.nameEn}>
          <input name="nameEn" defaultValue={plan?.nameEn} dir="ltr" className="input text-start" />
        </F>
      </div>
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <F label={`${a.price} (IQD)`}>
          <input name="price" type="number" min={0} step={250} required defaultValue={plan?.price} dir="ltr" className="input font-mono" />
        </F>
        <F label={a.oldPrice}>
          <input name="oldPrice" type="number" min={0} step={250} defaultValue={plan?.oldPrice ?? ""} dir="ltr" className="input font-mono" />
        </F>
        <F label={a.duration}>
          <input name="durationDays" type="number" min={1} required defaultValue={plan?.durationDays ?? 30} dir="ltr" className="input font-mono" />
        </F>
        <F label={a.sortOrder}>
          <input name="sortOrder" type="number" defaultValue={plan?.sortOrder ?? 0} dir="ltr" className="input font-mono" />
        </F>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <F label={a.descAr}>
          <textarea name="descAr" rows={2} defaultValue={plan?.descAr ?? ""} className="input" />
        </F>
        <F label={a.descEn}>
          <textarea name="descEn" rows={2} defaultValue={plan?.descEn ?? ""} dir="ltr" className="input" />
        </F>
        <F label={a.featuresAr}>
          <textarea name="featuresAr" rows={4} defaultValue={plan?.featuresAr.join("\n")} className="input" />
        </F>
        <F label={a.featuresEn}>
          <textarea name="featuresEn" rows={4} defaultValue={plan?.featuresEn.join("\n")} dir="ltr" className="input" />
        </F>
      </div>
      <SubmitButton variant="secondary" className="justify-self-start">
        {plan ? t.common.save : a.addPlan}
      </SubmitButton>
    </form>
  );
}
