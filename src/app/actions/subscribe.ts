"use server";

import { randomUUID } from "node:crypto";
import { updateTag } from "next/cache";
import { db } from "@/lib/db";
import { isPreview } from "@/lib/auth";
import { STORAGE_BUCKET } from "@/lib/env";
import { createSupabaseAdmin } from "@/lib/supabase/admin";
import { intakeSchema, type FileKind, type IntakeInput } from "@/lib/validation/intake";

type Result<T> = { ok: true; data: T } | { ok: false; error: "preview" | "invalid" | "phone_taken" | "plan" | "server" };

const ALLOWED_EXT = new Set(["jpg", "jpeg", "png", "webp", "heic", "pdf"]);

/** Signed upload targets so the browser uploads straight to Supabase Storage (no 4.5MB function limit). */
export async function createUploadTargets(
  files: { kind: FileKind; ext: string }[],
): Promise<Result<{ kind: FileKind; path: string; token: string }[]>> {
  if (isPreview) return { ok: false, error: "preview" };
  if (files.length === 0 || files.length > 30) return { ok: false, error: "invalid" };
  const folder = `intake/${randomUUID()}`;
  const storage = createSupabaseAdmin().storage.from(STORAGE_BUCKET);
  try {
    const out = await Promise.all(
      files.map(async (f, i) => {
        const ext = f.ext.toLowerCase();
        if (!ALLOWED_EXT.has(ext)) throw new Error("ext");
        const path = `${folder}/${f.kind.toLowerCase()}-${i}.${ext}`;
        const { data, error } = await storage.createSignedUploadUrl(path);
        if (error || !data) throw error ?? new Error("upload");
        return { kind: f.kind, path, token: data.token };
      }),
    );
    return { ok: true, data: out };
  } catch {
    return { ok: false, error: "server" };
  }
}

export async function submitSubscription(input: IntakeInput): Promise<Result<{ memberCode: number }>> {
  if (isPreview) return { ok: false, error: "preview" };
  const parsed = intakeSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "invalid" };
  const d = parsed.data;

  const plan = await db.plan.findUnique({ where: { slug: d.planSlug } });
  if (!plan || !plan.isActive) return { ok: false, error: "plan" };
  if (await db.profile.findUnique({ where: { phone: d.phone } })) return { ok: false, error: "phone_taken" };

  // No login yet: the admin reviews the file, then creates the trainee's username and password.
  try {
    const profile = await db.$transaction(async (tx) => {
      const p = await tx.profile.create({
        data: { id: randomUUID(), fullName: d.fullName, phone: d.phone, role: "TRAINEE" },
      });
      await tx.subscription.create({ data: { profileId: p.id, planId: plan.id, status: "PENDING" } });
      await tx.intake.create({
        data: {
          profileId: p.id,
          gender: d.gender,
          age: d.age,
          weightKg: d.weightKg,
          heightCm: d.heightCm,
          activityLevel: d.activityLevel,
          region: d.region,
          job: d.job,
          breakfastWork: d.breakfastWork,
          lunchWork: d.lunchWork,
          dinnerWork: d.dinnerWork,
          breakfastOff: d.breakfastOff,
          lunchOff: d.lunchOff,
          dinnerOff: d.dinnerOff,
          experience: d.experience,
          experienceTypes: d.experienceTypes,
          experienceNotes: d.experienceNotes,
          trainingPlace: d.trainingPlace,
          gymDuration: d.trainingPlace === "GYM" ? d.gymDuration : null,
          trainingDays: d.trainingDays,
          targetWeightKg: d.targetWeightKg,
          goal: d.goal,
          forbiddenFoods: d.forbiddenFoods,
          favoriteFoods: d.favoriteFoods,
          coffeeRate: d.coffeeRate,
          coffeeType: d.coffeeType,
          meatPreference: d.meatPreference,
          canBuySupplements: d.canBuySupplements,
          injuries: d.injuries,
          armCm: d.armCm,
          waistCm: d.waistCm,
          hipCm: d.hipCm,
          legCm: d.legCm,
          supplementsNow: d.supplementsNow,
          dietHistory: d.dietHistory,
          lastDiet: d.lastDiet,
          eatingReason: d.eatingReason,
        },
      });
      const attachments = (Object.entries(d.files) as [FileKind, string[]][]).flatMap(([kind, paths]) =>
        paths.filter((path) => path.startsWith("intake/")).map((path) => ({ profileId: p.id, kind, path })),
      );
      if (attachments.length) await tx.attachment.createMany({ data: attachments });
      await tx.weightEntry.create({ data: { profileId: p.id, weightKg: d.weightKg } });
      return p;
    });
    updateTag("subscribers");
    return { ok: true, data: { memberCode: profile.memberCode } };
  } catch {
    return { ok: false, error: "server" };
  }
}
