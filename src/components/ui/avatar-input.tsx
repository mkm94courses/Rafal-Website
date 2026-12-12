"use client";
import { useRef, useState } from "react";
import { Camera, Loader2, Trash2 } from "lucide-react";
import { useI18n } from "@/i18n/client";
import { AvatarCropper } from "@/components/ui/avatar-cropper";
import { cn } from "@/lib/cn";

/** Largest photo accepted before cropping (the cropped result is far smaller). */
const MAX_SOURCE_BYTES = 15 * 1024 * 1024;

/**
 * Round profile photo with "choose / change" and "remove". Picking a file opens the circular 1:1
 * cropper; only the cropped JPEG is handed to `onChange`. Shows the first letter of the name when
 * there is no photo.
 */
export function AvatarInput({
  src,
  name,
  onChange,
  onRemove,
  busy,
  size = "lg",
  tone = "default",
  className,
  children,
}: {
  src?: string | null;
  name: string;
  onChange: (cropped: File) => void;
  onRemove?: () => void;
  busy?: boolean;
  size?: "md" | "lg";
  /** "onPhoto": light text for use over a dark photo or tinted card */
  tone?: "default" | "onPhoto";
  className?: string;
  /** shown beside the photo, above the change / remove links (e.g. the name) */
  children?: React.ReactNode;
}) {
  const { t } = useI18n();
  const a = t.avatar;
  const input = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [error, setError] = useState<string | null>(null);

  const pick = (f?: File) => {
    if (!f) return;
    setError(null);
    if (f.size > MAX_SOURCE_BYTES) return setError(a.tooBig);
    setFile(f);
  };

  return (
    <div className={cn("flex items-center gap-4", className)}>
      <button
        type="button"
        onClick={() => input.current?.click()}
        disabled={busy}
        aria-label={src ? a.change : a.pick}
        className={cn(
          "press group relative grid shrink-0 place-items-center overflow-hidden rounded-full border-2 border-dashed border-line-strong bg-surface-sunken font-bold text-ink-muted transition-colors hover:border-volt",
          src && "border-solid border-volt",
          size === "lg" ? "size-24 text-[34px]" : "size-16 text-[24px]",
        )}
      >
        {src ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={src} alt="" className="size-full object-cover" />
        ) : (
          <span>{name.trim().charAt(0) || <Camera className="size-7" />}</span>
        )}
        <span className="absolute inset-0 grid place-items-center bg-black/55 text-white opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100">
          <Camera className="size-6" />
        </span>
        {busy && (
          <span className="absolute inset-0 grid place-items-center bg-black/55 text-white">
            <Loader2 className="size-6 animate-spin" />
          </span>
        )}
      </button>

      <div className="min-w-0 flex-1">
        {children}
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
          <button
            type="button"
            onClick={() => input.current?.click()}
            disabled={busy}
            className={cn("inline-flex min-h-10 items-center gap-2 text-[15px] font-semibold hover:text-accent disabled:opacity-50", tone === "onPhoto" ? "text-chalk" : "text-ink")}
          >
            <Camera className="size-4" />
            <span>{src ? a.change : a.pick}</span>
          </button>
          {src && onRemove && (
            <button
              type="button"
              onClick={onRemove}
              disabled={busy}
              className="inline-flex min-h-10 items-center gap-2 text-[14px] text-ink-muted transition-colors hover:text-danger disabled:opacity-50"
            >
              <Trash2 className="size-4" />
              <span>{a.remove}</span>
            </button>
          )}
        </div>
        {error && (
          <p role="alert" className="text-[13px] text-danger">
            {error}
          </p>
        )}
      </div>

      <input
        ref={input}
        type="file"
        accept="image/jpeg,image/png,image/webp,image/heic,image/heif"
        className="hidden"
        onChange={(e) => {
          pick(e.target.files?.[0]);
          e.target.value = "";
        }}
      />
      {file && (
        <AvatarCropper
          file={file}
          onCancel={() => setFile(null)}
          onDone={(cropped) => {
            setFile(null);
            onChange(cropped);
          }}
        />
      )}
    </div>
  );
}
