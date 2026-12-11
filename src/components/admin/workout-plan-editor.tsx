"use client";
import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { Check, ChevronDown, Loader2, Minus, Plus, Search, Trash2, X } from "lucide-react";
import { useI18n } from "@/i18n/client";
import { dayName, fmt } from "@/i18n/config";
import { saveCourseProgram } from "@/app/actions/admin";
import { emptyRow, MAX_SETS, MUSCLES, normalizeTargets, SECTION_COLORS, SECTIONS, type EditorDay, type EditorRow, type Muscle, type Section } from "@/lib/workout-sections";
import { cn } from "@/lib/cn";

type LibExercise = { id: string; name: string; muscle: string };
type Picking = { day: number; section: Section; row: number };

let seq = 0;
const uid = () => `k${++seq}`;
/** Client-only keys so React keeps inputs stable while rows and days move around. */
type KRow = EditorRow & { key: string };
type KDay = Omit<EditorDay, "rows"> & { key: string; rows: Record<Section, KRow[]> };

const withKeys = (days: EditorDay[]): KDay[] =>
  days.map((d) => ({ ...d, key: uid(), rows: Object.fromEntries(SECTIONS.map((s) => [s, d.rows[s].map((r) => ({ ...r, key: uid() }))])) as KDay["rows"] }));
const blankDay = (counts: [number, number, number]): KDay => ({
  key: uid(),
  targets: [],
  setCounts: [...counts],
  rows: Object.fromEntries(SECTIONS.map((s, i) => [s, [{ ...emptyRow(counts[i]), key: uid() }]])) as KDay["rows"],
});

