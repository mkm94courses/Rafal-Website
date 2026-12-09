import { Database } from "lucide-react";
import { isDbConfigured, isSupabaseConfigured } from "@/lib/env";
import { getI18n } from "@/i18n/server";

export async function PreviewBanner() {
  if (isDbConfigured && isSupabaseConfigured) return null;
  const { t } = await getI18n();
  return (
    <div className="flex items-center justify-center gap-2 bg-ink-muted px-4 py-2 text-center text-xs font-medium text-ink">
      <Database className="size-3.5 shrink-0" />
      {t.common.previewMode}
    </div>
  );
}
