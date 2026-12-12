"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense } from "react";
import { ChartSpline, CircleUserRound, Dumbbell, House, Target, Utensils } from "lucide-react";
import { useI18n } from "@/i18n/client";
import { Sidebar } from "@/components/ui/sidebar";
import { LogoutButton } from "@/components/app/account-forms";
import { cn } from "@/lib/cn";

const items = [
  { key: "home", href: "", icon: House },
  { key: "train", href: "/train", icon: Dumbbell },
  { key: "diet", href: "/diet", icon: Utensils },
  { key: "progress", href: "/progress", icon: ChartSpline },
  { key: "challenges", href: "/challenges", icon: Target },
] as const;

/** See AdminNav: the live nav streams in behind Suspense; the static shell shows it with nothing highlighted. */
export function TraineeNav({ hidden = [] }: { hidden?: string[] }) {
  return (
    <Suspense fallback={<TraineeNavView pathname={null} hidden={hidden} />}>
      <TraineeNavLive hidden={hidden} />
    </Suspense>
  );
}

function TraineeNavLive({ hidden }: { hidden: string[] }) {
  return <TraineeNavView pathname={usePathname()} hidden={hidden} />;
}

/** `hidden`: sections the admin switched off (Settings → Show & hide). */
function TraineeNavView({ pathname, hidden }: { pathname: string | null; hidden: string[] }) {
  const { locale, t } = useI18n();
  const shown = items.filter((it) => !hidden.includes(it.key));
  const base = `/${locale}/app`;
  const isActive = (href: string) => pathname != null && (href === "" ? pathname === base : pathname.startsWith(base + href));

  return (
    <>
      {/* Desktop sidebar */}
      <Sidebar
        sub={t.brand.sub}
        items={[...shown, { key: "profile", href: "/profile", icon: CircleUserRound } as const].map((it) => ({
          key: it.key,
          href: base + it.href,
          label: t.app.nav[it.key],
          icon: it.icon,
          active: isActive(it.href),
        }))}
        footer={<LogoutButton buttonClassName="collapsed:px-0" />}
      />

      {/* Mobile tab bar — app style */}
      <nav className="pb-safe fixed inset-x-0 bottom-0 z-40 border-t border-line bg-surface lg:hidden" style={{ viewTransitionName: "tab-bar" }}>
        <ul className="mx-auto grid h-16 max-w-md" style={{ gridTemplateColumns: `repeat(${shown.length}, minmax(0, 1fr))` }}>
          {shown.map((it) => {
            const active = isActive(it.href);
            const Icon = it.icon;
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