export function WorkoutPlanEditor({
  courseId,
  initialDays,
  exercises,
  showTitle = true,
}: {
  courseId: string;
  initialDays: EditorDay[];
  exercises: LibExercise[];
  /** Off when the page already titles this section. */
  showTitle?: boolean;
}) {
  const { t, locale } = useI18n();
  const p = t.admin.workoutPlan;
  const [days, setDays] = useState<KDay[]>(() => (initialDays.length ? withKeys(initialDays) : [blankDay([4, 4, 4])]));
  const [active, setActive] = useState(0);
  const [dirty, setDirty] = useState(initialDays.length === 0);
  const [status, setStatus] = useState<"idle" | "saved" | "error">("idle");
  const [saving, start] = useTransition();
  const [picking, setPicking] = useState<Picking | null>(null);
  const tabsRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  /** Every edit goes through here: copy the day, change it, mark the plan unsaved. */
  function edit(dayIdx: number, fn: (d: KDay) => void) {
    setDays((ds) =>
      ds.map((d, i) => {
        if (i !== dayIdx) return d;
        const copy: KDay = { ...d, targets: [...d.targets], setCounts: [...d.setCounts], rows: Object.fromEntries(SECTIONS.map((s) => [s, d.rows[s].map((r) => ({ ...r, values: [...r.values] }))])) as KDay["rows"] };
        fn(copy);
        return copy;
      }),
    );
    setDirty(true);
    setStatus("idle");
  }

  const si = (s: Section) => SECTIONS.indexOf(s);

  function addRow(dayIdx: number, s: Section) {
    edit(dayIdx, (d) => d.rows[s].push({ ...emptyRow(d.setCounts[si(s)]), key: uid() }));
  }
  function deleteRow(dayIdx: number, s: Section, rowIdx: number) {
    edit(dayIdx, (d) => {
      // the last row of a table is cleared, never removed
      if (d.rows[s].length > 1) d.rows[s].splice(rowIdx, 1);
      else d.rows[s][0] = { ...emptyRow(d.setCounts[si(s)]), key: d.rows[s][0].key };
    });
  }
  function addSet(dayIdx: number, s: Section) {
    edit(dayIdx, (d) => {
      if (d.setCounts[si(s)] >= MAX_SETS) return;
      d.setCounts[si(s)]++;
      d.rows[s].forEach((r) => r.values.push(""));
    });
  }
  function removeSet(dayIdx: number, s: Section) {
    edit(dayIdx, (d) => {
      if (d.setCounts[si(s)] <= 1) return; // minimum 1 set
      d.setCounts[si(s)]--;
      d.rows[s].forEach((r) => r.values.pop());
    });
  }
  function setValue(dayIdx: number, s: Section, rowIdx: number, col: number, v: string) {
    edit(dayIdx, (d) => {
      d.rows[s][rowIdx].values[col] = v.slice(0, 40);
    });
  }
  function pick(choice: { id?: string; custom?: string; name: string }) {
    if (!picking) return;
    const { day, section, row } = picking;
    edit(day, (d) => {
      const r = d.rows[section][row];
      d.rows[section][row] = { ...r, exerciseId: choice.id, custom: choice.custom, name: choice.name };
    });
    setPicking(null);
  }

  /** Full body stands alone: picking it clears the muscles, picking a muscle clears full body. */
  function toggleTarget(m: Muscle) {
    edit(active, (d) => {
      const on = d.targets.includes(m);
      d.targets = on ? d.targets.filter((x) => x !== m) : m === "FULL_BODY" ? ["FULL_BODY"] : normalizeTargets([...d.targets.filter((x) => x !== "FULL_BODY"), m]);
    });
  }

  function addDay() {
    setDays((ds) => [...ds, blankDay(ds[0]?.setCounts ?? [4, 4, 4])]);
    setActive(days.length);
    setDirty(true);
    setStatus("idle");
    requestAnimationFrame(() => tabsRef.current?.scrollTo({ left: locale === "ar" ? -tabsRef.current.scrollWidth : tabsRef.current.scrollWidth, behavior: "smooth" }));
  }
  function deleteDay(idx: number) {
    setDays((ds) => ds.filter((_, i) => i !== idx));
    setActive(0); // always back to day 1 after deleting
    setDirty(true);
    setStatus("idle");
  }

  function save() {
    start(async () => {
      const res = await saveCourseProgram({
        courseId,
        locale,
        customMuscle: p.customMuscle,
        days: days.map((d) => ({
          id: d.id,
          targets: d.targets,
          setCounts: d.setCounts,
          rows: SECTIONS.flatMap((s) => d.rows[s].map((r) => ({ id: r.id, section: s, exerciseId: r.exerciseId, custom: r.custom, values: r.values }))),
        })),
      });
      if (res.ok) {
        setDays(res.days.length ? withKeys(res.days) : [blankDay([4, 4, 4])]);
        setActive((a) => Math.min(a, Math.max(0, res.days.length - 1)));
        setDirty(false);
        setStatus("saved");
      } else setStatus("error");
    });
  }

  const day = days[active] ?? days[0];

  return (
    <section className="card flex flex-col p-4 md:p-6" aria-label={p.title}>
      {/* Header */}
      <div className={cn("mb-4 flex flex-wrap items-center gap-3", showTitle ? "justify-between" : "justify-end")}>
        {showTitle && <h2 className="text-xl font-bold">{p.title}</h2>}
        <div className="flex items-center gap-3">
          <span className={cn("text-[13px]", status === "error" ? "text-[#ff4c4c]" : "text-ink-muted")} aria-live="polite">
            {status === "error" ? p.error : status === "saved" && !dirty ? p.saved : dirty ? p.unsaved : ""}
          </span>
          <button
            type="button"
            onClick={save}
            disabled={saving || !dirty}
            className="inline-flex h-11 items-center gap-2 rounded-sm bg-volt px-5 text-[15px] font-semibold text-[#1a1b1d] transition-colors duration-150 hover:bg-volt-hover disabled:opacity-50"
          >
            {/* icon and label each in their own element: swapping bare text next to a conditional icon breaks when the browser translates the page */}
            <span className="contents">{saving ? <Loader2 className="size-4 animate-spin" /> : status === "saved" && !dirty ? <Check className="size-4" /> : null}</span>
            <span>{saving ? p.saving : p.save}</span>
          </button>
        </div>
      </div>

      {/* Day tabs */}
      <div ref={tabsRef} className="no-scrollbar mb-6 flex shrink-0 items-center gap-2 overflow-x-auto border-b border-line/50 pb-2" role="tablist">
        {days.map((d, i) => (
          <div
            key={d.key}
            role="tab"
            tabIndex={0}
            aria-selected={i === active}
            onClick={() => setActive(i)}
            onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && setActive(i)}
            className={cn(
              "group flex shrink-0 cursor-pointer items-center gap-2 rounded-t-lg border-b-2 px-5 py-2.5 text-sm font-bold transition-all",
              i === active ? "border-ink bg-ink/20 text-ink" : "border-transparent text-ink-muted hover:bg-line/30 hover:text-ink",
              locale === "en" && "uppercase",
            )}
          >
            <span>{dayName(i + 1, locale)}</span>
            {i > 0 && (
              <button
                type="button"
                title={p.deleteDay}
                aria-label={p.deleteDay}
                onClick={(e) => {
                  e.stopPropagation();
                  deleteDay(i);
                }}
                className="grid size-5 place-items-center rounded-full text-ink-muted transition-colors hover:bg-line group-hover:text-[#ff4c4c]"
              >
                <X className="size-3" />
              </button>
            )}
          </div>
        ))}
        <button type="button" onClick={addDay} className="ms-2 flex shrink-0 items-center gap-2 rounded-t-lg px-4 py-2.5 text-sm font-bold text-ink-muted transition-all hover:bg-line/30 hover:text-ink">
          <Plus className="size-4" />
          <span>{p.addDay}</span>
        </button>
      </div>

      {/* Target muscles of this day */}
      <fieldset className="mb-6 grid gap-2.5">
        <legend className="mb-2.5 flex flex-wrap items-baseline gap-x-3 gap-y-1">
          <span className="text-[15px] font-semibold">{p.targets}</span>
          <span className="text-[13px] text-ink-muted">{p.targetsHint}</span>
        </legend>
        <div className="flex flex-wrap gap-2">
          {MUSCLES.map((m) => {
            const on = day.targets.includes(m);
            return (
              <button
                key={m}
                type="button"
                aria-pressed={on}
                onClick={() => toggleTarget(m)}
                className={cn(
                  "inline-flex min-h-10 items-center gap-1.5 rounded-sm border px-3.5 text-[14px] transition-colors duration-150",
                  on ? "border-ink bg-ink text-ink-inverse" : "border-line-strong text-ink-muted hover:border-ink hover:text-ink",
                  m === "FULL_BODY" && "font-semibold",
                )}
              >
                {on && <Check className="size-3.5" />}
                <span>{p.muscles[m]}</span>
              </button>
            );
          })}
        </div>
      </fieldset>

      {/* Day content: warm up → workout → cardio */}
      <div key={day.key} className="flex animate-fade flex-col gap-6">
        {SECTIONS.map((s) => {
          const c = SECTION_COLORS[s];
          const cols = day.setCounts[si(s)];
          return (
            <div key={s} className={cn("space-y-2", s === "CARDIO" ? "pb-4" : "pb-2")}>
              {/* Stage header: dark square + coloured title bar */}
              <div className="mb-[2px] flex h-[1cm] w-full">
                <div className="h-full w-[1cm] shrink-0" style={{ backgroundColor: c.dark }} />
                <div className="flex h-full flex-1 items-center ps-4" style={{ backgroundColor: c.light }}>
                  <h3 className="text-[17px] font-bold uppercase tracking-wide text-white">{p.sections[s]}</h3>
                </div>
              </div>

              {/* Table */}
              <div className="overflow-x-auto border border-line/50 bg-surface-sunken">
                <table className="w-full min-w-[560px] text-start text-sm text-ink">
                  <thead className="uppercase text-white" style={{ backgroundColor: c.dark }}>
                    <tr>
                      <th className="px-5 py-3 text-start text-[15px] font-bold">{p.exerciseName}</th>
                      {Array.from({ length: cols }, (_, k) => (
                        <th key={k} className="w-[15%] px-2 py-3 text-center text-[15px] font-bold">
                          {fmt(p.setN, { n: k + 1 })}
                        </th>
                      ))}
                      <th className="w-10" />
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line/50">
                    {day.rows[s].map((r, ri) => (
                      <tr key={r.key} className="group animate-fade transition-all duration-200 hover:bg-line/20">
                        <td className="relative border-e border-line/50 p-0">
                          <button
                            type="button"
                            onClick={() => setPicking({ day: active, section: s, row: ri })}
                            className={cn(
                              "h-10 w-full cursor-pointer truncate bg-transparent pe-9 ps-5 text-start focus:outline-none focus:ring-1 focus:ring-inset focus:ring-ink",
                              r.name ? "text-ink" : "text-ink-muted/50",
                            )}
                          >
                            {r.name || p.selectExercise}
                          </button>
                          <ChevronDown className="pointer-events-none absolute end-3 top-1/2 size-4 -translate-y-1/2 text-ink-muted" />
                        </td>
                        {r.values.map((v, k) => (
                          <td key={k} className="border-e border-line/50 p-0">
                            <input
                              type="text"
                              value={v}
                              placeholder="-"
                              dir="auto"
                              aria-label={`${r.name || p.exerciseName} · ${fmt(p.setN, { n: k + 1 })}`}
                              onChange={(e) => setValue(active, s, ri, k, e.target.value)}
                              className="h-10 w-full border-none bg-transparent px-2 text-center text-ink placeholder:text-ink-muted/50 focus:outline-none focus:ring-1 focus:ring-inset focus:ring-ink"
                            />
                          </td>
                        ))}
                        <td className="relative w-10 p-0 text-center">
                          <button
                            type="button"
                            title={p.deleteRow}
                            aria-label={p.deleteRow}
                            onClick={() => deleteRow(active, s, ri)}
                            className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 text-ink-muted transition-all hover:text-[#ff4c4c] focus:opacity-100 focus:outline-none md:opacity-0 md:group-hover:opacity-100"
                          >
                            <Trash2 className="size-4" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="mt-2 flex items-center gap-2">
                <button type="button" onClick={() => addRow(active, s)} className={dashed("flex-1")}>
                  <Plus className="size-3.5" />
                  <span>{p.addRow}</span>
                </button>
                <button type="button" onClick={() => addSet(active, s)} disabled={cols >= MAX_SETS} className={dashed("px-4")}>
                  <Plus className="size-3.5" />
                  <span>{p.addSet}</span>
                </button>
                <button
                  type="button"
                  onClick={() => removeSet(active, s)}
                  disabled={cols <= 1}
                  className={dashed("px-4 hover:border-[#ff4c4c]/50 hover:bg-[#ff4c4c]/10 hover:text-[#ff4c4c]")}
                >
                  <Minus className="size-3.5" />
                  <span>{p.removeSet}</span>
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {picking && <ExerciseModal section={picking.section} exercises={exercises} onPick={pick} onClose={() => setPicking(null)} />}
    </section>
  );
}

const dashed = (extra: string) =>
  cn(
    "flex items-center justify-center gap-1.5 rounded-lg border border-dashed border-line bg-surface-sunken/30 py-2 text-xs font-semibold text-ink-muted transition-colors hover:bg-line/30 hover:text-ink disabled:pointer-events-none disabled:opacity-40",
    extra,
  );

function ExerciseModal({
  section,
  exercises,
  onPick,
  onClose,
}: {
  section: Section;
  exercises: LibExercise[];
  onPick: (c: { id?: string; custom?: string; name: string }) => void;
  onClose: () => void;
}) {
  const { t } = useI18n();
  const p = t.admin.workoutPlan;
  const c = SECTION_COLORS[section];
  const [q, setQ] = useState("");
  const [shown, setShown] = useState(false);
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const id = requestAnimationFrame(() => {
      setShown(true);
      input.current?.focus();
    });
    const esc = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", esc);
    return () => {
      cancelAnimationFrame(id);
      window.removeEventListener("keydown", esc);
    };
  }, [onClose]);

  const query = q.trim();
  const list = useMemo(() => {
    const ql = query.toLowerCase();
    // exercises of this stage's muscle group come first (e.g. Cardio under the cardio table)
    const stage = p.sections[section].toLowerCase();
    return exercises
      .filter((e) => !ql || e.name.toLowerCase().includes(ql) || e.muscle.toLowerCase().includes(ql))
      .sort((a, b) => Number(b.muscle.toLowerCase().includes(stage) || stage.includes(b.muscle.toLowerCase())) - Number(a.muscle.toLowerCase().includes(stage) || stage.includes(a.muscle.toLowerCase())));
  }, [exercises, query, p.sections, section]);
  const exact = exercises.some((e) => e.name.toLowerCase() === query.toLowerCase());

  return (
    <div
      className={cn("fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm transition-opacity duration-300", shown ? "opacity-100" : "opacity-0")}
      onClick={(e) => e.target === e.currentTarget && onClose()}
      role="dialog"
      aria-modal="true"
      aria-label={p.modalTitles[section]}
    >
      <div className={cn("flex max-h-[80vh] w-full max-w-lg flex-col rounded-xl border border-line bg-surface-raised shadow-2xl transition-transform duration-300", shown ? "scale-100" : "scale-95")}>
        <div className="flex shrink-0 items-center justify-between rounded-t-xl p-4" style={{ backgroundColor: c.dark }}>
          <h3 className="flex items-center gap-2 text-lg font-bold text-white">
            <Plus className="size-5" style={{ color: c.light }} />
            <span>{p.modalTitles[section]}</span>
          </h3>
          <button type="button" onClick={onClose} aria-label={t.common.close} className="rounded-md p-1 text-white/70 transition-colors hover:bg-black/20 hover:text-white">
            <X className="size-5" />
          </button>
        </div>

        <div className="shrink-0 border-b border-line/50 p-4">
          <div className="relative">
            <Search className="absolute start-3 top-1/2 size-4 -translate-y-1/2 text-ink-muted" />
            <input
              ref={input}
              value={q}
              onChange={(e) => setQ(e.target.value)}
              onKeyDown={(e) => {
                if (e.key !== "Enter") return;
                e.preventDefault();
                if (list[0] && (exact || !query)) onPick({ id: list[0].id, name: list[0].name });
                else if (query) onPick({ custom: query, name: query });
              }}
              placeholder={p.search}
              className="h-10 w-full rounded-lg border border-line bg-surface-sunken pe-4 ps-10 text-sm text-ink shadow-inner transition-all placeholder:text-ink-muted/50 focus:border-ink focus:outline-none focus:ring-2 focus:ring-ink/50"
            />
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-2">
          {query && !exact && (
            <button
              type="button"
              onClick={() => onPick({ custom: query, name: query })}
              className="mb-2 flex w-full items-center justify-between rounded-md bg-line/40 px-4 py-3 text-start text-sm text-ink transition-colors hover:bg-line/80"
            >
              <span>
                {p.addCustom} <span className="font-bold text-volt">{query}</span>
              </span>
              <Plus className="size-4 text-volt" />
            </button>
          )}
          {list.length === 0 && !query ? (
            <p className="py-4 text-center text-sm text-ink-muted">{p.noResults}</p>
          ) : (
            list.map((e) => (
              <button
                key={e.id}
                type="button"
                onClick={() => onPick({ id: e.id, name: e.name })}
                className="group flex w-full items-center justify-between gap-3 rounded-md border-b border-transparent px-4 py-3 text-start text-sm text-ink transition-colors hover:border-line hover:bg-line/50"
              >
                <span className="min-w-0 truncate">{e.name}</span>
                <span className="flex shrink-0 items-center gap-2">
                  <span className="font-mono text-[11px] text-ink-muted">{e.muscle}</span>
                  <Check className="size-4 opacity-0 transition-opacity group-hover:opacity-100" />
                </span>
              </button>
            ))
          )}
          {query && !exact && <p className="px-4 pb-2 pt-1 text-[11px] text-ink-muted">{p.customHint}</p>}
        </div>
      </div>
    </div>
  );
}
