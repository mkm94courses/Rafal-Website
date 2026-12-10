"use client";
import { useState, useTransition } from "react";
import { Check, Loader2 } from "lucide-react";
import { useI18n } from "@/i18n/client";
import { logSet } from "@/app/actions/trainee";
import { cn } from "@/lib/cn";

export function SetLogger({ itemId, sets, reps, targets, readOnly }: { itemId: string; sets: number; reps: string; targets?: string[]; readOnly?: boolean }) {
  const { t } = useI18n();
  const [rows, setRows] = useState(() => Array.from({ length: sets }, () => ({ reps: "", weight: "", done: false })));
  const [busy, setBusy] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [, start] = useTransition();

  function save(i: number) {
    const r = rows[i];
    if (!r.reps) return;
    setBusy(i);
    start(async () => {
      const res = await logSet({ courseExerciseId: itemId, setIndex: i, reps: Number(r.reps), weightKg: Number(r.weight || 0) });
      setBusy(null);
      if (res.ok) setRows((rs) => rs.map((x, j) => (j === i ? { ...x, done: true } : x)));
      else setError(res.error === "preview" ? t.subscribe.errors.preview : res.error === "readonly" ? t.app.readOnly : t.subscribe.errors.server);
    });
  }

  return (
    <div className="mt-4 grid gap-2">
      <div className="grid grid-cols-[2.5rem_1fr_1fr_3rem] gap-2 px-1 text-[11px] text-line-strong">
        <span>{t.app.set}</span>
        <span>{t.app.reps}</span>
        <span>{t.app.weightKg}</span>
        <span />
      </div>
      {rows.map((r, i) => (
        <div key={i} className={cn("grid grid-cols-[2.5rem_1fr_1fr_3rem] items-center gap-2 border-b border-line py-1.5 transition-colors duration-150", r.done && "text-ink-muted")}>
          <span className="font-mono text-[13px] text-ink-muted">{String(i + 1).padStart(2, "0")}</span>
          <input
            inputMode="numeric"
            placeholder={targets?.[i] || reps}
            disabled={readOnly || r.done}
            value={r.reps}
            onChange={(e) => setRows((rs) => rs.map((x, j) => (j === i ? { ...x, reps: e.target.value.replace(/\D/g, "") } : x)))}
            className="input h-11 px-3 text-center font-mono"
          />
          <input
            inputMode="decimal"
            placeholder="0"
            disabled={readOnly || r.done}
            value={r.weight}
            onChange={(e) => setRows((rs) => rs.map((x, j) => (j === i ? { ...x, weight: e.target.value.replace(/[^\d.]/g, "") } : x)))}
            className="input h-11 px-3 text-center font-mono"
          />
          <button
            type="button"
            onClick={() => save(i)}
            disabled={readOnly || r.done || !r.reps || busy !== null}
            aria-label={t.app.logSet}
            className={cn(
              "grid size-11 place-items-center rounded-sm border transition-colors duration-150 disabled:opacity-40",
              r.done ? "border-success bg-success-soft text-success" : "border-line-strong text-ink hover:border-ink",
            )}
          >
            {busy === i ? <Loader2 className="size-4 animate-spin" /> : <Check className="size-5" />}
          </button>
        </div>
      ))}
      {error && <p className="text-center text-[13px] text-danger">{error}</p>}
    </div>
  );
}
