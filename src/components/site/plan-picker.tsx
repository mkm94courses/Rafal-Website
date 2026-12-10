"use client";
import Link from "next/link";
import { useState } from "react";
import { ArrowRight, Check } from "lucide-react";
import { fmt, formatNumber, type Locale } from "@/i18n/config";
import { buttonClass } from "@/components/ui/button";

export type PickerPlan = {
  id: string;
  slug: string;
  kind: string;
  name: string;
  desc: string | null;
  features: string[];
  price: number;
  oldPrice: number | null;
  durationDays: number;
  photo: string;
};

type Labels = { choose: string; mostChosen: string; selected: string; perMonth: string; perDays: string };

/**
 * Plans as equals: every card looks the same until it is pointed at or chosen.
 * The active card (hovered, focused, or picked with a tap/click) lifts above its neighbours,
 * takes a faint photo and a Volt tint; the others step back. A pick stays after the pointer leaves.
 */
export function PlanPicker({ plans, popularId, locale, labels }: { plans: PickerPlan[]; popularId: string | null; locale: Locale; labels: Labels }) {
  const [picked, setPicked] = useState<string | null>(null);
  const [hovered, setHovered] = useState<string | null>(null);
  const active = hovered ?? picked;

  return (
    <div className="plans grid items-stretch gap-4 md:grid-cols-3" data-has-active={active ? "" : undefined} onPointerLeave={() => setHovered(null)}>
      {plans.map((p, i) => {
        const on = active === p.id;
        return (
          <article
            key={p.id}
            data-reveal suppressHydrationWarning
            data-on={on ? "" : undefined}
            style={{ "--d": `${i * 100}ms` } as React.CSSProperties}
            onPointerEnter={(e) => e.pointerType === "mouse" && setHovered(p.id)}
            onFocus={() => setHovered(p.id)}
            onBlur={() => setHovered(null)}
            onClick={() => setPicked(p.id)}
            className="plan relative flex cursor-pointer flex-col overflow-hidden rounded-md border border-line bg-surface-raised p-7 md:p-8"
          >
            {/* Photo + Volt tint, only on the active card */}
            <span className="plan-photo" style={{ backgroundImage: `url("${p.photo}?w=900&q=60&auto=format&fit=crop")` }} aria-hidden />
            <span className="plan-tint" aria-hidden />

            <div className="relative flex min-h-7 items-center justify-between gap-2">
              <span className="mono-label text-ink-muted">{p.kind}</span>
              {picked === p.id ? (
                <span className="mono-label flex items-center gap-1 rounded-sm bg-volt px-2 py-1 text-on-volt">
                  <Check className="size-3.5" />
                  {labels.selected}
                </span>
              ) : popularId === p.id ? (
                <span className="mono-label rounded-sm border border-line-strong px-2 py-1 text-ink">{labels.mostChosen}</span>
              ) : null}
            </div>

            <h3 className="relative mt-6 text-[28px] md:text-[32px]">{p.name}</h3>
            {p.desc && <p className="relative mt-2 text-[15px] text-ink-muted">{p.desc}</p>}

            <div className="relative mt-8" dir="ltr">
              {p.oldPrice ? <s className="block font-mono text-[13px] text-ink-muted">{formatNumber(p.oldPrice, "en")} IQD</s> : null}
              <p className="flex flex-wrap items-baseline gap-x-2">
                <span className="metric text-[44px] leading-none md:text-[48px]">{formatNumber(p.price, "en")}</span>
                <span className="font-mono text-[13px] text-ink-muted">IQD</span>
                <span className="font-mono text-[13px] text-ink-muted" dir={locale === "ar" ? "rtl" : "ltr"}>
                  {p.durationDays === 30 ? labels.perMonth : fmt(labels.perDays, { n: p.durationDays })}
                </span>
              </p>
            </div>

            <ul className="relative mt-8 flex-1 divide-y divide-line border-t border-line text-[15px]">
              {p.features.map((f) => (
                <li key={f} className="flex items-start gap-3 py-3.5">
                  <span className="plan-check mt-1 grid size-4 shrink-0 place-items-center rounded-full" aria-hidden>
                    <Check className="size-2.5" strokeWidth={3} />
                  </span>
                  {f}
                </li>
              ))}
            </ul>

            <Link
              href={`/${locale}/subscribe?plan=${p.slug}`}
              onClick={(e) => e.stopPropagation()}
              className={buttonClass(on ? "primary" : "secondary", "lg", "relative mt-8 w-full")}
            >
              {labels.choose}
              <ArrowRight className="rtl-flip size-5 transition-[translate] duration-300 group-hover/btn:translate-x-1 rtl:group-hover/btn:-translate-x-1" />
            </Link>
          </article>
        );
      })}
    </div>
  );
}
