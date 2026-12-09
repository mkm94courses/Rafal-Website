"use client";
import { useFormStatus } from "react-dom";
import { Loader2, Trash2 } from "lucide-react";
import { buttonClass } from "@/components/ui/button";
import { cn } from "@/lib/cn";

/** Submit that asks before running a destructive action (delete). */
export function ConfirmSubmit({
  message,
  label,
  iconOnly,
  className,
}: {
  message: string;
  label: string;
  iconOnly?: boolean;
  className?: string;
}) {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      aria-label={label}
      title={label}
      onClick={(e) => {
        if (!window.confirm(message)) e.preventDefault();
      }}
      className={cn(iconOnly ? "grid size-11 place-items-center rounded-sm text-ink-muted transition-colors duration-150 hover:text-danger" : buttonClass("danger", "sm"), className)}
    >
      {pending ? <Loader2 className="size-4 animate-spin" /> : <Trash2 className="size-4" />}
      {!iconOnly && label}
    </button>
  );
}
