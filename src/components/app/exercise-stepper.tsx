"use client";
import { useId, useRef, useState } from "react";
import Link from "next/link";
import { Check, ChevronLeft, ChevronRight } from "lucide-react";
import { useI18n } from "@/i18n/client";
import { fmt } from "@/i18n/config";
import { cn } from "@/lib/cn";

type Step = { stage: string; stageLabel: string };

/**
 * On phones the day's exercises come one per screen, in order (warm-up → workout → cardio), with
 * previous / next buttons; on wider screens every exercise shows at once. The children are the full
 * list: each stage carries `data-stage`, each exercise card `data-step` (its index). Hidden cards stay
 * mounted, so what the trainee typed is still there when they go back.
 */
export function ExerciseStepper({ steps, finishHref, children }: { steps: Step[]; finishHref: string; children: React.ReactNode }) {
  const { t, locale } = useI18n();
  const tr = t.app.train;
  const [i, setI] = useState(0);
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

  if (!step) return <>{children}</>;

  return (
    <div data-stepper={uid} ref={top} className="grid scroll-mt-4 gap-6 lg:gap-8">
      {/* phones: show only the current stage header and exercise card */}
      <style>{`@media (max-width: 1023.98px) {
  [data-stepper="${uid}"] [data-step]:not([data-step="${i}"]) { display: none; }
  [data-stepper="${uid}"] [data-stage]:not([data-stage="${step.stage}"]) { display: none; }
}`}</style>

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

      {children}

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
        ) : (
          <Link href={finishHref} className="press flex min-h-14 items-center justify-center gap-2 rounded-md bg-volt px-4 text-[17px] font-bold text-on-volt">
            <Check className="size-6 shrink-0" />
            {tr.finish}
          </Link>
        )}
      </div>
    </div>
  );
}
