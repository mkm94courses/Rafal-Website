"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense } from "react";
import { Globe } from "lucide-react";
import { useI18n } from "@/i18n/client";
import { cn } from "@/lib/cn";

type Props = { className?: string; compact?: boolean };

/** The static shell links to the other locale's home; once the pathname is known it links to the same page. */
export function LangSwitch(props: Props) {
  return (
    <Suspense fallback={<LangSwitchView {...props} pathname={null} />}>
      <LangSwitchLive {...props} />
    </Suspense>
  );
}

function LangSwitchLive(props: Props) {
  return <LangSwitchView {...props} pathname={usePathname()} />;
}

function LangSwitchView({ className, compact, pathname }: Props & { pathname: string | null }) {
  const { locale, t } = useI18n();
  const other = locale === "ar" ? "en" : "ar";
  const href = pathname ? pathname.replace(/^\/(ar|en)(?=\/|$)/, `/${other}`) : `/${other}`;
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
