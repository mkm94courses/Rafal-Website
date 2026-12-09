"use client";
import { useRouter, useSearchParams } from "next/navigation";
import { useTransition } from "react";
import { Search } from "lucide-react";
import { useI18n } from "@/i18n/client";
import { Select } from "@/components/ui/select";

export function SubscriberFilters() {
  const { t } = useI18n();
  const router = useRouter();
  const params = useSearchParams();
  const [, start] = useTransition();
  const set = (k: string, v: string) => {
    const p = new URLSearchParams(params);
    if (v) p.set(k, v);
    else p.delete(k);
    start(() => router.replace(`?${p}`, { scroll: false }));
  };
  const status = params.get("status") ?? "";
  const filters = [
    ["", t.common.all],
    ["awaiting", t.admin.awaitingPrep],
    ["ACTIVE", t.status.ACTIVE],
    ["expiring", t.status.EXPIRING],
    ["PAUSED", t.status.PAUSED],
    ["EXPIRED", t.status.EXPIRED],
  ] as const;
  return (
    <div className="grid gap-3">
      <div className="flex flex-col gap-3 sm:flex-row">
        <label className="relative flex-1">
          <Search className="pointer-events-none absolute start-4 top-1/2 size-4 -translate-y-1/2 text-line-strong" />
          <input
            defaultValue={params.get("q") ?? ""}
            onChange={(e) => set("q", e.target.value)}
            placeholder={t.admin.searchPh}
            className="input ps-11"
            type="search"
          />
        </label>
        <Select
          aria-label={t.common.sort}
          defaultValue={params.get("sort") ?? "newest"}
          onChange={(v) => set("sort", v)}
          className="sm:w-52"
          options={[
            { value: "newest", label: t.admin.sortNewest },
            { value: "ending", label: t.admin.sortEnding },
            { value: "name", label: t.admin.sortName },
          ]}
        />
      </div>
      <div className="no-scrollbar -mx-5 flex gap-2 overflow-x-auto px-5 lg:mx-0 lg:px-0">
        {filters.map(([v, label]) => (
          <button key={v} type="button" className="chip shrink-0" data-active={status === v} onClick={() => set("status", v)}>
            {label}
          </button>
        ))}
      </div>
    </div>
  );
}
