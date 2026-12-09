"use client";
import Link from "next/link";
import { useActionState, useState } from "react";
import { Eye, EyeOff, Loader2, UserRound } from "lucide-react";
import { useI18n } from "@/i18n/client";
import { login } from "@/app/actions/auth";
import { Button } from "@/components/ui/button";

export function LoginForm({ whatsapp }: { whatsapp: string }) {
  const { locale, t } = useI18n();
  const [state, action, pending] = useActionState(login, undefined);
  const [show, setShow] = useState(false);
  const [forgot, setForgot] = useState(false);

  return (
    <form action={action} className="grid gap-5">
      <input type="hidden" name="locale" value={locale} />
      <div>
        <label className="label" htmlFor="username">
          {t.auth.username}
        </label>
        <div className="relative" dir="ltr">
          <input
            id="username"
            name="username"
            dir="ltr"
            autoComplete="username"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            required
            placeholder={t.auth.usernamePh}
            className="input pe-11 text-start"
          />
          <UserRound className="pointer-events-none absolute end-4 top-1/2 size-5 -translate-y-1/2 text-ink-muted" />
        </div>
      </div>
      <div>
        <label className="label" htmlFor="password">
          {t.auth.password}
        </label>
        <div className="relative" dir="ltr">
          <input
            id="password"
            name="password"
            type={show ? "text" : "password"}
            dir="ltr"
            autoComplete="current-password"
            required
            placeholder={t.auth.passwordPh}
            className="input pe-11 text-start"
          />
          <button type="button" onClick={() => setShow((v) => !v)} className="absolute end-1 top-1/2 grid size-11 -translate-y-1/2 place-items-center text-ink-muted hover:text-ink" aria-label="Toggle password">
            {show ? <EyeOff className="size-5" /> : <Eye className="size-5" />}
          </button>
        </div>
        <div className="mt-2.5 flex items-center justify-between">
          <label className="flex min-h-11 items-center gap-2 text-[15px] text-ink-muted">
            <input type="checkbox" name="keep" defaultChecked className="size-5 accent-[var(--ink)]" />
            {t.auth.keepMe}
          </label>
          <button type="button" onClick={() => setForgot(true)} className="min-h-11 text-[15px] text-ink underline underline-offset-4 hover:text-accent">
            {t.auth.forgot}
          </button>
        </div>
        {forgot && (
          <p className="mt-3 border-s-2 border-ink ps-3 text-[15px] text-ink-muted animate-fade">
            {t.auth.forgotHint}
            {whatsapp && (
              <a className="ms-1 font-semibold text-ink underline underline-offset-4" href={`https://wa.me/${whatsapp.replace(/\D/g, "")}`} target="_blank" rel="noreferrer">
                {t.common.whatsapp}
              </a>
            )}
          </p>
        )}
      </div>

      {state?.error && (
        <p role="alert" className="rounded-sm border border-danger bg-danger-soft px-4 py-3 text-[15px] text-danger animate-fade">
          {state.error === "preview" ? t.auth.notConfigured : t.auth.invalid}
        </p>
      )}

      <Button size="lg" type="submit" disabled={pending} className="mt-2 w-full">
        {pending && <Loader2 className="size-5 animate-spin" />}
        {t.common.login}
      </Button>

      <p className="text-center text-[15px] text-ink-muted">
        {t.auth.noAccount}{" "}
        <Link href={`/${locale}#plans`} className="font-semibold text-ink underline underline-offset-4 hover:text-accent">
          {t.auth.subscribe}
        </Link>
      </p>
    </form>
  );
}
