"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense, useState } from "react";
import {
  BookOpen,
  ChartColumnIncreasing,
  ChevronRight,
  Dumbbell,
  Ellipsis,
  LayoutDashboard,
  Salad,
  Settings,
  Target,
  Users,
  Wheat,
  X,
} from "lucide-react";
import { useI18n } from "@/i18n/client";
import { Sidebar } from "@/components/ui/sidebar";
import { LangSwitch } from "@/components/ui/lang-switch";
import { LogoutButton } from "@/components/app/account-forms";
import { WebsiteLink } from "@/components/ui/website-link";
import { cn } from "@/lib/cn";

const all = [
  { key: "dashboard", href: "", icon: LayoutDashboard, group: "main" },
  { key: "subscribers", href: "/subscribers", icon: Users, group: "main" },
  { key: "courses", href: "/courses", icon: BookOpen, group: "training" },
  { key: "exercises", href: "/exercises", icon: Dumbbell, group: "training" },
  { key: "challenges", href: "/challenges", icon: Target, group: "training" },
  { key: "nutrition", href: "/nutrition", icon: Salad, group: "nutrition" },
  { key: "foods", href: "/foods", icon: Wheat, group: "nutrition" },
  { key: "analytics", href: "/analytics", icon: ChartColumnIncreasing, group: "reports" },
  { key: "settings", href: "/settings", icon: Settings, group: "system" },
] as const;
const primary = ["dashboard", "subscribers", "courses", "nutrition"];

/**
 * usePathname() is request data on dynamic routes (e.g. /admin/courses/[id]) under cacheComponents,
 * so the live nav streams in behind Suspense; the static shell shows the same nav with nothing highlighted.
 */
export function AdminNav() {
  return (
    <Suspense fallback={<AdminNavView pathname={null} />}>
      <AdminNavLive />
    </Suspense>
  );
}

function AdminNavLive() {
  return <AdminNavView pathname={usePathname()} />;
}

function AdminNavView({ pathname }: { pathname: string | null }) {
  const { locale, t } = useI18n();
  const [more, setMore] = useState(false);
  const base = `/${locale}/admin`;
  const isActive = (href: string) => pathname != null && (href === "" ? pathname === base : pathname.startsWith(base + href));

  return (
    <>
      <Sidebar
        sub={a(t)}
        items={all.map((it) => ({
          key: it.key,
          href: base + it.href,
          label: t.admin.nav[it.key],
          icon: it.icon,
          active: isActive(it.href),
          group: it.group,
          groupLabel: t.admin.navGroups[it.group],
        }))}
        footer={<LogoutButton buttonClassName="collapsed:px-0" />}
      />

      {/* Mobile tab bar */}
      <nav className="pb-safe fixed inset-x-0 bottom-0 z-40 border-t border-line bg-surface lg:hidden" style={{ viewTransitionName: "tab-bar" }}>
        <ul className="mx-auto grid h-16 max-w-md grid-cols-5">
          {all
            .filter((i) => primary.includes(i.key))
            .map((it) => {
              const Icon = it.icon;
              const active = isActive(it.href);
              return (
                <li key={it.key}>
                  <Link
                    href={base + it.href}
                    aria-current={active ? "page" : undefined}
                    className={cn(
                      "press relative flex h-full flex-col items-center justify-center gap-1 text-[11px]",
                      active ? "font-semibold text-ink" : "text-ink-muted",
                    )}
                  >
                    <span className={cn("absolute inset-x-4 top-0 h-0.5 origin-center bg-volt transition-transform duration-300 ease-[var(--ease-out-soft)]", active ? "scale-x-100" : "scale-x-0")} />
                    <Icon className={cn("size-[22px] transition-colors duration-200", active ? "text-ink" : "text-ink-muted")} />
                    <span className="max-w-full truncate px-1">{t.admin.navShort[it.key as keyof typeof t.admin.navShort]}</span>
                  </Link>
                </li>
              );
            })}
          <li>
            <button
              onClick={() => setMore(true)}
              aria-expanded={more}
              className={cn("flex h-full w-full flex-col items-center justify-center gap-1 text-[11px]", more ? "text-ink" : "text-ink-muted")}
            >
              <Ellipsis className="size-[22px]" />
              {t.admin.nav.more}
            </button>
          </li>
        </ul>
      </nav>

      {/* "More" sheet — shadow-lift reserved for sheets/modals */}
      {more && (
        <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal>
          <button className="absolute inset-0 bg-carbon/60 animate-fade" onClick={() => setMore(false)} aria-label={t.common.close} />
          <div className="pb-safe absolute inset-x-0 bottom-0 rounded-t-md border-t border-line bg-surface-raised p-4 shadow-lift animate-sheet-up">
            <div className="mb-2 flex items-center justify-between">
              <p className="mono-label text-ink-muted">{t.admin.nav.more}</p>
              <button onClick={() => setMore(false)} className="grid size-11 place-items-center" aria-label={t.common.close}>
                <X className="size-6" />
              </button>
            </div>
            <nav className="grid divide-y divide-line border-y border-line">
              {all
                .filter((i) => !primary.includes(i.key))
                .map((it, i, list) => {
                  const Icon = it.icon;
                  const active = isActive(it.href);
                  const label = (i === 0 || list[i - 1].group !== it.group) && t.admin.navGroups[it.group];
                  return [
                    label && (
                      <p key={`g-${it.group}`} className="mono-label pt-4 pb-2 text-ink-muted">
                        {label}
                      </p>
                    ),
                    <Link
                      key={it.key}
                      href={base + it.href}
                      onClick={() => setMore(false)}
                      className={cn("flex min-h-12 items-center gap-3 text-[17px]", active ? "font-semibold text-ink" : "text-ink")}
                    >
                      <Icon className="size-5 text-ink-muted" />
                      <span className="flex-1">{t.admin.nav[it.key]}</span>
                      <ChevronRight className="rtl-flip size-5 text-ink-muted" />
                    </Link>,
                  ];
                })}
              <WebsiteLink onClick={() => setMore(false)} />
            </nav>
            <div className="mt-3 grid grid-cols-2 gap-3">
              <LangSwitch className="justify-center border border-line-strong" />
              <LogoutButton />
            </div>
          </div>
        </div>
      )}
    </>
  );
}

const a = (t: { admin: { panel: string } }) => t.admin.panel;
