"use client";
import { useRouter, useSearchParams } from "next/navigation";
import { useState, useTransition } from "react";
import { Search } from "lucide-react";
import { useI18n } from "@/i18n/client";
import { Select } from "@/components/ui/select";

type SearchBy = "name" | "id" | "phone";
const SEARCH_BY: SearchBy[] = ["name", "id", "phone"];

export type PlanOption = { id: string; nameAr: string; nameEn: string; isActive: boolean };

export function SubscriberFilters({ plans }: { plans: PlanOption[] }) {
  const { t, locale } = useI18n();
  const router = useRouter();
  const params = useSearchParams();
  const [, start] = useTransition();
  const [by, setBy] = useState<SearchBy>(SEARCH_BY.find((f) => f === params.get("by")) ?? "name");
  const set = (entries: Record<string, string>) => {
    const p = new URLSearchParams(params);
    for (const [k, v] of Object.entries(entries)) {
      if (v) p.set(k, v);
      else p.delete(k);
    }
    start(() => router.replace(`?${p}`, { scroll: false }));
  };
  const numeric = by !== "name";

  return (
    <div className="flex flex-col gap-3 lg:flex-row">
      <div className="flex flex-1">
        <Select
          aria-label={t.admin.searchBy}
          defaultValue={by}
          onChange={(v) => {
            setBy(v as SearchBy);
            set({ by: v === "name" ? "" : v });
          }}
          className="w-40 shrink-0 sm:w-44"
          buttonClassName="rounded-e-none border-e-0 bg-surface-raised"
          options={SEARCH_BY.map((f) => ({ value: f, label: t.admin.searchByOpts[f] }))}
        />
        <label className="relative min-w-0 flex-1">
          <span className="sr-only">{t.admin.searchByOpts[by]}</span>
          <Search className="pointer-events-none absolute start-4 top-1/2 size-4 -translate-y-1/2 text-line-strong" />
          <input
            defaultValue={params.get("q") ?? ""}
            // carry the field along: the URL may not have caught up with a just-changed selector
            onChange={(e) => set({ q: e.target.value, by: by === "name" ? "" : by })}
            placeholder={t.admin.searchByPh[by]}
            className="input rounded-s-none ps-11"
            type="search"
            inputMode={numeric ? "numeric" : "search"}
            dir={numeric ? "ltr" : undefined}
            autoComplete="off"
          />
        </label>
      </div>
      <div className="grid grid-cols-2 gap-3 lg:flex">
        <Select
          aria-label={t.admin.filterPlan}
          defaultValue={params.get("plan") ?? "all"}
          onChange={(v) => set({ plan: v === "all" ? "" : v })}
          className="min-w-0 lg:w-52"
          options={[
            { value: "all", label: t.admin.allPlans },
            ...plans.map((p) => ({
              value: p.id,
              label: `${locale === "ar" ? p.nameAr : p.nameEn}${p.isActive ? "" : ` · ${t.admin.planRetired}`}`,
            })),
          ]}
        />
        <Select
          aria-label={t.common.sort}
          defaultValue={params.get("sort") ?? "newest"}
          onChange={(v) => set({ sort: v })}
          className="min-w-0 lg:w-52"
          options={[
            { value: "newest", label: t.admin.sortNewest },
            { value: "ending", label: t.admin.sortEnding },
            { value: "name", label: t.admin.sortName },
          ]}
        />
      </div>
    </div>
  );
}
