"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowRight, Menu, X } from "lucide-react";
import { useI18n } from "@/i18n/client";
import { Logo } from "@/components/ui/logo";
import { LangSwitch } from "@/components/ui/lang-switch";
import { buttonClass } from "@/components/ui/button";
import { cn } from "@/lib/cn";

// Public page structure from the system flowchart (single page with sections)
const sections = ["home", "coach", "results", "plans", "offers", "contact"] as const;

export function SiteHeader() {
  const { locale, t } = useI18n();
  const [open, setOpen] = useState(false);
  const [pastHero, setPastHero] = useState(false);

  useEffect(() => {
    const onScroll = () => setPastHero(window.scrollY > 560);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <>
      <header className="pt-safe sticky top-0 z-40 border-b border-line bg-surface">
        <div className="container-site flex h-16 items-center justify-between gap-6">
          <Link href={`/${locale}`} aria-label={t.brand.name} className="flex min-h-11 items-center">
            <Logo name={t.brand.name} sub={t.brand.sub} />
          </Link>

          <nav className="hidden items-center gap-1 lg:flex">
            {sections.map((s) => (
              <a key={s} href={`#${s}`} className="flex min-h-11 items-center px-3 text-[15px] text-ink-muted transition-colors duration-150 hover:text-ink">
                {t.nav[s]}
              </a>
            ))}
          </nav>

          <div className="flex items-center gap-1">
            <LangSwitch className="hidden sm:inline-flex" />
            <Link href={`/${locale}/app`} className={buttonClass("ghost", "sm", "hidden sm:inline-flex")}>
              {t.nav.dashboard}
            </Link>
            <button
              onClick={() => setOpen(true)}
              className="grid size-11 place-items-center rounded-sm text-ink lg:hidden"
              aria-label="Menu"
              aria-expanded={open}
            >
              <Menu className="size-6" />
            </button>
          </div>
        </div>
      </header>

      {/* Mobile menu sheet — shadow-lift is reserved for this and modals */}
      {open && (
        <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal>
          <button className="absolute inset-0 bg-carbon/60 animate-fade" onClick={() => setOpen(false)} aria-label={t.common.close} />
          <div className="pb-safe absolute inset-x-0 bottom-0 rounded-t-md border-t border-line bg-surface-raised p-4 shadow-lift animate-fade">
            <div className="mb-2 flex items-center justify-between">
              <Logo name={t.brand.name} />
              <button onClick={() => setOpen(false)} className="grid size-11 place-items-center" aria-label={t.common.close}>
                <X className="size-6" />
              </button>
            </div>
            <nav className="grid divide-y divide-line border-y border-line">
              {sections.map((s) => (
                <a key={s} href={`#${s}`} onClick={() => setOpen(false)} className="flex min-h-12 items-center justify-between text-[17px]">
                  {t.nav[s]}
                  <ArrowRight className="rtl-flip size-5 text-ink-muted" />
                </a>
              ))}
              <Link href={`/${locale}/app`} className="flex min-h-12 items-center justify-between text-[17px]">
                {t.nav.dashboard}
                <ArrowRight className="rtl-flip size-5 text-ink-muted" />
              </Link>
            </nav>
            <LangSwitch className="mt-3 w-full justify-center" />
          </div>
        </div>
      )}

      {/* Floating CTA bar appears after the hero scrolls away (mobile) */}
      <div
        className={cn(
          "pb-safe fixed inset-x-0 bottom-0 z-30 border-t border-line bg-surface px-4 pt-3 transition-transform duration-150 lg:hidden",
          pastHero && !open ? "translate-y-0" : "translate-y-full",
        )}
      >
        <a href="#plans" className={buttonClass("primary", "md", "w-full")}>
          {t.landing.subscribeNow}
          <ArrowRight className="rtl-flip size-5" />
        </a>
      </div>
    </>
  );
}
