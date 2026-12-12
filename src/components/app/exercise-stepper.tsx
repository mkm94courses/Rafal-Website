"use client";
import { Fragment, useEffect, useId, useRef, useState, useTransition } from "react";
import { createPortal } from "react-dom";
import { Check, ChevronLeft, ChevronRight, CircleAlert, CircleCheck, Loader2 } from "lucide-react";
import { useI18n } from "@/i18n/client";
import { fmt } from "@/i18n/config";
import { finishWorkoutDay } from "@/app/actions/trainee";
import { cn } from "@/lib/cn";

type Step = { stage: string; stageLabel: string };
/** The day to close with the finish button; left out when the trainee can't log (expired, preview). */
type Finish = { dayId: string; dayLabel: string; date?: string };

/**
 * On phones the day's exercises come one per screen, in order (warm-up → workout → cardio), with
 * previous / next buttons; on wider screens every exercise shows at once. The children are the full
 * list: each stage carries `data-stage`, each exercise card `data-step` (its index). Hidden cards stay
 * mounted, so what the trainee typed is still there when they go back.
 */
export function ExerciseStepper({ steps, finish, children }: { steps: Step[]; finish?: Finish; children: React.ReactNode }) {
  const { t, locale } = useI18n();
  const tr = t.app.train;
  const [i, setI] = useState(0);
  // bumped after a finish: the exercise cards remount, so every field starts empty again
  const [round, setRound] = useState(0);
  const [note, setNote] = useState<string | null>(null);
  // the centred "workout finished" toast (day label), gone after a few seconds
  const [toast, setToast] = useState<string | null>(null);
  useEffect(() => {
    if (!toast) return;
    const tm = setTimeout(() => setToast(null), 3200);
    return () => clearTimeout(tm);
  }, [toast]);
  const [pending, start] = useTransition();
  const uid = useId();
  const top = useRef<HTMLDivElement>(null);
  const step = steps[i];
  const next = steps[i + 1];
  const inStage = steps.filter((s) => s.stage === step?.stage);
  const posInStage = steps.slice(0, i + 1).filter((s) => s.stage === step?.stage).length;
  const Back = locale === "ar" ? ChevronRight : ChevronLeft;
  const Forward = locale === "ar" ? ChevronLeft : ChevronRight;

  const go = (n: number) => {
    setI(n);
    // bring the new exercise to the top of the screen
    requestAnimationFrame(() => top.current?.scrollIntoView({ behavior: "smooth", block: "start" }));
  };

  // records the day as done (its sets stay in the history) and resets the page for the next session
  const end = () => {
    if (!finish || pending) return;
    setNote(null);
    start(async () => {
      const res = await finishWorkoutDay({ dayId: finish.dayId, date: finish.date }).catch(() => ({ ok: false as const, error: "server" as const }));
      if (res.ok) {
        setRound((r) => r + 1);
        setToast(fmt(tr.finished, { day: finish.dayLabel }));
        go(0);
      } else {
        setNote(
          res.error === "preview" ? t.subscribe.errors.preview : res.error === "readonly" ? t.app.readOnly : t.subscribe.errors.server,
        );
      }
    });
  };
  const finishLabel = finish ? fmt(tr.finishDay, { day: finish.dayLabel }) : tr.finish;
  const FinishIcon = pending ? Loader2 : Check;

  if (!step) return <>{children}</>;

  return (
    <div data-stepper={uid} ref={top} className="grid scroll-mt-4 gap-6 lg:gap-8">
      {/* phones: show only the current stage header and exercise card */}
      <style>{`@media (max-width: 1023.98px) {
  [data-stepper="${uid}"] [data-step]:not([data-step="${i}"]) { display: none; }
  [data-stepper="${uid}"] [data-stage]:not([data-stage="${step.stage}"]) { display: none; }
}`}</style>

      {note && (
        <p role="alert" className="flex items-center gap-2.5 rounded-md bg-danger-soft px-4 py-3 text-[15px] font-semibold text-danger animate-fade">
          <CircleAlert className="size-5 shrink-0" />
          {note}
        </p>
      )}

      {/* "workout finished": centred on the screen (portal: the sliding day panel would offset a fixed box) */}
      {toast &&
        createPortal(
          <div className="pointer-events-none fixed inset-0 z-[60] grid place-items-center p-6" role="status" aria-live="polite">
            <button
              type="button"
              onClick={() => setToast(null)}
              className="pointer-events-auto grid w-full max-w-sm justify-items-center gap-3 rounded-md border border-success/40 bg-surface-raised px-6 py-7 text-center shadow-lift animate-dialog-in"
            >
              <span className="grid size-16 place-items-center rounded-full bg-success-soft text-success">
                <CircleCheck className="size-9" />
              </span>
              <span className="text-[20px] leading-snug font-bold">{toast}</span>
              <span className="text-[15px] text-ink-muted">{tr.finishedSub}</span>
            </button>
          </div>,
          document.body,
        )}

      {/* where the trainee is in the day */}
      <div className="grid gap-2 lg:hidden" aria-live="polite">
        <div className="flex items-baseline justify-between gap-3">
          <p className="text-[15px] font-bold">
            {step.stageLabel} <span className="font-normal text-ink-muted">· {fmt(tr.stepOf, { a: posInStage, b: inStage.length })}</span>
          </p>
          <p className="font-mono text-[13px] text-ink-muted">
            {i + 1}/{steps.length}
          </p>
        </div>
        <div className="flex gap-1" aria-hidden>
          {steps.map((s, k) => (
            <span key={k} className={cn("h-1.5 flex-1 rounded-full transition-colors duration-200", k < i ? "bg-volt/60" : k === i ? "bg-volt" : "bg-line")} />
          ))}
        </div>
      </div>

      <Fragment key={round}>{children}</Fragment>

      {/* previous / next exercise (phones) */}
      <div className="grid grid-cols-[auto_1fr] gap-3 lg:hidden">
        <button
          type="button"
          onClick={() => go(i - 1)}
          disabled={i === 0}
          aria-label={tr.prevExercise}
          className="press grid size-14 place-items-center rounded-md border border-line-strong text-ink disabled:opacity-35"
        >
          <Back className="size-6" />
        </button>
        {next ? (
          <button type="button" onClick={() => go(i + 1)} className="press flex min-h-14 items-center justify-center gap-2 rounded-md bg-volt px-4 text-on-volt">
            <span className="min-w-0 text-center leading-tight">
              <span className="block text-[17px] font-bold">{tr.next}</span>
              {next.stage !== step.stage && <span className="block text-[13px] text-on-volt/75">{fmt(tr.nextStage, { stage: next.stageLabel })}</span>}
            </span>
            <Forward className="size-6 shrink-0" />
          </button>
        ) : finish ? (
          <button
            type="button"
            onClick={end}
            disabled={pending}
            className="press flex min-h-14 items-center justify-center gap-2 rounded-md bg-volt px-4 text-[17px] font-bold text-on-volt disabled:opacity-70"
          >
            <FinishIcon className={cn("size-6 shrink-0", pending && "animate-spin")} />
            {finishLabel}
          </button>
        ) : (
          <span />
        )}
      </div>

      {/* wide screens show every exercise at once: the finish button closes the list */}
      {finish && (
        <button
          type="button"
          onClick={end}
          disabled={pending}
          className="press hidden min-h-14 items-center justify-center gap-2.5 rounded-md bg-volt px-6 text-[18px] font-bold text-on-volt disabled:opacity-70 lg:flex"
        >
          <FinishIcon className={cn("size-6 shrink-0", pending && "animate-spin")} />
          {finishLabel}
        </button>
      )}
    </div>
  );
}
