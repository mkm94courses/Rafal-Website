import { Suspense } from "react";
import { SiteHeader } from "@/components/site/site-header";
import { SiteHeaderWithAccount } from "@/components/site/site-header-account";
import { PreviewBanner } from "@/components/ui/preview-banner";
import { SeasonalEffects } from "@/components/site/seasonal";

export default function SiteLayout({ children }: LayoutProps<"/[locale]">) {
  return (
    <div className="relative min-h-dvh overflow-x-clip">
      <Suspense>
        <PreviewBanner />
      </Suspense>
      {/* Visitors see "Log in" straight from the static shell; a signed-in user's header streams in */}
      <Suspense fallback={<SiteHeader />}>
        <SiteHeaderWithAccount />
      </Suspense>
      {children}
      <Suspense>
        <SeasonalEffects />
      </Suspense>
    </div>
  );
}
