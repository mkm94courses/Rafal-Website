import Link from "next/link";
import { Suspense } from "react";
import {
  AlarmClock,
  BookOpen,
  Check,
  ChevronLeft,
  CircleCheck,
  CirclePause,
  FileSpreadsheet,
  Hourglass,
  Power,
  Salad,
  TimerOff,
  Users,
  type LucideIcon,
} from "lucide-react";
import { getI18n } from "@/i18n/server";
import { fmt, formatDate, formatNumber, localName, type Locale } from "@/i18n/config";
import type { Dict } from "@/i18n/dictionaries/ar";
import { staffGate } from "@/lib/data/admin";
import { listSubscribers, planOptions, subscriberCounts, type SubscriberFilter } from "@/lib/data/subscribers";
import { SubscriberFilters } from "@/components/admin/subscriber-filters";
import { StatusPill, subState } from "@/components/admin/status-badge";
import { EmptyState, PageHeader, Skeleton } from "@/components/ui/misc";
import { buttonClass } from "@/components/ui/button";
import { cn } from "@/lib/cn";
import { memberId } from "@/lib/member-id";
import { avatarSrcs } from "@/lib/avatar";

const DAY = 86_400_000;
type SP = PageProps<"/[locale]/admin/subscribers">["searchParams"];
const one = (v: string | string[] | undefined) => (typeof v === "string" ? v : undefined);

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
      <Suspense fallback={<TilesSkeleton />}>
        <StatusTiles searchParams={searchParams} />
      </Suspense>
      <div className="mt-6">
        <Suspense fallback={<Skeleton className="h-12" />}>
          <Filters />
        </Suspense>
      </div>
      <div className="mt-4">
        <Suspense fallback={<ListSkeleton />}>
          <List searchParams={searchParams} />
        </Suspense>
      </div>
    </div>
  );
}

async function Filters() {
  const { locale } = await getI18n();
  const { live } = await staffGate(locale);
  const plans = live ? await planOptions() : [];
  return <SubscriberFilters plans={plans} />;
}

/* ───────────── Status tiles: counters that double as the status filter ───────────── */

function filterMeta(t: Dict): { key: "" | SubscriberFilter; label: string; icon: LucideIcon}[] {
  return [
    { key: "", label: t.admin.filterAll, icon: Users },
    { key: "awaiting", label: t.admin.awaitingPrep, icon: Hourglass },
    { key: "ready", label: t.status.READY, icon: Power },
    { key: "ACTIVE", label: t.status.ACTIVE, icon: CircleCheck },
    { key: "expiring", label: t.status.EXPIRING, icon: AlarmClock },
    { key: "PAUSED", label: t.status.PAUSED, icon: CirclePause },
    { key: "EXPIRED", label: t.status.EXPIRED, icon: TimerOff },
  ];
}

async function StatusTiles({ searchParams }: { searchParams: SP }) {
  const { locale, t } = await getI18n();
  const [{ live }, sp] = await Promise.all([staffGate(locale), searchParams]);
  const counts = live ? await subscriberCounts(one(sp.plan)) : null;
  const current = one(sp.status) ?? "";
  const href = (status: string) => {
    const p = new URLSearchParams();
    for (const k of ["q", "by", "plan", "sort"]) {
      const v = one(sp[k]);
      if (v) p.set(k, v);
    }
    if (status) p.set("status", status);
    const s = p.toString();
    return `/${locale}/admin/subscribers${s ? `?${s}` : ""}`;
  };

  return (
    <nav
      aria-label={t.admin.colStatus}
      className="no-scrollbar -mx-5 flex gap-3 overflow-x-auto px-5 pb-1 sm:mx-0 sm:grid sm:grid-cols-4 sm:overflow-visible sm:px-0 sm:pb-0 xl:grid-cols-7"
    >
      {filterMeta(t).map((f) => {
        const n = counts?.[f.key || "all"] ?? 0;
        const on = current === f.key;
        // the coach's own queues (prepare, activate) get a dot while they have anyone in them
        const calling = (f.key === "awaiting" || f.key === "ready") && n > 0;
        return (
          <Link
            key={f.key}
            href={href(f.key)}
            scroll={false}
            aria-current={on ? "page" : undefined}
            className={cn(
              "press relative flex min-w-40 shrink-0 flex-col justify-between gap-4 overflow-hidden rounded-md border p-4 transition-colors duration-200 sm:min-w-0",
              on ? "border-surface-inverse bg-surface-inverse text-ink-inverse" : "border-line bg-surface-raised hover:border-line-strong",
            )}
          >
            <span className="flex items-start justify-between gap-2">
              <span className={cn("mono-label flex items-center gap-1.5", on ? "text-ink-inverse-muted" : "text-ink-muted")}>
                {calling && <span aria-hidden className="size-1.5 shrink-0 animate-pulse-soft rounded-full bg-volt" />}
                {f.label}
              </span>
              <f.icon className={cn("size-[18px] shrink-0", on ? "text-ink-inverse" : "text-ink-muted")} />
            </span>
            <span className={cn("metric text-[30px] leading-none", on ? "text-ink-inverse" : n === 0 ? "text-ink-muted" : "text-ink")}>
              {formatNumber(n, "en")}
            </span>
          </Link>
        );
      })}
    </nav>
  );
}

