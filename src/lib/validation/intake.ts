import { z } from "zod";
import { toLatinDigits, toNumberString } from "@/lib/digits";

const digits = (v: unknown) => (typeof v === "string" ? toNumberString(v) : v);
const num = (min: number, max: number) => z.preprocess(digits, z.coerce.number().min(min).max(max));
const optNum = (min: number, max: number) =>
  z.preprocess((v) => (v === "" || v == null ? undefined : digits(v)), z.coerce.number().min(min).max(max).optional());
const optText = z.string().trim().max(2000).optional().or(z.literal("").transform(() => undefined));

/** Storage paths handed out by createUploadTargets: intake/<uuid>/<kind>-<n>.<ext> */
export const INTAKE_PATH = /^intake\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\/[a-z_]+-\d+\.(jpg|jpeg|png|webp|heic|pdf)$/;
const uploadPath = z.string().regex(INTAKE_PATH);

export const intakeSchema = z
  .object({
    planSlug: z.string().min(1),
    // step 1
    fullName: z.string().trim().min(3).max(120),
    /** The same name in English letters, for English pages and the printed plan */
    fullNameEn: z
      .string()
      .trim()
      .min(3)
      .max(120)
      .regex(/^[A-Za-z][A-Za-z .'-]*$/),
    phone: z
      .string()
      .transform((v) => toLatinDigits(v).replace(/\D/g, "").replace(/^964/, "0"))
      .pipe(z.string().regex(/^07\d{9}$/)),
    gender: z.enum(["MALE", "FEMALE"]),
    age: num(10, 90),
    weightKg: num(25, 300),
    heightCm: num(100, 250),
    activityLevel: z.enum(["SEDENTARY", "LIGHT", "MODERATE", "HIGH"]),
    region: z.string().trim().min(2).max(120),
    job: z.string().trim().min(2).max(120),
    // step 2
    breakfastWork: optText,
    lunchWork: optText,
    dinnerWork: optText,
    breakfastOff: optText,
    lunchOff: optText,
    dinnerOff: optText,
    experience: z.enum(["BEGINNER", "ONE_YEAR", "TWO_YEARS", "MORE"]),
    experienceTypes: z.array(z.string().max(60)).max(10).default([]),
    experienceNotes: optText,
    trainingPlace: z.enum(["GYM", "HOME"]),
    gymDuration: z.enum(["UNDER_30", "BETWEEN_30_60", "OPEN"]).optional(),
    trainingDays: num(2, 6),
    // step 3
    targetWeightKg: num(25, 300),
    goals: z.array(z.enum(["FAT_LOSS", "BULK", "FITNESS", "HEALTH"])).min(1).max(4),
    forbiddenFoods: optText,
    favoriteFoods: optText,
    coffeeRate: z.enum(["ZERO", "ONE", "TWO", "MORE"]),
    coffeeType: optText,
    meatPreferences: z.array(z.enum(["CHICKEN", "BEEF", "FISH", "MIXED"])).min(1).max(4),
    canBuySupplements: z.boolean(),
    // step 4
    injuries: optText,
    armCm: optNum(10, 100),
    waistCm: optNum(30, 250),
    hipCm: optNum(30, 250),
    legCm: optNum(20, 150),
    supplementsNow: optText,
    dietHistory: optText,
    lastDiet: optText,
    eatingReason: optText,
    // uploaded storage paths
    files: z.object({
      RECEIPT: z.array(uploadPath).min(1).max(1),
      LAB_TEST: z.array(uploadPath).max(6).default([]),
      BODY_PHOTO: z.array(uploadPath).max(8).default([]),
      SUPPLEMENT: z.array(uploadPath).max(4).default([]),
      DIET_HISTORY: z.array(uploadPath).max(6).default([]),
      HOME_EQUIPMENT: z.array(uploadPath).max(8).default([]),
      // the cropped profile photo (optional); saved on the profile, not as an attachment
      AVATAR: z.array(uploadPath).max(1).default([]),
    }),
  })
  .superRefine((d, ctx) => {
    if (d.trainingPlace === "GYM" && !d.gymDuration) ctx.addIssue({ code: "custom", path: ["gymDuration"], message: "required" });
    if (d.gender === "MALE" && d.files.BODY_PHOTO.length === 0)
      ctx.addIssue({ code: "custom", path: ["files", "BODY_PHOTO"], message: "required" });
  });

export type IntakeInput = z.input<typeof intakeSchema>;
export type FileKind = keyof IntakeInput["files"];
export const FILE_KINDS: readonly FileKind[] = ["RECEIPT", "LAB_TEST", "BODY_PHOTO", "SUPPLEMENT", "DIET_HISTORY", "HOME_EQUIPMENT", "AVATAR"];

/** A trainee's own profile photo, uploaded after sign-up: avatars/<profile id>/<uuid>.jpg */
export const AVATAR_PATH = /^avatars\/[0-9a-f-]{36}\/[0-9a-f-]{36}\.jpg$/;

export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;
