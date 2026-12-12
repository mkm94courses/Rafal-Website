"use client";
import { useEffect, useRef, useState } from "react";
import { CircleAlert, CircleCheck, Loader2 } from "lucide-react";
import { useI18n } from "@/i18n/client";
import { fmt } from "@/i18n/config";
import { saveSet } from "@/app/actions/trainee";
import { toLatinDigits, toNumberString } from "@/lib/digits";
import { cn } from "@/lib/cn";

type Row = { reps: string; weight: string };
type Status = "idle" | "saving" | "saved" | "error";
type Saved = { setIndex: number; reps: number; weightKg: number };

/** Wait after the last keystroke before saving (leaving the field saves at once). */
const DEBOUNCE_MS = 700;

/** What the coach wrote for a set ("12", "12 × 20kg") split into a reps and a weight hint. */
function hintOf(v: string | undefined) {
  const s = toLatinDigits(v ?? "");
  const w = s.match(/(\d+(?:\.\d+)?)\s*(kg|كغم|كغ|كيلو)/i);
  if (!w) return { reps: s.trim() || undefined, weight: undefined }; // "10", "8-10": shown as written
  const reps = s.replace(w[0], "").match(/\d+/)?.[0];
  return { reps, weight: w[1] };
}

const keyOf = (r: Row) => (r.reps ? `${r.reps}|${r.weight}` : "");

/**
 * Today's sets for one exercise. Values save on their own while the trainee types (no button) and
 * stay editable: typing again updates the same set, clearing the reps removes it.
 */
