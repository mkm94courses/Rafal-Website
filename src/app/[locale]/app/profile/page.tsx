import { Suspense } from "react";
import { FileText, IdCard, Paperclip, Phone, Target } from "lucide-react";
import { getI18n } from "@/i18n/server";
import { formatNumber, localName } from "@/i18n/config";
import { db } from "@/lib/db";
import { getTrainee } from "@/lib/data/trainee";
import { signedUrls } from "@/lib/storage";
import { ChangePasswordForm, LogoutButton } from "@/components/app/account-forms";
import { LangSwitch } from "@/components/ui/lang-switch";
import { WebsiteLink } from "@/components/ui/website-link";
import { Badge, SectionTitle, Skeleton } from "@/components/ui/misc";
import { memberId } from "@/lib/member-id";
import { SubscriptionGate } from "@/components/app/subscription-gate";
import { AvatarEditor } from "@/components/app/avatar-editor";
import { avatarSrc } from "@/lib/avatar";

export default function ProfilePage() {
  return (
    <Suspense fallback={<div className="grid gap-4 pt-10"><Skeleton className="h-28" /><Skeleton className="h-48" /><Skeleton className="h-48" /></div>}>
      <Profile />
    </Suspense>
  );
}

async function Profile() {
  const { locale, t } = await getI18n();
  const s = t.subscribe;
  const me = await getTrainee(locale);
  if (me?.blocked) return <SubscriptionGate me={me} />;
  const [intake, attachments] = me
    ? await Promise.all([
        db.intake.findUnique({ where: { profileId: me.profile.id } }),
        db.attachment.findMany({ where: { profileId: me.profile.id }, orderBy: { createdAt: "asc" } }),
      ])
    : [null, []];
  const urls = await signedUrls(attachments.map((a) => a.path)).catch(() => ({}) as Record<string, string>);
  const name = me ? localName(me.profile.fullName, me.profile.fullNameEn, locale) : t.app.trainee;
  const photo = await avatarSrc(me?.profile.avatarUrl);

  const kv = (label: string, value?: string | number | null) => (
    <div className="flex items-center justify-between gap-4 py-3 text-[15px]">
      <dt className="text-ink-muted">{label}</dt>
      <dd className="text-end font-medium">{value === undefined || value === null || value === "" ? "—" : value}</dd>
    </div>
  );

  return (
    <div className="grid gap-6 pt-6 lg:pt-10">
      {/* identity */}
      <section className="card p-5">
        <AvatarEditor src={photo} name={name}>
          <h1 className="truncate text-[28px]">{name}</h1>
          <div className="mt-1 mb-1 flex flex-wrap items-center gap-3 font-mono text-[13px] text-ink-muted">
            <span className="flex items-center gap-1" dir="ltr">
              <IdCard className="size-3.5" />
              {me ? memberId(me.profile.memberCode) : "—"}
            </span>
            <span className="flex items-center gap-1" dir="ltr">
              <Phone className="size-3.5" />
              {me?.profile.phone ?? "—"}
            </span>
          </div>
        </AvatarEditor>
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="card p-5">
          <SectionTitle title={t.app.planGoal} ruled action={<Target className="size-5 text-ink-muted" />} />
          <dl className="divide-y divide-line">
            {kv(s.planType, me?.sub ? (locale === "ar" ? me.sub.plan.nameAr : me.sub.plan.nameEn) : null)}
            {kv(s.goal, intake?.goals.length ? intake.goals.map((g) => s.goals[g]).join("، ") : null)}
            {kv(s.targetWeight, intake ? `${formatNumber(intake.targetWeightKg, locale)} ${t.common.kg}` : null)}
            {kv(t.admin.colStatus, me?.sub ? (me.expired ? t.status.EXPIRED : t.status[me.sub.status]) : null)}
          </dl>
        </section>

        <section className="card p-5">
          <SectionTitle title={t.app.personal} />
          <dl className="divide-y divide-line">
            {kv(s.gender, intake ? s.genders[intake.gender] : null)}
            {kv(s.age, intake?.age)}
            {kv(s.height, intake ? `${formatNumber(intake.heightCm, locale)} ${t.common.cm}` : null)}
            {kv(s.weight, intake ? `${formatNumber(intake.weightKg, locale)} ${t.common.kg}` : null)}
            {kv(s.region, intake?.region)}
            {kv(s.job, intake?.job)}
            {intake?.gender === "FEMALE" && kv(s.waist, intake.waistCm)}
          </dl>
        </section>

        <section className="card p-5">
          <SectionTitle title={t.app.preferences} />
          <dl className="divide-y divide-line">
            {kv(s.experience, intake ? s.experiences[intake.experience] : null)}
            {kv(s.trainingPlace, intake ? s.places[intake.trainingPlace] : null)}
            {kv(s.trainingDays, intake?.trainingDays)}
            {kv(s.meat, intake?.meatPreferences.length ? intake.meatPreferences.map((m) => s.meats[m]).join("، ") : null)}
            {kv(s.coffeeRate, intake ? s.coffeeRates[intake.coffeeRate] : null)}
          </dl>
          {intake?.experienceTypes.length ? (
            <div className="mt-3 flex flex-wrap gap-1.5">
              {intake.experienceTypes.map((x) => (
                <Badge key={x}>{x}</Badge>
              ))}
            </div>
          ) : null}
        </section>

        <section className="card p-5">
          <SectionTitle title={t.app.attachments} ruled action={<Paperclip className="size-5 text-ink-muted" />} />
          {attachments.length === 0 ? (
            <p className="py-6 text-center text-[15px] text-ink-muted">{t.common.noData}</p>
          ) : (
            <div className="grid grid-cols-3 gap-2">
              {attachments.map((a) => {
                const url = urls[a.path];
                const isPdf = a.path.endsWith(".pdf");
                return (
                  <a key={a.id} href={url} target="_blank" rel="noreferrer" className="group relative aspect-square overflow-hidden rounded-md border border-line bg-surface-sunken">
                    {url && !isPdf ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={url} alt="" className="size-full object-cover transition group-hover:scale-105" />
                    ) : (
                      <FileText className="m-auto mt-[35%] size-6 text-ink-muted" />
                    )}
                    <span className="absolute inset-x-1 bottom-1 truncate bg-carbon/80 px-1.5 py-0.5 font-mono text-[10px] text-chalk">
                      {a.kind === "RECEIPT" ? t.app.receipt : a.kind === "PROGRESS_PHOTO" ? t.app.progressPhotos : s.bodyPhotos}
                    </span>
                  </a>
                );
              })}
            </div>
          )}
        </section>
      </div>

      <section className="card p-5">
        <SectionTitle title={t.app.account} action={<LangSwitch />} />
        <ChangePasswordForm />
        <WebsiteLink className="mt-5 border-y border-line" />
        <LogoutButton className="mt-5" />
      </section>
    </div>
  );
}
