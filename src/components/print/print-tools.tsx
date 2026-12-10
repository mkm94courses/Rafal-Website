"use client";
import { useEffect, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Languages, Loader2, Printer } from "lucide-react";
import { useI18n } from "@/i18n/client";
import { Select } from "@/components/ui/select";
import { cn } from "@/lib/cn";

type Props = {
  courseId: string;
  profileId: string | null;
  month: string; // "" = auto
  trainees: { id: string; label: string }[];
};

/** Screen-only bar above the sheets: who the plan is for, which month, language and print. Never printed. */
export function PrintToolbar({ courseId, profileId, month, trainees }: Props) {
  const { t, locale } = useI18n();
  const p = t.admin.printPlan;
  const router = useRouter();
  const [pending, start] = useTransition();

  const href = (loc: string, next: { profile?: string | null; month?: string }) => {
    const q = new URLSearchParams();
    const prof = next.profile === undefined ? profileId : next.profile;
    const m = next.month === undefined ? month : next.month;
    if (prof) q.set("profile", prof);
    if (m) q.set("month", m);
    const qs = q.toString();
    return `/${loc}/print/course/${courseId}${qs ? `?${qs}` : ""}`;
  };
  const go = (next: { profile?: string | null; month?: string }) => start(() => router.replace(href(locale, next), { scroll: false }));

  return (
    <div className="pp-toolbar">
      <div className="mx-auto flex w-full max-w-[210mm] flex-wrap items-center gap-2">
        <Link href={`/${locale}/admin/courses/${courseId}`} className="inline-flex h-11 items-center gap-1.5 rounded-sm px-2 text-[14px] text-ink-muted hover:text-ink">
          <ArrowLeft className={cn("size-4", locale === "ar" && "rotate-180")} />
          <span>{p.back}</span>
        </Link>
        <span className="flex-1" />
        <Select
          aria-label={p.trainee}
          className="w-56"
          buttonClassName="h-11"
          defaultValue={profileId ?? ""}
          placeholder={p.noTrainee}
          onChange={(v) => go({ profile: v || null })}
          options={[{ value: "", label: p.noTrainee }, ...trainees.map((x) => ({ value: x.id, label: x.label }))]}
        />
        <Select
          aria-label={p.month}
          className="w-40"
          buttonClassName="h-11"
          defaultValue={month}
          placeholder={`${p.month} · ${p.auto}`}
          onChange={(v) => go({ month: v })}
          options={[{ value: "", label: `${p.month} · ${p.auto}` }, ...p.months.map((m, i) => ({ value: String(i + 1), label: m }))]}
        />
        <Link href={href(locale === "ar" ? "en" : "ar", {})} className="inline-flex h-11 items-center gap-1.5 rounded-sm border border-line-strong px-3 text-[14px] hover:border-ink">
          <Languages className="size-4" />
          <span>{locale === "ar" ? "English" : "عربي"}</span>
        </Link>
        <button
          type="button"
          onClick={() => window.print()}
          className="inline-flex h-11 items-center gap-2 rounded-sm bg-volt px-5 text-[15px] font-semibold text-[#1a1b1d] transition-colors duration-150 hover:bg-volt-hover"
        >
          {pending ? <Loader2 className="size-4 animate-spin" /> : <Printer className="size-4" />}
          <span>{p.printBtn}</span>
        </button>
      </div>
      <p className="mx-auto mt-2 w-full max-w-[210mm] text-[13px] text-ink-muted">{p.hint}</p>
    </div>
  );
}

/**
 * Guarantees one page per day: if a day's tables still overflow their page (long names that wrap,
 * fonts that load late), shrink that page's rows and text until they fit.
 */
export function FitPages() {
  useEffect(() => {
    const fit = () => {
      document.querySelectorAll<HTMLElement>(".pp-day").forEach((sheet) => {
        const body = sheet.querySelector<HTMLElement>(".pp-day-body");
        if (!body) return;
        sheet.style.setProperty("--fit", "1");
        for (let i = 0; i < 12 && body.scrollHeight > body.clientHeight + 1; i++) {
          const k = Number(sheet.style.getPropertyValue("--fit")) || 1;
          sheet.style.setProperty("--fit", String(Math.max(0.35, k * Math.min(0.97, body.clientHeight / body.scrollHeight))));
        }
      });
    };
    fit();
    document.fonts?.ready.then(fit);
    window.addEventListener("beforeprint", fit);
    window.addEventListener("resize", fit);
    return () => {
      window.removeEventListener("beforeprint", fit);
      window.removeEventListener("resize", fit);
    };
  });
  return null;
}
