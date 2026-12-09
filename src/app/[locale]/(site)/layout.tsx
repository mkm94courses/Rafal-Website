import { Suspense } from "react";
import { SiteHeader } from "@/components/site/site-header";
import { PreviewBanner } from "@/components/ui/preview-banner";

export default function SiteLayout({ children }: LayoutProps<"/[locale]">) {
  return (
    <div className="relative min-h-dvh overflow-x-clip">
      <Suspense>
        <PreviewBanner />
      </Suspense>
      <SiteHeader />
      {children}
    </div>
  );
}
