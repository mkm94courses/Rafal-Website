import { Suspense } from "react";
import { CalendarClock, Medal, Trophy } from "lucide-react";
import { getI18n } from "@/i18n/server";
import { formatDate, formatNumber } from "@/i18n/config";
import { db } from "@/lib/db";
import { isDbConfigured } from "@/lib/env";
import { getPoints, getTrainee } from "@/lib/data/trainee";
import { getSiteContent } from "@/lib/data/public";
import { ChallengeButton } from "@/components/app/challenge-button";
import { Badge, EmptyState, PageHeader, SectionTitle, Skeleton } from "@/components/ui/misc";

export default function ChallengesPage() {
  return (
    <Suspense fallback={<div className="grid gap-4 pt-10"><Skeleton className="h-10 w-48" /><Skeleton className="h-40" /><Skeleton className="h-48" /></div>}>
      <Challenges />
    </Suspense>
  );
}

async function Challenges() {
  const { locale, t } = await getI18n();
  const me = await getTrainee(locale);
  const [challenges, points, content] = await Promise.all([
    isDbConfigured ? db.challenge.findMany({ where: { isActive: true }, orderBy: { createdAt: "desc" } }) : [],
    me ? getPoints(me.profile.id) : 0,
    getSiteContent(),
  ]);
  const mine = me
    ? new Map((await db.challengeSubmission.findMany({ where: { profileId: me.profile.id } })).map((s) => [s.challengeId, s.status]))
    : new Map<string, string>();
  const whatsapp = content.whatsapp?.en || process.env.NEXT_PUBLIC_WHATSAPP_NUMBER || "";

  return (
    <div className="grid gap-6 pt-6 lg:pt-10">
      <PageHeader title={t.app.nav.challenges} />

      <section className="card relative overflow-hidden p-6">
        <Trophy className="absolute -bottom-6 -end-4 size-40 text-line" />
        <p className="mono-label relative text-ink-muted">{t.app.myPoints}</p>
        <p className="mt-1 text-5xl font-bold tabular-nums">{formatNumber(points, locale)}</p>
        <p className="relative mt-1 text-[15px] text-ink-muted">{t.app.points}</p>
      </section>

      <section>
        <SectionTitle title={t.app.activeChallenges} />
        {challenges.length === 0 ? (
          <EmptyState icon={Medal} title={t.app.noChallenges} />
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {challenges.map((c) => {
              const st = mine.get(c.id);
              const title = locale === "ar" ? c.titleAr : c.titleEn;
              return (
                <article key={c.id} className="card flex flex-col p-5">
                  <div className="flex items-start justify-between gap-3">
                    <span className="grid size-12 place-items-center rounded-sm border border-line text-ink-muted">
                      <Medal className="size-6" />
                    </span>
                    <Badge tone="volt">
                      +{c.points} {t.app.points}
                    </Badge>
                  </div>
                  <h3 className="mt-4 font-semibold">{title}</h3>
                  {(c.descAr || c.descEn) && <p className="mt-1 text-[15px] text-ink-muted">{locale === "ar" ? c.descAr : c.descEn}</p>}
                  {c.endsAt && (
                    <p className="mt-3 flex items-center gap-1.5 font-mono text-[12px] text-ink-muted">
                      <CalendarClock className="size-3.5" />
                      {formatDate(c.endsAt, locale)}
                    </p>
                  )}
                  <div className="mt-5">
                    {st ? (
                      <Badge tone={st === "APPROVED" ? "success" : st === "REJECTED" ? "danger" : "ink"} className="min-h-11 w-full justify-center border border-line">
                        {st === "APPROVED" ? t.app.approved : st === "REJECTED" ? t.app.rejected : t.app.pending}
                      </Badge>
                    ) : (
                      <>
                        <ChallengeButton id={c.id} title={title} whatsapp={whatsapp} disabled={me?.expired} />
                        <p className="mt-2 text-center text-[11px] text-line-strong">{t.app.completeHint}</p>
                      </>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
