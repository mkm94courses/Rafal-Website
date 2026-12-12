"use server";

import { randomUUID } from "node:crypto";
import { updateTag } from "next/cache";
import { db } from "@/lib/db";
import { isPreview } from "@/lib/auth";
import { STORAGE_BUCKET } from "@/lib/env";
import { createSupabaseAdmin } from "@/lib/supabase/admin";
import { clientIp, logSecurity, rateLimit } from "@/lib/security";
import { answersOf } from "@/lib/months";
import { FILE_KINDS, INTAKE_PATH, intakeSchema, type FileKind, type IntakeInput } from "@/lib/validation/intake";

type Result<T> =
  | { ok: true; data: T }
  | {
      ok: false;
      error: "preview" | "invalid" | "phone_taken" | "plan" | "server" | "rate";
      /** For "invalid": the form fields (or file kinds) that failed, so the form can point at them. */
      fields?: string[];
    };

const ALLOWED_EXT = new Set(["jpg", "jpeg", "png", "webp", "heic", "pdf"]);

/** Signed upload targets so the browser uploads straight to Supabase Storage (no 4.5MB function limit). */
export async function createUploadTargets(
  files: { kind: FileKind; ext: string }[],
): Promise<Result<{ kind: FileKind; path: string; token: string }[]>> {
  if (isPreview) return { ok: false, error: "preview" };
  if (!Array.isArray(files) || files.length === 0 || files.length > 30) return { ok: false, error: "invalid" };
  // Public endpoint: caps how many upload batches one visitor can open (storage abuse / spam)
  if (!(await rateLimit(`upload:${await clientIp()}`, 10, 60 * 60))) {
    await logSecurity("rate_limited", { detail: "createUploadTargets" });
    return { ok: false, error: "rate" };
  }
  const folder = `intake/${randomUUID()}`;
  const storage = createSupabaseAdmin().storage.from(STORAGE_BUCKET);
  try {
    const out = await Promise.all(
      files.map(async (f, i) => {
        const ext = String(f?.ext ?? "").toLowerCase();
        // The kind goes into the storage path: only known kinds, so no "../" or other folders
        if (!ALLOWED_EXT.has(ext) || !FILE_KINDS.includes(f?.kind)) throw new Error("ext");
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

/**
 * Delete intake uploads that never became part of a saved request (failed or abandoned submit),
 * so nothing from an unfinished form stays in storage. Files already attached to a trainee are never touched.
 */
async function removeOrphanUploads(paths: unknown) {
  if (!Array.isArray(paths)) return;
  const list = paths.filter((p): p is string => typeof p === "string" && INTAKE_PATH.test(p)).slice(0, 40);
  if (!list.length) return;
  const [saved, avatars] = await Promise.all([
    db.attachment.findMany({ where: { path: { in: list } }, select: { path: true } }),
    db.profile.findMany({ where: { avatarUrl: { in: list } }, select: { avatarUrl: true } }),
  ]);
  const keep = new Set([...saved.map((a) => a.path), ...avatars.map((p) => p.avatarUrl)]);
  const drop = list.filter((p) => !keep.has(p));
  if (drop.length) await createSupabaseAdmin().storage.from(STORAGE_BUCKET).remove(drop);
}

/** Called by the browser when an upload batch fails part-way, so the files that did upload are removed. */
export async function discardUploads(paths: string[]): Promise<void> {
  if (isPreview) return;
  try {
    if (!(await rateLimit(`discard:${await clientIp()}`, 20, 60 * 60))) return;
    await removeOrphanUploads(paths);
  } catch {
    // best effort
  }
}

export async function submitSubscription(input: IntakeInput): Promise<Result<{ memberCode: number }>> {
  if (isPreview) return { ok: false, error: "preview" };
  if (!(await rateLimit(`subscribe:${await clientIp()}`, 5, 60 * 60))) {
    await logSecurity("rate_limited", { detail: "submitSubscription" });
    return { ok: false, error: "rate" };
  }
  const res = await saveSubscription(input);
  // A request that is not saved leaves nothing behind: its uploaded files are deleted too.
  if (!res.ok) {
    const uploaded = Object.values((input?.files ?? {}) as Record<string, unknown>).flat();
    await discardUploads(uploaded as string[]);
  }
  return res;
}

async function saveSubscription(input: IntakeInput): Promise<Result<{ memberCode: number }>> {
  const parsed = intakeSchema.safeParse(input);
  if (!parsed.success) {
    const fields = parsed.error.issues.map((i) => String(i.path[0] === "files" ? i.path[1] : i.path[0]));
    return { ok: false, error: "invalid", fields: [...new Set(fields)] };
  }
  const d = parsed.data;

  const plan = await db.plan.findUnique({ where: { slug: d.planSlug } });
  if (!plan || !plan.isActive) return { ok: false, error: "plan" };
  if (await db.profile.findUnique({ where: { phone: d.phone } })) return { ok: false, error: "phone_taken" };
  // A file already linked to someone else's request can't be claimed by a new one
  const allPaths = Object.values(d.files).flat();
  if (
    (await db.attachment.findFirst({ where: { path: { in: allPaths } }, select: { id: true } })) ||
    (await db.profile.findFirst({ where: { avatarUrl: { in: allPaths } }, select: { id: true } }))
  )
    return { ok: false, error: "invalid", fields: ["files"] };

  // No login yet: the admin reviews the file, then creates the trainee's username and password.
  try {
    const profile = await db.$transaction(async (tx) => {
      const p = await tx.profile.create({
        data: {
          id: randomUUID(),
          fullName: d.fullName,
          fullNameEn: d.fullNameEn.replace(/\s+/g, " "),
          phone: d.phone,
          role: "TRAINEE",
          // storage path of the cropped profile photo (shown through a signed URL)
          avatarUrl: d.files.AVATAR[0] ?? null,
        },
      });
      await tx.subscription.create({ data: { profileId: p.id, planId: plan.id, status: "PENDING" } });
      const intake = await tx.intake.create({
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
          goals: [...new Set(d.goals)],
          forbiddenFoods: d.forbiddenFoods,
          favoriteFoods: d.favoriteFoods,
          coffeeRate: d.coffeeRate,
          coffeeType: d.coffeeRate === "ZERO" ? null : d.coffeeType,
          meatPreferences: [...new Set(d.meatPreferences)],
          canBuySupplements: d.canBuySupplements,
          injuries: d.injuries,
          armCm: d.armCm,
          waistCm: d.waistCm,
          hipCm: d.hipCm,
          legCm: d.legCm,
          supplementsNow: d.canBuySupplements ? d.supplementsNow : null,
          dietHistory: d.dietHistory,
          lastDiet: d.lastDiet,
          eatingReason: d.eatingReason,
        },
      });
      const attachments = (Object.entries(d.files) as [FileKind, string[]][])
        .filter((e): e is [Exclude<FileKind, "AVATAR">, string[]] => e[0] !== "AVATAR")
        .filter(([kind]) => kind !== "SUPPLEMENT" || d.canBuySupplements)
        .flatMap(([kind, paths]) => paths.map((path) => ({ profileId: p.id, kind, path })));
      if (attachments.length) await tx.attachment.createMany({ data: attachments });
      await tx.weightEntry.create({ data: { profileId: p.id, weightKg: d.weightKg } });
      // month 1 of the trainee's history holds the sign-up answers; its dates are set on activation
      await tx.trainingMonth.create({ data: { profileId: p.id, number: 1, planId: plan.id, answers: answersOf(intake), answeredAt: intake.createdAt } });
      return p;
    });
    // supplement photos are not kept when the trainee answered no to supplements
    if (!d.canBuySupplements && d.files.SUPPLEMENT.length) await discardUploads(d.files.SUPPLEMENT);
    updateTag("subscribers");
    return { ok: true, data: { memberCode: profile.memberCode } };
  } catch {
    return { ok: false, error: "server" };
  }
}
