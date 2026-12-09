import type { Metadata } from "next";
import { AdminNav } from "@/components/admin/admin-nav";
import { PreviewBanner } from "@/components/ui/preview-banner";

export const metadata: Metadata = { robots: { index: false } };

export default function AdminLayout({ children }: LayoutProps<"/[locale]/admin">) {
  return (
    <div className="min-h-dvh lg:ps-64">
      <PreviewBanner />
      <AdminNav />
      <div className="pt-safe mx-auto w-full max-w-(--container-site) px-4 pb-32 pt-6 md:px-8 lg:px-12 lg:pb-12 lg:pt-10">{children}</div>
    </div>
  );
}
