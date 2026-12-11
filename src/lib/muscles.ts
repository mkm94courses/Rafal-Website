/**
 * The muscle an exercise trains. Stored as a fixed key in `Exercise.muscle`, so each muscle
 * is its own group (front and back thigh never share one "legs" bucket again).
 * Words are in the dictionaries (`t.muscles`); this file holds the order, the pictures and
 * how old free-text values map onto the keys.
 */

export const EXERCISE_MUSCLES = [
  "CHEST",
  "BACK",
  "SHOULDERS",
  "BICEPS",
  "TRICEPS",
  "FOREARMS",
  "ABS",
  "QUADS",
  "HAMSTRINGS",
  "GLUTES",
  "CALVES",
  "FULL_BODY",
  "WARMUP",
  "CARDIO",
] as const;
export type ExMuscle = (typeof EXERCISE_MUSCLES)[number];
/** Exercises whose muscle is unknown (typed by hand in an old version) — shown last until the coach picks one. */
export type MuscleKey = ExMuscle | "OTHER";

/** Body regions used to group the muscle index. */
export const MUSCLE_REGIONS = [
  { key: "upper", muscles: ["CHEST", "BACK", "SHOULDERS"] },
  { key: "arms", muscles: ["BICEPS", "TRICEPS", "FOREARMS"] },
  { key: "core", muscles: ["ABS"] },
  { key: "legs", muscles: ["QUADS", "HAMSTRINGS", "GLUTES", "CALVES"] },
  { key: "general", muscles: ["FULL_BODY", "WARMUP", "CARDIO"] },
] as const satisfies readonly { key: string; muscles: readonly ExMuscle[] }[];
export type MuscleRegion = (typeof MUSCLE_REGIONS)[number]["key"];

/** Anatomical name, shown in mono under the muscle's own name (same in both languages). */
export const MUSCLE_ANATOMY: Record<MuscleKey, string> = {
  CHEST: "Pectoralis major",
  BACK: "Latissimus · Trapezius",
  SHOULDERS: "Deltoideus",
  BICEPS: "Biceps brachii",
  TRICEPS: "Triceps brachii",
  FOREARMS: "Flexors · Extensors",
  ABS: "Rectus abdominis · Obliques",
  QUADS: "Quadriceps femoris",
  HAMSTRINGS: "Biceps femoris",
  GLUTES: "Gluteus maximus",
  CALVES: "Gastrocnemius · Soleus",
  FULL_BODY: "Full body",
  WARMUP: "Mobility",
  CARDIO: "Cardiovascular",
  OTHER: "—",
};

/** Picture of each muscle (public/muscles, 1024 px WebP), its target glowing in Volt. */
export const MUSCLE_IMAGE: Record<MuscleKey, string | null> = {
  CHEST: "/muscles/chest.webp",
  BACK: "/muscles/back.webp",
  SHOULDERS: "/muscles/shoulders.webp",
  BICEPS: "/muscles/biceps.webp",
  TRICEPS: "/muscles/triceps.webp",
  FOREARMS: "/muscles/forearms.webp",
  ABS: "/muscles/abs.webp",
  QUADS: "/muscles/quads.webp",
  HAMSTRINGS: "/muscles/hamstrings.webp",
  GLUTES: "/muscles/glutes.webp",
  CALVES: "/muscles/calves.webp",
  FULL_BODY: "/muscles/full-body.webp",
  WARMUP: "/muscles/warmup.webp",
  CARDIO: "/muscles/cardio.webp",
  OTHER: null,
};

/** Words that meant a muscle before the keys existed (both languages, the coach's own spellings). */
const ALIASES: Record<string, ExMuscle> = {
  صدر: "CHEST",
  الصدر: "CHEST",
  chest: "CHEST",
  ظهر: "BACK",
  الظهر: "BACK",
  back: "BACK",
  أكتاف: "SHOULDERS",
  اكتاف: "SHOULDERS",
  كتف: "SHOULDERS",
  shoulders: "SHOULDERS",
  بايسبس: "BICEPS",
  biceps: "BICEPS",
  ترايسبس: "TRICEPS",
  triceps: "TRICEPS",
  ساعد: "FOREARMS",
  forearms: "FOREARMS",
  بطن: "ABS",
  البطن: "ABS",
  abs: "ABS",
  core: "ABS",
  "أرجل أمامية": "QUADS",
  quads: "QUADS",
  "أرجل خلفية": "HAMSTRINGS",
  hamstrings: "HAMSTRINGS",
  أرداف: "GLUTES",
  glutes: "GLUTES",
  سمانة: "CALVES",
  calves: "CALVES",
  "جسم كامل": "FULL_BODY",
  "كامل الجسم": "FULL_BODY",
  "full body": "FULL_BODY",
  إحماء: "WARMUP",
  احماء: "WARMUP",
  "warm up": "WARMUP",
  "warm-up": "WARMUP",
  كارديو: "CARDIO",
  cardio: "CARDIO",
};

/** The key a stored muscle value stands for; "OTHER" when it can't be told. */
export function muscleOf(raw: string | null | undefined): MuscleKey {
  const v = (raw ?? "").trim();
  if ((EXERCISE_MUSCLES as readonly string[]).includes(v)) return v as ExMuscle;
  return ALIASES[v.toLowerCase()] ?? "OTHER";
}

/** Display order: the fixed list, unknown last. */
export const MUSCLE_ORDER: readonly MuscleKey[] = [...EXERCISE_MUSCLES, "OTHER"];

/** What an exercise is (stored in `Exercise.type`); the words are in `t.exerciseTypes`. */
export const EXERCISE_TYPES = ["compound", "isolation", "core", "cardio", "warm-up", "stretch", "rehab", "home"] as const;
export type ExerciseType = (typeof EXERCISE_TYPES)[number];
