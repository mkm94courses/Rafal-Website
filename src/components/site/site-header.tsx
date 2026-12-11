"use client";
import Link from "next/link";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { ArrowRight, LayoutDashboard, LogIn, LogOut, Menu, X } from "lucide-react";
import { logout } from "@/app/actions/auth";
import { useI18n } from "@/i18n/client";
import { Logo } from "@/components/ui/logo";
import { LangSwitch } from "@/components/ui/lang-switch";
import { buttonClass } from "@/components/ui/button";
import { HoverHighlight } from "@/components/motion/hover-highlight";
import { sectionTop, smoothScrollTo } from "@/components/motion/smooth-scroll";
import { cn } from "@/lib/cn";

// Public page structure from the system flowchart (single page with sections)
const sections = ["home", "coach", "results", "plans", "offers", "contact"] as const;

/** `account` is null for visitors; for a signed-in user it carries where their dashboard is. */
export type HeaderAccount = { dashboard: string } | null;
type Section = (typeof sections)[number];
/** The admin's text and switches (Settings / live editor): link labels, hidden sections, the mobile CTA bar. */
export type HeaderContent = { labels: Record<Section, string>; login: string; subscribeNow: string; hidden: Section[]; floatingCta: boolean };

export function SiteHeader({ account = null, content, edit = false }: { account?: HeaderAccount; content?: HeaderContent; edit?: boolean }) {
  const { locale, t } = useI18n();
  const shown = sections.filter((s) => !content?.hidden.includes(s));
  const label = (s: Section) => content?.labels[s] || t.nav[s];
  const loginLabel = content?.login || t.common.login;
  const ed = (key: string) => (edit ? { "data-edit": key } : {});
  const [open, setOpen] = useState(false);
  const [pastHero, setPastHero] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [current, setCurrent] = useState<Section>("home");
  // While we glide to a section, the scroll spy stays quiet so the indicator doesn't flicker past others
  const spyLocked = useRef(false);
  const navRef = useRef<HTMLDivElement>(null);
  const [bar, setBar] = useState<{ left: number; width: number } | null>(null);

  useEffect(() => {
    const onScroll = () => {
      setPastHero(window.scrollY > 560);
      setScrolled(window.scrollY > 8);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  // Scroll spy: the section crossing the upper third of the viewport is "current"
  useEffect(() => {
    const els = sections.map((s) => document.getElementById(s)).filter((el): el is HTMLElement => !!el);
    const io = new IntersectionObserver(
      (entries) => {
        if (spyLocked.current) return;
        for (const e of entries) if (e.isIntersecting) setCurrent(e.target.id as (typeof sections)[number]);
      },
      { rootMargin: "-30% 0px -65% 0px" },
    );
    els.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, []);

  // Every in-page link (#coach, #plans…) glides to its section instead of jumping
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = (e.target as Element | null)?.closest?.('a[href^="#"]');
      const id = a?.getAttribute("href")?.slice(1);
      const el = id ? document.getElementById(id) : null;
      if (!el) return;
      e.preventDefault();
      setOpen(false);
      const isSection = (sections as readonly string[]).includes(id!);
      if (isSection) {
        spyLocked.current = true;
        setCurrent(id as (typeof sections)[number]);
      }
      history.replaceState(history.state, "", `#${id}`);
      // let the mobile sheet start closing (and release the scroll lock) first
      requestAnimationFrame(() =>
        smoothScrollTo(sectionTop(el), () => {
          spyLocked.current = false;
        }),
      );
    };
    document.addEventListener("click", onClick);
    return () => document.removeEventListener("click", onClick);
  }, []);

  // Active-section bar: measured from the current link, glides when the section changes
  useLayoutEffect(() => {
    const measure = () => {
      const link = navRef.current?.querySelector<HTMLElement>(`[data-section="${current}"]`);
      setBar(link ? { left: link.offsetLeft + 12, width: link.offsetWidth - 24 } : null);
    };
    measure();
    window.addEventListener("resize", measure);
    document.fonts?.ready.then(measure);
    return () => window.removeEventListener("resize", measure);
  }, [current]);

  // Lock page scroll while the sheet is open (native feel)
  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <>
      <header
        style={{ viewTransitionName: "site-header" }}
        {...(edit ? { "data-edit-section": "header" } : {})}
        className={cn(
          "pt-safe sticky top-0 z-40 border-b transition-[background-color,border-color] duration-300",
          scrolled ? "border-line bg-surface/85 backdrop-blur-md" : "border-transparent bg-transparent",
        )}
      >
        <div className="container-site flex h-16 items-center justify-between gap-6">
          <Link href={`/${locale}`} aria-label={t.brand.name} className="flex min-h-11 items-center">
            <Logo name={t.brand.name} sub={t.brand.sub} />
          </Link>

          <div ref={navRef} className="relative hidden lg:block">
            <HoverHighlight as="nav" className="flex items-center gap-0.5" plateClassName="nav-plate">
              {shown.map((s) => (
                <a
                  key={s}
                  href={`#${s}`}
                  {...ed(`t:nav.${s}`)}
                  data-hl
                  data-section={s}
                  aria-current={current === s ? "true" : undefined}
                  className={cn(
                    "nav-link relative z-10 flex min-h-10 items-center rounded-sm px-3.5 text-[15px]",
                    current === s ? "text-ink" : "text-ink-muted",
                  )}
                >
                  {label(s)}
                </a>
              ))}
            </HoverHighlight>
            {bar && <span aria-hidden className="nav-bar" style={{ left: bar.left, width: bar.width }} />}
          </div>

          <div className="flex items-center gap-1">
            <HoverHighlight className="hidden items-center gap-1 sm:flex" plateClassName="nav-plate">
              <span data-hl className="nav-link relative z-10 flex rounded-sm">
                <LangSwitch className="text-ink-muted" />
              </span>
              {account ? (
                <>
                  <Link href={account.dashboard} data-hl className={buttonClass("ghost", "sm", "nav-link relative z-10 text-ink")}>
                    <LayoutDashboard className="size-4.5" />
                    {t.nav.dashboard}
                  </Link>
                  <form action={logout} className="flex">
                    <input type="hidden" name="locale" value={locale} />
                    <button type="submit" data-hl className={buttonClass("ghost", "sm", "nav-link relative z-10 text-ink-muted")}>
                      <LogOut className="rtl-flip size-4.5" />
                      {t.common.logout}
                    </button>
                  </form>
                </>
              ) : (
                <Link href={`/${locale}/login`} {...ed("t:common.login")} data-hl className={buttonClass("secondary", "sm", "nav-link relative z-10 ms-1 border-ink/30")}>
                  <LogIn className="rtl-flip size-4.5" />
                  {loginLabel}
                </Link>
              )}
            </HoverHighlight>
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
          <button className="absolute inset-0 bg-carbon/60 animate-fade backdrop-blur-[2px]" onClick={() => setOpen(false)} aria-label={t.common.close} />
          <div className="pb-safe animate-sheet-up absolute inset-x-0 bottom-0 rounded-t-md border-t border-line bg-surface-raised p-4 shadow-lift">
            <div className="mx-auto mb-2 h-1 w-10 rounded-full bg-line-strong" aria-hidden />
            <div className="mb-2 flex items-center justify-between">
              <Logo name={t.brand.name} />
              <button onClick={() => setOpen(false)} className="grid size-11 place-items-center" aria-label={t.common.close}>
                <X className="size-6" />
              </button>
            </div>
            <nav className="grid divide-y divide-line border-y border-line">
              {shown.map((s) => (
                <a
                  key={s}
                  href={`#${s}`}
                  onClick={() => setOpen(false)}
                  className={cn("sheet-link press flex min-h-12 items-center justify-between rounded-sm px-2 text-[17px]", current === s && "text-accent")}
                >
                  {label(s)}
                  <ArrowRight className="rtl-flip size-5 text-ink-muted" />
                </a>
              ))}
              {account ? (
                <>
                  <Link href={account.dashboard} className="sheet-link press flex min-h-12 items-center justify-between rounded-sm px-2 text-[17px]">
                    <span className="flex items-center gap-3">
                      <LayoutDashboard className="size-5 text-ink-muted" />
                      {t.nav.dashboard}
                    </span>
                    <ArrowRight className="rtl-flip size-5 text-ink-muted" />
                  </Link>
                  <form action={logout}>
                    <input type="hidden" name="locale" value={locale} />
                    <button type="submit" className="sheet-link press flex min-h-12 w-full items-center gap-3 rounded-sm px-2 text-[17px] text-ink-muted">
                      <LogOut className="rtl-flip size-5" />
                      {t.common.logout}
                    </button>
                  </form>
                </>
              ) : (
                <Link href={`/${locale}/login`} className="sheet-link press flex min-h-12 items-center justify-between rounded-sm px-2 text-[17px]">
                  <span className="flex items-center gap-3">
                    <LogIn className="rtl-flip size-5 text-ink-muted" />
                    {loginLabel}
                  </span>
                  <ArrowRight className="rtl-flip size-5 text-ink-muted" />
                </Link>
              )}
            </nav>
            <LangSwitch className="mt-3 w-full justify-center" />
          </div>
        </div>
      )}

      {/* Floating CTA bar appears after the hero scrolls away (mobile) */}
      {content?.floatingCta !== false && (
      <div
        className={cn(
          "pb-safe fixed inset-x-0 bottom-0 z-30 border-t border-line bg-surface/90 px-4 pt-3 backdrop-blur-md transition-transform duration-500 ease-[var(--ease-out-soft)] lg:hidden",
          pastHero && !open ? "translate-y-0" : "translate-y-full",
        )}
      >
        <a href="#plans" className={buttonClass("primary", "md", "w-full")}>
          {content?.subscribeNow || t.landing.subscribeNow}
          <ArrowRight className="rtl-flip size-5" />
        </a>
      </div>
      )}
    </>
  );
}
