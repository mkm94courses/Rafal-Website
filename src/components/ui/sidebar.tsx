"use client";
import Link from "next/link";
import type { LucideIcon } from "lucide-react";
import { useI18n } from "@/i18n/client";
import { Logo } from "@/components/ui/logo";
import { LangSwitch } from "@/components/ui/lang-switch";
import { WebsiteLink } from "@/components/ui/website-link";
import { HoverHighlight } from "@/components/motion/hover-highlight";
import { useSidebar } from "@/components/ui/use-sidebar";
import { cn } from "@/lib/cn";

/**
 * `group`: consecutive items sharing a group are set apart from the next group by a gap;
 * `groupLabel` (on any item of the group) turns that gap into a small heading.
 */
export type SidebarItem = {
  key: string;
  href: string;
  label: string;
  icon: LucideIcon;
  active: boolean;
  group?: string;
  groupLabel?: string;
};

/**
 * Desktop sidebar (lg+). Clicking the logo collapses it to icons and back.
 * Hovering an item shows a soft Volt plate that glides between items.
 */
export function Sidebar({ items, sub, footer }: { items: SidebarItem[]; sub?: string; footer?: React.ReactNode }) {
  const { t } = useI18n();
  const { collapsed, toggle } = useSidebar();
  const toggleLabel = collapsed ? t.common.expandMenu : t.common.collapseMenu;
  const grouped = items.some((it) => it.group);

  return (
    <aside
      className={cn(
        "fixed inset-y-0 start-0 z-30 hidden w-(--sidebar-w) flex-col overflow-hidden border-e border-line bg-surface py-6 lg:flex",
        "transition-[width] duration-300 ease-[var(--ease-out-soft)]",
      )}
    >
      <button
        type="button"
        onClick={toggle}
        aria-label={toggleLabel}
        aria-expanded={!collapsed}
        title={toggleLabel}
        className="press mx-3 flex h-13 items-center rounded-sm ps-3.5 transition-colors duration-200 hover:bg-volt-soft collapsed:justify-center collapsed:ps-0"
      >
        {/* Collapsed: the wordmark is removed so the mark sits dead-centre over the icon column */}
        <Logo name={t.brand.name} sub={sub} className="collapsed:gap-0 collapsed:[&>span:last-child]:hidden" />
      </button>

      <HoverHighlight
        as="nav"
        className={cn("mx-3 grid grid-cols-1 overflow-x-clip overflow-y-auto", grouped ? "mt-3" : "mt-8 border-t border-line")}
      >
        {items.map((it, i) => {
          const Icon = it.icon;
          const groupStart = grouped && (i === 0 || items[i - 1].group !== it.group);
          return [
            groupStart &&
              (it.groupLabel ? (
                // Collapsed: the heading keeps its height (no jump) and fades, leaving a gap between groups
                <p
                  key={`g-${it.group}`}
                  aria-hidden={collapsed || undefined}
                  className="mono-label flex h-9 shrink-0 items-end border-b border-line ps-4 pb-1.5 whitespace-nowrap text-ink-muted transition-opacity duration-200 collapsed:opacity-0"
                >
                  {it.groupLabel}
                </p>
              ) : (
                <span key={`g-${it.group}`} aria-hidden className={cn("block shrink-0 border-b border-line", i > 0 && "h-3")} />
              )),
            <Link
              key={it.key}
              href={it.href}
              data-hl
              title={collapsed ? it.label : undefined}
              aria-label={collapsed ? it.label : undefined}
              aria-current={it.active ? "page" : undefined}
              className={cn(
                grouped ? "h-10" : "h-11",
                "press relative z-10 flex min-w-0 shrink-0 items-center gap-3 overflow-hidden border-b border-line ps-4 text-[15px] whitespace-nowrap",
                it.active ? "font-semibold text-ink" : "text-ink-muted hover:text-ink",
              )}
            >
              <Icon className={cn("size-5 shrink-0 transition-colors duration-200", it.active && "text-accent")} />
              <span className="transition-opacity duration-200 collapsed:opacity-0">{it.label}</span>
            </Link>,
          ];
        })}
      </HoverHighlight>

      <div className="mx-3 mt-auto grid gap-2 pt-4">
        <WebsiteLink variant="sidebar" />
        <LangSwitch className="w-full justify-start gap-3 whitespace-nowrap ps-4 pe-0 [&>svg]:shrink-0 collapsed:[&>span]:opacity-0 [&>span]:transition-opacity" />
        {footer}
      </div>
    </aside>
  );
}
