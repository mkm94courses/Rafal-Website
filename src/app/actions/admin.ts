"use server";

import { redirect } from "next/navigation";
import { refresh, updateTag } from "next/cache";
import { z } from "zod";
import { db } from "@/lib/db";
import { assertStaff, isPreview, normalizeUsername, USERNAME_RE, usernameToEmail } from "@/lib/auth";
import { createSupabaseAdmin } from "@/lib/supabase/admin";
import { logSecurity } from "@/lib/security";
import { isFoodCat } from "@/lib/food-cats";
import { MAX_SETS, MUSCLES, normalizeTargets, SECTIONS, toEditorDays, type EditorDay } from "@/lib/workout-sections";
import { EXERCISE_MUSCLES, EXERCISE_TYPES } from "@/lib/muscles";
import { isSeason, LEGACY_CHRISTMAS_KEY, SEASON_KEY } from "@/lib/seasons";
import { alignMonthEdges, openMonths, setMonthProgram, shiftMonths } from "@/lib/months";
import { toLatinDigits } from "@/lib/digits";
import type { ExerciseCategory, MealType } from "@/generated/prisma/client";

const DAY = 86_400_000;
/** Accepts only http(s) links (or a site path for photos); anything else (javascript:, data:…) is dropped. */
function webUrl(raw: string, allowPath = false): string | null {
  const v = raw.trim();
  if (!v) return null;
  if (allowPath && /^\/(?!\/)/.test(v)) return v;
  try {
    const u = new URL(v);
    return u.protocol === "https:" || u.protocol === "http:" ? u.toString() : null;
  } catch {
    return null;
  }
}
/** Server-side input limits: text is capped, numbers are kept in range, dates must be real dates. */
const MAX_TEXT = 5000;
// Arabic digits (٠-٩) become English ones: every number in the system is stored and shown in English digits
const str = (f: FormData, k: string) => toLatinDigits(String(f.get(k) ?? "")).trim().slice(0, MAX_TEXT);
const opt = (f: FormData, k: string) => str(f, k) || null;
const int = (f: FormData, k: string, d = 0, min = 0, max = 100_000) => {
  const n = Number(str(f, k));
  return Number.isFinite(n) && str(f, k) !== "" ? Math.min(max, Math.max(min, n)) : d;
};
const date = (f: FormData, k: string) => {
  const v = str(f, k);
  const t = v ? new Date(v) : null;
  return t && !Number.isNaN(t.getTime()) ? t : null;
};
const EXERCISE_CATEGORIES: ExerciseCategory[] = ["GENERAL", "HOME", "INJURY", "STRETCH"];

async function guard() {
  if (isPreview) return null;
  try {
    return await assertStaff();
  } catch (e) {
    // a signed-out visitor or a trainee calling an admin action directly
    await logSecurity("unauthorized", { detail: "admin server action" });
    throw e;
  }
}

/** Prices, plans and the public site's content: the admin only, never a supervisor. */
async function adminGuard() {
  const staff = await guard();
  if (!staff) return null;
  if (staff.role !== "ADMIN") {
    await logSecurity("unauthorized", { actorId: staff.id, detail: "supervisor called an admin-only action" });
    return null;
  }
  return staff;
}

// ───────── Subscriptions ─────────

export async function subscriptionAction(formData: FormData) {
  if (!(await guard())) return;
  const id = str(formData, "subscriptionId");
  const action = str(formData, "action");
  const sub = await db.subscription.findUnique({ where: { id }, include: { plan: true } });
  if (!sub) return;
  const now = new Date();
  const days = sub.plan.durationDays;

  if (action === "activate") {
    const end = new Date(now.getTime() + days * DAY);
    await db.$transaction(async (tx) => {
      await tx.subscription.update({ where: { id }, data: { status: "ACTIVE", startDate: now, endDate: end } });
      await openMonths(tx, sub.profileId, sub.planId, now, end);
    });
  } else if (action === "renew") {
    const from = sub.endDate && sub.endDate > now ? sub.endDate : now;
    const end = new Date(from.getTime() + days * DAY);
    await db.$transaction(async (tx) => {
      await tx.subscription.update({ where: { id }, data: { status: "ACTIVE", startDate: sub.startDate ?? now, endDate: end, pausedAt: null } });
      // each renewal opens the next month(s) of the trainee's history
      await openMonths(tx, sub.profileId, sub.planId, from, end);
      await tx.renewalRequest.updateMany({ where: { profileId: sub.profileId, status: "OPEN" }, data: { status: "DONE" } });
    });
  } else if (action === "pause") {
    await db.subscription.update({ where: { id }, data: { status: "PAUSED", pausedAt: now } });
  } else if (action === "resume" && sub.pausedAt && sub.endDate) {
    const shift = now.getTime() - sub.pausedAt.getTime();
    await db.subscription.update({ where: { id }, data: { status: "ACTIVE", pausedAt: null, endDate: new Date(sub.endDate.getTime() + shift) } });
    await shiftMonths(sub.profileId, sub.pausedAt, shift);
  } else if (action === "prepare") {
    await db.subscription.update({ where: { id }, data: { status: "PREPARING" } });
  } else if (action === "dates") {
    const startDate = date(formData, "startDate");
    const endDate = date(formData, "endDate");
    await db.subscription.update({ where: { id }, data: { startDate, endDate } });
    await alignMonthEdges(sub.profileId, startDate, endDate);
  }
  refresh();
}

