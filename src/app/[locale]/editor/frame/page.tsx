import { Suspense } from "react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getDictionary, getI18n } from "@/i18n/server";
import { isLocale } from "@/i18n/config";
import { db } from "@/lib/db";
import { isPreview, requireStaff } from "@/lib/auth";
import { buildEditorData, splitRows, withOverrides } from "@/lib/site-editor";
import { Landing } from "@/components/site/landing";
import { SiteHeader } from "@/components/site/site-header";
import { headerContent } from "@/components/site/site-header-account";
import { SeasonalEffects } from "@/components/site/seasonal";
import { EditOverlay } from "@/components/editor/edit-overlay";

export const metadata: Metadata = { robots: { index: false } };

/**
 * The public home page exactly as visitors get it, but with the admin's drafts applied and every text, button,
 * photo and section marked for the editor's pencils. Shown inside the editor's frame.
 */
export default function EditorFramePage({ searchParams }: PageProps<"/[locale]/editor/frame">) {
  return (
    <Suspense>
      <Frame searchParams={searchParams} />
    </Suspense>
  );
}

async function Frame({ searchParams }: { searchParams: PageProps<"/[locale]/editor/frame">["searchParams"] }) {
  const [{ locale, t }, sp] = await Promise.all([getI18n(), searchParams]);
  const staff = await requireStaff(locale);
  if (staff && staff.role !== "ADMIN") redirect(`/${locale}/admin/settings`);
  // The editor's own words (labels, buttons) follow the admin's language, even while previewing the other one
  const ui = typeof sp.ui === "string" && isLocale(sp.ui) ? sp.ui : locale;
  const [rows, plans, testimonials] = isPreview
    ? [[], [], []]
    : await Promise.all([
        db.siteContent.findMany(),
        db.plan.findMany({ where: { isActive: true }, orderBy: [{ sortOrder: "asc" }, { price: "asc" }] }),
        db.testimonial.findMany({ where: { published: true }, orderBy: { sortOrder: "asc" }, take: 9 }),
      ]);
  const { preview } = splitRows(rows);
  const tt = withOverrides(t, preview, locale);
  const ar = getDictionary("ar");
  const en = getDictionary("en");
  const data = buildEditorData(rows, ui, { ar, en }, { ar: ar.admin.site.editor.visibility, en: en.admin.site.editor.visibility });
  const labels = getDictionary(ui).admin.site.editor;

  return (
    <div className="relative min-h-dvh overflow-x-clip" data-editor-frame>
      {/* No loading curtain inside the editor: it would cover the page after every publish */}
      <style>{`.page-loader{display:none!important}`}</style>
      <SiteHeader content={headerContent(tt, preview, true)} edit />
      <Landing locale={locale} t={tt} content={preview} plans={plans} testimonials={testimonials} edit />
      <SeasonalEffects />
      <EditOverlay data={data} labels={labels} ui={ui} settingsHref={`/${ui}/admin/settings`} />
    </div>
  );
}
