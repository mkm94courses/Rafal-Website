"use client";
import Image, { type ImageLoaderProps } from "next/image";
import { cn } from "@/lib/cn";

/** Unsplash serves resized images itself (imgix), so no server-side optimisation is needed. */
function unsplashLoader({ src, width, quality }: ImageLoaderProps) {
  const url = new URL(src);
  url.searchParams.set("w", String(width));
  url.searchParams.set("q", String(quality ?? 75));
  url.searchParams.set("auto", "format");
  url.searchParams.set("fit", "crop");
  return url.toString();
}

/**
 * Brand photo frame: square corners, hairline, dark ground while loading.
 * `zoom` adds a slow scale on hover (desktop) for interactive surfaces.
 */
export function Photo({
  src,
  alt,
  sizes,
  preload,
  className,
  imgClassName,
  zoom,
  intro,
}: {
  src: string;
  alt: string;
  sizes: string;
  /** Above-the-fold photo: preload in <head> with high fetch priority. */
  preload?: boolean;
  className?: string;
  imgClassName?: string;
  zoom?: boolean;
  /** Slow settle-in on first paint (hero). */
  intro?: boolean;
}) {
  const unsplash = src.startsWith("https://images.unsplash.com/");
  // Tiny (~1 KB) blurred preview painted instantly while the full image arrives
  const preview = unsplash ? `url("${src}?w=24&q=30&auto=format&blur=40")` : undefined;
  return (
    <div
      className={cn("group/photo relative overflow-hidden border border-line bg-surface-sunken bg-cover bg-center", className)}
      style={preview ? { backgroundImage: preview } : undefined}
    >
      <Image
        src={src}
        alt={alt}
        fill
        sizes={sizes}
        preload={preload}
        loading={preload ? undefined : "eager"}
        fetchPriority={preload ? "high" : "auto"}
        loader={unsplash ? unsplashLoader : undefined}
        unoptimized={!unsplash}
        className={cn(
          "object-cover",
          zoom && "transition-transform duration-700 ease-out group-hover/photo:scale-[1.04]",
          intro && "animate-photo-in",
          imgClassName,
        )}
      />
    </div>
  );
}
