import "server-only";
import { STORAGE_BUCKET } from "@/lib/env";
import { createSupabaseAdmin } from "@/lib/supabase/admin";

/** Short-lived signed URLs for private uploads. */
export async function signedUrls(paths: string[], expiresIn = 60 * 30): Promise<Record<string, string>> {
  if (!paths.length) return {};
  const { data } = await createSupabaseAdmin().storage.from(STORAGE_BUCKET).createSignedUrls(paths, expiresIn);
  return Object.fromEntries((data ?? []).filter((d) => d.signedUrl && d.path).map((d) => [d.path!, d.signedUrl as string]));
}
