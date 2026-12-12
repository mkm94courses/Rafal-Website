import type { Locale } from "@/i18n/config";
import { formatDate, localName } from "@/i18n/config";
import type { Dict } from "@/i18n/dictionaries/ar";
import { LogoMark } from "@/components/ui/logo";
import { StatusBadge } from "@/components/admin/status-badge";
import { memberId } from "@/lib/member-id";

type Props = {
  locale: Locale;
  t: Dict;
  brand: string;
  member: { fullName: string; fullNameEn?: string | null; memberCode: number; username: string | null; createdAt: Date };
  /** signed URL of the trainee's profile photo, when they uploaded one */
  photo?: string | null;
  /** has both a course and a diet plan (a not-yet-active subscription then waits on activation) */
  ready?: boolean;
  sub?: {
    status: "PENDING" | "PREPARING" | "ACTIVE" | "PAUSED" | "EXPIRED";
    startDate: Date | null;
    endDate: Date | null;
    plan: { nameAr: string; nameEn: string };
  };
};

/**
 * The trainee's ID card: a credit-card-shaped identity, drawn after the
 * "ID card" mark (portrait on one side, details as lines on the other).
 */
export function MemberIdCard({ locale, t, brand, member, sub, photo, ready }: Props) {
  const a = t.admin;
  const code = memberId(member.memberCode);
  const date = (d?: Date | null) => (d ? formatDate(d, locale) : "—");

  return (
    <div className="member-card relative isolate aspect-[1.586] w-full max-w-[30rem] overflow-hidden rounded-[16px] border border-line-strong">
      <div className="grid-lines pointer-events-none absolute inset-0 -z-10 opacity-40" aria-hidden />
      <span className="member-card__glow pointer-events-none absolute -z-10" aria-hidden />
      <span className="member-card__shine pointer-events-none absolute inset-0" aria-hidden />

      <div className="flex h-full flex-col p-4 sm:p-5">
        {/* Brand row */}
        <div className="flex items-center gap-2">
          <LogoMark className="h-5" />
          <span className="text-[14px] font-bold">{brand}</span>
        </div>
        <span className="mt-3 h-[2px] w-12 rounded-full bg-volt" aria-hidden />

        {/* Portrait + identity */}
        <div className="mt-auto flex items-end gap-4">
          <Portrait initial={member.fullName.trim().charAt(0)} photo={photo} />
          <div className="min-w-0 flex-1 pb-0.5">
            <h1 className="truncate text-[20px] leading-tight sm:text-[24px]">{localName(member.fullName, member.fullNameEn, locale)}</h1>
            {member.fullNameEn && (
              <p className="mt-0.5 truncate text-[13px] text-ink-muted" dir={locale === "ar" ? "ltr" : "rtl"}>
                {locale === "ar" ? member.fullNameEn : member.fullName}
              </p>
            )}
            {member.username && (
              <p className="mt-1 truncate font-mono text-[12px] text-ink-muted">
                <bdi dir="ltr">@{member.username}</bdi>
              </p>
            )}
            <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2">
              <Field label={a.plan} value={sub ? (locale === "ar" ? sub.plan.nameAr : sub.plan.nameEn) : "—"} />
              <Field label={a.memberSince} value={date(member.createdAt)} />
              <Field label={t.app.started} value={date(sub?.startDate)} />
              <Field label={t.app.ends} value={date(sub?.endDate)} />
            </dl>
          </div>
        </div>

        {/* Code strip */}
        <div className="mt-4 flex items-end justify-between gap-3 border-t border-line pt-3">
          <div>
            <p className="text-[11px] text-ink-muted">{a.memberId}</p>
            <p className="font-mono text-[15px] tracking-[0.12em] text-ink">
              <bdi dir="ltr">{code}</bdi>
            </p>
          </div>
          <Barcode seed={member.memberCode} />
          <StatusBadge sub={sub} t={t} ready={ready} />
        </div>
      </div>
    </div>
  );
}

/** The trainee's photo, or a head-and-shoulders frame (as in the ID-card mark) with their initial in the head. */
function Portrait({ initial, photo }: { initial: string; photo?: string | null }) {
  if (photo)
    return (
      <div className="relative size-20 shrink-0 overflow-hidden rounded-[10px] border border-line-strong bg-surface-sunken sm:size-24">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={photo} alt="" className="size-full object-cover" />
      </div>
    );
  return (
    <div className="relative grid size-20 shrink-0 place-items-center overflow-hidden rounded-[10px] border border-line-strong bg-surface-sunken sm:size-24">
      <svg viewBox="0 0 96 96" className="absolute inset-0 size-full text-line-strong" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden>
        <path d="M14 98a34 30 0 0 1 68 0" />
      </svg>
      <span className="relative -mt-4 grid size-11 place-items-center rounded-full border border-volt/60 bg-volt/10 text-[22px] font-bold text-accent sm:size-12">
        {initial}
      </span>
    </div>
  );
}

function Field({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0">
      <dt className="text-[11px] text-ink-muted">{label}</dt>
      <dd className="truncate text-[13px] font-semibold">{value}</dd>
    </div>
  );
}

/** Decorative barcode derived from the member number: same member, same bars. */
function Barcode({ seed }: { seed: number }) {
  const bars: { x: number; w: number }[] = [];
  let x = 0;
  let n = seed * 2654435761;
  for (let i = 0; i < 26; i++) {
    n = (n ^ (n >>> 13)) * 1274126177;
    const w = 1 + (Math.abs(n) % 3);
    bars.push({ x, w });
    x += w + 1 + (Math.abs(n >> 5) % 2);
  }
  return (
    <svg viewBox={`0 0 ${x} 24`} preserveAspectRatio="none" className="hidden h-7 w-24 text-ink/70 sm:block" aria-hidden>
      {bars.map((b, i) => (
        <rect key={i} x={b.x} y="0" width={b.w} height="24" fill="currentColor" />
      ))}
    </svg>
  );
}
