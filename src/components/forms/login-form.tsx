"use client";
import { useActionState, useState } from "react";
import { ArrowRight, Eye, EyeOff, KeyRound, Loader2, UserRound } from "lucide-react";
import { useI18n } from "@/i18n/client";
import { login } from "@/app/actions/auth";
import { buttonClass } from "@/components/ui/button";
import { WhatsAppIcon } from "@/components/ui/brand-icons";
import { cn } from "@/lib/cn";

export function LoginForm({ whatsapp }: { whatsapp: string }) {
  const { locale, t } = useI18n();
  const [state, action, pending] = useActionState(login, undefined);
  const [show, setShow] = useState(false);
  const [forgot, setForgot] = useState(false);
  // bumps on every failed attempt so the error message shakes again
  const [attempt, setAttempt] = useState(0);

  return (
    <form action={action} onSubmit={() => setAttempt((n) => n + 1)} className="grid gap-6">
      <input type="hidden" name="locale" value={locale} />

      <div className="field-group">
        <label className="label transition-colors duration-300" htmlFor="username">
          {t.auth.username}
        </label>
        <div className="field" dir="ltr">
          <UserRound className="field-icon pointer-events-none absolute start-4 top-1/2 size-5 -translate-y-1/2 text-ink-muted" />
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
            className="input h-14 ps-12 text-start"
          />
        </div>
      </div>

      <div className="field-group">
        <label className="label transition-colors duration-300" htmlFor="password">
          {t.auth.password}
        </label>
        <div className="field" dir="ltr">
          <KeyRound className="field-icon pointer-events-none absolute start-4 top-1/2 size-5 -translate-y-1/2 text-ink-muted" />
          <input
            id="password"
            name="password"
            type={show ? "text" : "password"}
            dir="ltr"
            autoComplete="current-password"
            required
            placeholder={t.auth.passwordPh}
            className="input h-14 ps-12 pe-12 text-start"
          />
          <button
            type="button"
            onClick={() => setShow((v) => !v)}
            className="absolute end-1.5 top-1/2 grid size-11 -translate-y-1/2 place-items-center rounded-sm text-ink-muted transition-colors duration-200 hover:bg-volt/10 hover:text-accent"
            aria-label="Toggle password"
            aria-pressed={show}
          >
            <span key={String(show)} className="animate-pop-up">
              {show ? <EyeOff className="size-5" /> : <Eye className="size-5" />}
            </span>
          </button>
        </div>
        <div className="mt-3 flex items-center justify-between gap-3">
          <label className="flex min-h-11 cursor-pointer items-center gap-2.5 text-[15px] text-ink-muted transition-colors hover:text-ink">
            <input type="checkbox" name="keep" defaultChecked />
            {t.auth.keepMe}
          </label>
          <button type="button" onClick={() => setForgot((v) => !v)} className="link-grow min-h-11 text-[15px] text-ink" aria-expanded={forgot}>
            {t.auth.forgot}
          </button>
        </div>
        {forgot && (
          <div className="animate-pop-down mt-3 flex items-start gap-3 rounded-md border border-line bg-surface-raised p-4 text-[15px] text-ink-muted">
            <span className="mt-0.5 grid size-8 shrink-0 place-items-center rounded-sm bg-[#25d366]/15 text-[#25d366]">
              <WhatsAppIcon className="size-4" />
            </span>
            <p>
              {t.auth.forgotHint}
              {whatsapp && (
                <a
                  className="ms-1 font-semibold text-[#25d366] transition-opacity duration-150 hover:opacity-80"
                  href={`https://wa.me/${whatsapp.replace(/\D/g, "")}`}
                  target="_blank"
                  rel="noreferrer"
                >
                  {t.common.whatsapp}
                </a>
              )}
            </p>
          </div>
        )}
      </div>

      {state?.error && (
        <p key={attempt} role="alert" className="shake rounded-sm border border-danger/60 bg-danger-soft px-4 py-3 text-[15px] text-danger">
          {state.error === "preview" ? t.auth.notConfigured : state.error === "rate" ? t.auth.rateLimited : t.auth.invalid}
        </p>
      )}

      <button type="submit" disabled={pending} className={cn(buttonClass("primary", "lg", "btn-shine mt-1 h-14 w-full text-[17px]"))}>
        {pending ? (
          <Loader2 className="size-5 animate-spin" />
        ) : (
          <>
            {t.common.login}
            <ArrowRight className="rtl-flip size-5 transition-[translate] duration-300 ease-[var(--ease-out-soft)] group-hover/btn:translate-x-1 rtl:group-hover/btn:-translate-x-1" />
          </>
        )}
      </button>
    </form>
  );
}
