/**
 * Live site editor: every text, button, photo and section of the public page the admin can change.
 *
 * Storage (SiteContent rows):
 *  - `t:<path>`          overrides a dictionary string (e.g. t:landing.heroTitle), or a list (one item per line)
 *  - `img:*` / `*_photo` a photo URL (same for both languages)
 *  - `cap:*`             a photo caption
 *  - whatsapp, phone…    contact values and coach numbers (same for both languages)
 *  - `draft:<key>`       a pending change (published = false) — the editor shows it, visitors don't
 * An empty value means "use the original text".
 */
import type { Dict } from "@/i18n/dictionaries/ar";
import type { Locale } from "@/i18n/config";
import { PHOTOS } from "@/lib/photos";
import { DRAFT_PREFIX, visKey, type VisId } from "@/lib/site-config";

export type FieldKind = "line" | "text" | "list" | "image" | "value";
export type L2 = { ar: string; en: string };
export type FieldDef = { key: string; kind: FieldKind; label: L2 };
export type SectionDef = { id: string; label: L2; vis?: VisId; fields: FieldDef[]; manage?: "plans" | "stories" };
export type ContentMap = Record<string, L2>;

const f = (key: string, kind: FieldKind, ar: string, en: string): FieldDef => ({ key, kind, label: { ar, en } });
const nth = ["الأولى", "الثانية", "الثالثة", "الرابعة"];
const nthM = ["الأول", "الثاني", "الثالث", "الرابع"];

