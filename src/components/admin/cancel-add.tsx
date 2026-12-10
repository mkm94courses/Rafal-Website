"use client";
import { X } from "lucide-react";
import { buttonClass } from "@/components/ui/button";

/** Cancels an "add" form: clears what was typed and folds its panel (<details>) shut. */
export function CancelAdd({ label }: { label: string }) {
  return (
    <button
      type="button"
      className={buttonClass("secondary", "md")}
      onClick={(e) => {
        const form = e.currentTarget.form;
        form?.reset();
        form?.closest("details")?.removeAttribute("open");
      }}
    >
      <X className="size-4" />
      {label}
    </button>
  );
}
