import Link from "next/link";
import { Suspense } from "react";
import { BookOpen, ChevronLeft, FileSpreadsheet, Salad, Users } from "lucide-react";
import { getI18n } from "@/i18n/server";
import { formatDate } from "@/i18n/config";
import { staffGate } from "@/lib/data/admin";
import { listSubscribers } from "@/lib/data/subscribers";
import { SubscriberFilters } from "@/components/admin/subscriber-filters";
import { StatusBadge } from "@/components/admin/status-badge";
import { EmptyState, PageHeader, Skeleton } from "@/components/ui/misc";
import { buttonClass } from "@/components/ui/button";
import { cn } from "@/lib/cn";

export default async function SubscribersPage({ searchParams }: PageProps<"/[locale]/admin/subscribers">) {
  const { t } = await getI18n();
  return (
    <div>
      <PageHeader
        title={t.admin.nav.subscribers}
        sub={t.admin.subscribersSub}
        action={
          <a href="/api/admin/subscribers" download className={buttonClass("outline", "sm")}>
            <FileSpreadsheet className="size-4" />
            {t.common.exportExcel}
          </a>
        }
      />
      <Suspense fallback={<Skeleton className="h-24" />}>
        <SubscriberFilters />
      </Suspense>
      <div className="mt-5">
        <Suspense fallback={<ListSkeleton />}>
          <List searchParams={searchParams} />
        </Suspense>
      </div>
    </div>
  );
}

async function List({ searchParams }: { searchParams: PageProps<"/[locale]/admin/subscribers">["searchParams"] }) {
  const { locale, t } = await getI18n();
  const [{ live }, sp] = await Promise.all([staffGate(locale), searchParams]);
  const one = (v: string | string[] | undefined) => (typeof v === "string" ? v : undefined);
  const rows = live ? await listSubscribers({ q: one(sp.q), status: one(sp.status), sort: one(sp.sort) }) : [];
  const base = `/${locale}/admin/subscribers`;

  if (!rows.length) return <EmptyState icon={Users} title={t.admin.noSubscribers} sub={t.admin.noSubscribersSub} />;

  const Prep = ({ ok, icon: Icon }: { ok: boolean; icon: typeof BookOpen }) => (
    <span className={cn("grid size-7 place-items-center rounded-md", ok ? "text-success" : "text-ink-muted/50")}>
      <Icon className="size-3.5" />
    </span>
  );

  return (
    <>
      {/* mobile cards */}
      <ul className="grid gap-2 md:hidden">
        {rows.map((p) => {
          const s = p.subscriptions[0];
          return (
            <li key={p.id}>
              <Link href={`${base}/${p.id}`} className="card flex items-center gap-3 p-3.5 active:scale-[0.99]">
                <span className="grid size-11 shrink-0 place-items-center rounded-full border border-line-strong font-semibold">{p.fullName.charAt(0)}</span>
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium">{p.fullName}</p>
                  <p className="truncate text-xs text-ink-muted">
                    #{p.memberCode} · {s ? (locale === "ar" ? s.plan.nameAr : s.plan.nameEn) : "—"}
                  </p>
                </div>
                <div className="flex flex-col items-end gap-1.5">
                  <StatusBadge sub={s} t={t} />
                  <div className="flex gap-1">
                    <Prep ok={!!p.courseId} icon={BookOpen} />
                    <Prep ok={!!p.dietPlanId} icon={Salad} />
                  </div>
                </div>
              </Link>
            </li>
          );
        })}
      </ul>

      {/* desktop table */}
      <div className="card hidden overflow-hidden md:block">
        <table className="w-full text-sm">
          <thead className="bg-surface-sunken text-xs text-ink-muted">
            <tr>
              <th className="px-4 py-3 text-start font-medium">{t.admin.colMember}</th>
              <th className="px-4 py-3 text-start font-medium">{t.admin.colPlan}</th>
              <th className="px-4 py-3 text-start font-medium">{t.admin.colStatus}</th>
              <th className="px-4 py-3 text-start font-medium">{t.admin.colEnds}</th>
              <th className="px-4 py-3 text-start font-medium">{t.admin.colPrep}</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {rows.map((p) => {
              const s = p.subscriptions[0];
              return (
                <tr key={p.id} className="group border-t border-line/70 transition hover:bg-surface-sunken/60">
                  <td className="px-4 py-3">
                    <Link href={`${base}/${p.id}`} className="flex items-center gap-3">
                      <span className="grid size-9 place-items-center rounded-full border border-line-strong text-[15px] font-semibold">{p.fullName.charAt(0)}</span>
                      <span>
                        <span className="block font-medium">{p.fullName}</span>
                        <span className="block text-xs text-ink-muted" dir="ltr">
                          #{p.memberCode} · {p.phone}
                        </span>
                      </span>
                    </Link>
                  </td>
                  <td className="px-4 py-3">{s ? (locale === "ar" ? s.plan.nameAr : s.plan.nameEn) : "—"}</td>
                  <td className="px-4 py-3">
                    <StatusBadge sub={s} t={t} />
                  </td>
                  <td className="px-4 py-3 text-ink-muted">{s?.endDate ? formatDate(s.endDate, locale) : "—"}</td>
                  <td className="px-4 py-3">
                    <div className="flex gap-1.5">
                      <Prep ok={!!p.courseId} icon={BookOpen} />
                      <Prep ok={!!p.dietPlanId} icon={Salad} />
                    </div>
                  </td>
                  <td className="px-4 py-3 text-end">
                    <Link href={`${base}/${p.id}`} className="inline-grid size-11 place-items-center rounded-sm text-ink-muted group-hover:text-ink">
                      <ChevronLeft className={cn("size-4", locale === "en" && "rotate-180")} />
                    </Link>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </>
  );
}

function ListSkeleton() {
  return (
    <div className="grid gap-2">
      {Array.from({ length: 6 }, (_, i) => (
        <Skeleton key={i} className="h-16" />
      ))}
    </div>
  );
}
