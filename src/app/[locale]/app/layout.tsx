import type { Metadata } from "next";
import { TraineeNav } from "@/components/app/trainee-nav";
import { PreviewBanner } from "@/components/ui/preview-banner";
import { getSiteContent } from "@/lib/data/public";
import { APP_PAGES, isShown } from "@/lib/site-config";

export const metadata: Metadata = { robots: { index: false } };

export default async function TraineeLayout({ children }: LayoutProps<"/[locale]/app">) {
  const content = await getSiteContent();
  const hidden = APP_PAGES.filter((p) => !isShown(content, `app.${p}`));
  return (
    <div className="min-h-dvh transition-[padding] duration-300 ease-[var(--ease-out-soft)] lg:ps-(--sidebar-w)">
      <PreviewBanner />
      <TraineeNav hidden={hidden} />
      <div className="mx-auto w-full max-w-5xl px-4 pb-32 pt-safe md:px-8 lg:px-12 lg:pb-12">{children}</div>
    </div>
  );
}
