import { Suspense } from "react";
import type { Metadata } from "next";
import { Eye, EyeOff, ShieldAlert, Tag, UserCog } from "lucide-react";
import { getI18n } from "@/i18n/server";
import { formatIQD } from "@/i18n/config";
import type { Dict } from "@/i18n/dictionaries/ar";
import { db } from "@/lib/db";
import { staffGate } from "@/lib/data/admin";
import { isSeason, LEGACY_CHRISTMAS_KEY, SEASONS, SEASON_KEY } from "@/lib/seasons";
import { SeasonSwitches } from "@/components/admin/season-switches";
import { addSupervisor, deleteTestimonial, savePlan, saveSiteContent, saveTestimonial, togglePlan } from "@/app/actions/admin";
import { ConfirmSubmit } from "@/components/admin/confirm-submit";
import { ChangePasswordForm } from "@/components/app/account-forms";
import { AddPanel, F, Meta } from "@/components/admin/ui";
import { SubmitButton } from "@/components/ui/submit-button";
import { Badge, EmptyState, PageHeader, SectionTitle, Skeleton } from "@/components/ui/misc";
import type { Plan } from "@/generated/prisma/client";
import { Select } from "@/components/ui/select";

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

const TEXT_KEYS = ["hero_sub", "coach_bio"] as const;
const VALUE_KEYS = ["whatsapp", "phone", "email", "instagram", "stat_years", "stat_clients", "stat_mode"] as const;
const PHOTO_KEYS = ["hero_photo", "coach_photo"] as const;

