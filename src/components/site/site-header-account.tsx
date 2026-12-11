import { getI18n } from "@/i18n/server";
import type { Dict } from "@/i18n/dictionaries/ar";
import { getCurrentProfile } from "@/lib/auth";
import { getSiteContent } from "@/lib/data/public";
import { isShown } from "@/lib/site-config";
import { withOverrides, type ContentMap } from "@/lib/site-editor";
import { SiteHeader, type HeaderContent } from "@/components/site/site-header";

/** The admin's labels and switches for the header, from (published or draft) site content. `t` already has the overrides. */
export function headerContent(t: Dict, content: ContentMap, edit = false): HeaderContent {
  const all = ["home", "coach", "results", "plans", "offers", "contact"] as const;
  return {
    labels: Object.fromEntries(all.map((s) => [s, t.nav[s]])) as HeaderContent["labels"],
    login: t.common.login,
    subscribeNow: t.landing.subscribeNow,
    hidden: edit ? [] : all.filter((s) => s !== "home" && !isShown(content, `landing.${s}`)),
    floatingCta: isShown(content, "landing.floatingCta"),
  };
}

async function publishedHeader() {
  const [{ locale, t }, content] = await Promise.all([getI18n(), getSiteContent()]);
  return headerContent(withOverrides(t, content, locale), content);
}

/** Static shell version (visitors): published labels, "Log in". */
export async function SiteHeaderStatic() {
  return <SiteHeader content={await publishedHeader()} />;
}

/** Reads the session (request-time) and hands the header the right account actions. */
export async function SiteHeaderWithAccount() {
  const [{ locale }, profile, content] = await Promise.all([getI18n(), getCurrentProfile(), publishedHeader()]);
  return <SiteHeader content={content} account={profile ? { dashboard: profile.role === "TRAINEE" ? `/${locale}/app` : `/${locale}/admin` } : null} />;
}
