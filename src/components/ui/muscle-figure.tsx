import Image from "next/image";
import { Dumbbell } from "lucide-react";
import { MUSCLE_IMAGE, type MuscleKey } from "@/lib/muscles";
import { cn } from "@/lib/cn";

/**
 * Rendered picture of the body with one muscle glowing in Volt.
 * Always on its own dark plate (the pictures' own charcoal), so it reads the same on the
 * Carbon and Chalk themes. A muscle with no picture shows a quiet dumbbell instead.
 */
export function MuscleFigure({
  muscle,
  sizes,
  label,
  preload,
  className,
}: {
  muscle: MuscleKey;
  /** Width the picture is shown at, for the browser to pick the right size. */
  sizes: string;
  /** Accessible name; leave out when the muscle's name sits right beside the picture. */
  label?: string;
  preload?: boolean;
  className?: string;
}) {
  const src = MUSCLE_IMAGE[muscle];
  return (
    <div className={cn("relative overflow-hidden bg-[#101113]", className)}>
      {src ? (
        <Image src={src} alt={label ?? ""} fill sizes={sizes} preload={preload} className="object-cover" />
      ) : (
        <div className="grid size-full place-items-center" role={label ? "img" : undefined} aria-label={label}>
          <Dumbbell className="size-1/3 text-white/20" strokeWidth={1.25} aria-hidden />
        </div>
      )}
    </div>
  );
}
