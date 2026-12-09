import { ChevronDown, Plus } from "lucide-react";
import { cn } from "@/lib/cn";

/** Collapsible "add / edit" panel built on <details> (works without JS). */
export function AddPanel({
  label,
  children,
  open,
  className,
  icon = true,
}: {
  label: string;
  children: React.ReactNode;
  open?: boolean;
  className?: string;
  icon?: boolean;
}) {
  return (
    <details open={open} className={cn("group card overflow-hidden", className)}>
      <summary className="flex min-h-12 cursor-pointer list-none items-center gap-3 px-5 py-3 font-semibold transition-colors duration-200 select-none hover:bg-volt-soft/60 [&::-webkit-details-marker]:hidden">
        {icon && <Plus className="size-5 text-ink-muted transition-[rotate,color] duration-300 ease-[var(--ease-out-soft)] group-open:rotate-45 group-open:text-accent" />}
        <span className="flex-1">{label}</span>
        <ChevronDown className="size-5 text-ink-muted transition-[rotate] duration-300 ease-[var(--ease-out-soft)] group-open:rotate-180" />
      </summary>
      <div className="border-t border-line p-5">{children}</div>
    </details>
  );
}

/** Label + control. */
export function F({
  label,
  hint,
  children,
  className,
}: {
  label: string;
  hint?: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <label className={cn("block", className)}>
      <span className="label">{label}</span>
      {children}
      {hint && <span className="mt-1.5 block text-[13px] text-ink-muted">{hint}</span>}
    </label>
  );
}

/** Small mono key/value used in lists. */
export function Meta({ children, className }: { children: React.ReactNode; className?: string }) {
  return <span className={cn("font-mono text-[12px] text-ink-muted", className)}>{children}</span>;
}
