import { Fragment, Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowRight, House } from "lucide-react";
import { getI18n } from "@/i18n/server";
import type { Locale } from "@/i18n/config";
import { activeSeason, getSiteContent } from "@/lib/data/public";
import { getCurrentProfile } from "@/lib/auth";
import { LoginForm } from "@/components/forms/login-form";
import { Logo, LogoMark } from "@/components/ui/logo";
import { LangSwitch } from "@/components/ui/lang-switch";
import { PreviewBanner } from "@/components/ui/preview-banner";
import { Photo } from "@/components/ui/photo";
import { HoverHighlight } from "@/components/motion/hover-highlight";
import { PHOTOS } from "@/lib/photos";
import { SeasonalEffects } from "@/components/site/seasonal";
import { FestiveLights } from "@/components/site/festive";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t.common.login };
}

const d = (ms: number) => ({ "--d": `${ms}ms` }) as React.CSSProperties;

export default async function LoginPage() {
  const { locale, t } = await getI18n();
  const content = await getSiteContent();
  const whatsapp = content.whatsapp?.en || process.env.NEXT_PUBLIC_WHATSAPP_NUMBER || "";
  const titleWords = t.landing.heroTitle.split(" ");
  const welcomeWords = t.auth.welcomeBack.split(" ");
  const season = activeSeason(content);

  return (
    <div className="min-h-dvh">
      {/* Already signed in? Go straight to the right dashboard */}
      <Suspense>
        <RedirectIfSignedIn locale={locale} />
      </Suspense>
      <PreviewBanner />

      <div className="relative grid min-h-dvh lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)]">
        {/* ───────── Visual side ───────── */}
        <aside className="login-visual relative h-[40svh] min-h-80 overflow-hidden lg:sticky lg:top-0 lg:order-2 lg:h-dvh">
          <Photo
            src={PHOTOS.login.src}
            alt={locale === "ar" ? PHOTOS.login.ar : PHOTOS.login.en}
            preload
            sizes="(min-width: 1024px) 55vw, 100vw"
            className="absolute inset-0 border-0 bg-transparent"
            imgClassName="hero-photo object-[50%_30%]"
          />
          <div className="login-shade absolute inset-0" aria-hidden />
          <div className="grid-lines absolute inset-0 opacity-30" aria-hidden />
          {season === "christmas" && <FestiveLights className="absolute inset-x-0 top-0 max-lg:top-16" />}

          {/* Phones: the top bar sits on the photo */}
          <div className="relative flex items-center justify-between px-4 pt-safe pt-4 lg:hidden">
            <Link href={`/${locale}`} aria-label={t.brand.name} className="flex min-h-11 items-center">
              <Logo name={t.brand.name} />
            </Link>
            <TopActions locale={locale} homeLabel={t.nav.home} />
          </div>

          <div className="absolute inset-x-0 bottom-0 p-6 pb-12 md:p-10 md:pb-14 lg:p-14">
            <p className="hero-in mono-label flex items-center gap-3 text-ink/80" style={d(150)}>
              <span className="h-px w-10 bg-ink/80" aria-hidden />
              {t.landing.heroEyebrow}
            </p>
            <p className="login-title mt-4" aria-hidden>
              {titleWords.map((w, i) => (
                <Fragment key={i}>
                  <span className="hero-mask">
                    <span className="hero-word" style={d(260 + i * 110)}>
                      {w}
                    </span>
                  </span>
                  {i < titleWords.length - 1 && " "}
                </Fragment>
              ))}
            </p>
            <p className="hero-in mt-5 hidden max-w-md text-[17px] text-ink/75 lg:block" style={d(520)}>
              {t.brand.tagline}
            </p>
            <div className="hero-in mt-10 hidden gap-6 border-t border-ink/20 pt-5 lg:grid lg:grid-cols-3" style={d(680)}>
              {t.landing.pillars.map((p, i) => (
                <div key={p.t} className="flex gap-3">
                  <span className="font-mono text-[12px] text-accent" dir="ltr">
                    {String(i + 1).padStart(2, "0")}
                  </span>
                  <div>
                    <p className="text-[15px] font-bold">{p.t}</p>
                    <p className="mt-1 text-[13px] text-ink/60">{p.d}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </aside>

        {/* ───────── Form side ───────── */}
        <main className="relative z-10 -mt-6 flex flex-col rounded-t-[20px] border-t border-line bg-surface lg:order-1 lg:mt-0 lg:rounded-none lg:border-t-0">
          <div className="grid-lines pointer-events-none absolute inset-0 opacity-50" aria-hidden />
          <header className="relative hidden items-center justify-between px-10 pt-8 lg:flex xl:px-14">
            <Link href={`/${locale}`} aria-label={t.brand.name} className="flex min-h-11 items-center transition-opacity hover:opacity-80">
              <Logo name={t.brand.name} sub={t.brand.sub} />
            </Link>
            <TopActions locale={locale} homeLabel={t.nav.home} />
          </header>

          <div className="relative flex flex-1 items-center px-4 py-10 sm:px-8 lg:px-10 xl:px-14">
            <div className="mx-auto w-full max-w-md">
              <p className="hero-in mono-label flex items-center gap-3 text-ink-muted" style={d(200)}>
                <LogoMark className="h-3.5" />
                {t.auth.eyebrow}
              </p>
              <h1 className="mt-5 text-[40px] leading-[1.05] md:text-[52px]">
                {welcomeWords.map((w, i) => (
                  <Fragment key={i}>
                    <span className="hero-mask">
                      <span className="hero-word" style={d(300 + i * 100)}>
                        {w}
                      </span>
                    </span>
                    {i < welcomeWords.length - 1 && " "}
                  </Fragment>
                ))}
              </h1>
              <p className="hero-in mt-3 text-[16px] text-ink-muted" style={d(480)}>
                {t.auth.loginSub}
              </p>

              <div className="hero-in mt-10" style={d(600)}>
                <LoginForm whatsapp={whatsapp} />
              </div>

              {/* No account yet: the way in, made obvious */}
              <div className="hero-in mt-10" style={d(760)}>
                <div className="mb-5 flex items-center gap-4 text-ink-muted" aria-hidden>
                  <span className="h-px flex-1 bg-line" />
                  <span className="mono-label">{t.common.or}</span>
                  <span className="h-px flex-1 bg-line" />
                </div>
                <Link href={`/${locale}#plans`} className="subscribe-cta group relative flex items-center justify-between gap-4 overflow-hidden rounded-md border p-5">
                  <span className="subscribe-fill" aria-hidden />
                  <span className="relative min-w-0">
                    <span className="subscribe-muted block text-[14px]">{t.auth.noAccount}</span>
                    <span className="mt-1 block text-[22px] font-extrabold leading-tight">{t.landing.subscribeNow}</span>
                    <span className="subscribe-muted mt-1 block text-[14px]">{t.auth.subscribeSub}</span>
                  </span>
                  <span className="subscribe-arrow relative grid size-12 shrink-0 place-items-center rounded-sm">
                    <ArrowRight className="rtl-flip size-5" />
                  </span>
                </Link>
              </div>
            </div>
          </div>

          <footer className="relative flex items-center justify-between gap-4 px-4 pb-8 sm:px-8 lg:px-10 xl:px-14">
            <p className="font-mono text-[12px] text-ink-muted">
              © <Year /> {t.brand.name}
            </p>
            <p className="hidden text-[12px] text-ink-muted sm:block">{t.brand.sub}</p>
          </footer>
        </main>
      </div>
      <Suspense>
        <SeasonalEffects />
      </Suspense>
    </div>
  );
}

/** Home + language, with the gliding Volt plate on hover (same as the site header). */
function TopActions({ locale, homeLabel }: { locale: Locale; homeLabel: string }) {
  return (
    <HoverHighlight className="flex items-center gap-1" plateClassName="nav-plate">
      <Link href={`/${locale}`} data-hl className="nav-link relative z-10 inline-flex min-h-11 items-center gap-2 rounded-sm px-3 text-[15px] text-ink-muted">
        <House className="size-5" />
        <span className="hidden sm:inline">{homeLabel}</span>
      </Link>
      <span data-hl className="nav-link relative z-10 flex rounded-sm">
        <LangSwitch compact className="text-ink-muted" />
      </span>
    </HoverHighlight>
  );
}

async function RedirectIfSignedIn({ locale }: { locale: Locale }) {
  const profile = await getCurrentProfile();
  if (profile) redirect(profile.role === "TRAINEE" ? `/${locale}/app` : `/${locale}/admin`);
  return null;
}

async function Year() {
  "use cache";
  return <>{new Date().getFullYear()}</>;
}
