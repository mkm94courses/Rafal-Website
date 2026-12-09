import Link from "next/link";
import { Suspense } from "react";
import type { Metadata } from "next";
import { Check, Pause, Play, Trophy, X } from "lucide-react";
import { getI18n } from "@/i18n/server";
import { fmt, formatDate } from "@/i18n/config";
import { db } from "@/lib/db";
import { staffGate } from "@/lib/data/admin";
import { reviewSubmission, saveChallenge, toggleChallenge } from "@/app/actions/admin";
import { AddPanel, F, Meta } from "@/components/admin/ui";
import { SubmitButton } from "@/components/ui/submit-button";
import { Badge, EmptyState, PageHeader, SectionTitle, Skeleton } from "@/components/ui/misc";
import { DateField } from "@/components/ui/date-field";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t.admin.nav.challenges };
}

export default async function ChallengesPage({ searchParams }: PageProps<"/[locale]/admin/challenges">) {
  const { t } = await getI18n();
  return (
    <div>
      <PageHeader title={t.admin.nav.challenges} sub={t.admin.challengesSub} />
      <Suspense fallback={<Skeleton className="h-96" />}>
        <Challenges searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function Challenges({ searchParams }: { searchParams: PageProps<"/[locale]/admin/challenges">["searchParams"] }) {
  const { locale, t } = await getI18n();
  const [{ live }, sp] = await Promise.all([staffGate(locale), searchParams]);
  const a = t.admin;
  const [challenges, pending, log] = live
    ? await Promise.all([
        db.challenge.findMany({
          include: { _count: { select: { submissions: true } } },
          orderBy: [{ isActive: "desc" }, { createdAt: "desc" }],
        }),
        db.challengeSubmission.findMany({
          where: { status: "PENDING" },
          include: { challenge: true, profile: { select: { id: true, fullName: true } } },
          orderBy: { createdAt: "asc" },
        }),
        db.challengeSubmission.findMany({
          where: { status: { not: "PENDING" } },
          include: { challenge: true, profile: { select: { id: true, fullName: true } } },
          orderBy: { reviewedAt: "desc" },
          take: 20,
        }),
      ])
    : [[], [], []];
  const title = (c: { titleAr: string; titleEn: string }) => (locale === "ar" ? c.titleAr : c.titleEn);
  const sub = `/${locale}/admin/subscribers`;

  return (
    <div className="grid gap-10">
      <AddPanel label={a.newChallenge} open={sp.new === "1" || (live && challenges.length === 0)}>
        <form action={saveChallenge} className="grid gap-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <F label={a.titleAr}>
              <input name="titleAr" required className="input" />
            </F>
            <F label={a.titleEn}>
              <input name="titleEn" dir="ltr" className="input text-start" />
            </F>
            <F label={a.descAr}>
              <textarea name="descAr" rows={2} className="input" />
            </F>
            <F label={a.descEn}>
              <textarea name="descEn" rows={2} dir="ltr" className="input" />
            </F>
            <F label={a.points}>
              <input name="points" type="number" min={1} defaultValue={10} dir="ltr" className="input font-mono" />
            </F>
            <F label={a.endsAt}>
              <DateField name="endsAt" />
            </F>
          </div>
          <SubmitButton className="justify-self-start">{a.newChallenge}</SubmitButton>
        </form>
      </AddPanel>

      {/* Requests waiting for review */}
      <section>
        <SectionTitle ruled title={a.requests} action={pending.length ? <Badge tone="accent">{pending.length}</Badge> : undefined} />
        {pending.length === 0 ? (
          <p className="text-[15px] text-ink-muted">{a.noRequests}</p>
        ) : (
          <ul className="card divide-y divide-line">
            {pending.map((s) => (
              <li key={s.id} className="flex flex-wrap items-center gap-3 px-5 py-3">
                <div className="min-w-0 flex-1">
                  <Link href={`${sub}/${s.profile.id}`} className="font-medium underline-offset-4 hover:underline">
                    {s.profile.fullName}
                  </Link>
                  <Meta className="block truncate">
                    {title(s.challenge)} · <span dir="ltr">+{s.challenge.points}</span> · {formatDate(s.createdAt, locale)}
                  </Meta>
                </div>
                <div className="flex gap-2">
                  <form action={reviewSubmission}>
                    <input type="hidden" name="id" value={s.id} />
                    <SubmitButton name="status" value="APPROVED" size="sm">
                      <Check className="size-4" />
                      {a.approve}
                    </SubmitButton>
                  </form>
                  <form action={reviewSubmission}>
                    <input type="hidden" name="id" value={s.id} />
                    <SubmitButton name="status" value="REJECTED" size="sm" variant="secondary">
                      <X className="size-4" />
                      {a.reject}
                    </SubmitButton>
                  </form>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* Challenge list */}
      <section>
        <SectionTitle ruled title={a.nav.challenges} action={<Meta>{challenges.length}</Meta>} />
        {challenges.length === 0 ? (
          <EmptyState icon={Trophy} title={t.common.noData} />
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {challenges.map((c) => (
              <article key={c.id} className="card flex flex-col gap-4 p-5">
                <div className="flex items-start justify-between gap-3">
                  <h3 className="text-[20px]">{title(c)}</h3>
                  <Badge tone={c.isActive ? "success" : "muted"}>{c.isActive ? a.active : a.inactive}</Badge>
                </div>
                {(locale === "ar" ? c.descAr : c.descEn) && <p className="text-[15px] text-ink-muted">{locale === "ar" ? c.descAr : c.descEn}</p>}
                <div className="mt-auto flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
                  <div className="flex flex-wrap gap-x-4 gap-y-1">
                    <Meta>
                      <span dir="ltr">{c.points}</span> {a.points}
                    </Meta>
                    <Meta>{fmt(a.submissions, { n: c._count.submissions })}</Meta>
                    {c.endsAt && <Meta>{`${a.endsAt} ${formatDate(c.endsAt, locale)}`}</Meta>}
                  </div>
                  <form action={toggleChallenge}>
                    <input type="hidden" name="id" value={c.id} />
                    <SubmitButton size="sm" variant="secondary">
                      {c.isActive ? <Pause className="size-4" /> : <Play className="size-4" />}
                      {c.isActive ? a.pause : a.resume}
                    </SubmitButton>
                  </form>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      {/* Review log */}
      {log.length > 0 && (
        <section>
          <SectionTitle ruled title={a.log} />
          <ul className="card divide-y divide-line">
            {log.map((s) => (
              <li key={s.id} className="flex items-center gap-3 px-5 py-3">
                <div className="min-w-0 flex-1">
                  <p className="truncate">{s.profile.fullName}</p>
                  <Meta className="block truncate">{title(s.challenge)}</Meta>
                </div>
                <Badge tone={s.status === "APPROVED" ? "success" : "danger"}>{s.status === "APPROVED" ? a.approved : a.rejected}</Badge>
                {s.reviewedAt && <Meta className="hidden shrink-0 sm:block">{formatDate(s.reviewedAt, locale)}</Meta>}
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
