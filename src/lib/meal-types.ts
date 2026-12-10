import { Apple, Coffee, Moon, Soup, Utensils, type LucideIcon } from "lucide-react";
import ar from "@/i18n/dictionaries/ar";
import en from "@/i18n/dictionaries/en";

/** The four common meals, used as quick name suggestions and for older meals saved without a name. */
export const MEAL_TYPES = [
  { key: "BREAKFAST", color: "#f2b84b", icon: Coffee },
  { key: "SNACK", color: "#f472b6", icon: Apple },
  { key: "LUNCH", color: "#34d399", icon: Soup },
  { key: "DINNER", color: "#60a5fa", icon: Moon },
] as const satisfies readonly { key: string; color: string; icon: LucideIcon }[];

export type MealKey = (typeof MEAL_TYPES)[number]["key"];

/** Colours for meals with a custom name, picked by their place in the day. */
const PALETTE = ["#f2b84b", "#34d399", "#60a5fa", "#f472b6", "#a78bfa", "#ff7a59", "#2dd4bf", "#facc15"];

type MealLike = { name: string | null; type: string };
type MealDict = Record<MealKey, string>;

/** What a meal is called: the coach's own name, or the old fixed label. */
export const mealLabel = (m: MealLike, meals: MealDict) => m.name?.trim() || meals[m.type as MealKey] || m.type;

/** Icon and colour: the common meals keep theirs (matched by name in either language); any other name gets a palette colour by position. */
export function mealStyle(m: MealLike, index: number, names: MealDict[] = [ar.app.meals, en.app.meals]): { color: string; icon: LucideIcon } {
  const label = m.name?.trim();
  const match = label ? MEAL_TYPES.find((t) => names.some((d) => d[t.key] === label)) : MEAL_TYPES.find((t) => t.key === m.type);
  return match ?? { color: PALETTE[index % PALETTE.length], icon: Utensils };
}

export const MAX_OPTIONS = 6;
