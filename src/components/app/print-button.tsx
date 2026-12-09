"use client";
import { Download } from "lucide-react";
import { buttonClass } from "@/components/ui/button";

export function PrintButton({ label }: { label: string }) {
  return (
    <button type="button" onClick={() => window.print()} className={buttonClass("outline", "sm", "print:hidden")}>
      <Download className="size-4" />
      {label}
    </button>
  );
}
