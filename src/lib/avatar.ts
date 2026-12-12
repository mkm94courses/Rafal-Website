import "server-only";
import { signedUrls } from "@/lib/storage";

/**
 * Profile photos live in the private bucket; `profile.avatarUrl` holds the storage path.
 * Returns a short-lived URL to show it, or null when there is no photo (or storage is unreachable).
 */
export async function avatarSrc(path: string | null | undefined): Promise<string | null> {
  if (!path) return null;
  try {
    return (await signedUrls([path], 60 * 60))[path] ?? null;
  } catch {
    return null;
  }
}

/** Signed URLs for many profile photos in one request (storage path → URL); empty when unreachable. */
export async function avatarSrcs(paths: (string | null | undefined)[]): Promise<Record<string, string>> {
  const list = [...new Set(paths.filter((p): p is string => !!p))];
  if (!list.length) return {};
  try {
    return await signedUrls(list, 60 * 60);
  } catch {
    return {};
  }
}