export const EDITOR_SECTIONS: SectionDef[] = [
  {
    id: "header",
    label: { ar: "الشريط العلوي", en: "Top bar" },
    fields: [
      f("t:nav.home", "line", "رابط: الرئيسية", "Link: Home"),
      f("t:nav.coach", "line", "رابط: المدرب", "Link: Coach"),
      f("t:nav.results", "line", "رابط: النتائج", "Link: Results"),
      f("t:nav.plans", "line", "رابط: الاشتراكات", "Link: Plans"),
      f("t:nav.offers", "line", "رابط: العروض", "Link: Offers"),
      f("t:nav.contact", "line", "رابط: تواصل معنا", "Link: Contact"),
      f("t:common.login", "line", "زر تسجيل الدخول", "Log in button"),
    ],
  },
  {
    id: "hero",
    label: { ar: "الواجهة", en: "Hero" },
    fields: [
      f("hero_photo", "image", "صورة الواجهة", "Hero photo"),
      f("t:landing.greetings.christmas", "line", "تهنئة الموسم (تظهر وقت المناسبة)", "Season greeting (during the occasion)"),
      f("t:landing.heroEyebrow", "line", "السطر الصغير فوق العنوان", "Line above the title"),
      f("t:landing.heroTitle", "line", "العنوان الرئيسي", "Main title"),
      f("t:landing.heroSub", "text", "الجملة التحفيزية", "Intro sentence"),
      f("t:landing.subscribeNow", "line", "زر «اشترك الآن»", "“Subscribe now” button"),
      f("t:landing.scroll", "line", "عبارة «مرّر للأسفل»", "“Scroll” cue"),
    ],
  },
  {
    id: "pillars",
    label: { ar: "نقاط الواجهة الثلاث", en: "Hero highlights" },
    vis: "landing.pillars",
    fields: [0, 1, 2].flatMap((i) => [
      f(`t:landing.pillars.${i}.t`, "line", `النقطة ${nthM[i]}: العنوان`, `Point ${i + 1}: title`),
      f(`t:landing.pillars.${i}.d`, "line", `النقطة ${nthM[i]}: الوصف`, `Point ${i + 1}: text`),
    ]),
  },
  {
    id: "marquee",
    label: { ar: "الشريط المتحرك", en: "Moving words" },
    vis: "landing.marquee",
    fields: [f("t:landing.marquee", "list", "الكلمات (كلمة بكل سطر)", "Words (one per line)")],
  },
  {
    id: "coach",
    label: { ar: "قسم المدرب", en: "Coach" },
    vis: "landing.coach",
    fields: [
      f("coach_photo", "image", "صورة المدرب", "Coach photo"),
      f("t:landing.coachEyebrow", "line", "عنوان القسم الصغير", "Section label"),
      f("t:landing.coachTitle", "line", "اسم المدرب", "Coach name"),
      f("t:landing.coachBio", "text", "نبذة المدرب", "Coach bio"),
      f("t:brand.tagline", "text", "الاقتباس", "Quote"),
      f("t:landing.credentialsLabel", "line", "عنوان قائمة الخبرة", "Experience list title"),
      f("t:landing.coachPoints", "list", "نقاط الخبرة (نقطة بكل سطر)", "Experience points (one per line)"),
    ],
  },
  {
    id: "stats",
    label: { ar: "أرقام المدرب", en: "Coach numbers" },
    vis: "landing.stats",
    fields: [
      f("stat_years", "value", "سنوات الخبرة (رقم)", "Years of experience"),
      f("t:landing.stats.0.unit", "line", "وحدة الرقم الأول", "First number unit"),
      f("t:landing.stats.0.l", "line", "وصف الرقم الأول", "First number label"),
      f("stat_clients", "value", "عدد المتدربين (مثل 120+)", "Trainees (e.g. 120+)"),
      f("t:landing.stats.1.l", "line", "وصف الرقم الثاني", "Second number label"),
      f("stat_mode", "value", "نوع التدريب (مثل 1:1)", "Training mode (e.g. 1:1)"),
      f("t:landing.stats.2.l", "line", "وصف الرقم الثالث", "Third number label"),
    ],
  },
  {
    id: "services",
    label: { ar: "ما تحصل عليه", en: "What you get" },
    vis: "landing.services",
    fields: [
      f("t:landing.servicesEyebrow", "line", "عنوان القسم الصغير", "Section label"),
      f("t:landing.servicesTitle", "line", "العنوان", "Title"),
      f("t:landing.servicesSub", "text", "الوصف", "Description"),
      f("img:services", "image", "صورة بطاقة التدريب", "Training card photo"),
      ...[0, 1, 2, 3].flatMap((i) => [
        f(`t:landing.services.${i}.t`, "line", `البطاقة ${nth[i]}: العنوان`, `Card ${i + 1}: title`),
        f(`t:landing.services.${i}.d`, "text", `البطاقة ${nth[i]}: الوصف`, `Card ${i + 1}: text`),
      ]),
      f("t:landing.trainingTags", "list", "وسوم بطاقة التدريب (وسم بكل سطر)", "Training card tags (one per line)"),
    ],
  },
  {
    id: "gallery",
    label: { ar: "صور داخل الجيم", en: "Gallery" },
    vis: "landing.gallery",
    fields: [
      f("t:landing.galleryLabel", "line", "عنوان القسم", "Section label"),
      ...[0, 1, 2, 3].flatMap((i) => [
        f(`img:gallery.${i}`, "image", `الصورة ${nth[i]}`, `Photo ${i + 1}`),
        f(`cap:gallery.${i}`, "line", `وصف الصورة ${nth[i]}`, `Photo ${i + 1} caption`),
      ]),
    ],
  },
  {
    id: "results",
    label: { ar: "النتائج وقصص النجاح", en: "Results" },
    vis: "landing.results",
    manage: "stories",
    fields: [
      f("t:landing.resultsEyebrow", "line", "عنوان القسم الصغير", "Section label"),
      f("t:landing.resultsTitle", "line", "العنوان", "Title"),
      f("t:landing.resultsEmpty", "line", "النص لما ماكو قصص", "Text when there are no stories"),
    ],
  },
  {
    id: "plans",
    label: { ar: "الاشتراكات", en: "Plans" },
    vis: "landing.plans",
    manage: "plans",
    fields: [
      f("t:landing.plansEyebrow", "line", "عنوان القسم الصغير", "Section label"),
      f("t:landing.plansTitle", "line", "العنوان", "Title"),
      f("t:landing.choosePlan", "line", "زر «اختر الخطة»", "“Choose plan” button"),
      f("t:landing.mostChosen", "line", "شارة «الأكثر اختياراً»", "“Most chosen” badge"),
      f("t:landing.plansEmpty", "line", "النص لما ماكو خطط", "Text when there are no plans"),
    ],
  },
  {
    id: "steps",
    label: { ar: "خطوات الاشتراك", en: "How to join" },
    vis: "landing.steps",
    fields: [
      f("t:landing.stepsEyebrow", "line", "عنوان القسم الصغير", "Section label"),
      f("t:landing.stepsTitle", "line", "العنوان", "Title"),
      ...[0, 1, 2, 3].flatMap((i) => [
        f(`t:landing.steps.${i}.t`, "line", `الخطوة ${nthM[i]}: العنوان`, `Step ${i + 1}: title`),
        f(`t:landing.steps.${i}.d`, "text", `الخطوة ${nthM[i]}: الوصف`, `Step ${i + 1}: text`),
      ]),
    ],
  },
  {
    id: "offers",
    label: { ar: "العروض", en: "Offers" },
    vis: "landing.offers",
    manage: "plans",
    fields: [
      f("t:landing.offersEyebrow", "line", "عنوان القسم الصغير", "Section label"),
      f("t:landing.offersTitle", "line", "العنوان", "Title"),
      f("t:landing.offer", "line", "شارة «عرض»", "“Offer” badge"),
      f("t:landing.offersEmpty", "line", "النص لما ماكو عروض", "Text when there are no offers"),
    ],
  },
  {
    id: "contact",
    label: { ar: "تواصل معنا", en: "Contact" },
    vis: "landing.contact",
    fields: [
      f("t:landing.contactEyebrow", "line", "عنوان القسم الصغير", "Section label"),
      f("t:landing.contactTitle", "line", "العنوان", "Title"),
      f("t:landing.ctaSub", "text", "الوصف", "Description"),
      f("t:common.whatsapp", "line", "زر واتساب", "WhatsApp button"),
      f("t:landing.browsePlans", "line", "زر «شوف الاشتراكات»", "“Browse plans” button"),
      f("whatsapp", "value", "رقم واتساب الكابتن", "Coach WhatsApp number"),
      f("phone", "value", "رقم الهاتف", "Phone number"),
      f("email", "value", "البريد الإلكتروني", "Email"),
      f("instagram", "value", "حساب إنستغرام", "Instagram handle"),
      f("t:landing.phone", "line", "عنوان بطاقة الهاتف", "Phone tile label"),
      f("t:landing.email", "line", "عنوان بطاقة البريد", "Email tile label"),
      f("t:landing.instagram", "line", "عنوان بطاقة إنستغرام", "Instagram tile label"),
    ],
  },
  {
    id: "footer",
    label: { ar: "أسفل الصفحة", en: "Footer" },
    fields: [f("t:landing.sections", "line", "عنوان قائمة الأقسام", "Sections list title"), f("t:landing.footer", "line", "نص الحقوق", "Rights line")],
  },
];