async function deepCopyCourse(courseId: string, profileId: string | null) {
  const src = await db.course.findUnique({ where: { id: courseId }, include: { days: { include: { items: true } } } });
  if (!src) return null;
  const copy = await db.course.create({
    data: {
      name: src.name,
      nameEn: src.nameEn,
      description: src.description,
      isTemplate: !profileId,
      forProfileId: profileId,
      sourceId: src.id,
      createdBy: src.createdBy,
      days: {
        create: src.days.map((d) => ({
          order: d.order,
          title: d.title,
          isRest: d.isRest,
          setCounts: d.setCounts,
          targets: d.targets,
          items: {
            create: d.items.map((i) => ({ exerciseId: i.exerciseId, order: i.order, section: i.section, setValues: i.setValues, sets: i.sets, reps: i.reps, restSec: i.restSec, notes: i.notes })),
          },
        })),
      },
    },
  });
  return copy.id;
}

async function deepCopyDiet(dietId: string, profileId: string) {
  const src = await db.dietPlan.findUnique({ where: { id: dietId }, include: { meals: { include: { items: true } } } });
  if (!src) return null;
  const copy = await db.dietPlan.create({
    data: {
      name: src.name,
      description: src.description,
      isTemplate: false,
      forProfileId: profileId,
      calories: src.calories,
      proteinG: src.proteinG,
      carbsG: src.carbsG,
      fatG: src.fatG,
      optionsCount: src.optionsCount,
      meals: {
        create: src.meals.map((m) => ({
          option: m.option,
          name: m.name,
          type: m.type,
          order: m.order,
          notes: m.notes,
          items: { create: m.items.map((i) => ({ foodSourceId: i.foodSourceId, grams: i.grams, note: i.note })) },
        })),
      },
    },
  });
  return copy.id;
}

export async function assignProgram(formData: FormData) {
  if (!(await guard())) return;
  const profileId = str(formData, "profileId");
  const kind = str(formData, "kind");
  const sourceId = str(formData, "sourceId");
  const copy = formData.get("copy") === "on";
  if (!sourceId) return;
  if (kind === "course") {
    const courseId = copy ? await deepCopyCourse(sourceId, profileId) : sourceId;
    if (courseId) {
      await db.profile.update({ where: { id: profileId }, data: { courseId } });
      await setMonthProgram(profileId, "course", courseId);
    }
    // assigned from the course page: open the trainee's copy right away so it can be edited
    if (courseId && copy && str(formData, "goto") === "builder") redirect(`/${str(formData, "locale") || "ar"}/admin/courses/${courseId}`);
  } else {
    const dietPlanId = copy ? await deepCopyDiet(sourceId, profileId) : sourceId;
    if (dietPlanId) {
      await db.profile.update({ where: { id: profileId }, data: { dietPlanId } });
      await setMonthProgram(profileId, "diet", dietPlanId);
    }
  }
  // once both are assigned, the subscription is ready to activate
  refresh();
}

export type LoginFormState = { ok?: boolean; error?: "username" | "taken" | "password" | "needPassword" | "server" } | undefined;

/** Printable ASCII only: Latin letters, digits and symbols, no spaces or other scripts. */
const PASSWORD_RE = /^[\x21-\x7E]{8,128}$/;

/**
 * The admin creates (or changes) a trainee's username and password.
 * The trainee file exists from sign-up; the login account is linked to it with the same id.
 */
