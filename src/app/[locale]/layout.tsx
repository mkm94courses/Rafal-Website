import type { Metadata, Viewport } from "next";
import { Cairo, JetBrains_Mono, Michroma } from "next/font/google";
import { notFound } from "next/navigation";
import { locale as rootLocale } from "next/root-params";
import { dirOf, isLocale, locales } from "@/i18n/config";
import { getI18n } from "@/i18n/server";
import { I18nProvider } from "@/i18n/client";
import { RevealObserver } from "@/components/motion/reveal-observer";
import { PageLoader } from "@/components/motion/page-loader";
import { Notifier } from "@/components/ui/notify";
import { TooltipLayer } from "@/components/ui/tooltip-layer";
import { LatinDigits } from "@/components/ui/latin-digits";
import { getSiteContent } from "@/lib/data/public";
import { fxAttributes, fxOn } from "@/lib/site-config";
import { preconnect } from "react-dom";
import "../globals.css";

// Type: Michroma (English, user's choice) · JetBrains Mono (data, brand) · Cairo (Arabic, user's choice)
// No auto Arial fallback: Arial carries Arabic glyphs, which would beat Cairo for Arabic words on English pages
const michroma = Michroma({ weight: "400", subsets: ["latin"], variable: "--font-michroma", display: "swap", adjustFontFallback: false });
const mono = JetBrains_Mono({ subsets: ["latin"], variable: "--font-jetbrains", display: "swap", adjustFontFallback: false });
const cairo = Cairo({ subsets: ["arabic", "latin"], variable: "--font-cairo", display: "swap" });

export function generateStaticParams() {
  return locales.map((locale) => ({ locale }));
}

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return {
    title: { default: `${t.brand.name} — ${t.brand.tagline}`, template: `%s · ${t.brand.name}` },
    description: t.landing.heroSub,
    applicationName: t.brand.name,
    appleWebApp: { capable: true, title: t.brand.name, statusBarStyle: "black-translucent" },
    formatDetection: { telephone: false },
  };
}

export const viewport: Viewport = {
  themeColor: "#131415",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  colorScheme: "dark",
};

export default async function RootLayout({ children }: LayoutProps<"/[locale]">) {
  // Only /ar and /en exist: anything else (/.env, /package.json, /wp-admin…) is a real 404, not the home page
  const raw = await rootLocale();
  if (!raw || !isLocale(raw)) notFound();
  const [{ locale, t }, content] = await Promise.all([getI18n(), getSiteContent()]);
  // Effects the admin switched off (Settings → Effects): CSS reads html[data-fx-*="off"]
  const fx = fxAttributes(content);
  const loader = fxOn(content, "loader");
  // Open the connection to the photo host early so images start downloading sooner
  preconnect("https://images.unsplash.com");
  return (
    <html
      lang={locale}
      dir={dirOf(locale)}
      data-theme="dark"
      // Without the loader nothing waits for the curtain: the page is "ready" from the first paint
      {...(loader ? {} : { "data-ready": "" })}
      {...fx}
      className={`${michroma.variable} ${mono.variable} ${cairo.variable}`}
    >
      <body className="min-h-dvh">
        <I18nProvider locale={locale} t={t}>
          {children}
          <Notifier />
          <TooltipLayer />
        </I18nProvider>
        <RevealObserver />
        <LatinDigits />
        {loader && <PageLoader name={t.brand.name} label={t.common.loading.replace(/…$/, "")} />}
      </body>
    </html>
  );
}
