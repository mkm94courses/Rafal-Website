"use client";
import { useState, useTransition } from "react";
import { Loader2 } from "lucide-react";
import { useI18n } from "@/i18n/client";
import { fmt } from "@/i18n/config";
import { submitChallenge } from "@/app/actions/trainee";
import { WhatsAppIcon } from "@/components/ui/brand-icons";
import { Button } from "@/components/ui/button";

export function ChallengeButton({ id, title, whatsapp, disabled }: { id: string; title: string; whatsapp: string; disabled?: boolean }) {
  const { t } = useI18n();
  const [pending, start] = useTransition();
  const [error, setError] = useState(false);
  return (
    <div>
      <Button
        size="sm"
        className="w-full"
        disabled={disabled || pending}
        onClick={() => {
          // open WhatsApp synchronously (popup blockers), then record the submission
          const text = encodeURIComponent(fmt(t.app.waChallenge, { title }));
          window.open(`https://wa.me/${whatsapp.replace(/\D/g, "")}?text=${text}`, "_blank", "noopener");
          start(async () => {
            const r = await submitChallenge(id);
            if (!r.ok) setError(true);
          });
        }}
      >
        {pending ? <Loader2 className="size-4 animate-spin" /> : <WhatsAppIcon className="size-4" />}
        <span>{t.app.completeChallenge}</span>
      </Button>
      {error && <p className="mt-1.5 text-center text-xs text-danger">{t.subscribe.errors.preview}</p>}
    </div>
  );
}