/* ───────────── Subscriber list ───────────── */

type Row = Awaited<ReturnType<typeof listSubscribers>>[number];
type SubRow = Row["subscriptions"][number] | undefined;

/** Days left and share of the period remaining, for the countdown bar. */
function countdown(s: SubRow) {
  if (!s?.endDate) return null;
  const now = Date.now();
  const end = s.endDate.getTime();
  const start = s.startDate?.getTime() ?? end - s.plan.durationDays * DAY;
  const total = Math.max(DAY, end - start);
  const left = Math.ceil((end - now) / DAY);
  const pct = Math.min(1, Math.max(0, (end - now) / total)) * 100;
  return { left, pct };
}

function Remaining({ s, t, locale, compact }: { s: SubRow; t: Dict; locale: Locale; compact?: boolean }) {
  const st = subState(s);
  const cd = countdown(s);
  if (!st || !cd) return <span className="text-[13px] text-ink-muted">{t.admin.notStarted}</span>;
  const ended = cd.left < 0;
  const label =
    cd.left > 0 ? fmt(t.admin.daysLeft, { n: cd.left }) : cd.left === 0 ? t.admin.endsToday : fmt(t.admin.endedAgo, { n: -cd.left });
  return (
    <div className={cn("grid gap-1.5", compact ? "w-full" : "w-52")}>
      <div className="flex items-baseline justify-between gap-2">
        <span className={cn("font-mono text-[12px] font-medium whitespace-nowrap", ended ? "text-ink-muted" : "text-ink")}>{label}</span>
        {!compact && <span className="font-mono text-[11px] whitespace-nowrap text-ink-muted">{formatDate(s!.endDate!, locale)}</span>}
      </div>
      <div className="h-1 overflow-hidden rounded-sm bg-line">
        <div className="h-full rounded-sm bg-ink" style={{ width: `${Math.max(cd.pct, cd.left > 0 ? 4 : 0)}%` }} />
      </div>
    </div>
  );
}

function Prep({ ok, icon: Icon, label, t }: { ok: boolean; icon: LucideIcon; label: string; t: Dict }) {
  return (
    <span
      title={`${label} · ${ok ? t.admin.prepReady : t.admin.prepMissing}`}
      className={cn(
        "inline-flex h-7 items-center gap-1.5 rounded-sm px-2 text-[12px] font-medium whitespace-nowrap",
        ok ? "border border-line-strong text-ink" : "border border-dashed border-line-strong text-ink-muted/80",
      )}
    >
      {ok ? <Check className="size-3.5" strokeWidth={2.2} /> : <Icon className="size-3.5" />}
      {label}
    </span>
  );
}

/** The trainee's own photo when they uploaded one, otherwise the first letter of their name. */
function Avatar({ name, src, className }: { name: string; src?: string; className?: string }) {
  return (
    <span
      className={cn(
        "grid shrink-0 place-items-center overflow-hidden rounded-full border border-line-strong bg-surface-sunken font-semibold text-ink",
        className,
      )}
    >
      {src ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={src} alt="" loading="lazy" className="size-full object-cover" />
      ) : (
        name.charAt(0)
      )}
    </span>
  );
}

