import { cn } from "@/lib/cn";

/** Labelled image placeholder (brand: until real photos exist). Square corners. */
export function PhotoPlaceholder({ label, className }: { label: string; className?: string }) {
  return (
    <div
      className={cn("relative grid place-items-center overflow-hidden border border-line bg-surface-sunken p-6 text-center", className)}
      style={{
        backgroundImage:
          "repeating-linear-gradient(135deg, transparent 0 14px, color-mix(in srgb, var(--line) 55%, transparent) 14px 15px)",
      }}
    >
      <span className="max-w-xs bg-surface-sunken px-2 py-1 font-mono text-[12px] text-ink-muted">{label}</span>
    </div>
  );
}
