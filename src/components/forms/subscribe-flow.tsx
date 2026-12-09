"use client";
import Link from "next/link";
import { useMemo, useState } from "react";
import { ArrowRight, Check, ChevronLeft, Hash, Loader2, Lock, Receipt, ShieldCheck } from "lucide-react";
import { useI18n } from "@/i18n/client";
import { fmt, formatIQD } from "@/i18n/config";
import { cn } from "@/lib/cn";
import { Button, buttonClass } from "@/components/ui/button";
import { WhatsAppIcon } from "@/components/ui/brand-icons";
import { Chips, Choice, Field, FilePicker, StepBar, TextArea, TextInput, UnitInput } from "@/components/forms/fields";
import { MAX_UPLOAD_BYTES, type FileKind, type IntakeInput } from "@/lib/validation/intake";
import { createUploadTargets, submitSubscription } from "@/app/actions/subscribe";
import { createSupabaseBrowser } from "@/lib/supabase/client";
import { STORAGE_BUCKET } from "@/lib/env";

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
};

export function SubscribeFlow({ plans, initialSlug, whatsapp }: { plans: FlowPlan[]; initialSlug?: string; whatsapp: string }) {
  const { locale, t } = useI18n();
  const s = t.subscribe;
  const initial = plans.find((p) => p.slug === initialSlug);

  const [stage, setStage] = useState<0 | 1 | 2 | 3>(initial ? 1 : 0);
  const [planSlug, setPlanSlug] = useState(initial?.slug);
  const [step, setStep] = useState(0);
  const [data, setData] = useState<Partial<Data>>({ experienceTypes: [] });
  const [files, setFiles] = useState(emptyFiles);
  const [errors, setErrors] = useState<Set<string>>(new Set());
  const [status, setStatus] = useState<"idle" | "uploading" | "sending">("idle");
  const [message, setMessage] = useState<string | null>(null);
  const [memberCode, setMemberCode] = useState<number | null>(null);
  const [waOpened, setWaOpened] = useState(false);

  const plan = plans.find((p) => p.slug === planSlug);
  const planName = plan ? (locale === "ar" ? plan.nameAr : plan.nameEn) : "";
  const set = <K extends keyof Data>(k: K, v: Data[K]) => {
    setData((d) => ({ ...d, [k]: v }));
    setErrors((e) => {
      if (!e.has(k as string)) return e;
      const n = new Set(e);
      n.delete(k as string);
      return n;
    });
  };
  const setFileKind = (k: FileKind, v: File[]) => {
    setFiles((f) => ({ ...f, [k]: v }));
    setErrors((e) => {
      const n = new Set(e);
      n.delete(k);
      return n;
    });
  };
  const err = (k: string) => errors.has(k);
  const tooBig = () => setMessage(s.fileTooBig);

  const waHref = useMemo(() => {
    const text = encodeURIComponent(fmt(s.waMessage, { plan: planName }));
    return `https://wa.me/${whatsapp.replace(/\D/g, "")}?text=${text}`;
  }, [whatsapp, planName, s.waMessage]);

  // ── step validation ──
  function missingFor(i: number): string[] {
    const m: string[] = [];
    const req = (k: keyof Data) => {
      const v = data[k];
      if (v === undefined || v === "" || (Array.isArray(v) && v.length === 0)) m.push(k);
    };
    if (i === 0) {
      (["fullName", "phone", "gender", "age", "weightKg", "heightCm", "activityLevel", "region", "job"] as const).forEach(req);
      if (data.phone && !/^07\d{9}$/.test(data.phone.replace(/\D/g, "").replace(/^964/, "0"))) m.push("phone");
    }
    if (i === 1) {
      (["experience", "trainingPlace", "trainingDays"] as const).forEach(req);
      if (data.trainingPlace === "GYM") req("gymDuration");
    }
    if (i === 2) (["targetWeightKg", "goal", "coffeeRate", "meatPreference", "canBuySupplements"] as const).forEach(req);
    if (i === 3 && data.gender === "MALE" && files.BODY_PHOTO.length === 0) m.push("BODY_PHOTO");
    return m;
  }

  function goNext() {
    const m = missingFor(step);
    if (m.length) {
      setErrors(new Set(m));
      setMessage(s.fillRequired);
      requestAnimationFrame(() => document.querySelector("[data-error]")?.scrollIntoView({ behavior: "smooth", block: "center" }));
      return;
    }
    setMessage(null);
    if (step < 3) {
      setStep(step + 1);
      window.scrollTo({ top: 0, behavior: "smooth" });
    } else submit();
  }

  function goBack() {
    setMessage(null);
    if (stage === 2 && step > 0) setStep(step - 1);
    else if (stage === 2) setStage(1);
    else if (stage === 1) setStage(0);
    window.scrollTo({ top: 0 });
  }

  async function submit() {
    if (!planSlug) return;
    setMessage(null);
    setStatus("uploading");
    const all = { ...files, RECEIPT: files.RECEIPT };
    const list = (Object.entries(all) as [FileKind, File[]][]).flatMap(([kind, fs]) => fs.map((file) => ({ kind, file })));
    const targets = await createUploadTargets(list.map(({ kind, file }) => ({ kind, ext: file.name.split(".").pop() ?? "jpg" })));
    if (!targets.ok) {
      setStatus("idle");
      setMessage(s.errors[targets.error] ?? s.errors.server);
      return;
    }
    const paths: Record<FileKind, string[]> = { RECEIPT: [], LAB_TEST: [], BODY_PHOTO: [], SUPPLEMENT: [], DIET_HISTORY: [], HOME_EQUIPMENT: [] };
    try {
      const storage = createSupabaseBrowser().storage.from(STORAGE_BUCKET);
      await Promise.all(
        targets.data.map(async (tg, i) => {
          const { error } = await storage.uploadToSignedUrl(tg.path, tg.token, list[i].file);
          if (error) throw error;
          paths[tg.kind].push(tg.path);
        }),
      );
    } catch {
      setStatus("idle");
      setMessage(s.errors.upload);
      return;
    }
    setStatus("sending");
    const { canBuySupplements, ...rest } = data as Data;
    const res = await submitSubscription({
      ...(rest as Omit<IntakeInput, "files" | "planSlug" | "canBuySupplements">),
      canBuySupplements: canBuySupplements === "yes",
      planSlug,
      files: paths,
    });
    setStatus("idle");
    if (!res.ok) {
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
                      {p.price != null && <p className="mt-1 font-mono text-[15px] text-ink-muted" dir="ltr">{formatIQD(p.price, "en")}</p>}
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
            <PlanPill name={planName} onChange={() => setStage(0)} label={s.selectedPlan} change={s.change} />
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
                  onChange={(f) => setFileKind("RECEIPT", f)}
                  label={s.tapToUpload}
                  accept="image/png,image/jpeg"
                  maxBytes={MAX_UPLOAD_BYTES}
                  onTooBig={tooBig}
                />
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
                    <PlanPill name={planName} onChange={() => setStage(0)} label={s.planType} change={s.change} />
                  </div>
                  <Field label={s.fullName} required error={err("fullName")}>
                    <TextInput value={data.fullName ?? ""} onChange={(e) => set("fullName", e.target.value)} autoComplete="name" error={err("fullName")} />
                  </Field>
                  <Field label={t.auth.phone} required error={err("phone")} hint={err("phone") ? s.phoneInvalid : undefined}>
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
                  <Field label={s.gender} required error={err("gender")}>
                    <Choice
                      value={data.gender}
                      onChange={(v) => set("gender", v)}
                      error={err("gender")}
                      options={(["MALE", "FEMALE"] as const).map((v) => ({ value: v, label: s.genders[v] }))}
                    />
                  </Field>
                  <div className="grid grid-cols-3 gap-3">
                    <Field label={s.age} required error={err("age")}>
                      <UnitInput unit={s.years} value={(data.age as string) ?? ""} onChange={(e) => set("age", e.target.value)} error={err("age")} />
                    </Field>
                    <Field label={s.weight} required error={err("weightKg")}>
                      <UnitInput unit={t.common.kg} value={(data.weightKg as string) ?? ""} onChange={(e) => set("weightKg", e.target.value)} error={err("weightKg")} />
                    </Field>
                    <Field label={s.height} required error={err("heightCm")}>
                      <UnitInput unit={t.common.cm} value={(data.heightCm as string) ?? ""} onChange={(e) => set("heightCm", e.target.value)} error={err("heightCm")} />
                    </Field>
                  </div>
                  <Field label={s.activity} required error={err("activityLevel")}>
                    <Choice
                      columns={1}
                      value={data.activityLevel}
                      onChange={(v) => set("activityLevel", v)}
                      error={err("activityLevel")}
                      options={(["SEDENTARY", "LIGHT", "MODERATE", "HIGH"] as const).map((v) => ({ value: v, label: s.activities[v] }))}
                    />
                  </Field>
                  <div className="grid gap-5 sm:grid-cols-2">
                    <Field label={s.region} required error={err("region")}>
                      <TextInput value={data.region ?? ""} onChange={(e) => set("region", e.target.value)} error={err("region")} />
                    </Field>
                    <Field label={s.job} required error={err("job")}>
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
                          <Field key={k} label={[s.breakfast, s.lunch, s.dinner][i]}>
                            <TextInput placeholder={s.timePh} value={(data[k] as string) ?? ""} onChange={(e) => set(k, e.target.value)} />
                          </Field>
                        ))}
                      </div>
                    </div>
                  ))}
                  <Field label={s.experience} required error={err("experience")}>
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
                  <Field label={s.experienceNotes}>
                    <TextArea value={data.experienceNotes ?? ""} onChange={(e) => set("experienceNotes", e.target.value)} />
                  </Field>
                  <Field label={s.trainingPlace} required error={err("trainingPlace")}>
                    <Choice
                      value={data.trainingPlace}
                      onChange={(v) => set("trainingPlace", v)}
                      error={err("trainingPlace")}
                      options={(["GYM", "HOME"] as const).map((v) => ({ value: v, label: s.places[v] }))}
                    />
                  </Field>
                  {data.trainingPlace === "GYM" && (
                    <Field label={s.gymDuration} required error={err("gymDuration")}>
                      <Choice
                        columns={3}
                        value={data.gymDuration}
                        onChange={(v) => set("gymDuration", v)}
                        error={err("gymDuration")}
                        options={(["UNDER_30", "BETWEEN_30_60", "OPEN"] as const).map((v) => ({ value: v, label: s.durations[v] }))}
                      />
                    </Field>
                  )}
                  <Field label={s.trainingDays} required error={err("trainingDays")}>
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
                  <Field label={s.targetWeight} required error={err("targetWeightKg")}>
                    <UnitInput unit={t.common.kg} value={(data.targetWeightKg as string) ?? ""} onChange={(e) => set("targetWeightKg", e.target.value)} error={err("targetWeightKg")} />
                  </Field>
                  <Field label={s.goal} required error={err("goal")}>
                    <Choice
                      columns={4}
                      value={data.goal}
                      onChange={(v) => set("goal", v)}
                      error={err("goal")}
                      options={(["FAT_LOSS", "BULK", "FITNESS", "HEALTH"] as const).map((v) => ({ value: v, label: s.goals[v] }))}
                    />
                  </Field>
                  <Field label={s.forbiddenFoods}>
                    <TextArea placeholder={s.forbiddenPh} value={data.forbiddenFoods ?? ""} onChange={(e) => set("forbiddenFoods", e.target.value)} />
                  </Field>
                  <Field label={s.favoriteFoods}>
                    <TextArea value={data.favoriteFoods ?? ""} onChange={(e) => set("favoriteFoods", e.target.value)} />
                  </Field>
                  <Field label={s.coffeeRate} required error={err("coffeeRate")}>
                    <Choice
                      columns={4}
                      value={data.coffeeRate}
                      onChange={(v) => set("coffeeRate", v)}
                      error={err("coffeeRate")}
                      options={(["ZERO", "ONE", "TWO", "MORE"] as const).map((v) => ({ value: v, label: s.coffeeRates[v] }))}
                    />
                  </Field>
                  <Field label={s.coffeeType}>
                    <TextInput placeholder={s.coffeePh} value={data.coffeeType ?? ""} onChange={(e) => set("coffeeType", e.target.value)} />
                  </Field>
                  <Field label={s.meat} required error={err("meatPreference")}>
                    <Choice
                      columns={4}
                      value={data.meatPreference}
                      onChange={(v) => set("meatPreference", v)}
                      error={err("meatPreference")}
                      options={(["CHICKEN", "BEEF", "FISH", "MIXED"] as const).map((v) => ({ value: v, label: s.meats[v] }))}
                    />
                  </Field>
                  <Field label={s.supplements} required error={err("canBuySupplements")}>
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
                  <Field label={s.injuries}>
                    <TextArea value={data.injuries ?? ""} onChange={(e) => set("injuries", e.target.value)} />
                  </Field>
                  <Field label={s.labTests} hint={t.common.optional}>
                    <FilePicker
                      multiple
                      files={files.LAB_TEST}
                      onChange={(f) => setFileKind("LAB_TEST", f)}
                      accept="image/*,application/pdf"
                      label={s.addFiles}
                      maxBytes={MAX_UPLOAD_BYTES}
                      onTooBig={tooBig}
                    />
                  </Field>
                  <Field
                    label={s.bodyPhotos}
                    required={data.gender === "MALE"}
                    error={err("BODY_PHOTO")}
                    hint={`${s.bodyPhotosHint}${data.gender === "MALE" ? ` — ${s.bodyPhotosMale}` : ""}`}
                  >
                    <FilePicker
                      multiple
                      files={files.BODY_PHOTO}
                      onChange={(f) => setFileKind("BODY_PHOTO", f)}
                      label={s.addFiles}
                      error={err("BODY_PHOTO")}
                      maxBytes={MAX_UPLOAD_BYTES}
                      onTooBig={tooBig}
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
                          <Field key={k} label={label}>
                            <UnitInput unit={t.common.cm} value={(data[k] as string) ?? ""} onChange={(e) => set(k, e.target.value)} />
                          </Field>
                        ))}
                      </div>
                    </div>
                  )}
                  <Field label={s.supplementsNow}>
                    <TextArea value={data.supplementsNow ?? ""} onChange={(e) => set("supplementsNow", e.target.value)} />
                    <div className="mt-2">
                      <FilePicker
                        multiple
                        files={files.SUPPLEMENT}
                        onChange={(f) => setFileKind("SUPPLEMENT", f)}
                        label={s.supplementsPhoto}
                        maxBytes={MAX_UPLOAD_BYTES}
                        onTooBig={tooBig}
                      />
                    </div>
                  </Field>
                  <Field label={s.dietHistory} hint={s.dietHistoryHint}>
                    <TextArea value={data.dietHistory ?? ""} onChange={(e) => set("dietHistory", e.target.value)} />
                    <div className="mt-2">
                      <FilePicker
                        multiple
                        files={files.DIET_HISTORY}
                        onChange={(f) => setFileKind("DIET_HISTORY", f)}
                        accept="image/*,application/pdf"
                        label={s.addFiles}
                        maxBytes={MAX_UPLOAD_BYTES}
                        onTooBig={tooBig}
                      />
                    </div>
                  </Field>
                  <Field label={s.lastDiet}>
                    <TextArea placeholder={s.lastDietPh} value={data.lastDiet ?? ""} onChange={(e) => set("lastDiet", e.target.value)} />
                  </Field>
                  <Field label={s.eatingReason}>
                    <TextArea placeholder={s.eatingReasonPh} value={data.eatingReason ?? ""} onChange={(e) => set("eatingReason", e.target.value)} />
                  </Field>
                  <Field label={s.homeEquipment} hint={s.homeEquipmentHint}>
                    <FilePicker
                      multiple
                      files={files.HOME_EQUIPMENT}
                      onChange={(f) => setFileKind("HOME_EQUIPMENT", f)}
                      label={s.addFiles}
                      maxBytes={MAX_UPLOAD_BYTES}
                      onTooBig={tooBig}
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
      {done ? <Check className="size-5" /> : String(n).padStart(2, "0")}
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