async function List({ searchParams }: { searchParams: SP }) {
  const { locale, t } = await getI18n();
  const [{ live }, sp] = await Promise.all([staffGate(locale), searchParams]);
  const rows = live ? await listSubscribers({ q: one(sp.q), by: one(sp.by), status: one(sp.status), plan: one(sp.plan), sort: one(sp.sort) }) : [];
  const base = `/${locale}/admin/subscribers`;

  if (!rows.length) return <EmptyState icon={Users} title={t.admin.noSubscribers} sub={t.admin.noSubscribersSub} />;
  const photos = await avatarSrcs(rows.map((r) => r.avatarUrl));

  const planName = (s: SubRow) => (s ? (locale === "ar" ? s.plan.nameAr : s.plan.nameEn) : "—");
  const filter = filterMeta(t).find((f) => f.key === (one(sp.status) ?? ""));

  return (
    <>
      <p className="mb-3 flex items-center gap-2 font-mono text-[12px] text-ink-muted">
        <span className="text-ink">{fmt(t.admin.resultsCount, { n: formatNumber(rows.length, "en") })}</span>
        {filter && filter.key !== "" && (
          <>
            <span aria-hidden>·</span>
            <span className="text-ink">{filter.label}</span>
          </>
        )}
      </p>

      {/* mobile cards */}
      <ul className="grid gap-2.5 md:hidden">
        {rows.map((p) => {
          const s = p.subscriptions[0];
          return (
            <li key={p.id}>
              <Link
                href={`${base}/${p.id}`}
                className="block rounded-md border border-line bg-surface-raised p-4 transition-transform active:scale-[0.99]"
              >
                <div className="flex items-center gap-3">
                  <Avatar name={localName(p.fullName, p.fullNameEn, locale)} src={p.avatarUrl ? photos[p.avatarUrl] : undefined} className="size-11 text-[17px]" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold">{localName(p.fullName, p.fullNameEn, locale)}</p>
                    <p className="truncate text-[13px] text-ink-muted">
                      <span className="font-mono" dir="ltr">{memberId(p.memberCode)}</span> · {planName(s)}
                    </p>
                  </div>
                  <StatusPill sub={s} t={t} ready={!!p.courseId && !!p.dietPlanId} />
                </div>
                <div className="mt-3.5 flex items-end gap-3 border-t border-line pt-3">
                  <div className="min-w-0 flex-1">
                    <Remaining s={s} t={t} locale={locale} compact />
                  </div>
                  <div className="flex gap-1.5">
                    <Prep ok={!!p.courseId} icon={BookOpen} label={t.admin.prepCourse} t={t} />
                    <Prep ok={!!p.dietPlanId} icon={Salad} label={t.admin.prepDiet} t={t} />
                  </div>
                </div>
              </Link>
            </li>
          );
        })}
      </ul>

      {/* desktop table */}
      <div className="card hidden overflow-hidden md:block">
        <table className="w-full text-[15px]">
          <thead className="border-b border-line bg-surface-sunken text-ink-muted">
            <tr>
              <th className="mono-label px-5 py-3.5 text-start">{t.admin.colMember}</th>
              <th className="mono-label px-4 py-3.5 text-start">{t.admin.colPlan}</th>
              <th className="mono-label px-4 py-3.5 text-start">{t.admin.colStatus}</th>
              <th className="mono-label px-4 py-3.5 text-start">{t.admin.colEnds}</th>
              <th className="mono-label px-4 py-3.5 text-start">{t.admin.colPrep}</th>
              <th className="w-14" />
            </tr>
          </thead>
          <tbody>
            {rows.map((p) => {
              const s = p.subscriptions[0];
              return (
                <tr key={p.id} className="group border-t border-line/70 transition-colors first:border-t-0 hover:bg-surface-sunken/60">
                  <td className="px-5 py-3.5">
                    <Link href={`${base}/${p.id}`} className="flex items-center gap-3">
                      <Avatar name={localName(p.fullName, p.fullNameEn, locale)} src={p.avatarUrl ? photos[p.avatarUrl] : undefined} className="size-10 text-[16px]" />
                      <span className="min-w-0">
                        <span className="block truncate font-semibold">{localName(p.fullName, p.fullNameEn, locale)}</span>
                        <span className="block font-mono text-[12px] text-ink-muted">
                          <span dir="ltr">
                            {memberId(p.memberCode)}
                            {p.phone ? ` · ${p.phone}` : ""}
                          </span>
                        </span>
                      </span>
                    </Link>
                  </td>
                  <td className="px-4 py-3.5">
                    <span className="block">{planName(s)}</span>
                    {s && <span className="block font-mono text-[12px] text-ink-muted">{s.plan.durationDays} {t.common.days}</span>}
                  </td>
                  <td className="px-4 py-3.5">
                    <StatusPill sub={s} t={t} ready={!!p.courseId && !!p.dietPlanId} />
                  </td>
                  <td className="px-4 py-3.5">
                    <Remaining s={s} t={t} locale={locale} />
                  </td>
                  <td className="px-4 py-3.5">
                    <div className="flex gap-1.5">
                      <Prep ok={!!p.courseId} icon={BookOpen} label={t.admin.prepCourse} t={t} />
                      <Prep ok={!!p.dietPlanId} icon={Salad} label={t.admin.prepDiet} t={t} />
                    </div>
                  </td>
                  <td className="px-2 py-3.5 text-end">
                    <Link
                      href={`${base}/${p.id}`}
                      aria-label={localName(p.fullName, p.fullNameEn, locale)}
                      className="inline-grid size-11 place-items-center rounded-sm text-ink-muted transition-colors group-hover:bg-surface-sunken group-hover:text-ink"
                    >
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

function TilesSkeleton() {
  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-6">
      {Array.from({ length: 6 }, (_, i) => (
        <Skeleton key={i} className="h-[104px]" />
      ))}
    </div>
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
