"use client";
import { useActionState, useState } from "react";
import { Check, Eye, EyeOff, Loader2 } from "lucide-react";
import { setTraineeLogin } from "@/app/actions/admin";
import { useI18n } from "@/i18n/client";
import { fmt } from "@/i18n/config";
import { Button } from "@/components/ui/button";
import { WhatsAppIcon } from "@/components/ui/brand-icons";
import { buttonClass } from "@/components/ui/button";

/** Admin sets the trainee's username + password (trainees never self-register a password). */
export function LoginAccountForm({
  profileId,
  username,
  fullName,
  phone,
}: {
  profileId: string;
  username: string | null;
  fullName: string;
  phone: string | null;
}) {
  const { locale, t } = useI18n();
  const L = t.admin.login;
  const [state, action, pending] = useActionState(setTraineeLogin, undefined);
  const [show, setShow] = useState(false);
  const [value, setValue] = useState(username ?? "");
  const current = state?.ok ? value : username;

  const waText = current
    ? fmt(L.message, { name: fullName.split(" ")[0], username: current, url: `${typeof window !== "undefined" ? window.location.origin : ""}/${locale}/login` })
    : "";
  const waHref = phone ? `https://wa.me/964${phone.replace(/^0/, "")}?text=${encodeURIComponent(waText)}` : undefined;

  return (
    <div className="grid gap-4">
      {!username && <p className="rounded-sm bg-surface-sunken px-3 py-2 text-[15px] text-ink-muted">{L.none}</p>}
      <form action={action} className="grid gap-4">
        <input type="hidden" name="profileId" value={profileId} />
        <div>
          <label className="label" htmlFor="login-username">
            {L.username}
          </label>
          <input
            id="login-username"
            name="username"
            dir="ltr"
            required
            autoComplete="off"
            autoCapitalize="none"
            spellCheck={false}
            value={value}
            onChange={(e) => setValue(e.target.value.toLowerCase().replace(/\s/g, ""))}
            className="input text-start font-mono"
          />
          <p className="mt-1.5 text-[13px] text-ink-muted">{L.usernameHint}</p>
        </div>
        <div>
          <label className="label" htmlFor="login-password">
            {L.password}
          </label>
          <div className="relative" dir="ltr">
            <input
              id="login-password"
              name="password"
              type={show ? "text" : "password"}
              dir="ltr"
              autoComplete="new-password"
              required={!username}
              minLength={8}
              className="input pe-12 text-start"
            />
            <button
              type="button"
              onClick={() => setShow((v) => !v)}
              className="absolute end-1 top-1/2 grid size-11 -translate-y-1/2 place-items-center text-ink-muted hover:text-ink"
              aria-label="Toggle password"
            >
              {show ? <EyeOff className="size-5" /> : <Eye className="size-5" />}
            </button>
          </div>
          {username && <p className="mt-1.5 text-[13px] text-ink-muted">{L.passwordKeep}</p>}
        </div>

        {state?.error && (
          <p role="alert" className="rounded-sm border border-danger bg-danger-soft px-4 py-3 text-[15px] text-danger">
            {L.errors[state.error]}
          </p>
        )}
        {state?.ok && (
          <p role="status" className="flex items-center gap-2 text-[15px] text-success">
            <Check className="size-5" />
            {L.saved}
          </p>
        )}

        <Button type="submit" variant="secondary" disabled={pending}>
          {pending && <Loader2 className="size-5 animate-spin" />}
          {username ? L.save : L.create}
        </Button>
      </form>

      {current && waHref && (
        <a href={waHref} target="_blank" rel="noreferrer" className={buttonClass("ghost", "sm", "justify-start px-0")}>
          <WhatsAppIcon />
          {L.sendWhatsapp}
        </a>
      )}
    </div>
  );
}