export const EDITOR_FIELDS: Record<string, FieldDef> = Object.fromEntries(EDITOR_SECTIONS.flatMap((s) => s.fields.map((fd) => [fd.key, fd])));
/** Visibility keys the editor can draft (vis:landing.coach…). */
export const EDITOR_VIS_KEYS = new Set(EDITOR_SECTIONS.filter((s) => s.vis).map((s) => visKey(s.vis!)));

/** Old Settings keys that a newer editor key replaces (kept readable so nothing already saved is lost). */
export const ALIASES: Record<string, string> = { "t:landing.heroSub": "hero_sub", "t:landing.coachBio": "coach_bio" };

const BLOCKED = new Set(["__proto__", "prototype", "constructor"]);

function getPath(obj: unknown, path: string): unknown {
  let cur: unknown = obj;
  for (const seg of path.split(".")) {
    if (BLOCKED.has(seg) || cur == null || typeof cur !== "object") return undefined;
    cur = (cur as Record<string, unknown>)[seg];
  }
  return cur;
}

/** The original value of a field, in one language. */
export function defaultOf(key: string, locale: Locale, dict: Dict): string {
  if (key.startsWith("t:")) {
    const v = getPath(dict, key.slice(2));
    return Array.isArray(v) ? v.join("\n") : typeof v === "string" ? v : "";
  }
  if (key === "hero_photo") return PHOTOS.hero.src;
  if (key === "coach_photo") return PHOTOS.coach.src;
  if (key === "img:services") return PHOTOS.strip[0].src;
  const g = key.match(/^(img|cap):gallery\.(\d)$/);
  if (g) {
    const p = PHOTOS.strip[Number(g[2])];
    return p ? (g[1] === "img" ? p.src : p[locale]) : "";
  }
  if (key === "whatsapp") return process.env.NEXT_PUBLIC_WHATSAPP_NUMBER ?? "";
  return "";
}

