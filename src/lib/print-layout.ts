/**
 * Sizes for one printed training day so the whole day fits on a single A4 page.
 * Row height, text size and column widths grow with few exercises / sets and shrink with many.
 * (The page also measures itself in the browser and shrinks further if a long name wraps.)
 */

/** Height (mm) left for the stage tables on an A4 day page, after margins, header and footer. */
const BODY_MM = 232;
/** Per stage: title bar + gap above the table + space before the next stage. */
const STAGE_MM = 8 + 1.5 + 4.5;
/** Usable table width (mm): 210 − 2 × 12 margin. */
const WIDTH_MM = 186;
const INDEX_COL_MM = 8;
const MM_TO_PT = 2.835;

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

export type StageShape = { rows: number; sets: number; longestValue: number };

export function dayLayout(stages: StageShape[]) {
  const n = stages.length;
  const rows = stages.reduce((s, x) => s + x.rows, 0);
  // each table header counts as ~0.85 of a row
  const rowMm = n ? clamp((BODY_MM - n * STAGE_MM) / (rows + n * 0.85), 5, 20) : 13;
  // text follows the row height, but large rows stop growing the text past a comfortable size
  const fontPt = clamp(rowMm * 1.2, 6.5, 13.5);

  const maxSets = Math.max(1, ...stages.map((s) => s.sets));
  // the exercise name column gives width away as set columns are added
  const exercisePct = clamp(46 - maxSets * 2.4, 26, 40);
  const setFontPt = stages.map((s) => {
    const colMm = (WIDTH_MM * (1 - exercisePct / 100) - INDEX_COL_MM) / Math.max(1, s.sets);
    // a digit / letter is ~0.55 em wide; keep the longest value on one line
    const fits = (colMm * MM_TO_PT * 0.9) / (Math.max(3, s.longestValue) * 0.55);
    return clamp(Math.min(fontPt, fits), 6, fontPt);
  });

  return { rowMm: round(rowMm), fontPt: round(fontPt), exercisePct: round(exercisePct), setFontPt: setFontPt.map(round), indexColMm: INDEX_COL_MM };
}

const round = (v: number) => Math.round(v * 100) / 100;

/**
 * Which month of training the member is in (1 = first month), counted from their first start date
 * up to today (or the end of their subscription if it already ended). Null before the first activation.
 */
export function trainingMonth(subs: { startDate: Date | null; endDate: Date | null }[], now = new Date()) {
  const starts = subs.flatMap((s) => (s.startDate ? [s.startDate.getTime()] : []));
  if (!starts.length) return null;
  const first = Math.min(...starts);
  const ends = subs.flatMap((s) => (s.endDate ? [s.endDate.getTime()] : []));
  const lastEnd = ends.length ? Math.max(...ends) : now.getTime();
  // the last day of a term still belongs to that term
  const ref = Math.min(now.getTime(), lastEnd - 1);
  return clamp(Math.floor((ref - first) / (30 * 86_400_000)) + 1, 1, 12);
}
