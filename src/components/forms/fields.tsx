"use client";
import { useEffect, useId, useMemo, useRef } from "react";
import { CircleAlert, Check, FileText, ImagePlus, Upload, X } from "lucide-react";
import { cn } from "@/lib/cn";

export function Field({
  label,
  hint,
  error,
  required,
  children,
  className,
}: {
  label: string;
  hint?: string;
  error?: boolean | string;
  required?: boolean;
  children: React.ReactNode;
  className?: string;
}) {
  // error may carry the message to show: what is wrong and what is needed, in plain words
  return (
    <div className={cn("animate-fade", className)} data-error={error ? "" : undefined}>
      <span className={cn("label", error && "text-danger")}>
        {label}
        {required && <span className="ms-1 text-ink-muted">*</span>}
      </span>
      {children}
      {typeof error === "string" && error ? (
        <p role="alert" className="mt-2 flex items-start gap-1.5 text-[14px] leading-snug text-danger animate-fade">
          <CircleAlert className="mt-px size-4 shrink-0" />
          {error}
        </p>
      ) : (
        hint && <p className="mt-1.5 text-xs text-ink-muted">{hint}</p>
      )}
    </div>
  );
}

export function TextInput({
  error,
  className,
  ...props
}: React.InputHTMLAttributes<HTMLInputElement> & { error?: boolean }) {
  return <input className={cn("input", error && "border-danger", className)} {...props} />;
}

export function TextArea({ error, className, ...props }: React.TextareaHTMLAttributes<HTMLTextAreaElement> & { error?: boolean }) {
  return <textarea className={cn("input", error && "border-danger", className)} rows={3} {...props} />;
}

export function UnitInput({
  unit,
  error,
  ...props
}: React.InputHTMLAttributes<HTMLInputElement> & { unit: string; error?: boolean }) {
  return (
    <div className="relative">
      <input inputMode="decimal" className={cn("input pe-14 tabular-nums", error && "border-danger")} {...props} />
      <span className="pointer-events-none absolute inset-y-0 end-4 grid place-items-center text-sm text-ink-muted">{unit}</span>
    </div>
  );
}

/** Single choice as tappable options (radio semantics). */
export function Choice<T extends string>({
  options,
  value,
  onChange,
  columns = 2,
  error,
}: {
  options: { value: T; label: string }[];
  value: T | undefined;
  onChange: (v: T) => void;
  columns?: 1 | 2 | 3 | 4 | 5;
  error?: boolean;
}) {
  const name = useId();
  const cols = { 1: "grid-cols-1", 2: "grid-cols-2", 3: "grid-cols-3", 4: "grid-cols-2 sm:grid-cols-4", 5: "grid-cols-3 sm:grid-cols-5" }[columns];
  return (
    <div role="radiogroup" className={cn("grid gap-2", cols)}>
      {options.map((o) => {
        const active = value === o.value;
        return (
          <label
            key={o.value}
            className={cn(
              "flex min-h-12 cursor-pointer items-center gap-3 rounded-sm border px-4 py-3 text-[15px] transition-colors duration-150",
              active ? "border-ink bg-surface-raised text-ink" : "border-line-strong text-ink-muted hover:border-ink hover:text-ink",
              error && !value && "border-danger",
            )}
          >
            <input type="radio" name={name} className="sr-only" checked={active} onChange={() => onChange(o.value)} />
            <span className={cn("grid size-5 shrink-0 place-items-center rounded-full border-[1.6px]", active ? "border-ink" : "border-line-strong")}>
              {active && <span className="size-2.5 rounded-full bg-ink" />}
            </span>
            <span className="leading-snug">{o.label}</span>
          </label>
        );
      })}
    </div>
  );
}

/** One or more choices, same look as Choice but with check boxes. */
export function MultiChoice<T extends string>({
  options,
  value,
  onChange,
  columns = 2,
  error,
}: {
  options: { value: T; label: string }[];
  value: T[];
  onChange: (v: T[]) => void;
  columns?: 1 | 2 | 3 | 4;
  error?: boolean;
}) {
  const cols = { 1: "grid-cols-1", 2: "grid-cols-2", 3: "grid-cols-3", 4: "grid-cols-2 sm:grid-cols-4" }[columns];
  return (
    <div role="group" className={cn("grid gap-2", cols)}>
      {options.map((o) => {
        const active = value.includes(o.value);
        return (
          <label
            key={o.value}
            className={cn(
              "flex min-h-12 cursor-pointer items-center gap-3 rounded-sm border px-4 py-3 text-[15px] transition-colors duration-150",
              active ? "border-ink bg-surface-raised text-ink" : "border-line-strong text-ink-muted hover:border-ink hover:text-ink",
              error && !value.length && "border-danger",
            )}
          >
            <input
              type="checkbox"
              className="sr-only"
              checked={active}
              onChange={() => onChange(active ? value.filter((v) => v !== o.value) : [...value, o.value])}
            />
            <span className={cn("grid size-5 shrink-0 place-items-center rounded-sm border-[1.6px]", active ? "border-ink bg-ink text-surface" : "border-line-strong")}>
              {active && <Check className="size-3.5" strokeWidth={3} />}
            </span>
            <span className="leading-snug">{o.label}</span>
          </label>
        );
      })}
    </div>
  );
}

