"use client";
import Link from "next/link";
import type { LucideIcon } from "lucide-react";
import { useI18n } from "@/i18n/client";
import { Logo } from "@/components/ui/logo";
import { LangSwitch } from "@/components/ui/lang-switch";
import { HoverHighlight } from "@/components/motion/hover-highlight";
import { useSidebar } from "@/components/ui/use-sidebar";
import { cn } from "@/lib/cn";

export type SidebarItem = { key: string; href: string; label: string; icon: LucideIcon; active: boolean };

/**
 * Desktop sidebar (lg+). Clicking the logo collapses it to icons and back.
 * Hovering an item shows a soft Volt plate that glides between items.
 */
export function Sidebar({ items, sub, footer }: { items: SidebarItem[]; sub?: string; footer?: React.ReactNode }) {
  const { t } = useI18n();
  const { collapsed, toggle } = useSidebar();
  const toggleLabel = collapsed ? t.common.expandMenu : t.common.collapseMenu;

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

      <HoverHighlight as="nav" className="mt-8 mx-3 grid grid-cols-1 overflow-x-clip overflow-y-auto border-t border-line">
        {items.map((it) => {
          const Icon = it.icon;
          return (
            <Link
              key={it.key}
              href={it.href}
              data-hl
              title={collapsed ? it.label : undefined}
              aria-label={collapsed ? it.label : undefined}
              aria-current={it.active ? "page" : undefined}
              className={cn(
                "press relative z-10 flex h-11 min-w-0 shrink-0 items-center gap-3 overflow-hidden border-b border-line ps-4 text-[15px] whitespace-nowrap",
                it.active ? "font-semibold text-ink" : "text-ink-muted hover:text-ink",
              )}
            >
              <span
                className={cn(
                  "absolute inset-y-2.5 start-0 w-0.5 origin-center bg-volt transition-transform duration-300",
                  it.active ? "scale-y-100" : "scale-y-0",
                )}
              />
              <Icon className="size-5 shrink-0" />
              <span className="transition-opacity duration-200 collapsed:opacity-0">{it.label}</span>
            </Link>
          );
        })}
      </HoverHighlight>

      <div className="mx-3 mt-auto grid gap-2 pt-4">
        <LangSwitch className="w-full justify-start gap-3 whitespace-nowrap ps-4 pe-0 [&>svg]:shrink-0 collapsed:[&>span]:opacity-0 [&>span]:transition-opacity" />
        {footer}
      </div>
    </aside>
  );
}
