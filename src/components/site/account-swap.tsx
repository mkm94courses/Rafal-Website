import { Suspense } from "react";
import { getI18n } from "@/i18n/server";
import { getCurrentProfile } from "@/lib/auth";

/**
 * Shows `guest` (e.g. a "Log in" link) to visitors and `member(dashboardHref)` to a signed-in user.
 * The guest version is part of the static shell; the session is read at request time behind Suspense.
 */
export function AccountSwap({ guest, member }: { guest: React.ReactNode; member: (dashboard: string) => React.ReactNode }) {
  return (
    <Suspense fallback={guest}>
      <Resolve guest={guest} member={member} />
    </Suspense>
  );
}

async function Resolve({ guest, member }: { guest: React.ReactNode; member: (dashboard: string) => React.ReactNode }) {
  const [{ locale }, profile] = await Promise.all([getI18n(), getCurrentProfile()]);
  if (!profile) return guest;
  return member(profile.role === "TRAINEE" ? `/${locale}/app` : `/${locale}/admin`);
}
