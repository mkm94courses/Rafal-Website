import { getI18n } from "@/i18n/server";
import { getCurrentProfile } from "@/lib/auth";
import { SiteHeader } from "@/components/site/site-header";

/** Reads the session (request-time) and hands the header the right account actions. */
export async function SiteHeaderWithAccount() {
  const [{ locale }, profile] = await Promise.all([getI18n(), getCurrentProfile()]);
  return <SiteHeader account={profile ? { dashboard: profile.role === "TRAINEE" ? `/${locale}/app` : `/${locale}/admin` } : null} />;
}
