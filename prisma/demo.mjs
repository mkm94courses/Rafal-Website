// Demo data for previewing the design — written to Supabase, never to local files.
//   npm run demo:seed     → (re)create the demo data
//   npm run demo:remove   → delete ALL demo data (real data is never touched)
// Every demo row is tagged: text ids start with "demo_", trainee ids start with "de300000-".
// Demo trainees are profiles only — no login accounts are created.
import pg from "pg";
import { dbSsl } from "./db-ssl.mjs";

const REMOVE = process.argv.includes("--remove");
const conn = process.env.DIRECT_URL || process.env.DATABASE_URL;
if (!conn) {
  console.error("ناقص: DIRECT_URL أو DATABASE_URL داخل .env.local");
  process.exit(1);
}
const c = new pg.Client({ connectionString: conn, ssl: dbSsl });
await c.connect();

async function removeDemo() {
  // trainees first (cascades subscriptions, intake, weights, logs, submissions, renewal requests)
  await c.query(`delete from "Profile" where id::text like 'de300000-%'`);
  await c.query(`delete from "Course" where id like 'demo_%'`); // cascades days + items
  await c.query(`delete from "DietPlan" where id like 'demo_%'`); // cascades meals + items
  // on re-seed demo exercises are updated in place: courses the coach made may use them
  if (REMOVE) await c.query(`delete from "Exercise" where id like 'demo_%'`);
  await c.query(`delete from "FoodSource" where id like 'demo_%'`);
  await c.query(`delete from "Plan" where id like 'demo_%'`);
  await c.query(`delete from "Challenge" where id like 'demo_%'`); // cascades submissions
  await c.query(`delete from "Testimonial" where id like 'demo_%'`);
}

const ins = async (table, row) => {
  const keys = Object.keys(row);
  await c.query(
    `insert into "${table}" (${keys.map((k) => `"${k}"`).join(",")}) values (${keys.map((_, i) => `$${i + 1}`).join(",")})`,
    keys.map((k) => row[k]),
  );
};
const now = new Date();
const day = 86400000;
const ago = (d, h = 10) => new Date(Math.min(now.getTime() - 60000, now.getTime() - d * day + (h - now.getHours()) * 3600000));
const ahead = (d) => new Date(now.getTime() + d * day);

