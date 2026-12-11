// Turns the old free-text exercise muscles ("صدر", "أرجل", "Cardio"…) into the fixed keys
// of src/lib/muscles.ts, so each muscle is its own group: npm run muscles:normalize
// "أرجل" / "Legs" is split by the exercise's name: curls and deadlifts go to the back of the thigh,
// the rest to the front. Values it can't place are left as they are (they show under "No muscle set").
// Prints every change; running it again changes nothing.
import pg from "pg";
import { dbSsl } from "../prisma/db-ssl.mjs";

const conn = process.env.DIRECT_URL || process.env.DATABASE_URL;
if (!conn) {
  console.error("ناقص: DIRECT_URL أو DATABASE_URL داخل .env.local");
  process.exit(1);
}

const KEYS = ["CHEST", "BACK", "SHOULDERS", "BICEPS", "TRICEPS", "FOREARMS", "ABS", "QUADS", "HAMSTRINGS", "GLUTES", "CALVES", "FULL_BODY", "WARMUP", "CARDIO"];
const ALIASES = {
  صدر: "CHEST", الصدر: "CHEST", chest: "CHEST",
  ظهر: "BACK", الظهر: "BACK", back: "BACK",
  أكتاف: "SHOULDERS", اكتاف: "SHOULDERS", كتف: "SHOULDERS", shoulders: "SHOULDERS",
  بايسبس: "BICEPS", biceps: "BICEPS",
  ترايسبس: "TRICEPS", triceps: "TRICEPS",
  ساعد: "FOREARMS", forearms: "FOREARMS",
  بطن: "ABS", البطن: "ABS", abs: "ABS", core: "ABS",
  "أرجل أمامية": "QUADS", quads: "QUADS",
  "أرجل خلفية": "HAMSTRINGS", hamstrings: "HAMSTRINGS",
  أرداف: "GLUTES", glutes: "GLUTES",
  سمانة: "CALVES", calves: "CALVES",
  "جسم كامل": "FULL_BODY", "كامل الجسم": "FULL_BODY", "full body": "FULL_BODY",
  إحماء: "WARMUP", احماء: "WARMUP", "warm up": "WARMUP", "warm-up": "WARMUP", warmup: "WARMUP",
  كارديو: "CARDIO", cardio: "CARDIO",
};
const LEGS = new Set(["أرجل", "ارجل", "legs", "leg"]);
const BACK_OF_THIGH = /curl|deadlift|rdl|hamstring|كيرل|ديدلفت|ديدليفت/i;
const CALF = /calf|calves|سمانة|بطة/i;

const c = new pg.Client({ connectionString: conn, ssl: dbSsl });
await c.connect();
const { rows } = await c.query(`select id, "nameAr", "nameEn", muscle from "Exercise" order by muscle`);
let changed = 0;
for (const e of rows) {
  const raw = (e.muscle ?? "").trim();
  if (KEYS.includes(raw)) continue;
  const low = raw.toLowerCase();
  const names = `${e.nameAr} ${e.nameEn}`;
  let key = ALIASES[low];
  if (!key && LEGS.has(low)) key = CALF.test(names) ? "CALVES" : BACK_OF_THIGH.test(names) ? "HAMSTRINGS" : "QUADS";
  if (!key) {
    console.log(`؟  ${e.nameAr}  (${raw}) — بقى بدون عضلة`);
    continue;
  }
  await c.query(`update "Exercise" set muscle = $1 where id = $2`, [key, e.id]);
  console.log(`✓  ${e.nameAr}: ${raw} → ${key}`);
  changed++;
}
console.log(`\n${changed} تمرين تحدّث من أصل ${rows.length}`);
await c.end();
