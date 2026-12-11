"use client";
import { useActionState, useState } from "react";
import { Check, Eye, EyeOff, Loader2 } from "lucide-react";
import { setTraineeLogin } from "@/app/actions/admin";
import { useI18n } from "@/i18n/client";
import { fmt } from "@/i18n/config";
import { Button } from "@/components/ui/button";
import { WhatsAppIcon } from "@/components/ui/brand-icons";
import { buttonClass } from "@/components/ui/button";
import { cn } from "@/lib/cn";

/** Admin sets the trainee's username + password (trainees never self-register a password). */
export function LoginAccountForm({
  profileId,
  username,
  hasAccount,
  fullName,
  phone,
}: {
  profileId: string;
  username: string | null;
  /** The Supabase sign-in account exists (a profile username alone doesn't mean it does). */
  hasAccount: boolean;
  fullName: string;
  phone: string | null;
}) {
  const { locale, t } = useI18n();
  const L = t.admin.login;
  const [state, action, pending] = useActionState(setTraineeLogin, undefined);
  const [show, setShow] = useState(false);
  const [value, setValue] = useState(username ?? "");
  const [password, setPassword] = useState("");
  // English only: anything else (Arabic letters, spaces…) is dropped as it is typed, and the hint turns red
  const [userWarn, setUserWarn] = useState(false);
  const [passWarn, setPassWarn] = useState(false);
  const current = state?.ok ? value : hasAccount ? username : null;

  const waText = current
    ? fmt(L.message, { name: fullName.split(" ")[0], username: current, url: `${typeof window !== "undefined" ? window.location.origin : ""}/${locale}/login` })
    : "";
  const waHref = phone ? `https://wa.me/964${phone.replace(/^0/, "")}?text=${encodeURIComponent(waText)}` : undefined;

  return (
    <div className="grid gap-4">
      {!hasAccount && <p className="rounded-sm bg-surface-sunken px-3 py-2 text-[15px] text-ink-muted">{L.none}</p>}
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
            lang="en"
            inputMode="email"
            onBlur={() => setUserWarn(false)}
            onChange={(e) => {
              const raw = e.target.value.toLowerCase();
              const clean = raw.replace(/[^a-z0-9._-]/g, "");
              if (clean !== raw) setUserWarn(true);
              setValue(clean);
            }}
            className="input text-start font-mono"
          />
          <p className={cn("mt-1.5 text-[13px]", userWarn ? "font-semibold text-danger" : "text-ink-muted")}>{L.usernameHint}</p>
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
              autoCapitalize="none"
              spellCheck={false}
              lang="en"
              required={!hasAccount}
              minLength={8}
              maxLength={128}
              onBlur={() => setPassWarn(false)}
              value={password}
              onChange={(e) => {
                const raw = e.target.value;
                const clean = raw.replace(/[^\x21-\x7E]/g, "");
                if (clean !== raw) setPassWarn(true);
                setPassword(clean);
              }}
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
          <p className={cn("mt-1.5 text-[13px]", passWarn ? "font-semibold text-danger" : "text-ink-muted")}>
            {L.passwordHint}
            {hasAccount && <span className="text-ink-muted"> · {L.passwordKeep}</span>}
          </p>
        </div>

        {state?.error && (
          <p role="alert" className="rounded-sm border border-danger bg-danger-soft px-4 py-3 text-[15px] text-danger">
            {L.errors[state.error]}
          </p>
        )}
        {state?.ok && (
          <p role="status" className="flex items-center gap-2 text-[15px] text-success">
            <Check className="size-5" />
            <span>{L.saved}</span>
          </p>
        )}

        <Button type="submit" variant="secondary" disabled={pending}>
          {/* text in its own span: translation / password-manager extensions rewrite bare text nodes,
              which breaks React inserting the spinner next to them */}
          {pending && <Loader2 className="size-5 animate-spin" />}
          <span>{hasAccount ? L.save : L.create}</span>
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