export async function setTraineeLogin(_: LoginFormState, formData: FormData): Promise<LoginFormState> {
  const staff = await guard();
  if (!staff) return { error: "server" };
  const profileId = str(formData, "profileId");
  const username = normalizeUsername(str(formData, "username"));
  const password = str(formData, "password");
  if (!USERNAME_RE.test(username)) return { error: "username" };

  const profile = await db.profile.findUnique({ where: { id: profileId }, select: { id: true, username: true, fullName: true, role: true } });
  // Only trainee accounts are managed here: a supervisor must never be able to take over the admin's
  // (or another supervisor's) account by resetting its password.
  if (!profile || profile.role !== "TRAINEE") {
    await logSecurity("unauthorized", { actorId: staff.id, target: profileId, detail: "setTraineeLogin on a non-trainee account" });
    return { error: "server" };
  }
  if (password && !PASSWORD_RE.test(password)) return { error: "password" };
  const other = await db.profile.findUnique({ where: { username }, select: { id: true } });
  if (other && other.id !== profile.id) return { error: "taken" };

  const auth = createSupabaseAdmin().auth.admin;
  // Decide by the real sign-in account, not by profile.username: a profile can carry a username
  // (imported or seeded data) without its Supabase account, and updating a missing account fails.
  const { data: existing, error: lookupError } = await auth.getUserById(profile.id);
  if (lookupError && lookupError.code !== "user_not_found") {
    console.error("setTraineeLogin lookup failed", lookupError.code ?? lookupError.status);
    return { error: "server" };
  }
  if (!existing?.user) {
    if (!password) return { error: "needPassword" };
    const { error } = await auth.createUser({
      id: profile.id,
      email: usernameToEmail(username),
      password,
      email_confirm: true,
      user_metadata: { full_name: profile.fullName },
    });
    if (error) {
      console.error("setTraineeLogin create failed", error.code ?? error.status);
      return { error: error.code === "email_exists" ? "taken" : error.code === "weak_password" ? "password" : "server" };
    }
  } else {
    const { error } = await auth.updateUserById(profile.id, {
      email: usernameToEmail(username),
      email_confirm: true,
      ...(password ? { password } : {}),
    });
    if (error) {
      console.error("setTraineeLogin update failed", error.code ?? error.status);
      return { error: error.code === "email_exists" ? "taken" : error.code === "weak_password" ? "password" : "server" };
    }
  }
  await db.profile.update({ where: { id: profile.id }, data: { username } });
  await logSecurity("trainee_login_set", { actorId: staff.id, target: username, detail: password ? "username + password" : "username" });
  refresh();
  return { ok: true };
}

export async function markRenewalDone(formData: FormData) {
  if (!(await guard())) return;
  await db.renewalRequest.update({ where: { id: str(formData, "id") }, data: { status: "DONE" } });
  refresh();
}

// ───────── Exercises ─────────

export async function saveExercise(formData: FormData) {
  if (!(await guard())) return;
  const data = {
    nameAr: str(formData, "nameAr"),
    nameEn: str(formData, "nameEn") || str(formData, "nameAr"),
    type: EXERCISE_TYPES.find((x) => x === str(formData, "type")) ?? null,
    muscle: EXERCISE_MUSCLES.find((m) => m === str(formData, "muscle")) ?? "",
    category: EXERCISE_CATEGORIES.find((c) => c === str(formData, "category")) ?? "GENERAL",
    videoUrl: webUrl(str(formData, "videoUrl")),
    notes: opt(formData, "notes"),
  };
  if (!data.nameAr || !data.muscle) return;
  const id = str(formData, "id");
  if (id) await db.exercise.update({ where: { id }, data });
  else await db.exercise.create({ data });
  refresh();
}

export async function deleteExercise(formData: FormData) {
  if (!(await guard())) return;
  await db.exercise.delete({ where: { id: str(formData, "id") } }).catch(() => {});
  refresh();
}

// ───────── Courses ─────────

