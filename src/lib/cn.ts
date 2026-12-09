import { clsx, type ClassValue } from "clsx";
import { extendTailwindMerge } from "tailwind-merge";

// Teach tailwind-merge the brand's custom tokens so overrides resolve correctly.
const twMerge = extendTailwindMerge({
  extend: {
    theme: {
      color: [
        "surface", "surface-raised", "surface-sunken", "surface-inverse",
        "ink", "ink-muted", "ink-inverse", "ink-inverse-muted",
        "line", "line-strong", "volt", "volt-hover", "volt-soft", "on-volt", "accent",
        "success", "success-soft", "danger", "danger-soft", "carbon", "iron", "steel", "chalk",
      ],
      radius: ["sm", "md"],
    },
  },
});

export const cn = (...v: ClassValue[]) => twMerge(clsx(v));
