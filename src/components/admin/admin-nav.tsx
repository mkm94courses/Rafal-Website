"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import {
  Apple,
  BookOpen,
  ChartPie,
  ChevronRight,
  Dumbbell,
  Ellipsis,
  LayoutDashboard,
  Salad,
  Settings,
  Trophy,
  Users,
  X,
} from "lucide-react";
import { useI18n } from "@/i18n/client";
import { Logo } from "@/components/ui/logo";
import { LangSwitch } from "@/components/ui/lang-switch";
import { LogoutButton } from "@/components/app/account-forms";
import { cn } from "@/lib/cn";

const all = [
  { key: "dashboard", href: "", icon: LayoutDashboard },
  { key: "subscribers", href: "/subscribers", icon: Users },
  { key: "courses", href: "/courses", icon: BookOpen },
  { key: "exercises", href: "/exercises", icon: Dumbbell },
  { key: "nutrition", href: "/nutrition", icon: Salad },
  { key: "foods", href: "/foods", icon: Apple },
  { key: "challenges", href: "/challenges", icon: Trophy },
  { key: "analytics", href: "/analytics", icon: ChartPie },
  { key: "settings", href: "/settings", icon: Settings },
] as const;
const primary = ["dashboard", "subscribers", "courses", "nutrition"];

export function AdminNav() {
  const { locale, t } = useI18n();
  const pathname = usePathname();
  const [more, setMore] = useState(false);
  const base = `/${locale}/admin`;
  const isActive = (href: string) => (href === "" ? pathname === base : pathname.startsWith(base + href));

  return (
    <>
      <aside className="fixed inset-y-0 start-0 z-30 hidden w-64 flex-col border-e border-line bg-surface p-6 lg:flex">
        <Link href={base} className="flex min-h-11 items-center">
          <Logo name={t.brand.name} sub={a(t)} />
        </Link>
        <nav className="mt-8 grid overflow-y-auto border-t border-line">
          {all.map((it) => {
            const Icon = it.icon;
            const active = isActive(it.href);
            return (
              <Link
                key={it.key}
                href={base + it.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "relative flex h-11 shrink-0 items-center gap-3 border-b border-line text-[15px] transition-colors duration-150",
                  active ? "font-semibold text-ink" : "text-ink-muted hover:text-ink",
                )}
              >
                {active && <span className="absolute inset-y-2.5 -start-6 w-0.5 bg-volt" />}
                <Icon className="size-5" />
                {t.admin.nav[it.key]}
              </Link>
            );
          })}
        </nav>
        <div className="mt-auto grid gap-2 pt-4">
          <LangSwitch className="w-full justify-start px-0" />
          <LogoutButton />
        </div>
      </aside>

      {/* Mobile tab bar */}
      <nav className="pb-safe fixed inset-x-0 bottom-0 z-40 border-t border-line bg-surface lg:hidden">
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
                      "relative flex h-full flex-col items-center justify-center gap-1 text-[11px] transition-colors duration-150",
                      active ? "font-semibold text-ink" : "text-ink-muted",
                    )}
                  >
                    {active && <span className="absolute inset-x-4 top-0 h-0.5 bg-volt" />}
                    <Icon className="size-[22px]" />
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
          <div className="pb-safe absolute inset-x-0 bottom-0 rounded-t-md border-t border-line bg-surface-raised p-4 shadow-lift animate-fade">
            <div className="mb-2 flex items-center justify-between">
              <p className="mono-label text-ink-muted">{t.admin.nav.more}</p>
              <button onClick={() => setMore(false)} className="grid size-11 place-items-center" aria-label={t.common.close}>
                <X className="size-6" />
              </button>
            </div>
            <nav className="grid divide-y divide-line border-y border-line">
              {all
                .filter((i) => !primary.includes(i.key))
                .map((it) => {
                  const Icon = it.icon;
                  const active = isActive(it.href);
                  return (
                    <Link
                      key={it.key}
                      href={base + it.href}
                      onClick={() => setMore(false)}
                      className={cn("flex min-h-12 items-center gap-3 text-[17px]", active ? "font-semibold text-ink" : "text-ink")}
                    >
                      <Icon className="size-5 text-ink-muted" />
                      <span className="flex-1">{t.admin.nav[it.key]}</span>
                      <ChevronRight className="rtl-flip size-5 text-ink-muted" />
                    </Link>
                  );
                })}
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
