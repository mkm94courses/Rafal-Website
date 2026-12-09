import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { LangSwitch } from "@/components/ui/lang-switch";
import { cn } from "@/lib/cn";

/** App-style top bar: back · title · language. */
export function TopBar({ backHref, title, locale, className }: { backHref: string; title?: string; locale: string; className?: string }) {
  return (
    <header className={cn("pt-safe sticky top-0 z-40 border-b border-line bg-surface", className)}>
      <div className="container-site flex h-16 items-center justify-between gap-3">
        <Link href={backHref} className="grid size-11 place-items-center rounded-sm text-ink hover:text-accent" aria-label="Back">
          <ArrowLeft className={cn("size-6", locale === "ar" && "rotate-180")} />
        </Link>
        {title && <p className="truncate text-[17px] font-bold">{title}</p>}
        <LangSwitch compact />
      </div>
    </header>
  );
}
