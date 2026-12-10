import { Apple, Beef, Droplet, LeafyGreen, Milk, Wheat, type LucideIcon } from "lucide-react";

/** The food-source sections, each with its own colour (used as a stripe/column everywhere). */
export const FOOD_CATS = [
  { key: "protein", color: "#ff7a59", icon: Beef },
  { key: "carbs", color: "#f2b84b", icon: Wheat },
  { key: "fat", color: "#a78bfa", icon: Droplet },
  { key: "veg", color: "#34d399", icon: LeafyGreen },
  { key: "fruit", color: "#f472b6", icon: Apple },
  { key: "dairy", color: "#60a5fa", icon: Milk },
] as const satisfies readonly { key: string; color: string; icon: LucideIcon }[];

export type FoodCat = (typeof FOOD_CATS)[number]["key"];
export const isFoodCat = (v: unknown): v is FoodCat => FOOD_CATS.some((c) => c.key === v);
/** Colour for any stored category; older categories (fruit, dairy…) fall back to a neutral tone. */
export const foodCatColor = (key: string) => FOOD_CATS.find((c) => c.key === key)?.color ?? "#9a9a96";
