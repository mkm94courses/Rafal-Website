import type { Metadata } from "next";
import { getI18n } from "@/i18n/server";
import { getSiteContent } from "@/lib/data/public";
import { LoginForm } from "@/components/forms/login-form";
import { LogoBadge } from "@/components/ui/logo";
import { TopBar } from "@/components/ui/top-bar";
import { PreviewBanner } from "@/components/ui/preview-banner";
import { Photo } from "@/components/ui/photo";
import { PHOTOS } from "@/lib/photos";
import { Eyebrow } from "@/components/ui/misc";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t.common.login };
}

export default async function LoginPage() {
  const { locale, t } = await getI18n();
  const content = await getSiteContent();
  return (
    <div className="min-h-dvh">
      <PreviewBanner />
      <TopBar backHref={`/${locale}`} locale={locale} />
      <main className="container-site grid min-h-[calc(100dvh-4rem)] items-center gap-12 py-10 lg:grid-cols-12">
        <div className="intro hidden lg:col-span-6 lg:block">
          <Eyebrow>{t.landing.heroEyebrow}</Eyebrow>
          <p className="mt-4 text-[72px] font-extrabold leading-[0.95] text-steel">{t.landing.heroTitle}</p>
          <Photo
            src={PHOTOS.login.src}
            alt={locale === "ar" ? PHOTOS.login.ar : PHOTOS.login.en}
            intro
            preload
            sizes="560px"
            className="mt-8 aspect-[16/10]"
          />
        </div>

        <div className="intro mx-auto w-full max-w-md lg:col-span-5 lg:col-start-8">
          <div className="rule mb-8">
            <LogoBadge />
            <h1 className="mt-6 text-[40px]">{t.auth.welcomeBack}</h1>
            <p className="mt-2 text-[15px] text-ink-muted">{t.auth.loginSub}</p>
          </div>
          <LoginForm whatsapp={content.whatsapp?.en || process.env.NEXT_PUBLIC_WHATSAPP_NUMBER || ""} />
        </div>
      </main>
    </div>
  );
}
