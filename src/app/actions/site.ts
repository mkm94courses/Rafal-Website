"use server";

import { randomUUID } from "node:crypto";
import { refresh, updateTag } from "next/cache";
import { db } from "@/lib/db";
import { assertStaff, isPreview } from "@/lib/auth";
import { logSecurity } from "@/lib/security";
import { createSupabaseAdmin } from "@/lib/supabase/admin";
import { MEDIA_BUCKET } from "@/lib/env";
import { DRAFT_PREFIX, FLAG_KEYS, OFF } from "@/lib/site-config";
import { ALIASES, EDITOR_FIELDS, EDITOR_VIS_KEYS } from "@/lib/site-editor";
import { toLatinDigits } from "@/lib/digits";

const MAX_TEXT = 5000;
const IMAGE_EXT = new Set(["jpg", "jpeg", "png", "webp", "avif"]);

type Result = { ok: true } | { ok: false; error: "preview" | "invalid" | "server" };

/** The public site's content and switches: the admin only, never a supervisor. */
async function adminGuard() {
  if (isPreview) return null;
  let staff;
  try {
    staff = await assertStaff();
  } catch (e) {
    await logSecurity("unauthorized", { detail: "site action" });
    throw e;
  }
  if (staff.role !== "ADMIN") {
    await logSecurity("unauthorized", { actorId: staff.id, detail: "supervisor called a site action" });
    return null;
  }
  return staff;
}

/** Only http(s) links or a site path; anything else (javascript:, data:…) is dropped. */
function webUrl(raw: string): string {
  const v = raw.trim();
  if (!v) return "";
  if (/^\/(?!\/)/.test(v)) return v;
  try {
    const u = new URL(v);
    return u.protocol === "https:" || u.protocol === "http:" ? u.toString() : "";
  } catch {
    return "";
  }
}

const clean = (v: unknown) => toLatinDigits(String(v ?? "")).replace(/\r\n/g, "\n").trim().slice(0, MAX_TEXT);

/** Normalises one editor entry, or null if the key isn't editable. */
function normalise(key: string, ar: unknown, en: unknown): { ar: string; en: string } | null {
  if (EDITOR_VIS_KEYS.has(key)) {
    const v = clean(en) === OFF ? OFF : "on";
    return { ar: v, en: v };
  }
  const field = EDITOR_FIELDS[key];
  if (!field) return null;
  if (field.kind === "image") {
    const v = webUrl(clean(en) || clean(ar));
    return { ar: v, en: v };
  }
  if (field.kind === "value") {
    const v = clean(en) || clean(ar);
    return { ar: v, en: v };
  }
  if (field.kind === "list") {
    const lines = (s: string) => s.split("\n").map((x) => x.trim()).filter(Boolean).slice(0, 40).join("\n");
    return { ar: lines(clean(ar)), en: lines(clean(en)) };
  }
  return { ar: clean(ar), en: clean(en) };
}

/** Saves changes as drafts: shown in the editor only, until Publish. A change back to what's live drops the draft. */
export async function saveSiteDrafts(entries: { key: string; ar: string; en: string }[]): Promise<Result> {
  if (isPreview) return { ok: false, error: "preview" };
  if (!(await adminGuard())) return { ok: false, error: "invalid" };
  if (!Array.isArray(entries) || entries.length === 0 || entries.length > 80) return { ok: false, error: "invalid" };
  const list = entries.map((e) => ({ key: String(e?.key ?? ""), v: normalise(String(e?.key ?? ""), e?.ar, e?.en) }));
  if (list.some((x) => !x.v)) return { ok: false, error: "invalid" };

  const keys = list.map((x) => x.key);
  const live = await db.siteContent.findMany({ where: { key: { in: [...keys, ...keys.map((k) => ALIASES[k]).filter(Boolean)] } } });
  const liveOf = (key: string) => {
    const row = live.find((r) => r.key === key && r.published) ?? (ALIASES[key] ? live.find((r) => r.key === ALIASES[key] && r.published) : undefined);
    if (EDITOR_VIS_KEYS.has(key)) return row?.valueEn === OFF ? { ar: OFF, en: OFF } : { ar: "on", en: "on" };
    return { ar: row?.valueAr ?? "", en: row?.valueEn ?? "" };
  };
  try {
    await db.$transaction(
      list.map(({ key, v }) => {
        const cur = liveOf(key);
        const same = cur.ar === v!.ar && cur.en === v!.en;
        const draftKey = DRAFT_PREFIX + key;
        return same
          ? db.siteContent.deleteMany({ where: { key: draftKey } })
          : db.siteContent.upsert({
              where: { key: draftKey },
              create: { key: draftKey, valueAr: v!.ar, valueEn: v!.en, published: false },
              update: { valueAr: v!.ar, valueEn: v!.en, published: false },
            });
      }),
    );
  } catch {
    return { ok: false, error: "server" };
  }
  refresh();
  return { ok: true };
}