async function Settings() {
  const { locale, t } = await getI18n();
  const { staff, live } = await staffGate(locale);
  const a = t.admin;
  const isAdmin = staff?.role === "ADMIN";
  // Prices, plans, site content, seasons and success stories are the admin's (shown in preview for design review).
  // Supervisors only get their own password here.
  const canManage = !live || isAdmin;
  const [plans, content, supervisors, stories, events] =
    live && isAdmin
      ? await Promise.all([
          db.plan.findMany({ orderBy: [{ sortOrder: "asc" }, { price: "asc" }] }),
          db.siteContent.findMany(),
          db.profile.findMany({ where: { role: { in: ["ADMIN", "SUPERVISOR"] } }, orderBy: { createdAt: "asc" } }),
          db.testimonial.findMany({ orderBy: [{ sortOrder: "asc" }, { createdAt: "desc" }] }),
          db.securityEvent.findMany({ orderBy: { createdAt: "desc" }, take: 30 }),
        ])
      : [[], [], [], [], []];
  const val = (key: string, l: "ar" | "en") => {
    const row = content.find((c) => c.key === key);
    return row ? (l === "ar" ? row.valueAr : row.valueEn) : "";
  };
  // Season switches are always published; they don't count toward the draft state
  const editable = content.filter((c) => c.key !== SEASON_KEY && c.key !== LEGACY_CHRISTMAS_KEY);
  const seasonValue = content.find((c) => c.key === SEASON_KEY)?.valueEn;
  const activeSeason = isSeason(seasonValue) ? seasonValue : null;
  const isDraft = editable.length > 0 && editable.every((c) => !c.published);

  return (
    <div className="grid gap-10">
      {!canManage && <p className="card p-5 text-[15px] text-ink-muted">{a.adminOnlySettings}</p>}

      {canManage && (
        <>
      {/* ── Plans & prices ── */}
      <section>
        <SectionTitle ruled title={a.plansManage} />
        <div className="grid gap-3">
          {plans.length === 0 && <EmptyState icon={Tag} title={a.noPlans} />}
          {plans.map((p) => (
            <AddPanel key={p.id} icon={false} label={`${locale === "ar" ? p.nameAr : p.nameEn}`} className={p.isActive ? "" : "opacity-70"}>
              <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
                  <Meta>
                    <span dir="ltr">{formatIQD(p.price, "en")}</span> · {p.durationDays} {t.common.days}
                  </Meta>
                  {p.isOffer && <Badge tone="accent">{a.isOffer}</Badge>}
                  <Badge tone={p.isActive ? "success" : "muted"}>{p.isActive ? a.visible : a.hidden}</Badge>
                </div>
                <form action={togglePlan}>
                  <input type="hidden" name="id" value={p.id} />
                  <SubmitButton variant="secondary" size="sm">
                    {p.isActive ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                    {p.isActive ? a.hide : a.show}
                  </SubmitButton>
                </form>
              </div>
              <PlanForm plan={p} t={t} />
            </AddPanel>
          ))}
          <AddPanel label={a.addPlan} open={plans.length === 0}>
            <PlanForm t={t} />
          </AddPanel>
        </div>
      </section>

      {/* ── Site content ── */}
      <section>
        <SectionTitle ruled title={a.siteContent} action={isDraft ? <Badge>{a.draft}</Badge> : undefined} />
        <form action={saveSiteContent} className="card grid gap-6 p-5">
          {TEXT_KEYS.map((key) => (
            <fieldset key={key} className="grid gap-4 md:grid-cols-2">
              <legend className="mb-3 font-semibold">{a.contentKeys[key]}</legend>
              <F label={a.valueAr}>
                <textarea name={`${key}_ar`} defaultValue={val(key, "ar")} rows={3} className="input" />
              </F>
              <F label={a.valueEn}>
                <textarea name={`${key}_en`} defaultValue={val(key, "en")} rows={3} dir="ltr" className="input" />
              </F>
            </fieldset>
          ))}
          <div className="grid gap-4 border-t border-line pt-6 sm:grid-cols-2 lg:grid-cols-3">
            {VALUE_KEYS.map((key) => (
              <F key={key} label={a.contentKeys[key]}>
                <input name={`${key}_ar`} defaultValue={val(key, "ar")} dir="ltr" className="input text-start font-mono" />
              </F>
            ))}
          </div>
          <div className="grid gap-4 border-t border-line pt-6 sm:grid-cols-2">
            {PHOTO_KEYS.map((key) => (
              <F key={key} label={a.contentKeys[key]} hint={a.photoHint}>
                <input name={`${key}_ar`} type="url" defaultValue={val(key, "ar")} dir="ltr" placeholder="https://" className="input text-start font-mono text-[14px]" />
              </F>
            ))}
          </div>
          <div className="flex flex-wrap gap-3 border-t border-line pt-5">
            <SubmitButton name="mode" value="publish">
              {a.saveContent}
            </SubmitButton>
            <SubmitButton name="mode" value="draft" variant="secondary">
              {a.saveDraft}
            </SubmitButton>
          </div>
        </form>
      </section>

      {/* ── Seasons & occasions: one seasonal effect at a time ── */}
      <section>
        <SectionTitle ruled title={a.seasons.title} />
        <p className="-mt-2 mb-4 text-[15px] text-ink-muted">{a.seasons.sub}</p>
        <SeasonSwitches
          items={SEASONS.map((id) => ({ id, ...a.seasons.items[id] }))}
          active={activeSeason}
          onText={a.seasons.on}
          offText={a.seasons.off}
        />
      </section>

      {/* ── Success stories ── */}
      <section>
        <SectionTitle ruled title={a.stories} />
        <p className="-mt-2 mb-4 text-[15px] text-ink-muted">{a.storiesSub}</p>
        {stories.length ? (
          <ul className="card mb-3 divide-y divide-line">
            {stories.map((r) => (
              <li key={r.id} className="flex items-start gap-3 px-5 py-4">
                <div className="min-w-0 flex-1">
                  <p className="font-medium">{r.name}</p>
                  <p className="mt-1 line-clamp-2 text-[15px] text-ink-muted">{locale === "ar" ? r.textAr : r.textEn}</p>
                  {r.beforeKg != null && r.afterKg != null && (
                    <Meta className="mt-1 block">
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
          <p className="mb-3 text-[15px] text-ink-muted">{a.noStories}</p>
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
            <SubmitButton className="justify-self-start">{a.addStory}</SubmitButton>
          </form>
        </AddPanel>
      </section>
        </>
      )}

      {/* ── Supervisors (admin only) ── */}
      {staff?.role === "ADMIN" && (
        <section>
          <SectionTitle ruled title={a.supervisors} />
          <p className="-mt-2 mb-4 text-[15px] text-ink-muted">{a.supervisorsSub}</p>
          {supervisors.length ? (
            <ul className="card mb-3 divide-y divide-line">
              {supervisors.map((s) => (
                <li key={s.id} className="flex min-h-14 items-center gap-3 px-5 py-3">
                  <UserCog className="size-5 shrink-0 text-ink-muted" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-medium">{s.fullName}</p>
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
            <p className="mb-3 text-[15px] text-ink-muted">{a.noSupervisors}</p>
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
              <SubmitButton className="sm:col-span-3 sm:justify-self-start">{a.addSupervisor}</SubmitButton>
            </form>
          </AddPanel>
        </section>
      )}

      {/* ── Security log (admin only) ── */}
      {isAdmin && (
        <section>
          <SectionTitle ruled title={a.security.title} />
          <p className="-mt-2 mb-4 text-[15px] text-ink-muted">{a.security.sub}</p>
          {events.length ? (
            <ul className="card divide-y divide-line">
              {events.map((e) => {
                const label = a.security.types[e.type as keyof typeof a.security.types] ?? e.type;
                const alarm = e.type === "unauthorized" || e.type === "login_blocked" || e.type === "rate_limited";
                return (
                  <li key={e.id} className="flex min-h-14 items-center gap-3 px-5 py-3">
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
            <p className="text-[15px] text-ink-muted">{a.security.empty}</p>
          )}
        </section>
      )}

      {/* ── My password ── */}
      <section>
        <SectionTitle ruled title={a.myPassword} />
        <div className="card p-5">
          <ChangePasswordForm />
        </div>
      </section>
    </div>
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
      <SubmitButton className="justify-self-start">{plan ? t.common.save : a.addPlan}</SubmitButton>
    </form>
  );
}

