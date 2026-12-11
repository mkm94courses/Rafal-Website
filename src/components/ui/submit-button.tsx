"use client";
import { useFormStatus } from "react-dom";
import { Loader2 } from "lucide-react";
import { buttonClass } from "@/components/ui/button";

type Props = {
  children: React.ReactNode;
  variant?: "primary" | "secondary" | "outline" | "ghost" | "danger";
  size?: "sm" | "md" | "lg" | "icon";
  className?: string;
  name?: string;
  value?: string;
  title?: string;
};

/** Submit button that shows a spinner while its form's server action runs. */
export function SubmitButton({ children, variant = "primary", size = "md", className, ...rest }: Props) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" disabled={pending} className={buttonClass(variant, size, className)} {...rest}>
      {/* children sit in a layout-neutral span: extensions that rewrite bare text nodes
          (translation, password managers) would otherwise break React swapping in the spinner */}
      {pending ? <Loader2 className="size-4 animate-spin" /> : <span className="contents">{children}</span>}
    </button>
  );
}
