"use client";
import { useActionState, useEffect, useRef } from "react";
import { Loader2, Plus } from "lucide-react";
import { useI18n } from "@/i18n/client";
import { addWeight } from "@/app/actions/trainee";
import { Button } from "@/components/ui/button";
import { DateField } from "@/components/ui/date-field";

export function AddWeightForm({ disabled }: { disabled?: boolean }) {
  const { t } = useI18n();
  const [state, action, pending] = useActionState(addWeight, undefined);
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state?.ok) ref.current?.reset();
  }, [state]);
  return (
    <form ref={ref} action={action} className="card grid gap-3 p-4 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
      <div>
        <label className="label">{t.app.weightKg}</label>
        <input name="weightKg" inputMode="decimal" required disabled={disabled} placeholder="0.0" className="input tabular-nums" />
      </div>
      <div>
        <label className="label">{t.app.date}</label>
        <DateField name="date" disabled={disabled} />
      </div>
      <Button type="submit" disabled={pending || disabled}>
        {pending ? <Loader2 className="size-5 animate-spin" /> : <Plus className="size-5" />}
        {t.app.addWeight}
      </Button>
      {state && !state.ok && (
        <p className="text-sm text-danger sm:col-span-3">{state.error === "preview" ? t.subscribe.errors.preview : t.subscribe.errors.invalid}</p>
      )}
    </form>
  );
}
