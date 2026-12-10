import { Suspense } from "react";
import type { Metadata } from "next";
import { getI18n } from "@/i18n/server";
import { getPublicPlans, getSiteContent } from "@/lib/data/public";
import { SubscribeFlow, type FlowPlan } from "@/components/forms/subscribe-flow";
import { TopBar } from "@/components/ui/top-bar";
import { EmptyState, Skeleton } from "@/components/ui/misc";
import { Tag } from "lucide-react";
import { PreviewBanner } from "@/components/ui/preview-banner";
import { HomeExitButton, LeaveGuardProvider } from "@/components/forms/leave-guard";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t.subscribe.title };
}

export default async function SubscribePage({ searchParams }: PageProps<"/[locale]/subscribe">) {
  const { locale, t } = await getI18n();
  return (
    <LeaveGuardProvider>
      <div className="min-h-dvh">
        <PreviewBanner />
        <TopBar start={<HomeExitButton />} title={t.subscribe.title} locale={locale} />
        <div className="pt-6">
          <Suspense fallback={<FlowSkeleton />}>
            <Flow searchParams={searchParams} />
          </Suspense>
        </div>
      </div>
    </LeaveGuardProvider>
  );
}

async function Flow({ searchParams }: { searchParams: PageProps<"/[locale]/subscribe">["searchParams"] }) {
  const { locale, t } = await getI18n();
  const [{ plan }, plans, content] = await Promise.all([searchParams, getPublicPlans(), getSiteContent()]);
  const options: FlowPlan[] = plans.map((p) => ({ slug: p.slug, nameAr: p.nameAr, nameEn: p.nameEn, price: p.price, isOffer: p.isOffer }));
  if (!options.length) {
    return (
      <div className="container-site max-w-2xl">
        <EmptyState icon={Tag} title={t.landing.plansEmpty} />
      </div>
    );
  }
  void locale;
  return (
    <SubscribeFlow
      plans={options}
      initialSlug={typeof plan === "string" ? plan : undefined}
      whatsapp={content.whatsapp?.en || process.env.NEXT_PUBLIC_WHATSAPP_NUMBER || ""}
    />
  );
}

function FlowSkeleton() {
  return (
    <div className="container-site grid max-w-2xl gap-4">
      <Skeleton className="h-16" />
      <Skeleton className="h-8 w-2/3" />
      <Skeleton className="h-40" />
      <Skeleton className="h-56" />
    </div>
  );
}
