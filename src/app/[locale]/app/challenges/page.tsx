import { Suspense } from "react";
import { getI18n } from "@/i18n/server";
import { db } from "@/lib/db";
import { isDbConfigured } from "@/lib/env";
import { getPoints, getTrainee, requireAppPage } from "@/lib/data/trainee";
import { getSiteContent } from "@/lib/data/public";
import { ChallengesView, type ChallengeStatus } from "@/components/app/challenges-view";
import { Skeleton } from "@/components/ui/misc";
import { SubscriptionGate } from "@/components/app/subscription-gate";

export default function ChallengesPage() {
  return (
    <Suspense
      fallback={
        <div className="grid gap-6 pt-10">
          <Skeleton className="h-12 w-48" />
          <Skeleton className="h-36" />
          <Skeleton className="h-20" />
          <div className="grid gap-4 md:grid-cols-2">
            <Skeleton className="h-56" />
            <Skeleton className="h-56" />
          </div>
        </div>
      }
    >
      <Challenges />
    </Suspense>
  );
}

async function Challenges() {
  const { locale, t } = await getI18n();
  await requireAppPage("challenges", locale);
  const me = await getTrainee(locale);
  if (me?.blocked) return <SubscriptionGate me={me} />;
  const [challenges, points, content, subs] = await Promise.all([
    isDbConfigured ? db.challenge.findMany({ where: { isActive: true }, orderBy: { createdAt: "desc" } }) : [],
    me ? getPoints(me.profile.id) : 0,
    getSiteContent(),
    me ? db.challengeSubmission.findMany({ where: { profileId: me.profile.id }, select: { challengeId: true, status: true } }) : [],
  ]);
  const mine = new Map(subs.map((s) => [s.challengeId, s.status as ChallengeStatus]));
  const whatsapp = content.whatsapp?.en || process.env.NEXT_PUBLIC_WHATSAPP_NUMBER || "";

  return (
    <ChallengesView
      locale={locale}
      t={t}
      points={points}
      whatsapp={whatsapp}
      readOnly={me?.expired}
      items={challenges.map((c) => ({
        id: c.id,
        title: locale === "ar" ? c.titleAr : c.titleEn || c.titleAr,
        desc: locale === "ar" ? c.descAr : c.descEn || c.descAr,
        points: c.points,
        endsAt: c.endsAt,
        createdAt: c.createdAt,
        status: mine.get(c.id) ?? null,
      }))}
    />
  );
}
