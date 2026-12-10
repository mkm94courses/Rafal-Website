"use client";
import { createContext, useContext, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { House } from "lucide-react";
import { useI18n } from "@/i18n/client";
import { buttonClass } from "@/components/ui/button";

/** Lets the sign-up form tell the top bar whether leaving would throw away what the trainee entered. */
const Ctx = createContext<React.RefObject<boolean> | null>(null);

export function LeaveGuardProvider({ children }: { children: React.ReactNode }) {
  const dirty = useRef(false);
  return <Ctx.Provider value={dirty}>{children}</Ctx.Provider>;
}

/** Called by the form on every render with whether anything has been typed or picked. */
export function useMarkDirty(isDirty: boolean) {
  const ref = useContext(Ctx);
  useEffect(() => {
    if (ref) ref.current = isDirty;
  }, [ref, isDirty]);
}

/** Prominent "Home" button for the sign-up top bar. Leaving clears the form, so it asks first when there is something to lose. */
export function HomeExitButton() {
  const { locale, t } = useI18n();
  const dirty = useContext(Ctx);
  const router = useRouter();
  return (
    <button
      type="button"
      onClick={() => {
        if (dirty?.current && !window.confirm(t.subscribe.leaveConfirm)) return;
        router.push(`/${locale}`);
      }}
      className={buttonClass("secondary", "sm", "gap-2 px-3.5")}
    >
      <House className="size-[18px]" strokeWidth={1.6} />
      {t.nav.home}
    </button>
  );
}