export function SetLogger({
  itemId,
  sets,
  reps,
  targets,
  saved,
  date,
  readOnly,
}: {
  itemId: string;
  sets: number;
  reps: string;
  targets?: string[];
  /** what was already logged today, so a reload shows it */
  saved?: Saved[];
  /** an earlier training date (YYYY-MM-DD) to save on; today when left out */
  date?: string;
  readOnly?: boolean;
}) {
  const { t } = useI18n();
  const initial = Array.from({ length: sets }, (_, i): Row => {
    const s = saved?.find((x) => x.setIndex === i);
    return s ? { reps: String(s.reps), weight: s.weightKg ? String(s.weightKg) : "" } : { reps: "", weight: "" };
  });
  const [rows, setRows] = useState<Row[]>(initial);
  const [status, setStatus] = useState<Status[]>(() => initial.map((r) => (r.reps ? "saved" : "idle")));
  const [error, setError] = useState<string | null>(null);

  // latest values and save bookkeeping per set, outside render
  const latest = useRef<Row[]>(initial);
  const stored = useRef<string[]>(initial.map(keyOf));
  const timers = useRef<(ReturnType<typeof setTimeout> | undefined)[]>([]);
  const busy = useRef<boolean[]>([]);
  const again = useRef<boolean[]>([]);

  const mark = (i: number, s: Status) => setStatus((st) => st.map((x, j) => (j === i ? s : x)));

  async function flush(i: number) {
    clearTimeout(timers.current[i]);
    timers.current[i] = undefined;
    if (busy.current[i]) return void (again.current[i] = true);
    const r = latest.current[i];
    const key = keyOf(r);
    if (key === stored.current[i]) return;
    busy.current[i] = true;
    mark(i, "saving");
    const res = await saveSet({ courseExerciseId: itemId, setIndex: i, reps: r.reps ? Number(r.reps) : null, weightKg: Number(r.weight || 0), date }).catch(
      () => ({ ok: false as const, error: "server" as const }),
    );
    busy.current[i] = false;
    if (res.ok) {
      stored.current[i] = key;
      setError(null);
      mark(i, key ? "saved" : "idle");
    } else {
      mark(i, "error");
      setError(
        res.error === "preview" ? t.subscribe.errors.preview : res.error === "readonly" ? t.app.readOnly : res.error === "invalid" ? t.subscribe.errors.invalid : t.subscribe.errors.server,
      );
    }
    if (again.current[i]) {
      again.current[i] = false;
      void flush(i);
    }
  }

  function edit(i: number, patch: Partial<Row>) {
    const next = { ...latest.current[i], ...patch };
    latest.current[i] = next;
    setRows((rs) => rs.map((x, j) => (j === i ? next : x)));
    mark(i, keyOf(next) === stored.current[i] ? (next.reps ? "saved" : "idle") : "idle");
    clearTimeout(timers.current[i]);
    timers.current[i] = setTimeout(() => void flush(i), DEBOUNCE_MS);
  }

  // leaving the page with a save still waiting: send it now
  useEffect(
    () => () => {
      timers.current.forEach((tm, i) => tm && void flush(i));
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );

  const cols = "grid-cols-[1.75rem_minmax(3.25rem,0.8fr)_1fr_1fr_1.5rem] sm:grid-cols-[2.25rem_minmax(4.5rem,0.8fr)_1fr_1fr_2rem]";
  const doneCount = status.filter((x) => x === "saved").length;
  const allDone = doneCount === rows.length;

  return (
    <div className="mt-5 grid gap-2 border-t border-line pt-4">
      {/* how far along this exercise is */}
      <div className="mb-1 flex items-center gap-3">
        <span className={cn("text-[14px] font-semibold whitespace-nowrap", allDone ? "text-success" : "text-ink-muted")}>
          {allDone ? t.app.train.done : fmt(t.app.train.progress, { a: doneCount, b: rows.length })}
        </span>
        <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-line" aria-hidden>
          <span className={cn("block h-full rounded-full transition-[width] duration-300", allDone ? "bg-success" : "bg-volt")} style={{ width: `${(doneCount / rows.length) * 100}%` }} />
        </span>
      </div>
      <div className={cn("grid gap-2 px-1 text-[13px] font-bold text-ink sm:text-[14px]", cols)}>
        <span>{t.app.set}</span>
        <span className="text-center">{t.app.train.target}</span>
        <span className="text-center">{t.app.reps}</span>
        <span className="text-center">{t.app.weightKg}</span>
        <span />
      </div>
      {rows.map((r, i) => {
        const hint = hintOf(targets?.[i]);
        const st = status[i];
        return (
          <div key={i} className={cn("grid items-center gap-2 border-b border-line py-1.5", cols)}>
            <span className={cn("font-mono text-[14px] font-semibold", st === "saved" ? "text-success" : "text-ink-muted")}>{String(i + 1).padStart(2, "0")}</span>
            {/* what the coach wrote for this set */}
            <span className="grid h-11 place-items-center truncate rounded-sm bg-surface-sunken px-1.5 text-[14px] font-bold tabular-nums sm:text-[15px]" dir="auto">
              {targets?.[i] || reps || "-"}
            </span>
            <input
              inputMode="numeric"
              aria-label={`${t.app.reps} · ${t.app.set} ${i + 1}`}
              placeholder={hint.reps ?? (targets?.[i] || reps)}
              disabled={readOnly}
              value={r.reps}
              onChange={(e) => edit(i, { reps: toLatinDigits(e.target.value).replace(/\D/g, "").slice(0, 3) })}
              onBlur={() => void flush(i)}
              className={cn("input h-11 px-3 text-center font-mono", st === "saved" && "border-success/50", st === "error" && "border-danger")}
            />
            <input
              inputMode="decimal"
              aria-label={`${t.app.weightKg} · ${t.app.set} ${i + 1}`}
              placeholder={hint.weight ?? "0"}
              disabled={readOnly}
              value={r.weight}
              onChange={(e) =>
                edit(i, {
                  weight: toNumberString(e.target.value)
                    .replace(/[^\d.]/g, "")
                    .replace(/(\..*)\./g, "$1")
                    .slice(0, 6),
                })
              }
              onBlur={() => void flush(i)}
              className={cn("input h-11 px-3 text-center font-mono", st === "saved" && "border-success/50", st === "error" && "border-danger")}
            />
            {/* save state of this set (no button: it saves by itself) */}
            <span className="grid place-items-center" role="status" aria-live="polite">
              {st === "saving" && <Loader2 className="size-5 animate-spin text-ink-muted" aria-label={t.app.setSaving} />}
              {st === "saved" && <CircleCheck className="size-5 text-success" aria-label={t.app.setSaved} />}
              {st === "error" && <CircleAlert className="size-5 text-danger" aria-label={error ?? ""} />}
            </span>
          </div>
        );
      })}
      {error && <p className="text-center text-[13px] text-danger">{error}</p>}
    </div>
  );
}