try {
  await c.query("begin");
  await removeDemo();

  if (!REMOVE) {
    // ── Plans ──
    const plans = [
      { id: "demo_plan_self", slug: "demo-self", kind: "SELF_GUIDED", nameAr: "برنامج ذاتي", nameEn: "Self-guided", price: 25000, sortOrder: 1,
        featuresAr: ["كورس تمارين مخصص", "نظام غذائي", "فيديو لكل تمرين"], featuresEn: ["Custom workout course", "Diet plan", "Video for every exercise"] },
      { id: "demo_plan_weekly", slug: "demo-weekly", kind: "WEEKLY_FOLLOWUP", nameAr: "متابعة أسبوعية", nameEn: "Weekly follow-up", price: 50000, sortOrder: 2,
        featuresAr: ["كل مزايا البرنامج الذاتي", "مراجعة أسبوعية للوزن والقياسات", "تعديل البرنامج حسب التقدم"], featuresEn: ["Everything in self-guided", "Weekly weight & measurement review", "Program adjusted to progress"] },
      { id: "demo_plan_daily", slug: "demo-daily", kind: "DAILY_FOLLOWUP", nameAr: "متابعة يومية", nameEn: "Daily follow-up", price: 90000, sortOrder: 3,
        featuresAr: ["متابعة يومية على الواتساب", "تعديل فوري للنظام", "أولوية بالرد"], featuresEn: ["Daily WhatsApp follow-up", "Instant plan changes", "Priority replies"] },
      { id: "demo_plan_offer", slug: "demo-offer", kind: "WEEKLY_FOLLOWUP", isOffer: true, nameAr: "عرض 3 أشهر", nameEn: "3-month offer", price: 120000, oldPrice: 150000, durationDays: 90, sortOrder: 4,
        featuresAr: ["3 أشهر متابعة أسبوعية", "خصم 20٪"], featuresEn: ["3 months of weekly follow-up", "20% off"] },
    ];
    for (const p of plans) await ins("Plan", { durationDays: 30, isOffer: false, ...p });

    // ── Exercises: warm-up (muscle WARMUP), workout, cardio (muscle CARDIO); muscle keys from src/lib/muscles.ts ──
    const ex = [
      // warm-up
      ["jacks", "قفز الجاك", "Jumping jacks", "WARMUP", "warm-up"],
      ["armcircles", "دوران الذراعين", "Arm circles", "WARMUP", "warm-up"],
      ["hipcircles", "دوران الحوض", "Hip circles", "WARMUP", "warm-up"],
      ["legswings", "مرجحة الرجل", "Leg swings", "WARMUP", "warm-up"],
      ["bwsquat", "سكوات بوزن الجسم", "Bodyweight squat", "WARMUP", "warm-up"],
      ["bandpull", "فتح المطاط للخلف", "Band pull-apart", "WARMUP", "warm-up"],
      ["monster", "مشي جانبي بالمطاط", "Banded lateral walk", "WARMUP", "warm-up"],
      ["inchworm", "مشي الدودة", "Inchworm", "WARMUP", "warm-up"],
      ["worldstretch", "إطالة متحركة شاملة", "World's greatest stretch", "WARMUP", "warm-up"],
      // workout — lower body
      ["squat", "سكوات بالبار", "Barbell squat", "QUADS", "compound"],
      ["hipthrust", "هيب ثرست", "Hip thrust", "GLUTES", "compound"],
      ["rdl", "رومانيان ديدلفت", "Romanian deadlift", "HAMSTRINGS", "compound"],
      ["lunge", "لانجز بالدمبل", "Dumbbell lunges", "QUADS", "compound"],
      ["bulgarian", "بلغاري سبلت سكوات", "Bulgarian split squat", "QUADS", "compound"],
      ["legpress", "ليغ برس", "Leg press", "QUADS", "compound"],
      ["stepup", "صعود على البوكس", "Box step-up", "GLUTES", "compound"],
      ["legcurl", "ليغ كيرل جهاز", "Lying leg curl", "HAMSTRINGS", "isolation"],
      ["legext", "ليغ إكستنشن", "Leg extension", "QUADS", "isolation"],
      ["kickback", "ركلة خلفية بالكيبل", "Cable glute kickback", "GLUTES", "isolation"],
      ["abductor", "أبدكتر جهاز", "Hip abductor machine", "GLUTES", "isolation"],
      // workout — upper body
      ["latpull", "سحب أمامي", "Lat pulldown", "BACK", "compound"],
      ["row", "سحب أرضي بالكيبل", "Seated cable row", "BACK", "compound"],
      ["dbrow", "سحب دمبل بيد واحدة", "One-arm dumbbell row", "BACK", "compound"],
      ["facepull", "فيس بول", "Face pull", "SHOULDERS", "isolation"],
      ["chestpress", "ضغط صدر جهاز", "Machine chest press", "CHEST", "compound"],
      ["inclinedb", "ضغط دمبل مائل", "Incline dumbbell press", "CHEST", "compound"],
      ["pushup", "ضغط", "Push-up", "CHEST", "compound"],
      ["shoulderpress", "ضغط أكتاف دمبل", "Dumbbell shoulder press", "SHOULDERS", "compound"],
      ["lateral", "رفرفة جانبية", "Lateral raise", "SHOULDERS", "isolation"],
      ["curl", "بايسبس دمبل", "Dumbbell curl", "BICEPS", "isolation"],
      ["hammer", "هامر كيرل", "Hammer curl", "BICEPS", "isolation"],
      ["pushdown", "ترايسبس كيبل", "Cable pushdown", "TRICEPS", "isolation"],
      // workout — core
      ["plank", "بلانك", "Plank", "ABS", "core"],
      ["crunch", "كرانش", "Crunch", "ABS", "core"],
      ["legraise", "رفع الرجلين", "Leg raise", "ABS", "core"],
      ["russian", "لف روسي", "Russian twist", "ABS", "core"],
      // cardio
      ["treadmill", "مشي مائل على التريدمل", "Incline treadmill walk", "CARDIO", "cardio"],
      ["bike", "دراجة ثابتة", "Stationary bike", "CARDIO", "cardio"],
      ["elliptical", "جهاز الإليبتكال", "Elliptical", "CARDIO", "cardio"],
      ["rower", "جهاز التجديف", "Rowing machine", "CARDIO", "cardio"],
      ["stairs", "جهاز الدرج", "Stair climber", "CARDIO", "cardio"],
      ["jumprope", "نط الحبل", "Jump rope", "CARDIO", "cardio"],
      ["hiit", "ركض متقطع (HIIT)", "HIIT intervals", "CARDIO", "cardio"],
      ["burpee", "بيربي", "Burpees", "CARDIO", "cardio"],
      ["mountain", "متسلق الجبل", "Mountain climbers", "CARDIO", "cardio"],
      // home / stretch / rehab
      ["glutebridge", "جسر الأرداف (منزلي)", "Glute bridge (home)", "GLUTES", "home", "HOME"],
      ["catcow", "تمرين القطة والبقرة", "Cat–cow stretch", "BACK", "stretch", "STRETCH"],
      ["kneeband", "تقوية الركبة بالمطاط", "Banded knee strengthening", "QUADS", "rehab", "INJURY"],
    ];
    for (const [k, ar, en, muscle, type, category = "GENERAL"] of ex)
      await c.query(
        `insert into "Exercise" (id, "nameAr", "nameEn", muscle, type, category) values ($1, $2, $3, $4, $5, $6)
         on conflict (id) do update set "nameAr" = excluded."nameAr", "nameEn" = excluded."nameEn", muscle = excluded.muscle, type = excluded.type, category = excluded.category`,
        [`demo_ex_${k}`, ar, en, muscle, type, category],
      );

    // ── Courses: training days only (Day 1…4), each day = warm-up → workout → cardio ──
    // a row is "exercise:set1,set2,…" — what the coach writes in each set cell
    const courses = [
      { id: "demo_course_sculpt", name: "نحت الجسم — 4 أيام", description: "أرجل وأرداف، جزء علوي، أرداف وخلفية، وأكتاف وذراعين وبطن",
        days: [
          { WARMUP: ["jacks:30 ث,30 ث", "legswings:15,15", "bwsquat:15,15"],
            WORKOUT: ["squat:12,10,10,8", "hipthrust:12,12,10,10", "rdl:12,10,10", "bulgarian:10,10,10", "abductor:20,15,15"],
            CARDIO: ["treadmill:15 د", "stairs:10 د"] },
          { WARMUP: ["armcircles:20,20", "bandpull:15,15", "inchworm:8,8"],
            WORKOUT: ["latpull:12,12,10,10", "dbrow:12,10,10", "chestpress:12,10,10", "shoulderpress:12,10,10", "lateral:15,15,12", "facepull:15,15,15"],
            CARDIO: ["rower:10 د", "bike:10 د"] },
          { WARMUP: ["hipcircles:10,10", "monster:15,15", "glutebridge:15,15"],
            WORKOUT: ["hipthrust:15,12,12,10", "legpress:15,12,12", "legcurl:15,12,12", "kickback:15,15,12", "stepup:12,12,12", "legext:15,15,12"],
            CARDIO: ["hiit:30 ث × 8", "elliptical:12 د"] },
          { WARMUP: ["jacks:45 ث,45 ث", "worldstretch:6,6", "armcircles:20,20"],
            WORKOUT: ["shoulderpress:12,10,10", "curl:12,12,10", "hammer:12,12,10", "pushdown:15,12,12", "pushup:10,10,10", "plank:45 ث,45 ث,45 ث", "russian:20,20,20", "legraise:15,15,15"],
            CARDIO: ["jumprope:2 د,2 د,2 د", "mountain:30 ث,30 ث,30 ث", "treadmill:10 د"] },
        ] },
      { id: "demo_course_home", name: "تمارين منزلية للمبتدئات", description: "بدون أجهزة، 4 أيام",
        days: [
          { WARMUP: ["jacks:30 ث,30 ث", "hipcircles:10,10"],
            WORKOUT: ["bwsquat:15,15,15", "glutebridge:15,15,15", "pushup:8,8,8", "plank:30 ث,30 ث,30 ث"],
            CARDIO: ["burpee:8,8,8", "mountain:30 ث,30 ث"] },
          { WARMUP: ["armcircles:20,20", "catcow:10,10"],
            WORKOUT: ["crunch:15,15,15", "legraise:12,12,12", "russian:16,16,16", "kneeband:12,12,12"],
            CARDIO: ["jumprope:1 د,1 د,1 د"] },
          { WARMUP: ["inchworm:6,6", "legswings:12,12"],
            WORKOUT: ["bulgarian:10,10,10", "glutebridge:20,20,20", "pushup:10,10,10", "plank:40 ث,40 ث,40 ث"],
            CARDIO: ["hiit:20 ث × 6"] },
          { WARMUP: ["jacks:45 ث,45 ث", "worldstretch:5,5"],
            WORKOUT: ["bwsquat:20,20,20", "kneeband:15,15,15", "crunch:20,20,20", "legraise:15,15,15"],
            CARDIO: ["burpee:10,10,10", "mountain:40 ث,40 ث"] },
        ] },
    ];
    const SECTIONS = ["WARMUP", "WORKOUT", "CARDIO"];
    const courseItems = [];
    for (const co of courses) {
      await ins("Course", { id: co.id, name: co.name, description: co.description, isTemplate: true, updatedAt: now });
      for (const [di, dayRows] of co.days.entries()) {
        const order = di + 1;
        const dayId = `${co.id}_d${order}`;
        const parsed = SECTIONS.map((sec) => (dayRows[sec] ?? []).map((r) => {
          const [k, v] = r.split(":");
          return { sec, k, values: v.split(",") };
        }));
        const setCounts = parsed.map((rows) => Math.max(1, ...rows.map((r) => r.values.length)));
        await ins("CourseDay", { id: dayId, courseId: co.id, order, title: "", isRest: false, setCounts });
        let i = 1;
        for (const { sec, k, values } of parsed.flat()) {
          const id = `${dayId}_${i}`;
          await ins("CourseExercise", {
            id, dayId, exerciseId: `demo_ex_${k}`, order: i, section: sec, setValues: values,
            sets: values.length, reps: values[0], restSec: sec === "WARMUP" ? 30 : sec === "CARDIO" ? 60 : 75 + (i % 2) * 15,
          });
          if (sec === "WORKOUT") courseItems.push(id);
          i++;
        }
      }
    }

    // ── Foods (per 100 g) ──
    const foods = [
      ["chicken", "صدر دجاج", "Chicken breast", "protein", 165, 31, 0, 3.6],
      ["eggs", "بيض", "Eggs", "protein", 155, 13, 1.1, 11],
      ["tuna", "تونة بالماء", "Tuna in water", "protein", 116, 26, 0, 1],
      ["rice", "رز مطبوخ", "Cooked rice", "carbs", 130, 2.7, 28, 0.3],
      ["oats", "شوفان", "Oats", "carbs", 389, 17, 66, 7],
      ["bread", "خبز أسمر", "Brown bread", "carbs", 247, 13, 41, 3.4],
      ["potato", "بطاطا مسلوقة", "Boiled potato", "carbs", 87, 1.9, 20, 0.1],
      ["olive", "زيت زيتون", "Olive oil", "fat", 884, 0, 0, 100],
      ["almond", "لوز", "Almonds", "fat", 579, 21, 22, 50],
      ["salad", "سلطة خضراء", "Green salad", "veg", 20, 1.2, 3.6, 0.2],
      ["apple", "تفاح", "Apple", "fruit", 52, 0.3, 14, 0.2],
      ["yogurt", "لبن زبادي قليل الدسم", "Low-fat yogurt", "dairy", 63, 5.3, 7, 1.6],
    ];
    for (const [k, ar, en, category, kcal, protein, carbs, fat] of foods)
      await ins("FoodSource", { id: `demo_food_${k}`, nameAr: ar, nameEn: en, category, kcal, protein, carbs, fat });

    // ── Diet plans ──
    const diets = [
      { id: "demo_diet_cut", name: "تنشيف — 1400 سعرة", description: "عجز معتدل مع بروتين عالي", calories: 1400, proteinG: 110,
        meals: {
          1: [["BREAKFAST", ["eggs:100", "oats:40", "apple:150"]], ["LUNCH", ["chicken:150", "rice:120", "salad:200"]], ["SNACK", ["yogurt:170", "almond:15"]], ["DINNER", ["tuna:120", "bread:40", "salad:150"]]],
          2: [["BREAKFAST", ["yogurt:200", "oats:40"]], ["LUNCH", ["chicken:150", "potato:200", "salad:200"]], ["DINNER", ["eggs:100", "bread:40"]]],
        } },
      { id: "demo_diet_tone", name: "شد وتقوية — 1800 سعرة", description: "مناسب مع برنامج نحت الجسم", calories: 1800, proteinG: 120,
        meals: {
          1: [["BREAKFAST", ["eggs:150", "bread:60"]], ["LUNCH", ["chicken:180", "rice:180", "olive:10", "salad:200"]], ["SNACK", ["apple:150", "almond:20"]], ["DINNER", ["tuna:150", "potato:200"]]],
        } },
    ];
    for (const d of diets) {
      await ins("DietPlan", { id: d.id, name: d.name, description: d.description, calories: d.calories, proteinG: d.proteinG, isTemplate: true, updatedAt: now });
      for (const [opt, meals] of Object.entries(d.meals)) {
        let order = 1;
        for (const [type, items] of meals) {
          const mealId = `${d.id}_o${opt}_m${order}`;
          await ins("DietMeal", { id: mealId, dietPlanId: d.id, option: +opt, type, order });
          let i = 1;
          for (const it of items) {
            const [k, g] = it.split(":");
            await ins("DietMealItem", { id: `${mealId}_${i++}`, mealId, foodSourceId: `demo_food_${k}`, grams: +g });
          }
          order++;
        }
      }
    }

    // ── Trainees (profiles only, no login accounts) ──
    // [name, plan, status, startedDaysAgo, endsInDays, course, diet, startKg, nowKg, renewalRequest]
    const people = [
      ["سارة علي", "weekly", "ACTIVE", 20, 10, "sculpt", "cut", 78, 74.2],
      ["زينب حسين", "daily", "ACTIVE", 25, 5, "sculpt", "tone", 64, 62.1],
      ["مريم كاظم", "self", "ACTIVE", 9, 21, "home", "cut", 85, 83.6],
      ["نور الهدى جاسم", "offer", "ACTIVE", 40, 50, "sculpt", "tone", 70, 66.4],
      ["آية محمد", "weekly", "ACTIVE", 27, 3, "sculpt", "cut", 92, 87.5, true],
      ["فاطمة عباس", "self", "ACTIVE", 14, 16, "home", "tone", 59, 58.3],
      ["رُسُل أحمد", "weekly", "ACTIVE", 29, 1, "sculpt", "cut", 81, 77.9, true],
      ["دعاء صباح", "daily", "PENDING", 0, null, null, null, 73, 73],
      ["هبة قاسم", "weekly", "PENDING", 0, null, null, null, 88, 88],
      ["تبارك يوسف", "self", "PREPARING", 0, null, "home", null, 66, 66],
      ["حوراء رعد", "weekly", "PAUSED", 18, 12, "sculpt", "tone", 76, 74.8],
      ["بنين ستار", "self", "EXPIRED", 45, -15, "home", "cut", 69, 66.2],
      ["ملاك حيدر", "weekly", "EXPIRED", 38, -8, "sculpt", "tone", 83, 79.4, true],
      ["شهد ماجد", "offer", "ACTIVE", 5, 85, "sculpt", "cut", 95, 94.1],
    ];
    const ids = [];
    let n = 1;
    for (const [fullName, plan, status, startedAgo, endsIn, course, diet, startKg, nowKg, renewal] of people) {
      const id = `de300000-0000-4000-8000-${String(n).padStart(12, "0")}`;
      ids.push({ id, status, course, startKg, nowKg, startedAgo });
      await ins("Profile", {
        id, role: "TRAINEE", fullName, username: `demo_${n}`, updatedAt: now,
        createdAt: ago(Math.max(startedAgo, 1) + 2),
        courseId: course ? `demo_course_${course}` : null,
        dietPlanId: diet ? `demo_diet_${diet}` : null,
      });
      await ins("Subscription", {
        id: `demo_sub_${n}`, profileId: id, planId: `demo_plan_${plan}`, status, updatedAt: now,
        createdAt: ago(Math.max(startedAgo, 1) + 1),
        startDate: endsIn == null ? null : ago(startedAgo),
        endDate: endsIn == null ? null : ahead(endsIn),
        pausedAt: status === "PAUSED" ? ago(3) : null,
      });
      if (renewal) await ins("RenewalRequest", { id: `demo_ren_${n}`, profileId: id, planId: `demo_plan_${plan}`, status: "OPEN", createdAt: ago(1) });
      const answers = {
        gender: "FEMALE", age: 22 + ((n * 7) % 18), weightKg: startKg, heightCm: 155 + ((n * 3) % 15),
        activityLevel: ["LIGHT", "MODERATE", "SEDENTARY"][n % 3], region: ["بغداد — المنصور", "بغداد — زيونة", "البصرة", "أربيل", "النجف"][n % 5],
        job: ["موظفة", "طالبة جامعية", "ربة منزل", "معلمة"][n % 4],
        experience: ["BEGINNER", "ONE_YEAR", "TWO_YEARS"][n % 3], experienceTypes: [], trainingPlace: course === "home" ? "HOME" : "GYM",
        gymDuration: course === "home" ? null : "BETWEEN_30_60", trainingDays: course === "home" ? 3 : 4,
        targetWeightKg: Math.round(startKg * 0.88), goals: n % 4 === 0 ? ["FITNESS"] : ["FAT_LOSS"],
        coffeeRate: ["ONE", "TWO", "ZERO"][n % 3], meatPreferences: [["CHICKEN", "MIXED", "FISH"][n % 3]], canBuySupplements: n % 2 === 0,
        injuries: n === 6 ? "ألم خفيف بالركبة اليمنى" : null,
      };
      const signedUp = ago(Math.max(startedAgo, 1) + 1);
      await ins("Intake", { id: `demo_intake_${n}`, profileId: id, updatedAt: now, createdAt: signedUp, ...answers });
      // history months: 30-day slices of the subscription; month 1 carries the sign-up answers and
      // each later month that has started carries that month's answers (new weight, sometimes more days)
      const json = (o) => JSON.stringify(Object.fromEntries(Object.entries(o).filter(([, v]) => v != null)));
      const program = {
        courseId: course ? `demo_course_${course}` : null,
        courseName: course === "home" ? "تمارين منزلية للمبتدئات" : course ? "نحت الجسم — 4 أيام" : null,
        dietPlanId: diet ? `demo_diet_${diet}` : null,
        dietName: diet === "cut" ? "تنشيف — 1400 سعرة" : diet ? "شد وتقوية — 1800 سعرة" : null,
      };
      const start = endsIn == null ? null : ago(startedAgo);
      const end = endsIn == null ? null : ahead(endsIn);
      const slices = start ? Math.max(1, Math.round((end - start) / day / 30)) : 1;
      for (let k = 0; k < slices; k++) {
        const mStart = start ? new Date(start.getTime() + k * 30 * day) : null;
        const mEnd = !start ? null : k === slices - 1 ? end : new Date(start.getTime() + (k + 1) * 30 * day);
        const begun = mStart && mStart <= now;
        // the weight they report at the start of month k, on the straight line from start to now
        const kg = +(startKg - (startKg - nowKg) * Math.min(1, (k * 30) / Math.max(startedAgo, 1))).toFixed(1);
        const monthAnswers =
          k === 0 ? answers : begun ? { ...answers, weightKg: kg, trainingDays: Math.min(6, answers.trainingDays + (n % 2)), injuries: k === 1 && n === 4 ? "شد عضلي بأسفل الظهر" : answers.injuries } : null;
        await ins("TrainingMonth", {
          id: `demo_month_${n}_${k + 1}`, profileId: id, number: k + 1, planId: `demo_plan_${plan}`,
          startDate: mStart, endDate: mEnd, ...program,
          answers: monthAnswers ? json(monthAnswers) : null,
          answeredAt: monthAnswers ? (k === 0 ? signedUp : mStart) : null,
          createdAt: signedUp, updatedAt: now,
        });
      }
      // weight trend: one entry a week from start to now
      if (startedAgo > 0) {
        const weeks = Math.max(1, Math.floor(startedAgo / 7));
        for (let w = 0; w <= weeks; w++) {
          const kg = +(startKg - ((startKg - nowKg) * w) / weeks).toFixed(1);
          await ins("WeightEntry", { id: `demo_w_${n}_${w}`, profileId: id, weightKg: kg, date: ago(startedAgo - w * 7) });
        }
      }
      n++;
    }

    // ── Workout logs this week (drives the dashboard week chart) ──
    const sculptItems = courseItems.filter((x) => x.startsWith("demo_course_sculpt"));
    const homeItems = courseItems.filter((x) => x.startsWith("demo_course_home"));
    let li = 0;
    const active = ids.filter((x) => x.status === "ACTIVE");
    const perDay = [5, 3, 7, 4, 6, 2, 6]; // trainees who trained: today, yesterday, …
    for (const [pi, p] of active.entries()) {
      const items = p.course === "home" ? homeItems : sculptItems;
      for (let d = 0; d < 7; d++) {
        if (pi >= perDay[d]) continue;
        for (let k = 0; k < 3; k++) {
          await ins("WorkoutLog", {
            id: `demo_log_${li++}`, profileId: p.id, courseExerciseId: items[(d * 3 + k) % items.length],
            setIndex: 1, reps: 10 + (k % 3), weightKg: 10 + k * 5, loggedAt: ago(d, 17 + k),
          });
        }
      }
    }

    // ── Challenges ──
    const ch = [
      ["steps", "10 آلاف خطوة يومياً", "10k steps a day", "سجّلي خطواتج 7 أيام متتالية", "Log your steps 7 days in a row", 20, 12],
      ["water", "تحدي شرب الماء", "Water challenge", "3 لتر يومياً لمدة أسبوعين", "3 liters a day for two weeks", 15, 6],
      ["plank", "بلانك دقيقتين", "2-minute plank", "صوري فيديو وانتي تثبتين دقيقتين", "Film yourself holding 2 minutes", 30, null],
    ];
    for (const [k, tAr, tEn, dAr, dEn, points, ends] of ch)
      await ins("Challenge", { id: `demo_ch_${k}`, titleAr: tAr, titleEn: tEn, descAr: dAr, descEn: dEn, points, isActive: true, endsAt: ends == null ? null : ahead(ends) });
    const subs = [["steps", 0, "PENDING"], ["steps", 1, "APPROVED"], ["steps", 3, "PENDING"], ["water", 2, "APPROVED"], ["water", 4, "PENDING"], ["plank", 5, "REJECTED"], ["plank", 1, "PENDING"]];
    for (const [k, who, status] of subs)
      await ins("ChallengeSubmission", { id: `demo_cs_${k}_${who}`, challengeId: `demo_ch_${k}`, profileId: ids[who].id, status, createdAt: ago(who % 3), reviewedAt: status === "PENDING" ? null : ago(0) });

    // ── Success stories (public page) ──
    const stories = [
      ["سارة ع.", "التزمت بالبرنامج 3 أشهر، نزلت 9 كيلو وصرت أحس بطاقة أكثر بكل يومي.", "Stuck to the plan for 3 months, lost 9 kg and feel more energetic every day.", 78, 69, 12],
      ["زينب ح.", "أول مرة أكمل برنامج للنهاية. المتابعة الأسبوعية فرقت وياي كلش.", "First time I finished a program. The weekly check-ins made all the difference.", 70, 63.5, 10],
      ["مريم ك.", "تمارين البيت سهلة ومرتبة، وما احتجت أجهزة.", "The home workouts were simple and clear — no equipment needed.", 85, 79, 8],
      ["نور ج.", "شديت جسمي ونزلت قياس الخصر 8 سانتي.", "Toned up and dropped 8 cm off my waist.", 66, 62, 9],
    ];
    let si = 1;
    for (const [name, ar, en, b, a, w] of stories)
      await ins("Testimonial", { id: `demo_story_${si}`, name, textAr: ar, textEn: en, beforeKg: b, afterKg: a, weeks: w, published: true, sortOrder: si++ });
  }

  await c.query("commit");
  console.log(REMOVE ? "✓ انحذفت كل البيانات الوهمية" : "✓ انضافت البيانات الوهمية (14 متدربة، 4 باقات، تمارين، كورسات، أنظمة غذائية، تحديات، قصص نجاح)");
} catch (e) {
  await c.query("rollback");
  console.error("✗", e.message);
  process.exitCode = 1;
} finally {
  await c.end();
}
