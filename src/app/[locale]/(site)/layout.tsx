import { Suspense } from "react";
import { SiteHeaderStatic, SiteHeaderWithAccount } from "@/components/site/site-header-account";
import { PreviewBanner } from "@/components/ui/preview-banner";
import { SeasonalEffects } from "@/components/site/seasonal";

export default function SiteLayout({ children }: LayoutProps<"/[locale]">) {
  return (
    <div className="relative min-h-dvh overflow-x-clip">
      <Suspense>
        <PreviewBanner />
      </Suspense>
      {/* Visitors see "Log in" straight from the static shell; a signed-in user's header streams in */}
      <Suspense fallback={<SiteHeaderStatic />}>
        <SiteHeaderWithAccount />
      </Suspense>
      {children}
      <Suspense>
        <SeasonalEffects />
      </Suspense>
    </div>
  );
}
