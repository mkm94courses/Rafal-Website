"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Apple, Dumbbell, House, TrendingUp, Trophy, UserRound } from "lucide-react";
import { useI18n } from "@/i18n/client";
import { Logo } from "@/components/ui/logo";
import { LangSwitch } from "@/components/ui/lang-switch";
import { cn } from "@/lib/cn";

const items = [
  { key: "home", href: "", icon: House },
  { key: "train", href: "/train", icon: Dumbbell },
  { key: "diet", href: "/diet", icon: Apple },
  { key: "progress", href: "/progress", icon: TrendingUp },
  { key: "challenges", href: "/challenges", icon: Trophy },
] as const;

export function TraineeNav() {
  const { locale, t } = useI18n();
  const pathname = usePathname();
  const base = `/${locale}/app`;
  const isActive = (href: string) => (href === "" ? pathname === base : pathname.startsWith(base + href));

  return (
    <>
      {/* Desktop sidebar */}
      <aside className="fixed inset-y-0 start-0 z-30 hidden w-64 flex-col border-e border-line bg-surface p-6 lg:flex">
        <Link href={`/${locale}`} className="mb-10 flex min-h-11 items-center">
          <Logo name={t.brand.name} sub={t.brand.sub} />
        </Link>
        <nav className="grid border-t border-line">
          {[...items, { key: "profile", href: "/profile", icon: UserRound }].map((it) => {
            const active = isActive(it.href);
            const Icon = it.icon;
            return (
              <Link
                key={it.key}
                href={base + it.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "relative flex h-12 items-center gap-3 border-b border-line text-[15px] transition-colors duration-150",
                  active ? "font-semibold text-ink" : "text-ink-muted hover:text-ink",
                )}
              >
                {active && <span className="absolute inset-y-3 -start-6 w-0.5 bg-volt" />}
                <Icon className="size-5" />
                {t.app.nav[it.key as keyof typeof t.app.nav]}
              </Link>
            );
          })}
        </nav>
        <div className="mt-auto">
          <LangSwitch className="w-full justify-start px-0" />
        </div>
      </aside>

      {/* Mobile tab bar — app style */}
      <nav className="pb-safe fixed inset-x-0 bottom-0 z-40 border-t border-line bg-surface lg:hidden">
        <ul className="mx-auto grid h-16 max-w-md grid-cols-5">
          {items.map((it) => {
            const active = isActive(it.href);
            const Icon = it.icon;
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
                  {t.app.nav[it.key]}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
    </>
  );
}
