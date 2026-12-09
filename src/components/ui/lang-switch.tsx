"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Globe } from "lucide-react";
import { useI18n } from "@/i18n/client";
import { cn } from "@/lib/cn";

export function LangSwitch({ className, compact }: { className?: string; compact?: boolean }) {
  const { locale, t } = useI18n();
  const pathname = usePathname();
  const other = locale === "ar" ? "en" : "ar";
  const href = pathname.replace(/^\/(ar|en)(?=\/|$)/, `/${other}`);
  return (
    <Link
      href={href}
      prefetch={false}
      lang={other}
      className={cn(
        "inline-flex min-h-11 min-w-11 items-center justify-center gap-2 rounded-sm px-3 text-[15px] text-ink-muted transition-colors duration-150 hover:text-ink",
        className,
      )}
      aria-label={t.common.language}
    >
      <Globe className="size-5" />
      {!compact && <span>{t.common.language}</span>}
    </Link>
  );
}
