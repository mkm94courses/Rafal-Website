"use client";
import { startTransition, useActionState, useEffect, useRef } from "react";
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
  const error =
    state && !state.ok
      ? state.error === "preview"
        ? t.subscribe.errors.preview
        : state.error === "weight"
          ? t.app.weightInvalid
          : state.error === "readonly"
            ? t.app.expiredSub
            : state.error === "future"
              ? t.app.prog.future
              : t.subscribe.errors.invalid
      : null;
  return (
    <form
      ref={ref}
      // Submitted by hand rather than through `action`, so React does not wipe the typed weight when the
      // server answers with an error; the form is cleared only after a successful save (effect above).
      onSubmit={(e) => {
        e.preventDefault();
        const data = new FormData(e.currentTarget);
        startTransition(() => action(data));
      }}
      className="card grid gap-3 p-4 sm:grid-cols-[1fr_1fr_auto] sm:items-end"
    >
      <div>
        <label htmlFor="weightKg" className="label">
          {t.app.weightKg}
        </label>
        <input
          id="weightKg"
          name="weightKg"
          inputMode="decimal"
          autoComplete="off"
          required
          disabled={disabled}
          placeholder="0.0"
          aria-invalid={state?.error === "weight" || undefined}
          className="input tabular-nums aria-invalid:border-danger"
        />
      </div>
      <div>
        <label className="label">{t.app.date}</label>
        <DateField name="date" disabled={disabled} max={new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Baghdad" })} />
      </div>
      <Button type="submit" disabled={pending || disabled}>
        {pending ? <Loader2 className="size-5 animate-spin" /> : <Plus className="size-5" />}
        <span>{t.app.addWeight}</span>
      </Button>
      {error && (
        <p role="alert" className="text-[14px] text-danger sm:col-span-3">
          {error}
        </p>
      )}
    </form>
  );
}
