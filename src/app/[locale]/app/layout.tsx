import type { Metadata } from "next";
import { TraineeNav } from "@/components/app/trainee-nav";
import { PreviewBanner } from "@/components/ui/preview-banner";

export const metadata: Metadata = { robots: { index: false } };

export default function TraineeLayout({ children }: LayoutProps<"/[locale]/app">) {
  return (
    <div className="min-h-dvh transition-[padding] duration-300 ease-[var(--ease-out-soft)] lg:ps-(--sidebar-w)">
      <PreviewBanner />
      <TraineeNav />
      <div className="mx-auto w-full max-w-5xl px-4 pb-32 pt-safe md:px-8 lg:px-12 lg:pb-12">{children}</div>
    </div>
  );
}
