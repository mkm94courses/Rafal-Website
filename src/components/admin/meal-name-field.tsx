"use client";
import { useEffect, useRef, useState } from "react";
import { MEAL_TYPES } from "@/lib/meal-types";
import { cn } from "@/lib/cn";

/** Free-text meal name with one-tap suggestions (the four common meals). Picking one also sends its type for the icon. */
export function MealNameField({
  label,
  placeholder,
  quickLabel,
  names,
  defaultValue = "",
}: {
  label: string;
  placeholder: string;
  quickLabel: string;
  names: Record<string, string>;
  defaultValue?: string;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [value, setValue] = useState(defaultValue);
  // A form reset (Cancel) brings the controlled name back too
  useEffect(() => {
    const form = input.current?.form;
    const onReset = () => setValue(defaultValue);
    form?.addEventListener("reset", onReset);
    return () => form?.removeEventListener("reset", onReset);
  }, [defaultValue]);
  const picked = MEAL_TYPES.find((m) => names[m.key] === value.trim());

  return (
    <div className="grid gap-2">
      <label className="grid gap-1.5">
        <span className="label mb-0">{label}</span>
        <input ref={input} name="name" required maxLength={60} value={value} onChange={(e) => setValue(e.target.value)} placeholder={placeholder} className="input" />
      </label>
      <input type="hidden" name="type" value={picked?.key ?? ""} />
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-[12px] text-ink-muted">{quickLabel}</span>
        {MEAL_TYPES.map((m) => (
          <button
            key={m.key}
            type="button"
            onClick={() => {
              setValue(names[m.key]);
              input.current?.focus();
            }}
            data-on={picked?.key === m.key || undefined}
            className={cn("meal-chip")}
            style={{ "--cat": m.color } as React.CSSProperties}
          >
            <m.icon className="size-3.5" />
            {names[m.key]}
          </button>
        ))}
      </div>
    </div>
  );
}
