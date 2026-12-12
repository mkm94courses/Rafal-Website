"use client";
import Link from "next/link";
import { useMemo, useState } from "react";
import type { ZodType } from "zod";
import { ArrowRight, Check, ChevronLeft, CircleAlert, Hash, Loader2, Lock, Receipt, ShieldCheck } from "lucide-react";
import { useI18n } from "@/i18n/client";
import { fmt, formatIQD } from "@/i18n/config";
import { cn } from "@/lib/cn";
import { Button, buttonClass } from "@/components/ui/button";
import { WhatsAppIcon } from "@/components/ui/brand-icons";
import { Chips, Choice, Field, FilePicker, MultiChoice, StepBar, TextArea, TextInput, UnitInput } from "@/components/forms/fields";
import { MeasurePicker } from "@/components/forms/measure-picker";
import { AvatarInput } from "@/components/ui/avatar-input";
import { useMarkDirty } from "@/components/forms/leave-guard";
import { intakeSchema, MAX_UPLOAD_BYTES, type FileKind, type IntakeInput } from "@/lib/validation/intake";
import { createUploadTargets, discardUploads, submitSubscription } from "@/app/actions/subscribe";
import { createSupabaseBrowser } from "@/lib/supabase/client";
import { STORAGE_BUCKET } from "@/lib/env";
import { toLatinDigits, toNumberString } from "@/lib/digits";

export type FlowPlan = { slug: string; nameAr: string; nameEn: string; price: number | null; isOffer: boolean };

type Data = Omit<IntakeInput, "files" | "planSlug" | "canBuySupplements"> & {
  canBuySupplements?: "yes" | "no";
};

const emptyFiles: Record<FileKind, File[]> = {
  RECEIPT: [],
  LAB_TEST: [],
  BODY_PHOTO: [],
  SUPPLEMENT: [],
  DIET_HISTORY: [],
  HOME_EQUIPMENT: [],
  AVATAR: [],
};

/** Allowed number ranges (same as intakeSchema), used to tell the trainee exactly what is accepted. */
const RANGE: Record<string, [number, number]> = {
  age: [10, 90],
  weightKg: [25, 300],
  heightCm: [100, 250],
  targetWeightKg: [25, 300],
  armCm: [10, 100],
  waistCm: [30, 250],
  hipCm: [30, 250],
  legCm: [20, 150],
};
const NUMERIC = new Set(Object.keys(RANGE));

/** Most files the server accepts per kind (see intakeSchema). */
const MAX_FILES: Record<FileKind, number> = { RECEIPT: 1, LAB_TEST: 6, BODY_PHOTO: 8, SUPPLEMENT: 4, DIET_HISTORY: 6, HOME_EQUIPMENT: 8, AVATAR: 1 };
const ALLOWED_EXT = ["jpg", "jpeg", "png", "webp", "heic", "pdf"];
const extOf = (f: File) => (f.name.includes(".") ? f.name.split(".").pop()!.toLowerCase() : "");

/** How a field is answered: decides the wording of its "what is needed" message. */
type How = "write" | "choose" | "chooseMany" | "pick" | "phone" | "number" | "files";
type Spec = { k: string; how: How; required?: boolean };
const shape = intakeSchema.shape as unknown as Record<string, ZodType>;