/** The dictionary with the admin's text applied (only strings and lists that already exist can be replaced). */
export function withOverrides(t: Dict, content: ContentMap, locale: Locale): Dict {
  const keys = Object.keys(content).filter((k) => k.startsWith("t:"));
  const aliases = Object.entries(ALIASES).filter(([k, old]) => !(k in content) && content[old]?.[locale]);
  if (!keys.length && !aliases.length) return t;
  const out = structuredClone(t) as unknown as Record<string, unknown>;
  const apply = (path: string, value: string) => {
    if (!value) return;
    const segs = path.split(".");
    if (segs.some((s) => BLOCKED.has(s))) return;
    const last = segs.pop()!;
    const parent = getPath(out, segs.join(".")) ?? (segs.length ? undefined : out);
    if (!parent || typeof parent !== "object") return;
    const target = parent as Record<string, unknown>;
    const cur = target[last];
    if (Array.isArray(cur)) {
      const items = value.split("\n").map((x) => x.trim()).filter(Boolean);
      if (items.length) target[last] = items;
    } else if (typeof cur === "string") target[last] = value;
  };
  for (const [k, old] of aliases) apply(k.slice(2), content[old][locale]);
  for (const k of keys) apply(k.slice(2), content[k]?.[locale] ?? "");
  return out as unknown as Dict;
}

/** A value/photo setting (same in both languages), or its fallback. */
export function valueOf(content: ContentMap, key: string, locale: Locale, fallback = ""): string {
  return content[key]?.[locale] || content[key]?.en || fallback;
}

type Row = { key: string; valueAr: string; valueEn: string; published: boolean };

/** Splits SiteContent rows into what visitors see and what is waiting in the editor. */
export function splitRows(rows: Row[]) {
  const published: ContentMap = {};
  const drafts: ContentMap = {};
  for (const r of rows) {
    if (r.key.startsWith(DRAFT_PREFIX)) drafts[r.key.slice(DRAFT_PREFIX.length)] = { ar: r.valueAr, en: r.valueEn };
    else if (r.published) published[r.key] = { ar: r.valueAr, en: r.valueEn };
  }
  return { published, drafts, preview: { ...published, ...drafts } };
}

export type EditorField = { key: string; kind: FieldKind; label: string; def: L2; cur: L2; draft: L2 | null };
export type EditorSection = { id: string; label: string; visKey: string | null; hidden: boolean; visDraft: boolean; fields: string[]; manage?: "plans" | "stories" };
export type EditorData = { fields: Record<string, EditorField>; sections: EditorSection[]; drafts: { key: string; label: string }[] };

/** Everything the on-page editor needs: labels, original text, published text and pending drafts. */
export function buildEditorData(rows: Row[], locale: Locale, dicts: { ar: Dict; en: Dict }, hiddenLabel: L2): EditorData {
  const { published, drafts } = splitRows(rows);
  const fields: Record<string, EditorField> = {};
  for (const s of EDITOR_SECTIONS)
    for (const fd of s.fields) {
      const old = ALIASES[fd.key];
      fields[fd.key] = {
        key: fd.key,
        kind: fd.kind,
        label: fd.label[locale],
        def: { ar: defaultOf(fd.key, "ar", dicts.ar), en: defaultOf(fd.key, "en", dicts.en) },
        cur: published[fd.key] ?? (old ? published[old] : undefined) ?? { ar: "", en: "" },
        draft: drafts[fd.key] ?? null,
      };
    }
  const sections: EditorSection[] = EDITOR_SECTIONS.map((s) => {
    const vk = s.vis ? visKey(s.vis) : null;
    const pub = vk ? published[vk]?.en === "off" : false;
    const dr = vk && drafts[vk] ? drafts[vk].en === "off" : null;
    return { id: s.id, label: s.label[locale], visKey: vk, hidden: dr ?? pub, visDraft: dr != null, fields: s.fields.map((x) => x.key), manage: s.manage };
  });
  const sectionOfVis = Object.fromEntries(EDITOR_SECTIONS.filter((s) => s.vis).map((s) => [visKey(s.vis!), s.label[locale]]));
  const sectionOfField = Object.fromEntries(EDITOR_SECTIONS.flatMap((s) => s.fields.map((fd) => [fd.key, s.label[locale]])));
  const list = Object.keys(drafts)
    .filter((k) => fields[k] || sectionOfVis[k])
    .map((k) => ({ key: k, label: fields[k] ? `${sectionOfField[k]} · ${fields[k].label}` : `${sectionOfVis[k]} · ${hiddenLabel[locale]}` }));
  return { fields, sections, drafts: list };
}
