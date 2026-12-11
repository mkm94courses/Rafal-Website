import { Suspense } from "react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getDictionary, getI18n } from "@/i18n/server";
import { db } from "@/lib/db";
import { isPreview, requireStaff } from "@/lib/auth";
import { buildEditorData } from "@/lib/site-editor";
import { EditorShell } from "@/components/editor/editor-shell";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t.admin.site.editor.title, robots: { index: false } };
}

/** Live site editor (admin only): toolbar + the site itself in a frame, with a pencil on everything. */
export default function EditorPage() {
  return (
    <Suspense fallback={<div className="h-dvh bg-surface-sunken" />}>
      <Editor />
    </Suspense>
  );
}

async function Editor() {
  const { locale, t } = await getI18n();
  const staff = await requireStaff(locale);
  if (staff && staff.role !== "ADMIN") redirect(`/${locale}/admin/settings`);
  const rows = isPreview ? [] : await db.siteContent.findMany();
  const ar = getDictionary("ar");
  const en = getDictionary("en");
  const { drafts } = buildEditorData(rows, locale, { ar, en }, { ar: ar.admin.site.editor.visibility, en: en.admin.site.editor.visibility });
  return <EditorShell locale={locale} initialDrafts={drafts} labels={t.admin.site.editor} />;
}
