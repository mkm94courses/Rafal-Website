import type { WorkoutSection } from "@/generated/prisma/client";

/** The three stages of a training day, always in this order. */
export const SECTIONS = ["WARMUP", "WORKOUT", "CARDIO"] as const satisfies readonly WorkoutSection[];
export type Section = (typeof SECTIONS)[number];

/** Colours from the coach's workout plan sheet: `dark` = the square + table header, `light` = the title bar. */
export const SECTION_COLORS: Record<Section, { dark: string; light: string }> = {
  WARMUP: { dark: "#5a3013", light: "#ad5215" },
  WORKOUT: { dark: "#31191d", light: "#542c38" },
  CARDIO: { dark: "#353a26", light: "#5c6242" },
};

export const MAX_SETS = 12;

export type EditorRow = { id?: string; exerciseId?: string; custom?: string; name: string; values: string[] };
export type EditorDay = { id?: string; setCounts: [number, number, number]; rows: Record<Section, EditorRow[]> };

type DbItem = { id: string; section: Section; exerciseId: string; setValues: string[]; sets: number; reps: string; exercise: { nameAr: string; nameEn: string } };
type DbDay = { id: string; setCounts: number[]; items: DbItem[] };

/** Set cells of a stored row; rows saved before the stages existed show their reps in every set. */
export function rowValues(it: Pick<DbItem, "setValues" | "sets" | "reps">) {
  return it.setValues.length ? it.setValues : Array.from({ length: Math.max(1, it.sets) }, () => it.reps);
}

/** Turns stored days into the editor's shape: each stage has its column count and at least one row. */
export function toEditorDays(days: DbDay[], locale: string): EditorDay[] {
  return days.map((d) => {
    const counts = SECTIONS.map((sec, i) => {
      const items = d.items.filter((it) => it.section === sec);
      const n = items.length ? Math.max(...items.map((it) => rowValues(it).length)) : (d.setCounts[i] ?? 4);
      return Math.min(MAX_SETS, Math.max(1, n));
    }) as [number, number, number];
    const rows = Object.fromEntries(
      SECTIONS.map((sec, i) => {
        const list = d.items
          .filter((it) => it.section === sec)
          .map((it) => {
            const v = rowValues(it);
            return {
              id: it.id,
              exerciseId: it.exerciseId,
              name: locale === "ar" ? it.exercise.nameAr : it.exercise.nameEn,
              values: Array.from({ length: counts[i] }, (_, k) => v[k] ?? ""),
            };
          });
        return [sec, list.length ? list : [emptyRow(counts[i])]];
      }),
    ) as Record<Section, EditorRow[]>;
    return { id: d.id, setCounts: counts, rows };
  });
}

export function emptyRow(cols: number): EditorRow {
  return { name: "", values: Array.from({ length: cols }, () => "") };
}
