"use client";
import { useState, useTransition } from "react";
import { Check, Loader2, RefreshCw } from "lucide-react";
import { useI18n } from "@/i18n/client";
import { requestRenewal } from "@/app/actions/trainee";
import { Button } from "@/components/ui/button";

export function RenewButton({ sent }: { sent?: boolean }) {
  const { t } = useI18n();
  const [done, setDone] = useState(sent);
  const [error, setError] = useState(false);
  const [pending, start] = useTransition();
  return (
    <div>
      <Button
        className="w-full"
        disabled={pending || done}
        onClick={() =>
          start(async () => {
            const r = await requestRenewal();
            if (r.ok) setDone(true);
            else setError(true);
          })
        }
      >
        {pending ? <Loader2 className="size-5 animate-spin" /> : done ? <Check className="size-5" /> : <RefreshCw className="size-5" />}
        <span>{done ? t.app.renewSent : t.app.renew}</span>
      </Button>
      {error && <p className="mt-2 text-center text-xs text-danger">{t.subscribe.errors.preview}</p>}
    </div>
  );
}
