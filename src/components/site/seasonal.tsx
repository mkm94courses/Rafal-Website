import { getActiveSeason } from "@/lib/data/public";
import { LazySnowfall } from "@/components/motion/snowfall-lazy";

/** Full-page effects for the active season (Settings → Seasons & occasions). Renders and loads nothing when none is on. */
export async function SeasonalEffects() {
  const season = await getActiveSeason();
  if (season === "christmas") return <LazySnowfall />;
  return null;
}
