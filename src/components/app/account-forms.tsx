"use client";
import { useActionState } from "react";
import { KeyRound, Loader2, LogOut } from "lucide-react";
import { useI18n } from "@/i18n/client";
import { changePassword, logout } from "@/app/actions/auth";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/cn";

export function ChangePasswordForm() {
  const { t } = useI18n();
  const [state, action, pending] = useActionState(changePassword, undefined);
  return (
    <form action={action} className="grid gap-3 sm:grid-cols-[1fr_auto] sm:items-end">
      <div>
        <label className="label">{t.app.newPassword}</label>
        <input name="password" type="password" minLength={8} required dir="ltr" autoComplete="new-password" className="input" />
      </div>
      <Button variant="secondary" type="submit" disabled={pending}>
        {pending ? <Loader2 className="size-4 animate-spin" /> : <KeyRound className="size-4" />}
        <span>{t.app.changePassword}</span>
      </Button>
      {state?.ok && <p className="text-sm text-success sm:col-span-2">{t.app.passwordChanged}</p>}
      {state?.error && (
        <p className="text-sm text-danger sm:col-span-2">
          {state.error === "preview" ? t.subscribe.errors.preview : state.error === "short" ? t.subscribe.passwordShort : t.subscribe.errors.server}
        </p>
      )}
    </form>
  );
}

/** `iconOnly`: just the door icon (tight headers on phones); the label stays for screen readers. */
export function LogoutButton({ className, buttonClassName, iconOnly }: { className?: string; buttonClassName?: string; iconOnly?: boolean }) {
  const { locale, t } = useI18n();
  return (
    <form action={logout} className={className}>
      <input type="hidden" name="locale" value={locale} />
      <Button variant="danger" type="submit" className={cn("w-full", buttonClassName)} title={t.common.logout} aria-label={iconOnly ? t.common.logout : undefined}>
        <LogOut className="rtl-flip size-4 shrink-0" />
        {!iconOnly && <span className="collapsed:hidden">{t.common.logout}</span>}
      </Button>
    </form>
  );
}
