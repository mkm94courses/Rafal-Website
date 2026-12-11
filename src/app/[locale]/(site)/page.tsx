import { getI18n } from "@/i18n/server";
import { getPublicPlans, getSiteContent, getTestimonials } from "@/lib/data/public";
import { withOverrides } from "@/lib/site-editor";
import { Landing } from "@/components/site/landing";

/** Visitors' home page: published content only (drafts live in the editor until the admin publishes them). */
export default async function HomePage() {
  const { locale, t } = await getI18n();
  const [content, plans, testimonials] = await Promise.all([getSiteContent(), getPublicPlans(), getTestimonials()]);
  return <Landing locale={locale} t={withOverrides(t, content, locale)} content={content} plans={plans} testimonials={testimonials} />;
}