/** Multiple choice as chips. */
export function Chips({ options, value, onChange }: { options: string[]; value: string[]; onChange: (v: string[]) => void }) {
  return (
    <div className="flex flex-wrap gap-2">
      {options.map((o) => {
        const active = value.includes(o);
        return (
          <button
            key={o}
            type="button"
            className="chip"
            data-active={active}
            aria-pressed={active}
            onClick={() => onChange(active ? value.filter((v) => v !== o) : [...value, o])}
          >
            {active && <Check className="size-3.5" strokeWidth={3} />}
            {o}
          </button>
        );
      })}
    </div>
  );
}

function usePreviews(files: File[]) {
  const urls = useMemo(() => files.map((f) => (f.type.startsWith("image/") ? URL.createObjectURL(f) : null)), [files]);
  useEffect(() => () => urls.forEach((u) => u && URL.revokeObjectURL(u)), [urls]);
  return urls;
}

/** Image / file picker with thumbnails. */
export function FilePicker({
  files,
  onChange,
  multiple,
  accept = "image/png,image/jpeg,image/webp",
  label,
  error,
  maxBytes,
  onTooBig,
  big,
}: {
  files: File[];
  onChange: (files: File[]) => void;
  multiple?: boolean;
  accept?: string;
  label: string;
  error?: boolean;
  maxBytes: number;
  /** Names of the picked files that are over maxBytes (they are left out). */
  onTooBig?: (names: string[]) => void;
  big?: boolean;
}) {
  const ref = useRef<HTMLInputElement>(null);
  const previews = usePreviews(files);

  function pick(list: FileList | null) {
    if (!list) return;
    const arr = Array.from(list);
    const big = arr.filter((f) => f.size > maxBytes);
    const ok = arr.filter((f) => f.size <= maxBytes);
    onChange(multiple ? [...files, ...ok] : ok.length ? ok.slice(0, 1) : files);
    if (big.length) onTooBig?.(big.map((f) => f.name)); // after onChange, which clears the field's old error

  }

  const single = !multiple && files[0];

  return (
    <div>
      <input ref={ref} type="file" hidden accept={accept} multiple={multiple} onChange={(e) => (pick(e.target.files), (e.target.value = ""))} />
      {single ? (
        <div className="relative overflow-hidden border border-ink bg-surface-sunken">
          {previews[0] ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={previews[0]} alt="" className={cn("w-full object-cover", big ? "h-56" : "h-40")} />
          ) : (
            <div className="flex h-24 items-center gap-3 px-4">
              <FileText className="size-6 text-accent" />
              <span className="truncate text-sm">{files[0].name}</span>
            </div>
          )}
          <span className="absolute start-3 top-3 inline-flex size-8 items-center justify-center rounded-sm bg-surface-inverse text-ink-inverse">
            <Check className="size-4" />
          </span>
          <button
            type="button"
            onClick={() => onChange([])}
            className="absolute end-3 top-3 grid size-11 place-items-center rounded-sm bg-carbon/80 text-chalk"
            aria-label="Remove"
          >
            <X className="size-4" />
          </button>
        </div>
      ) : (
        <>
          {multiple && files.length > 0 && (
            <div className="mb-2 grid grid-cols-3 gap-2 sm:grid-cols-4">
              {files.map((f, i) => (
                <div key={i} className="relative aspect-square overflow-hidden border border-line bg-surface-sunken">
                  {previews[i] ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={previews[i]!} alt="" className="size-full object-cover" />
                  ) : (
                    <div className="grid size-full place-items-center p-2 text-center text-[10px] text-ink-muted">
                      <FileText className="mb-1 size-5 text-accent" />
                      <span className="line-clamp-2">{f.name}</span>
                    </div>
                  )}
                  <button
                    type="button"
                    onClick={() => onChange(files.filter((_, j) => j !== i))}
                    className="absolute end-1 top-1 grid size-8 place-items-center rounded-sm bg-carbon/80 text-chalk"
                    aria-label="Remove"
                  >
                    <X className="size-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}
          <button
            type="button"
            onClick={() => ref.current?.click()}
            className={cn(
              "flex w-full flex-col items-center justify-center gap-2 rounded-sm border border-dashed border-line-strong bg-surface-sunken px-4 text-[15px] text-ink-muted transition-colors duration-150 hover:border-ink hover:text-ink",
              big ? "h-44" : multiple && files.length ? "h-14 flex-row" : "h-28",
              error && "border-danger",
            )}
          >
            <span className={cn("grid place-items-center text-ink", big ? "size-10" : "size-8")}>
              {multiple ? <ImagePlus className="size-5" /> : <Upload className="size-5" />}
            </span>
            {label}
          </button>
        </>
      )}
    </div>
  );
}

export function StepBar({ total, current }: { total: number; current: number }) {
  return (
    <div className="grid gap-1" style={{ gridTemplateColumns: `repeat(${total}, 1fr)` }} aria-hidden>
      {Array.from({ length: total }, (_, i) => (
        <span key={i} className={cn("h-1 transition-colors duration-150", i < current ? "bg-ink" : i === current ? "bg-volt" : "bg-line")} />
      ))}
    </div>
  );
}
