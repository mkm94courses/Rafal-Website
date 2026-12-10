"use client";
import Link from "next/link";
import { ArrowUpRight, House } from "lucide-react";
import { useI18n } from "@/i18n/client";
import { cn } from "@/lib/cn";

/**
 * "Main website" link for the dashboards. `variant="sidebar"` is the card at the foot of the desktop
 * sidebar (shrinks to its icon when the sidebar is collapsed); `variant="row"` is a menu/list row.
 */
export function WebsiteLink({ variant = "row", className, onClick }: { variant?: "sidebar" | "row"; className?: string; onClick?: () => void }) {
  const { locale, t } = useI18n();
  const href = `/${locale}`;

  if (variant === "row")
    return (
      <Link href={href} onClick={onClick} className={cn("site-link group flex min-h-12 items-center gap-3 text-[17px]", className)}>
        <House className="size-5 text-ink-muted transition-colors group-hover:text-accent" />
        <span className="flex-1">{t.common.website}</span>
        <ArrowUpRight className="site-link__arrow rtl-flip size-5 text-ink-muted" />
      </Link>
    );

  return (
    <Link
      href={href}
      title={t.common.website}
      aria-label={t.common.website}
      className={cn(
        "site-link site-card group relative flex h-14 items-center gap-3 overflow-hidden rounded-sm border border-line ps-3 pe-3 whitespace-nowrap",
        "collapsed:h-11 collapsed:justify-center collapsed:border-transparent collapsed:ps-0 collapsed:pe-0",
        className,
      )}
    >
      <span className="site-card__icon relative grid size-8 shrink-0 place-items-center rounded-[6px] bg-volt text-on-volt">
        <House className="size-[17px]" />
      </span>
      <span className="relative min-w-0 flex-1 leading-tight collapsed:hidden">
        <span className="block text-[14px] font-semibold text-ink">{t.common.website}</span>
        <span className="block truncate text-[12px] text-ink-muted">{t.common.websiteSub}</span>
      </span>
      <ArrowUpRight className="site-link__arrow rtl-flip relative size-4 shrink-0 text-ink-muted collapsed:hidden" />
    </Link>
  );
}