/** Throws away pending changes: all of them, or only the listed keys. Visitors' site is untouched. */
export async function discardSiteDrafts(keys?: string[]): Promise<Result> {
  if (isPreview) return { ok: false, error: "preview" };
  if (!(await adminGuard())) return { ok: false, error: "invalid" };
  const where = Array.isArray(keys)
    ? { key: { in: keys.slice(0, 200).map((k) => DRAFT_PREFIX + String(k)) } }
    : { key: { startsWith: DRAFT_PREFIX } };
  await db.siteContent.deleteMany({ where });
  refresh();
  return { ok: true };
}

/** Makes every pending change live for visitors. */
export async function publishSiteDrafts(): Promise<Result & { count?: number }> {
  if (isPreview) return { ok: false, error: "preview" };
  if (!(await adminGuard())) return { ok: false, error: "invalid" };
  const drafts = await db.siteContent.findMany({ where: { key: { startsWith: DRAFT_PREFIX } } });
  if (!drafts.length) return { ok: true, count: 0 };
  const ops = drafts.flatMap((d) => {
    const key = d.key.slice(DRAFT_PREFIX.length);
    if (!EDITOR_FIELDS[key] && !EDITOR_VIS_KEYS.has(key)) return [db.siteContent.delete({ where: { key: d.key } })];
    const empty = EDITOR_VIS_KEYS.has(key) ? d.valueEn !== OFF : !d.valueAr && !d.valueEn;
    const old = ALIASES[key];
    return [
      empty
        ? db.siteContent.deleteMany({ where: { key } })
        : db.siteContent.upsert({
            where: { key },
            create: { key, valueAr: d.valueAr, valueEn: d.valueEn, published: true },
            update: { valueAr: d.valueAr, valueEn: d.valueEn, published: true },
          }),
      ...(old ? [db.siteContent.deleteMany({ where: { key: old } })] : []),
      db.siteContent.delete({ where: { key: d.key } }),
    ];
  });
  try {
    await db.$transaction(ops);
  } catch {
    return { ok: false, error: "server" };
  }
  updateTag("site-content");
  refresh();
  return { ok: true, count: drafts.length };
}

/** A Settings switch (show/hide a section, an effect on/off). Applies straight away. */
export async function setSiteFlag(key: string, on: boolean): Promise<Result> {
  if (isPreview) return { ok: false, error: "preview" };
  if (!(await adminGuard())) return { ok: false, error: "invalid" };
  if (!FLAG_KEYS.has(key)) return { ok: false, error: "invalid" };
  await db.$transaction([
    on
      ? db.siteContent.deleteMany({ where: { key } })
      : db.siteContent.upsert({ where: { key }, create: { key, valueAr: OFF, valueEn: OFF, published: true }, update: { valueAr: OFF, valueEn: OFF, published: true } }),
    // A pending editor change for the same switch would undo this on the next publish
    db.siteContent.deleteMany({ where: { key: DRAFT_PREFIX + key } }),
  ]);
  updateTag("site-content");
  refresh();
  return { ok: true };
}

const CONTACT_KEYS = ["whatsapp", "phone", "email", "instagram", "stat_years", "stat_clients", "stat_mode"] as const;

/** Settings → contact details and coach numbers. Published straight away (and any pending editor draft of them is dropped). */
export async function saveContactInfo(formData: FormData) {
  if (!(await adminGuard())) return;
  await db.$transaction(
    CONTACT_KEYS.flatMap((key) => {
      const v = clean(formData.get(key));
      return [
        v
          ? db.siteContent.upsert({ where: { key }, create: { key, valueAr: v, valueEn: v, published: true }, update: { valueAr: v, valueEn: v, published: true } })
          : db.siteContent.deleteMany({ where: { key } }),
        db.siteContent.deleteMany({ where: { key: DRAFT_PREFIX + key } }),
      ];
    }),
  );
  updateTag("site-content");
  refresh();
}

/**
 * Photo upload for the editor: returns a one-time upload ticket; the browser sends the file straight to storage
 * (no size limit on the way through the server) and the photo is served from a public bucket.
 */
export async function createSiteImageUpload(ext: string): Promise<{ ok: true; path: string; token: string; url: string } | { ok: false; error: "preview" | "invalid" | "server" }> {
  if (isPreview) return { ok: false, error: "preview" };
  if (!(await adminGuard())) return { ok: false, error: "invalid" };
  const e = String(ext ?? "").toLowerCase();
  if (!IMAGE_EXT.has(e)) return { ok: false, error: "invalid" };
  try {
    const supa = createSupabaseAdmin();
    const { error: missing } = await supa.storage.getBucket(MEDIA_BUCKET);
    if (missing) {
      await supa.storage.createBucket(MEDIA_BUCKET, {
        public: true,
        fileSizeLimit: "10MB",
        allowedMimeTypes: ["image/jpeg", "image/png", "image/webp", "image/avif"],
      });
    }
    const path = `site/${randomUUID()}.${e === "jpeg" ? "jpg" : e}`;
    const storage = supa.storage.from(MEDIA_BUCKET);
    const { data, error } = await storage.createSignedUploadUrl(path);
    if (error || !data) return { ok: false, error: "server" };
    return { ok: true, path, token: data.token, url: storage.getPublicUrl(path).data.publicUrl };
  } catch {
    return { ok: false, error: "server" };
  }
}
