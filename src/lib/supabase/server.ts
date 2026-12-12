import "server-only";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { KEEP_COOKIE, SESSION_COOKIE_OPTIONS, sessionCookie, supabaseKey, supabaseUrl } from "@/lib/env";

/** `keep`: "remember me" for a sign-in in progress; otherwise read from the visitor's keep cookie. */
export async function createSupabaseServer(opts?: { keep?: boolean }) {
  const cookieStore = await cookies();
  const keep = opts?.keep ?? cookieStore.get(KEEP_COOKIE)?.value !== "0";
  return createServerClient(supabaseUrl, supabaseKey, {
    cookieOptions: SESSION_COOKIE_OPTIONS,
    cookies: {
      getAll: () => cookieStore.getAll(),
      setAll: (toSet) => {
        try {
          toSet.forEach(({ name, value, options }) => cookieStore.set(name, value, sessionCookie(options, keep)));
        } catch {
          // Called from a Server Component — the proxy refreshes the session.
        }
      },
    },
  });
}
