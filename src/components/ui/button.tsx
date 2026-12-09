import Link from "next/link";
import { cn } from "@/lib/cn";

/**
 * Brand Button — radius-sm, Archivo 700 16px, ≥44px touch target.
 * primary: Volt fill (one per screen) · secondary: outlined · ghost: text + icon · inverse: ink fill.
 */
type Variant = "primary" | "secondary" | "outline" | "ghost" | "danger" | "inverse";
type Size = "sm" | "md" | "lg" | "icon";

const variants: Record<Variant, string> = {
  primary: "bg-volt text-on-volt hover:bg-volt-hover",
  secondary: "border border-line-strong text-ink hover:border-ink",
  outline: "border border-line-strong text-ink hover:border-ink",
  ghost: "text-ink hover:text-accent",
  danger: "border border-danger/60 text-danger hover:bg-danger-soft",
  inverse: "bg-surface-inverse text-ink-inverse hover:opacity-90",
};
const sizes: Record<Size, string> = {
  sm: "min-h-11 px-4 text-[15px]",
  md: "min-h-12 px-6 text-[16px]",
  lg: "min-h-14 px-7 text-[17px]",
  icon: "size-11 p-0",
};

export function buttonClass(variant: Variant = "primary", size: Size = "md", extra?: string) {
  return cn(
    "inline-flex select-none items-center justify-center gap-2 whitespace-nowrap rounded-sm font-bold leading-none transition-colors duration-150 disabled:pointer-events-none disabled:opacity-45",
    variants[variant],
    sizes[size],
    extra,
  );
}

type Common = { variant?: Variant; size?: Size; className?: string; children: React.ReactNode };

export function Button({ variant, size, className, ...props }: Common & React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return <button className={buttonClass(variant, size, className)} {...props} />;
}

export function ButtonLink({ variant, size, className, ...props }: Common & React.ComponentProps<typeof Link>) {
  return <Link className={buttonClass(variant, size, className)} {...props} />;
}