/** The member's name in English letters (empty clears it): used on English pages and the English PDF. */
export async function setMemberNameEn(formData: FormData) {
  if (!(await guard())) return;
  const nameEn = str(formData, "fullNameEn").replace(/\s+/g, " ");
  if (nameEn && !/^[A-Za-z][A-Za-z .'-]{2,119}$/.test(nameEn)) return;
  await db.profile.update({ where: { id: str(formData, "id") }, data: { fullNameEn: nameEn || null } });
  refresh();
}

export async function createCourse(formData: FormData) {
  const staff = await guard();
  if (!staff) return;
  const locale = str(formData, "locale") || "ar";
  const fromId = str(formData, "fromId");
  const name = str(formData, "name");
  let id: string;
  if (fromId) {
    const copied = await deepCopyCourse(fromId, null);
    if (!copied) return;
    await db.course.update({ where: { id: copied }, data: { name: name || undefined, nameEn: opt(formData, "nameEn") ?? undefined, createdBy: staff.fullName } });
    id = copied;
  } else {
    if (!name) return;
    id = (await db.course.create({ data: { name, nameEn: opt(formData, "nameEn"), description: opt(formData, "description"), createdBy: staff.fullName } })).id;
  }
  // a blank course opens with its name card on top, so the coach names it first
  redirect(`/${locale}/admin/courses/${id}${formData.get("fresh") === "1" ? "?new=1" : ""}`);
}

export async function updateCourse(formData: FormData) {
  if (!(await guard())) return;
  const name = str(formData, "name");
  if (!name) return;
  const id = str(formData, "id");
  await db.course.update({ where: { id }, data: { name, nameEn: opt(formData, "nameEn"), description: opt(formData, "description") } });
  // first save of a new course: leave the "name it first" layout
  if (formData.get("fresh") === "1") redirect(`/${str(formData, "locale") || "ar"}/admin/courses/${id}`);
  refresh();
}

export async function addCourseDay(formData: FormData) {
  if (!(await guard())) return;
  const courseId = str(formData, "courseId");
  const count = await db.courseDay.count({ where: { courseId } });
  await db.courseDay.create({ data: { courseId, order: count + 1, title: str(formData, "title") || `#${count + 1}`, isRest: formData.get("isRest") === "on" } });
  refresh();
}

export async function deleteCourseDay(formData: FormData) {
  if (!(await guard())) return;
  await db.courseDay.delete({ where: { id: str(formData, "id") } });
  refresh();
}

export async function addCourseItem(formData: FormData) {
  if (!(await guard())) return;
  const dayId = str(formData, "dayId");
  const exerciseId = str(formData, "exerciseId");
  if (!exerciseId) return;
  const count = await db.courseExercise.count({ where: { dayId } });
  await db.courseExercise.create({
    data: { dayId, exerciseId, order: count + 1, sets: Math.round(int(formData, "sets", 3, 1, 50)), reps: str(formData, "reps").slice(0, 30) || "10-12", restSec: Math.round(int(formData, "restSec", 60, 0, 3600)), notes: opt(formData, "notes") },
  });
  refresh();
}

export async function deleteCourseItem(formData: FormData) {
  if (!(await guard())) return;
  await db.courseExercise.delete({ where: { id: str(formData, "id") } });
  refresh();
}

// ───────── Workout plan editor (warm up / workout / cardio tables) ─────────

const programSchema = z.object({
  courseId: z.string().min(1).max(64),
  locale: z.enum(["ar", "en"]),
  days: z
    .array(
      z.object({
        id: z.string().max(64).optional(),
        targets: z.array(z.enum(MUSCLES)).max(MUSCLES.length),
        setCounts: z.tuple([z.int().min(1).max(MAX_SETS), z.int().min(1).max(MAX_SETS), z.int().min(1).max(MAX_SETS)]),
        rows: z
          .array(
            z.object({
              id: z.string().max(64).optional(),
              section: z.enum(SECTIONS),
              exerciseId: z.string().max(64).optional(),
              custom: z.string().trim().max(120).optional(),
              values: z.array(z.string().max(40)).max(MAX_SETS),
            }),
          )
          .max(120),
      }),
    )
    .max(60),
});
export type ProgramInput = z.input<typeof programSchema>;
export type ProgramResult = { ok: true; days: EditorDay[] } | { ok: false; error: "preview" | "invalid" | "server" };

/**
 * Saves every day of a course from the workout plan editor in one go.
 * Rows and days keep their ids so the trainee's logged sets stay attached; only what the coach removed is deleted.
 */
export async function saveCourseProgram(input: ProgramInput): Promise<ProgramResult> {
  if (isPreview) return { ok: false, error: "preview" };
  await guard();
  const parsed = programSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "invalid" };
  const { courseId, locale, days } = parsed.data;

  try {
    const course = await db.course.findUnique({ where: { id: courseId }, select: { days: { select: { id: true, items: { select: { id: true } } } } } });
    if (!course) return { ok: false, error: "invalid" };

    // Exercises typed by hand ("Add custom") join the library once, so they can get a video later.
    // Their muscle: the stage for warm up / cardio, the day's one target muscle for the workout ("OTHER" until the coach picks one).
    const customs = new Map<string, string>();
    for (const d of days)
      for (const r of d.rows) {
        if (r.exerciseId || !r.custom) continue;
        const key = `${r.section}\u0000${r.custom}`;
        const target = d.targets.length === 1 ? d.targets[0] : "OTHER";
        if (!customs.has(key)) customs.set(key, r.section === "WORKOUT" ? target : r.section);
      }
    const customIds = new Map<string, string>();
    for (const [key, muscle] of customs) {
      const name = key.split("\u0000")[1];
      const found = await db.exercise.findFirst({
        where: { OR: [{ nameEn: { equals: name, mode: "insensitive" } }, { nameAr: { equals: name, mode: "insensitive" } }] },
        select: { id: true },
      });
      customIds.set(key, found?.id ?? (await db.exercise.create({ data: { nameAr: name, nameEn: name, muscle } })).id);
    }

    const ownDays = new Map(course.days.map((d) => [d.id, new Set(d.items.map((i) => i.id))]));
    const keptDays = new Set(days.flatMap((d) => (d.id && ownDays.has(d.id) ? [d.id] : [])));

    await db.$transaction(
      async (tx) => {
        const gone = [...ownDays.keys()].filter((id) => !keptDays.has(id));
        if (gone.length) await tx.courseDay.deleteMany({ where: { id: { in: gone } } });

        for (const [i, d] of days.entries()) {
          // stages in their fixed order, rows in table order; a row needs an exercise to be kept
          const rows = SECTIONS.flatMap((sec) =>
            d.rows.filter((r) => r.section === sec).flatMap((r) => {
              const exerciseId = r.exerciseId || (r.custom ? customIds.get(`${r.section}\u0000${r.custom}`) : undefined);
              return exerciseId ? [{ ...r, exerciseId }] : [];
            }),
          );
          const dayData = { order: i + 1, targets: normalizeTargets(d.targets), setCounts: d.setCounts, isRest: rows.length === 0 };
          const dayId = d.id && keptDays.has(d.id) ? d.id : null;
          const id = dayId
            ? (await tx.courseDay.update({ where: { id: dayId }, data: dayData, select: { id: true } })).id
            : (await tx.courseDay.create({ data: { ...dayData, courseId, title: "" }, select: { id: true } })).id;

          const ownItems = dayId ? ownDays.get(dayId)! : new Set<string>();
          const keptItems = new Set(rows.flatMap((r) => (r.id && ownItems.has(r.id) ? [r.id] : [])));
          const goneItems = [...ownItems].filter((x) => !keptItems.has(x));
          if (goneItems.length) await tx.courseExercise.deleteMany({ where: { id: { in: goneItems } } });

          for (const [order, r] of rows.entries()) {
            const cols = d.setCounts[SECTIONS.indexOf(r.section)];
            const setValues = Array.from({ length: cols }, (_, k) => (r.values[k] ?? "").trim());
            const data = {
              order: order + 1,
              section: r.section,
              exerciseId: r.exerciseId,
              setValues,
              sets: cols,
              reps: (setValues.find(Boolean) ?? "").slice(0, 30),
            };
            if (r.id && keptItems.has(r.id)) await tx.courseExercise.update({ where: { id: r.id }, data });
            else await tx.courseExercise.create({ data: { ...data, dayId: id } });
          }
        }
        await tx.course.update({ where: { id: courseId }, data: { updatedAt: new Date() } });
      },
      { timeout: 30_000, maxWait: 10_000 },
    );
    const saved = await db.courseDay.findMany({
      where: { courseId },
      orderBy: { order: "asc" },
      include: { items: { orderBy: { order: "asc" }, include: { exercise: { select: { nameAr: true, nameEn: true } } } } },
    });
    refresh();
    return { ok: true, days: toEditorDays(saved, locale) };
  } catch (e) {
    console.error("saveCourseProgram", e);
    return { ok: false, error: "server" };
  }
}

export async function deleteCourse(formData: FormData) {
  if (!(await guard())) return;
  await db.course.delete({ where: { id: str(formData, "id") } });
  redirect(`/${str(formData, "locale") || "ar"}/admin/courses`);
}

// ───────── Nutrition ─────────

export async function saveFood(formData: FormData) {
  if (!(await guard())) return;
  const data = {
    nameAr: str(formData, "nameAr"),
    nameEn: str(formData, "nameEn") || str(formData, "nameAr"),
    category: str(formData, "category") || "protein",
    kcal: int(formData, "kcal", 0, 0, 1000),
    protein: int(formData, "protein", 0, 0, 100),
    carbs: int(formData, "carbs", 0, 0, 100),
    fat: int(formData, "fat", 0, 0, 100),
  };
  if (!data.nameAr) return;
  await db.foodSource.create({ data });
  refresh();
}

export async function updateFood(formData: FormData) {
  if (!(await guard())) return;
  const id = str(formData, "id");
  const nameAr = str(formData, "nameAr");
  if (!id || !nameAr) return;
  const category = str(formData, "category");
  await db.foodSource
    .update({
      where: { id },
      data: { nameAr, nameEn: str(formData, "nameEn") || nameAr, ...(isFoodCat(category) ? { category } : {}) },
    })
    .catch(() => {});
  refresh();
}

export async function deleteFood(formData: FormData) {
  if (!(await guard())) return;
  await db.foodSource.delete({ where: { id: str(formData, "id") } }).catch(() => {});
  refresh();
}

/** The plan's own figures, typed by the coach (never computed from the food items). */
const planNumbers = (f: FormData) => ({
  calories: int(f, "calories") || null,
  proteinG: int(f, "proteinG") || null,
  carbsG: int(f, "carbsG") || null,
  fatG: int(f, "fatG") || null,
});

export async function createDiet(formData: FormData) {
  if (!(await guard())) return;
  const name = str(formData, "name");
  if (!name) return;
  const plan = await db.dietPlan.create({
    data: {
      name,
      description: opt(formData, "description"),
      ...planNumbers(formData),
      optionsCount: clampOptions(int(formData, "optionsCount", 2)),
    },
  });
  redirect(`/${str(formData, "locale") || "ar"}/admin/nutrition/${plan.id}`);
}

export async function updateDiet(formData: FormData) {
  if (!(await guard())) return;
  const name = str(formData, "name");
  if (!name) return;
  await db.dietPlan.update({
    where: { id: str(formData, "id") },
    data: { name, description: opt(formData, "description"), ...planNumbers(formData) },
  });
  refresh();
}

const MAX_OPTIONS = 6;
const clampOptions = (n: number) => Math.min(MAX_OPTIONS, Math.max(1, Math.round(n) || 1));
const MEAL_KEYS = ["BREAKFAST", "SNACK", "LUNCH", "DINNER"] as const;

export async function addMeal(formData: FormData) {
  if (!(await guard())) return;
  const dietPlanId = str(formData, "dietPlanId");
  const name = str(formData, "name").slice(0, 60);
  if (!dietPlanId || !name) return;
  const plan = await db.dietPlan.findUnique({ where: { id: dietPlanId }, select: { optionsCount: true } });
  if (!plan) return;
  const option = Math.min(plan.optionsCount, Math.max(1, int(formData, "option", 1)));
  const type = str(formData, "type");
  const count = await db.dietMeal.count({ where: { dietPlanId, option } });
  await db.dietMeal.create({
    data: {
      dietPlanId,
      option,
      name,
      ...(MEAL_KEYS.includes(type as MealType & (typeof MEAL_KEYS)[number]) ? { type: type as MealType } : {}),
      order: count + 1,
      notes: opt(formData, "notes"),
    },
  });
  refresh();
}

export async function updateMeal(formData: FormData) {
  if (!(await guard())) return;
  const name = str(formData, "name").slice(0, 60);
  if (!name) return;
  await db.dietMeal.update({ where: { id: str(formData, "id") }, data: { name, notes: opt(formData, "notes") } }).catch(() => {});
  refresh();
}

export async function deleteMeal(formData: FormData) {
  if (!(await guard())) return;
  await db.dietMeal.delete({ where: { id: str(formData, "id") } });
  refresh();
}

/** Adds one more option (alternative day) to a plan. */
export async function addDietOption(formData: FormData) {
  if (!(await guard())) return;
  const id = str(formData, "id");
  const plan = await db.dietPlan.findUnique({ where: { id }, select: { optionsCount: true } });
  if (!plan || plan.optionsCount >= MAX_OPTIONS) return;
  await db.dietPlan.update({ where: { id }, data: { optionsCount: plan.optionsCount + 1 } });
  redirect(`/${str(formData, "locale") || "ar"}/admin/nutrition/${id}?opt=${plan.optionsCount + 1}`);
}

/** Removes an option with its meals; later options move down one number. */
export async function deleteDietOption(formData: FormData) {
  if (!(await guard())) return;
  const id = str(formData, "id");
  const option = int(formData, "option");
  const plan = await db.dietPlan.findUnique({ where: { id }, select: { optionsCount: true } });
  if (!plan || plan.optionsCount <= 1 || option < 1 || option > plan.optionsCount) return;
  await db.$transaction([
    db.dietMeal.deleteMany({ where: { dietPlanId: id, option } }),
    db.dietMeal.updateMany({ where: { dietPlanId: id, option: { gt: option } }, data: { option: { decrement: 1 } } }),
    db.dietPlan.update({ where: { id }, data: { optionsCount: plan.optionsCount - 1 } }),
  ]);
  redirect(`/${str(formData, "locale") || "ar"}/admin/nutrition/${id}?opt=${Math.max(1, option - 1)}`);
}

export async function addMealItem(formData: FormData) {
  if (!(await guard())) return;
  const foodSourceId = str(formData, "foodSourceId");
  if (!foodSourceId) return;
  await db.dietMealItem.create({ data: { mealId: str(formData, "mealId"), foodSourceId, grams: int(formData, "grams", 100, 0, 5000), note: opt(formData, "note") } });
  refresh();
}

export async function deleteMealItem(formData: FormData) {
  if (!(await guard())) return;
  await db.dietMealItem.delete({ where: { id: str(formData, "id") } });
  refresh();
}

export async function deleteDiet(formData: FormData) {
  if (!(await guard())) return;
  await db.dietPlan.delete({ where: { id: str(formData, "id") } });
  redirect(`/${str(formData, "locale") || "ar"}/admin/nutrition`);
}

// ───────── Challenges ─────────

export async function saveChallenge(formData: FormData) {
  if (!(await guard())) return;
  const data = {
    titleAr: str(formData, "titleAr"),
    titleEn: str(formData, "titleEn") || str(formData, "titleAr"),
    descAr: opt(formData, "descAr"),
    descEn: opt(formData, "descEn"),
    points: Math.round(int(formData, "points", 10, 0, 10_000)),
    endsAt: date(formData, "endsAt"),
  };
  if (!data.titleAr) return;
  await db.challenge.create({ data });
  refresh();
}

export async function toggleChallenge(formData: FormData) {
  if (!(await guard())) return;
  const id = str(formData, "id");
  const c = await db.challenge.findUnique({ where: { id } });
  if (c) await db.challenge.update({ where: { id }, data: { isActive: !c.isActive } });
  refresh();
}

export async function reviewSubmission(formData: FormData) {
  if (!(await guard())) return;
  const status = str(formData, "status") === "APPROVED" ? "APPROVED" : "REJECTED";
  await db.challengeSubmission.update({ where: { id: str(formData, "id") }, data: { status, reviewedAt: new Date() } });
  refresh();
}

// ───────── Settings ─────────

export async function saveSiteContent(formData: FormData) {
  if (!(await adminGuard())) return;
  const keys = ["hero_sub", "coach_bio", "whatsapp", "phone", "email", "instagram", "stat_years", "stat_clients", "stat_mode", "hero_photo", "coach_photo"];
  const published = str(formData, "mode") !== "draft";
  const photoKeys = new Set(["hero_photo", "coach_photo"]);
  const value = (key: string, lang: "ar" | "en") => {
    const v = str(formData, `${key}_${lang}`);
    return photoKeys.has(key) ? (webUrl(v, true) ?? "") : v;
  };
  await db.$transaction(
    keys.map((key) => {
      const valueAr = value(key, "ar");
      const valueEn = value(key, "en") || valueAr;
      return db.siteContent.upsert({ where: { key }, create: { key, valueAr, valueEn, published }, update: { valueAr, valueEn, published } });
    }),
  );
  updateTag("site-content");
  refresh();
}

/** Seasonal effects: one active season at a time, so turning one on turns the others off. Empty = none. */
export async function setSeason(formData: FormData) {
  if (!(await adminGuard())) return;
  const raw = str(formData, "season");
  const value = isSeason(raw) ? raw : "";
  await db.$transaction([
    db.siteContent.upsert({
      where: { key: SEASON_KEY },
      create: { key: SEASON_KEY, valueAr: value, valueEn: value, published: true },
      update: { valueAr: value, valueEn: value, published: true },
    }),
    db.siteContent.deleteMany({ where: { key: LEGACY_CHRISTMAS_KEY } }),
  ]);
  updateTag("site-content");
  refresh();
}

export async function savePlan(formData: FormData) {
  if (!(await adminGuard())) return;
  const schema = z.object({
    kind: z.enum(["SELF_GUIDED", "WEEKLY_FOLLOWUP", "DAILY_FOLLOWUP"]),
    nameAr: z.string().min(2),
    nameEn: z.string().min(2),
    price: z.coerce.number().int().min(0),
    oldPrice: z.preprocess((v) => (v === "" || v == null ? null : v), z.coerce.number().int().min(0).nullable()),
    durationDays: z.coerce.number().int().min(1).default(30),
    sortOrder: z.coerce.number().int().default(0),
  });
  const d = schema.safeParse({ ...Object.fromEntries([...formData.keys()].map((k) => [k, str(formData, k)])), nameEn: str(formData, "nameEn") || str(formData, "nameAr") });
  if (!d.success) return;
  const lines = (k: string) => str(formData, k).split("\n").map((x) => x.trim()).filter(Boolean);
  const data = {
    ...d.data,
    descAr: opt(formData, "descAr"),
    descEn: opt(formData, "descEn"),
    isOffer: formData.get("isOffer") === "on",
    featuresAr: lines("featuresAr"),
    featuresEn: lines("featuresEn"),
  };
  const id = str(formData, "id");
  if (id) await db.plan.update({ where: { id }, data });
  else {
    // Internal URL slug, never typed by the admin
    const slug = `${d.data.kind.toLowerCase().replace(/_/g, "-")}-${Date.now().toString(36)}`;
    await db.plan.create({ data: { ...data, slug } });
  }
  updateTag("plans");
  refresh();
}

export async function togglePlan(formData: FormData) {
  if (!(await adminGuard())) return;
  const p = await db.plan.findUnique({ where: { id: str(formData, "id") } });
  if (p) await db.plan.update({ where: { id: p.id }, data: { isActive: !p.isActive } });
  updateTag("plans");
  refresh();
}

export async function addSupervisor(formData: FormData) {
  const staff = await adminGuard();
  if (!staff) return;
  const username = normalizeUsername(str(formData, "username"));
  const password = str(formData, "password");
  const fullName = str(formData, "fullName");
  if (!USERNAME_RE.test(username) || password.length < 8 || password.length > 128 || !fullName) return;
  if (await db.profile.findUnique({ where: { username } })) return;
  const { data, error } = await createSupabaseAdmin().auth.admin.createUser({ email: usernameToEmail(username), password, email_confirm: true });
  if (error || !data.user) return;
  await db.profile.create({ data: { id: data.user.id, fullName, username, role: "SUPERVISOR" } });
  await logSecurity("supervisor_added", { actorId: staff.id, target: username });
  refresh();
}

// ───────── Success stories (home page "Results") ─────────

export async function saveTestimonial(formData: FormData) {
  if (!(await adminGuard())) return;
  const num = (k: string) => {
    const n = Number(str(formData, k));
    return str(formData, k) === "" || !Number.isFinite(n) ? null : Math.min(1000, Math.max(0, n));
  };
  const data = {
    name: str(formData, "name"),
    textAr: str(formData, "textAr"),
    textEn: str(formData, "textEn") || str(formData, "textAr"),
    beforeKg: num("beforeKg"),
    afterKg: num("afterKg"),
    weeks: num("weeks") == null ? null : Math.round(num("weeks")!),
  };
  if (!data.name || !data.textAr) return;
  await db.testimonial.create({ data });
  updateTag("testimonials");
  refresh();
}

export async function deleteTestimonial(formData: FormData) {
  if (!(await adminGuard())) return;
  await db.testimonial.delete({ where: { id: str(formData, "id") } }).catch(() => {});
  updateTag("testimonials");
  refresh();
}