export function SubscribeFlow({ plans, initialSlug, whatsapp }: { plans: FlowPlan[]; initialSlug?: string; whatsapp: string }) {
  const { locale, t } = useI18n();
  const s = t.subscribe;
  const P = s.problems;
  const initial = plans.find((p) => p.slug === initialSlug);

  const [stage, setStage] = useState<0 | 1 | 2 | 3>(initial ? 1 : 0);
  const [planSlug, setPlanSlug] = useState(initial?.slug);
  const [step, setStep] = useState(0);
  const [data, setData] = useState<Partial<Data>>({ experienceTypes: [], goals: [], meatPreferences: [] });
  const [files, setFiles] = useState(emptyFiles);
  // preview of the cropped profile photo (a data URL: nothing to release)
  const [avatarPreview, setAvatarPreview] = useState<string | null>(null);
  const pickAvatar = (f: File | null) => {
    setFileKind("AVATAR", f ? [f] : []);
    if (!f) return setAvatarPreview(null);
    const reader = new FileReader();
    reader.onload = () => setAvatarPreview(String(reader.result));
    reader.readAsDataURL(f);
  };
  /** field (or file kind) → what is wrong and what is needed */
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [status, setStatus] = useState<"idle" | "uploading" | "sending">("idle");
  const [message, setMessage] = useState<string | null>(null);
  const [memberCode, setMemberCode] = useState<number | null>(null);
  const [waOpened, setWaOpened] = useState(false);

  const plan = plans.find((p) => p.slug === planSlug);
  const planName = plan ? (locale === "ar" ? plan.nameAr : plan.nameEn) : "";
  const noCoffee = data.coffeeRate === "ZERO";
  const noSupplements = data.canBuySupplements === "no";

  // The top bar's Home button asks before throwing this away.
  useMarkDirty(
    stage !== 3 &&
      (Object.values(files).some((f) => f.length > 0) ||
        Object.entries(data).some(([, v]) => (Array.isArray(v) ? v.length > 0 : v !== undefined && v !== ""))),
  );

  const clearError = (k: string) =>
    setErrors((e) => {
      if (!(k in e)) return e;
      const n = { ...e };
      delete n[k];
      return n;
    });
  const set = <K extends keyof Data>(k: K, v: Data[K]) => {
    // Every number in this form is stored with English digits, whatever keyboard the trainee uses.
    if (typeof v === "string") v = (NUMERIC.has(k) ? toNumberString(v) : toLatinDigits(v)) as Data[K];
    setData((d) => {
      const n = { ...d, [k]: v };
      // No coffee → no coffee type; no supplements → nothing about supplements later on.
      if (k === "coffeeRate" && v === "ZERO") n.coffeeType = undefined;
      if (k === "canBuySupplements" && v === "no") n.supplementsNow = undefined;
      return n;
    });
    if (k === "canBuySupplements" && v === "no") setFiles((f) => ({ ...f, SUPPLEMENT: [] }));
    clearError(k);
  };
  const setFileKind = (k: FileKind, v: File[]) => {
    setFiles((f) => ({ ...f, [k]: v.slice(0, MAX_FILES[k]) }));
    clearError(k);
  };
  const err = (k: string) => k in errors;
  const e = (k: string) => errors[k];
  const tooBig = (k: FileKind, names: string[]) => setErrors((x) => ({ ...x, [k]: fmt(P.tooBig, { name: names.join(locale === "ar" ? "، " : ", ") }) }));

  const waHref = useMemo(() => {
    const text = encodeURIComponent(fmt(s.waMessage, { plan: planName }));
    return `https://wa.me/${whatsapp.replace(/\D/g, "")}?text=${text}`;
  }, [whatsapp, planName, s.waMessage]);

  // ── validation: every problem names the field and says what is needed ──
  const LABEL: Record<string, string> = {
    fullName: s.fullName,
    fullNameEn: s.fullNameEn,
    phone: t.auth.phone,
    gender: s.gender,
    age: s.age,
    weightKg: s.weight,
    heightCm: s.height,
    activityLevel: s.activity,
    region: s.region,
    job: s.job,
    breakfastWork: `${s.breakfast} (${s.workDays})`,
    lunchWork: `${s.lunch} (${s.workDays})`,
    dinnerWork: `${s.dinner} (${s.workDays})`,
    breakfastOff: `${s.breakfast} (${s.offDays})`,
    lunchOff: `${s.lunch} (${s.offDays})`,
    dinnerOff: `${s.dinner} (${s.offDays})`,
    experience: s.experience,
    experienceTypes: s.experienceTypes,
    experienceNotes: s.experienceNotes,
    trainingPlace: s.trainingPlace,
    gymDuration: s.gymDuration,
    trainingDays: s.trainingDays,
    targetWeightKg: s.targetWeight,
    goals: s.goal,
    forbiddenFoods: s.forbiddenFoods,
    favoriteFoods: s.favoriteFoods,
    coffeeRate: s.coffeeRate,
    coffeeType: s.coffeeType,
    meatPreferences: s.meat,
    canBuySupplements: s.supplements,
    injuries: s.injuries,
    LAB_TEST: s.labTests,
    BODY_PHOTO: s.bodyPhotos,
    armCm: s.arm,
    waistCm: s.waist,
    hipCm: s.hip,
    legCm: s.leg,
    supplementsNow: s.supplementsNow,
    SUPPLEMENT: s.supplementsPhoto,
    dietHistory: s.dietHistory,
    DIET_HISTORY: s.dietHistory,
    lastDiet: s.lastDiet,
    eatingReason: s.eatingReason,
    HOME_EQUIPMENT: s.homeEquipment,
    RECEIPT: s.uploadReceipt,
    AVATAR: t.avatar.label,
  };
  const unitOf = (k: string) => (k === "age" ? s.years : k.endsWith("Kg") ? t.common.kg : t.common.cm);

  function specsFor(i: number): Spec[] {
    const w = (k: string, required = false): Spec => ({ k, how: "write", required });
    const c = (k: string, how: How = "choose"): Spec => ({ k, how, required: true });
    if (i === 0)
      return [w("fullName", true), w("fullNameEn", true), c("phone", "phone"), c("gender"), c("age", "pick"), c("weightKg", "pick"), c("heightCm", "pick"), c("activityLevel"), w("region", true), w("job", true)];
    if (i === 1)
      return [
        ...["breakfastWork", "lunchWork", "dinnerWork", "breakfastOff", "lunchOff", "dinnerOff"].map((k) => w(k)),
        c("experience"),
        w("experienceNotes"),
        c("trainingPlace"),
        ...(data.trainingPlace === "GYM" ? [c("gymDuration")] : []),
        c("trainingDays"),
      ];
    if (i === 2)
      return [
        c("targetWeightKg", "pick"),
        c("goals", "chooseMany"),
        w("forbiddenFoods"),
        w("favoriteFoods"),
        c("coffeeRate"),
        ...(noCoffee ? [] : [w("coffeeType")]),
        c("meatPreferences", "chooseMany"),
        c("canBuySupplements"),
      ];
    return [
      w("injuries"),
      { k: "LAB_TEST", how: "files" },
      { k: "BODY_PHOTO", how: "files", required: data.gender === "MALE" },
      ...(data.gender === "FEMALE" ? ["armCm", "waistCm", "hipCm", "legCm"].map((k): Spec => ({ k, how: "number" })) : []),
      ...(noSupplements ? [] : [w("supplementsNow"), { k: "SUPPLEMENT", how: "files" } as Spec]),
      w("dietHistory"),
      { k: "DIET_HISTORY", how: "files" },
      w("lastDiet"),
      w("eatingReason"),
      { k: "HOME_EQUIPMENT", how: "files" },
    ];
  }
  const stepOf = (k: string) => [0, 1, 2, 3].find((i) => specsFor(i).some((sp) => sp.k === k));
  const specOf = (k: string): Spec =>
    k === "RECEIPT" ? { k, how: "files", required: true } : ([0, 1, 2, 3].flatMap(specsFor).find((sp) => sp.k === k) ?? { k, how: "write", required: true });

  function problemFor({ k, how, required }: Spec): string | undefined {
    const field = LABEL[k] ?? k;
    if (how === "files") {
      const fs = files[k as FileKind];
      if (!fs.length) return required ? (k === "BODY_PHOTO" ? P.bodyPhotos : k === "RECEIPT" ? P.receipt : fmt(P.generic, { field })) : undefined;
      const bad = fs.find((f) => !ALLOWED_EXT.includes(extOf(f)));
      return bad ? fmt(P.badType, { name: bad.name }) : undefined;
    }
    const v = data[k as keyof Data];
    if (v === undefined || v === "" || (Array.isArray(v) && v.length === 0)) {
      if (!required) return undefined;
      const tpl = { chooseMany: P.chooseMany, choose: P.choose, pick: P.pick, write: P.write, phone: P.write, number: P.write }[how];
      return fmt(tpl, { field });
    }
    if (k === "canBuySupplements") return undefined;
    const r = shape[k]?.safeParse(v);
    if (!r || r.success) return undefined;
    if (how === "phone") return P.phone;
    const issue = r.error.issues[0];
    const range = RANGE[k];
    if (range) {
      if (issue.code === "invalid_type") return fmt(P.number, { field, example: Math.round((range[0] + range[1]) / 2) });
      return fmt(P.range, { field, min: range[0], max: range[1], unit: unitOf(k) });
    }
    if (issue.code === "too_small" && issue.origin === "string") return fmt(P.minLength, { field, n: Number(issue.minimum) });
    if (issue.code === "too_big" && issue.origin === "string") return fmt(P.maxLength, { field, n: Number(issue.maximum) });
    return fmt(P.generic, { field });
  }

  function problemsFor(i: number) {
    const out: Record<string, string> = {};
    for (const sp of specsFor(i)) {
      const p = problemFor(sp);
      if (p) out[sp.k] = p;
    }
    return out;
  }

  const summary = (keys: string[]) =>
    fmt(keys.length === 1 ? P.summaryOne : P.summaryMany, { fields: keys.map((k) => LABEL[k] ?? k).join(locale === "ar" ? "، " : ", ") });

  function showProblems(probs: Record<string, string>) {
    setErrors(probs);
    setMessage(summary(Object.keys(probs)));
    requestAnimationFrame(() => document.querySelector("[data-error]")?.scrollIntoView({ behavior: "smooth", block: "center" }));
  }

  /** Problems found after sending: go back to the step that has them and point at each field. */
  function showLateProblems(probs: Record<string, string>) {
    const keys = Object.keys(probs);
    if (keys.includes("RECEIPT")) setStage(1);
    else setStep(Math.min(...keys.map((k) => stepOf(k) ?? 3)));
    showProblems(probs);
  }

  function goNext() {
    const probs = problemsFor(step);
    if (Object.keys(probs).length) return showProblems(probs);
    setErrors({});
    setMessage(null);
    if (step < 3) {
      setStep(step + 1);
      window.scrollTo({ top: 0, behavior: "smooth" });
    } else submit();
  }

  function goBack() {
    setMessage(null);
    setErrors({});
    if (stage === 2 && step > 0) setStep(step - 1);
    else if (stage === 2) setStage(1);
    else if (stage === 1) setStage(0);
    window.scrollTo({ top: 0 });
  }

  async function submit() {
    if (!planSlug) return;
    setMessage(null);
    setStatus("uploading");
    const list = (Object.entries(files) as [FileKind, File[]][])
      .filter(([kind]) => kind !== "SUPPLEMENT" || !noSupplements)
      .flatMap(([kind, fs]) => fs.map((file) => ({ kind, file })));
    const targets = await createUploadTargets(list.map(({ kind, file }) => ({ kind, ext: extOf(file) || "jpg" })));
    if (!targets.ok) {
      setStatus("idle");
      setMessage(s.errors[targets.error] ?? s.errors.server);
      return;
    }
    const paths: Record<FileKind, string[]> = { RECEIPT: [], LAB_TEST: [], BODY_PHOTO: [], SUPPLEMENT: [], DIET_HISTORY: [], HOME_EQUIPMENT: [], AVATAR: [] };
    const storage = createSupabaseBrowser().storage.from(STORAGE_BUCKET);
    const results = await Promise.allSettled(
      targets.data.map(async (tg, i) => {
        const { error } = await storage.uploadToSignedUrl(tg.path, tg.token, list[i].file);
        if (error) throw error;
        return tg;
      }),
    );
    const failed: Partial<Record<FileKind, string[]>> = {};
    results.forEach((r, i) => {
      if (r.status === "fulfilled") paths[r.value.kind].push(r.value.path);
      else (failed[list[i].kind] ??= []).push(list[i].file.name);
    });
    if (Object.keys(failed).length) {
      // Remove what did upload so nothing is left in storage, and say exactly which files failed.
      void discardUploads(Object.values(paths).flat());
      setStatus("idle");
      const sep = locale === "ar" ? "، " : ", ";
      showProblems(Object.fromEntries(Object.entries(failed).map(([k, names]) => [k, fmt(P.uploadFailed, { names: names.join(sep) })])));
      return;
    }
    setStatus("sending");
    const { canBuySupplements, ...rest } = data as Data;
    const res = await submitSubscription({
      ...rest,
      coffeeType: noCoffee ? undefined : rest.coffeeType,
      supplementsNow: noSupplements ? undefined : rest.supplementsNow,
      canBuySupplements: canBuySupplements === "yes",
      planSlug,
      files: paths,
    });
    setStatus("idle");
    if (!res.ok) {
      if (res.error === "phone_taken") return showLateProblems({ phone: P.phoneTaken });
      if (res.error === "invalid" && res.fields?.length) {
        return showLateProblems(Object.fromEntries(res.fields.map((k) => [k, problemFor(specOf(k)) ?? fmt(P.generic, { field: LABEL[k] ?? k })])));
      }
      setMessage(s.errors[res.error] ?? s.errors.server);
      return;
    }
    setMemberCode(res.data.memberCode);
    setStage(3);
    window.scrollTo({ top: 0 });
  }

  // ── Done ──
  if (stage === 3) {
    return (
      <div className="mx-auto flex min-h-[80dvh] max-w-md flex-col items-center justify-center px-6 text-center animate-fade">
        <SuccessArt />
        <h1 className="mt-8 text-[40px]">{s.successTitle}</h1>
        <p className="mt-3 leading-relaxed text-ink-muted">{s.successSub}</p>
        {memberCode && (
          <div className="mt-8 w-full border-y border-line py-5">
            <p className="mono-label text-ink-muted">{s.yourCode}</p>
            <p className="metric mt-2 flex items-center justify-center gap-1 text-[44px] leading-none">
              <Hash className="size-7 text-ink-muted" />
              {memberCode}
            </p>
          </div>
        )}
        <Link href={`/${locale}`} className={buttonClass("secondary", "lg", "mt-10 w-full")}>
          {s.backToLogin}
        </Link>
      </div>
    );
  }

  const topSteps = s.steps;
  const topIndex = stage === 0 ? 0 : stage === 1 ? (files.RECEIPT.length ? 2 : 1) : 3;

  return (
    <div className="container-site pb-40 lg:grid lg:grid-cols-[280px_1fr] lg:gap-12 lg:pb-16">
      {/* desktop aside */}
      <aside className="hidden lg:block">
        <div className="card sticky top-24 p-5">
          <p className="mono-label text-ink-muted">{s.selectedPlan}</p>
          <p className="mt-1 font-semibold">{planName || "—"}</p>
          <ol className="mt-6 grid divide-y divide-line border-y border-line">
            {topSteps.map((label, i) => (
              <li key={label} className={cn("flex items-center gap-3 py-3 text-[15px]", i === topIndex ? "font-semibold text-ink" : "text-ink-muted")}>
                <span
                  className={cn(
                    "font-mono text-[12px] tabular-nums",
                    i < topIndex ? "text-success" : i === topIndex ? "text-accent" : "text-ink-muted",
                  )}
                >
                  {i < topIndex ? <Check className="size-4" /> : String(i + 1).padStart(2, "0")}
                </span>
                {label}
              </li>
            ))}
          </ol>
          {stage === 2 && (
            <ol className="mt-4 grid gap-1 border-t border-line pt-4">
              {s.formSteps.map((label, i) => (
                <li key={label} className={cn("flex items-center gap-2 py-1.5 text-[13px]", i === step ? "font-semibold text-ink" : "text-ink-muted")}>
                  <span className={cn("h-px w-3", i <= step ? "bg-ink" : "bg-line-strong")} />
                  {label}
                </li>
              ))}
            </ol>
          )}
        </div>
      </aside>

      <div className="min-w-0">
        {/* ── Stage 0: plan ── */}
        {stage === 0 && (
          <section className="animate-fade">
            <h1 className="rule text-[32px]">{s.noPlans}</h1>
            <div className="mt-6 grid gap-3">
              {plans.map((p) => {
                const active = p.slug === planSlug;
                return (
                  <button
                    key={p.slug}
                    type="button"
                    onClick={() => setPlanSlug(p.slug)}
                    className={cn(
                      "flex min-h-16 items-center justify-between gap-3 rounded-md border p-5 text-start transition-colors duration-150",
                      active ? "border-ink bg-surface-raised" : "border-line bg-surface-raised hover:border-line-strong",
                    )}
                  >
                    <div>
                      <p className="font-semibold">{locale === "ar" ? p.nameAr : p.nameEn}</p>
                      {p.price != null && (
                        // only the number runs left-to-right; the line itself follows the page, so every row starts at the same edge
                        <p className="mt-1 font-mono text-[15px] text-ink-muted">
                          <bdi dir="ltr">{formatIQD(p.price, "en")}</bdi>
                        </p>
                      )}
                    </div>
                    <span className={cn("grid size-6 place-items-center rounded-full border-[1.6px]", active ? "border-ink" : "border-line-strong")}>
                      {active && <span className="size-3 rounded-full bg-ink" />}
                    </span>
                  </button>
                );
              })}
            </div>
          </section>
        )}

        {/* ── Stage 1: gate ── */}
        {stage === 1 && (
          <section className="animate-fade">
            <PlanPill name={planName} onChange={() => (setStage(0), setMessage(null), setErrors({}))} label={s.selectedPlan} change={s.change} />
            <h1 className="rule mt-6 text-[32px]">{s.gateTitle}</h1>
            <p className="mt-3 max-w-(--container-text) text-ink-muted">{s.gateSub}</p>

            <div className="mt-6 grid gap-4">
              <div className="card p-5">
                <div className="flex items-center gap-3">
                  <StepNum n={1} done={waOpened} />
                  <div>
                    <p className="font-semibold">{s.messageCaptain}</p>
                    <p className="text-[15px] text-ink-muted">{s.messageCaptainSub}</p>
                  </div>
                </div>
                <a
                  href={waHref}
                  target="_blank"
                  rel="noreferrer"
                  onClick={() => setWaOpened(true)}
                  className={buttonClass("secondary", "md", "mt-4 w-full")}
                >
                  <WhatsAppIcon />
                  {t.common.whatsapp}
                </a>
              </div>

              <div className="card p-5">
                <div className="mb-4 flex items-center gap-3">
                  <StepNum n={2} done={files.RECEIPT.length > 0} />
                  <div>
                    <p className="font-semibold">
                      {s.uploadReceipt} <span className="text-ink-muted">*</span>
                    </p>
                    <p className="text-[15px] text-ink-muted">{s.uploadReceiptSub}</p>
                  </div>
                </div>
                <FilePicker
                  big
                  files={files.RECEIPT}
                  error={err("RECEIPT")}

                  onChange={(f) => setFileKind("RECEIPT", f)}
                  label={s.tapToUpload}
                  accept="image/png,image/jpeg"
                  maxBytes={MAX_UPLOAD_BYTES}
                  onTooBig={(n) => tooBig("RECEIPT", n)}
                />
                {e("RECEIPT") && (
                  <p role="alert" className="mt-2 flex items-start gap-1.5 text-[14px] leading-snug text-danger animate-fade">
                    <CircleAlert className="mt-px size-4 shrink-0" />
                    {e("RECEIPT")}
                  </p>
                )}
              </div>
            </div>
          </section>
        )}

        {/* ── Stage 2: form ── */}
        {stage === 2 && (
          <section>
            <div className="mb-6">
              <div className="mb-3 flex items-end justify-between gap-3">
                <h1 className="text-[28px]">{s.formSteps[step]}</h1>
                <span className="mono-label shrink-0 text-ink-muted">{fmt(s.stepOf, { n: step + 1, total: 4 })}</span>
              </div>
              <StepBar total={4} current={step} />
            </div>

            <div key={step} className="grid gap-5">
              {step === 0 && (
                <>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="flex items-center gap-3 rounded-md border border-line bg-surface-raised p-4">
                      <Hash className="size-5 text-ink-muted" />
                      <div>
                        <p className="mono-label text-ink-muted">{s.memberCode}</p>
                        <p className="text-[15px]">{s.memberCodeHint}</p>
                      </div>
                    </div>
                    <PlanPill name={planName} onChange={() => (setStage(0), setMessage(null), setErrors({}))} label={s.planType} change={s.change} />
                  </div>
                  {/* optional profile photo: cropped round (1:1) before it is kept */}
                  <div className="rounded-md border border-line bg-surface-raised p-4">
                    <p className="text-[15px] font-medium">
                      {t.avatar.label} <span className="text-[13px] font-normal text-ink-muted">({t.avatar.optional})</span>
                    </p>
                    <p className="mt-0.5 mb-3 text-[14px] text-ink-muted">{t.avatar.hint}</p>
                    <AvatarInput
                      src={avatarPreview}
                      name={data.fullName ?? ""}
                      onChange={pickAvatar}
                      onRemove={() => pickAvatar(null)}
                    />
                    {e("AVATAR") && <p className="mt-2 text-[13px] text-danger">{e("AVATAR")}</p>}
                  </div>
                  <Field label={s.fullName} required error={e("fullName")}>
                    <TextInput value={data.fullName ?? ""} onChange={(e) => set("fullName", e.target.value)} autoComplete="name" error={err("fullName")} />
                  </Field>
                  <Field label={s.fullNameEn} required error={e("fullNameEn")} hint={err("fullNameEn") ? s.fullNameEnHint : undefined}>
                    <TextInput
                      dir="ltr"
                      lang="en"
                      placeholder={s.fullNameEnPh}
                      value={data.fullNameEn ?? ""}
                      onChange={(e) => set("fullNameEn", e.target.value)}
                      autoComplete="off"
                      autoCapitalize="words"
                      error={err("fullNameEn")}
                      className="text-start"
                    />
                  </Field>
                  <Field label={t.auth.phone} required error={e("phone")} hint={err("phone") ? s.phoneInvalid : undefined}>
                    <TextInput
                      dir="ltr"
                      inputMode="tel"
                      placeholder={t.auth.phonePh}
                      value={data.phone ?? ""}
                      onChange={(e) => set("phone", e.target.value)}
                      autoComplete="tel"
                      error={err("phone")}
                      className="text-start"
                    />
                  </Field>
                  <Field label={s.gender} required error={e("gender")}>
                    <Choice
                      value={data.gender}
                      onChange={(v) => set("gender", v)}
                      error={err("gender")}
                      options={(["MALE", "FEMALE"] as const).map((v) => ({ value: v, label: s.genders[v] }))}
                    />
                  </Field>
                  <div className="grid gap-5 sm:grid-cols-3 sm:gap-3">
                    <Field label={s.age} required error={e("age")}>
                      <MeasurePicker kind="age" label={s.age} unit={s.years} value={data.age as string} onChange={(v) => set("age", v)} fallback={25} error={err("age")} />
                    </Field>
                    <Field label={s.weight} required error={e("weightKg")}>
                      <MeasurePicker
                        kind="weight"
                        label={s.weight}
                        unit={t.common.kg}
                        value={data.weightKg as string}
                        onChange={(v) => set("weightKg", v)}
                        fallback={data.gender === "FEMALE" ? 65 : data.gender === "MALE" ? 80 : 70}
                        error={err("weightKg")}
                      />
                    </Field>
                    <Field label={s.height} required error={e("heightCm")}>
                      <MeasurePicker
                        kind="height"
                        label={s.height}
                        unit={t.common.cm}
                        value={data.heightCm as string}
                        onChange={(v) => set("heightCm", v)}
                        fallback={data.gender === "FEMALE" ? 160 : data.gender === "MALE" ? 175 : 170}
                        error={err("heightCm")}
                      />
                    </Field>
                  </div>
                  <Field label={s.activity} required error={e("activityLevel")}>
                    <Choice
                      columns={1}
                      value={data.activityLevel}
                      onChange={(v) => set("activityLevel", v)}
                      error={err("activityLevel")}
                      options={(["SEDENTARY", "LIGHT", "MODERATE", "HIGH"] as const).map((v) => ({ value: v, label: s.activities[v] }))}
                    />
                  </Field>
                  <div className="grid gap-5 sm:grid-cols-2">
                    <Field label={s.region} required error={e("region")}>
                      <TextInput value={data.region ?? ""} onChange={(e) => set("region", e.target.value)} error={err("region")} />
                    </Field>
                    <Field label={s.job} required error={e("job")}>
                      <TextInput value={data.job ?? ""} onChange={(e) => set("job", e.target.value)} error={err("job")} />
                    </Field>
                  </div>
                </>
              )}

              {step === 1 && (
                <>
                  {(
                    [
                      [s.workDays, ["breakfastWork", "lunchWork", "dinnerWork"]],
                      [s.offDays, ["breakfastOff", "lunchOff", "dinnerOff"]],
                    ] as const
                  ).map(([title, keys]) => (
                    <div key={title} className="card p-4">
                      <p className="rule mb-4 text-[17px] font-bold">{title}</p>
                      <div className="grid gap-3 sm:grid-cols-3">
                        {keys.map((k, i) => (
                          <Field key={k} label={[s.breakfast, s.lunch, s.dinner][i]} error={e(k)}>
                            <TextInput placeholder={s.timePh} value={(data[k] as string) ?? ""} onChange={(e) => set(k, e.target.value)} />
                          </Field>
                        ))}
                      </div>
                    </div>
                  ))}
                  <Field label={s.experience} required error={e("experience")}>
                    <Choice
                      columns={4}
                      value={data.experience}
                      onChange={(v) => set("experience", v)}
                      error={err("experience")}
                      options={(["BEGINNER", "ONE_YEAR", "TWO_YEARS", "MORE"] as const).map((v) => ({ value: v, label: s.experiences[v] }))}
                    />
                  </Field>
                  <Field label={s.experienceTypes}>
                    <Chips options={s.experienceTypeOptions} value={data.experienceTypes ?? []} onChange={(v) => set("experienceTypes", v)} />
                  </Field>
                  <Field label={s.experienceNotes} error={e("experienceNotes")}>
                    <TextArea value={data.experienceNotes ?? ""} onChange={(e) => set("experienceNotes", e.target.value)} />
                  </Field>
                  <Field label={s.trainingPlace} required error={e("trainingPlace")}>
                    <Choice
                      value={data.trainingPlace}
                      onChange={(v) => set("trainingPlace", v)}
                      error={err("trainingPlace")}
                      options={(["GYM", "HOME"] as const).map((v) => ({ value: v, label: s.places[v] }))}
                    />
                  </Field>
                  {data.trainingPlace === "GYM" && (
                    <Field label={s.gymDuration} required error={e("gymDuration")}>
                      <Choice
                        columns={3}
                        value={data.gymDuration}
                        onChange={(v) => set("gymDuration", v)}
                        error={err("gymDuration")}
                        options={(["UNDER_30", "BETWEEN_30_60", "OPEN"] as const).map((v) => ({ value: v, label: s.durations[v] }))}
                      />
                    </Field>
                  )}
                  <Field label={s.trainingDays} required error={e("trainingDays")}>
                    <Choice
                      columns={5}
                      value={data.trainingDays ? String(data.trainingDays) : undefined}
                      onChange={(v) => set("trainingDays", v)}
                      error={err("trainingDays")}
                      options={s.dayOptions.map((label, i) => ({ value: String(i + 2), label }))}
                    />
                  </Field>
                </>
              )}

              {step === 2 && (
                <>
                  <Field label={s.targetWeight} required error={e("targetWeightKg")}>
                    <MeasurePicker
                      kind="weight"
                      label={s.targetWeight}
                      unit={t.common.kg}
                      value={data.targetWeightKg as string}
                      onChange={(v) => set("targetWeightKg", v)}
                      fallback={Number(data.weightKg) || 70}
                      error={err("targetWeightKg")}
                    />
                  </Field>
                  <Field label={s.goal} required error={e("goals")} hint={s.multiHint}>
                    <MultiChoice
                      columns={4}
                      value={data.goals ?? []}
                      onChange={(v) => set("goals", v)}
                      error={err("goals")}
                      options={(["FAT_LOSS", "BULK", "FITNESS", "HEALTH"] as const).map((v) => ({ value: v, label: s.goals[v] }))}
                    />
                  </Field>
                  <Field label={s.forbiddenFoods} error={e("forbiddenFoods")}>
                    <TextArea placeholder={s.forbiddenPh} value={data.forbiddenFoods ?? ""} onChange={(e) => set("forbiddenFoods", e.target.value)} />
                  </Field>
                  <Field label={s.favoriteFoods} error={e("favoriteFoods")}>
                    <TextArea value={data.favoriteFoods ?? ""} onChange={(e) => set("favoriteFoods", e.target.value)} />
                  </Field>
                  <Field label={s.coffeeRate} required error={e("coffeeRate")}>
                    <Choice
                      columns={4}
                      value={data.coffeeRate}
                      onChange={(v) => set("coffeeRate", v)}
                      error={err("coffeeRate")}
                      options={(["ZERO", "ONE", "TWO", "MORE"] as const).map((v) => ({ value: v, label: s.coffeeRates[v] }))}
                    />
                  </Field>
                  {!noCoffee && (
                    <Field label={s.coffeeType} error={e("coffeeType")}>
                      <TextInput placeholder={s.coffeePh} value={data.coffeeType ?? ""} onChange={(ev) => set("coffeeType", ev.target.value)} error={err("coffeeType")} />
                    </Field>
                  )}
                  <Field label={s.meat} required error={e("meatPreferences")} hint={s.multiHint}>
                    <MultiChoice
                      columns={4}
                      value={data.meatPreferences ?? []}
                      onChange={(v) => set("meatPreferences", v)}
                      error={err("meatPreferences")}
                      options={(["CHICKEN", "BEEF", "FISH", "MIXED"] as const).map((v) => ({ value: v, label: s.meats[v] }))}
                    />
                  </Field>
                  <Field label={s.supplements} required error={e("canBuySupplements")}>
                    <Choice
                      columns={1}
                      value={data.canBuySupplements}
                      onChange={(v) => set("canBuySupplements", v)}
                      error={err("canBuySupplements")}
                      options={[
                        { value: "yes" as const, label: s.supplementsYes },
                        { value: "no" as const, label: s.supplementsNo },
                      ]}
                    />
                  </Field>
                </>
              )}

              {step === 3 && (
                <>
                  <Field label={s.injuries} error={e("injuries")}>
                    <TextArea value={data.injuries ?? ""} onChange={(e) => set("injuries", e.target.value)} />
                  </Field>
                  <Field label={s.labTests} hint={t.common.optional} error={e("LAB_TEST")}>
                    <FilePicker
                      multiple
                      files={files.LAB_TEST}
                      error={err("LAB_TEST")}

                      onChange={(f) => setFileKind("LAB_TEST", f)}
                      accept="image/*,application/pdf"
                      label={s.addFiles}
                      maxBytes={MAX_UPLOAD_BYTES}
                      onTooBig={(n) => tooBig("LAB_TEST", n)}
                    />
                  </Field>
                  <Field
                    label={s.bodyPhotos}
                    required={data.gender === "MALE"}
                    error={e("BODY_PHOTO")}
                    hint={`${s.bodyPhotosHint}${data.gender === "MALE" ? ` — ${s.bodyPhotosMale}` : ""}`}
                  >
                    <FilePicker
                      multiple
                      files={files.BODY_PHOTO}
                      onChange={(f) => setFileKind("BODY_PHOTO", f)}
                      label={s.addFiles}
                      error={err("BODY_PHOTO")}
                      maxBytes={MAX_UPLOAD_BYTES}
                      onTooBig={(n) => tooBig("BODY_PHOTO", n)}
                    />
                  </Field>
                  {data.gender === "FEMALE" && (
                    <div className="card p-4">
                      <p className="rule mb-4 text-[17px] font-bold">{s.measurements}</p>
                      <div className="grid grid-cols-2 gap-3">
                        {(
                          [
                            ["armCm", s.arm],
                            ["waistCm", s.waist],
                            ["hipCm", s.hip],
                            ["legCm", s.leg],
                          ] as const
                        ).map(([k, label]) => (
                          <Field key={k} label={label} error={e(k)}>
                            <UnitInput unit={t.common.cm} value={(data[k] as string) ?? ""} onChange={(e) => set(k, e.target.value)} error={err(k)} />
                          </Field>
                        ))}
                      </div>
                    </div>
                  )}
                  {!noSupplements && (
                    <Field label={s.supplementsNow} error={e("supplementsNow") ?? e("SUPPLEMENT")}>
                      <TextArea value={data.supplementsNow ?? ""} onChange={(ev) => set("supplementsNow", ev.target.value)} error={err("supplementsNow")} />
                      <div className="mt-2">
                        <FilePicker
                          multiple
                          files={files.SUPPLEMENT}
                          onChange={(f) => setFileKind("SUPPLEMENT", f)}
                          label={s.supplementsPhoto}
                          error={err("SUPPLEMENT")}
                          maxBytes={MAX_UPLOAD_BYTES}
                          onTooBig={(n) => tooBig("SUPPLEMENT", n)}
                        />
                      </div>
                    </Field>
                  )}
                  <Field label={s.dietHistory} hint={s.dietHistoryHint} error={e("dietHistory") ?? e("DIET_HISTORY")}>
                    <TextArea value={data.dietHistory ?? ""} onChange={(ev) => set("dietHistory", ev.target.value)} error={err("dietHistory")} />
                    <div className="mt-2">
                      <FilePicker
                        multiple
                        files={files.DIET_HISTORY}
                        error={err("DIET_HISTORY")}

                        onChange={(f) => setFileKind("DIET_HISTORY", f)}
                        accept="image/*,application/pdf"
                        label={s.addFiles}
                        maxBytes={MAX_UPLOAD_BYTES}
                        onTooBig={(n) => tooBig("DIET_HISTORY", n)}
                      />
                    </div>
                  </Field>
                  <Field label={s.lastDiet} error={e("lastDiet")}>
                    <TextArea placeholder={s.lastDietPh} value={data.lastDiet ?? ""} onChange={(e) => set("lastDiet", e.target.value)} />
                  </Field>
                  <Field label={s.eatingReason} error={e("eatingReason")}>
                    <TextArea placeholder={s.eatingReasonPh} value={data.eatingReason ?? ""} onChange={(e) => set("eatingReason", e.target.value)} />
                  </Field>
                  <Field label={s.homeEquipment} hint={s.homeEquipmentHint} error={e("HOME_EQUIPMENT")}>
                    <FilePicker
                      multiple
                      files={files.HOME_EQUIPMENT}
                      error={err("HOME_EQUIPMENT")}

                      onChange={(f) => setFileKind("HOME_EQUIPMENT", f)}
                      label={s.addFiles}
                      maxBytes={MAX_UPLOAD_BYTES}
                      onTooBig={(n) => tooBig("HOME_EQUIPMENT", n)}
                    />
                  </Field>
                </>
              )}
            </div>
          </section>
        )}

        {/* ── Action bar (sticky on mobile) ── */}
        <div className="pb-safe fixed inset-x-0 bottom-0 z-30 border-t border-line bg-surface px-4 pt-3 lg:static lg:mt-8 lg:border-0 lg:bg-transparent lg:p-0">
          {message && (
            <p role="alert" className="mb-3 rounded-sm border border-danger bg-danger-soft px-4 py-3 text-[15px] text-danger animate-fade">
              {message}
            </p>
          )}
          <div className="mx-auto flex max-w-(--container-site) gap-3">
            {stage > 0 && (
              <Button variant="secondary" size="lg" onClick={goBack} className="px-5" aria-label={t.common.back} disabled={status !== "idle"}>
                <ChevronLeft className={cn("size-5", locale === "en" ? "" : "rotate-180")} />
              </Button>
            )}
            {stage === 0 && (
              <Button size="lg" className="flex-1" disabled={!planSlug} onClick={() => setStage(1)}>
                {t.common.continue}
                <ArrowRight className="rtl-flip size-5" />
              </Button>
            )}
            {stage === 1 && (
              <Button size="lg" className="flex-1" disabled={!files.RECEIPT.length} onClick={() => (setStage(2), setStep(0), window.scrollTo({ top: 0 }))}>
                {files.RECEIPT.length ? <ShieldCheck className="size-5" /> : <Lock className="size-5" />}
                {s.openForm}
              </Button>
            )}
            {stage === 2 && (
              <Button size="lg" className="flex-1" onClick={goNext} disabled={status !== "idle"}>
                {status !== "idle" ? (
                  <>
                    <Loader2 className="size-5 animate-spin" />
                    {status === "uploading" ? s.uploading : s.sending}
                  </>
                ) : step < 3 ? (
                  <>
                    {t.common.next}
                    <ArrowRight className="rtl-flip size-5" />
                  </>
                ) : (
                  <>
                    <Receipt className="size-5" />
                    {s.send}
                  </>
                )}
              </Button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function PlanPill({ name, onChange, label, change }: { name: string; onChange: () => void; label: string; change: string }) {
  return (
    <div className="flex items-center justify-between gap-3 rounded-md border border-line bg-surface-raised p-4">
      <div className="min-w-0">
        <p className="mono-label text-ink-muted">{label}</p>
        <p className="truncate font-semibold">{name || "—"}</p>
      </div>
      <button type="button" onClick={onChange} className="min-h-11 shrink-0 text-[15px] font-semibold text-ink underline underline-offset-4 hover:text-accent">
        {change}
      </button>
    </div>
  );
}

function StepNum({ n, done }: { n: number; done?: boolean }) {
  return (
    <span className={cn("grid size-9 shrink-0 place-items-center font-mono text-[13px]", done ? "text-success" : "text-ink-muted")}>
      {done ? <Check className="size-5" /> : <span>{String(n).padStart(2, "0")}</span>}
    </span>
  );
}

export function SuccessArt() {
  return (
    <span className="grid size-20 place-items-center rounded-full border-[1.6px] border-success text-success">
      <Check className="size-10" />
    </span>
  );
}
