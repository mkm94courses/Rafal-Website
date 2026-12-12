"use client";
import { useRef, useState } from "react";
import { Camera, Eye, Loader2, Trash2, X } from "lucide-react";
import { useI18n } from "@/i18n/client";
import { AvatarCropper } from "@/components/ui/avatar-cropper";
import { Floating } from "@/components/ui/floating";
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
  menu,
  className,
  children,
}: {
  src?: string | null;
  name: string;
  onChange: (cropped: File) => void;
  onRemove?: () => void;
  busy?: boolean;
  size?: "md" | "lg" | "xl";
  /** "onPhoto": light text for use over a dark photo or tinted card */
  tone?: "default" | "onPhoto";
  /** Pressing the photo opens a menu (view / change / remove) instead of the file picker, and the inline links go away. */
  menu?: boolean;
  className?: string;
  /** shown beside the photo, above the change / remove links (e.g. the name) */
  children?: React.ReactNode;
}) {
  const { t } = useI18n();
  const a = t.avatar;
  const input = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [error, setError] = useState<string | null>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const viewer = useRef<HTMLDialogElement>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [closingView, setClosingView] = useState(false);
  const useMenu = menu && !!src;

  const openPicker = () => input.current?.click();
  const openViewer = () => {
    setMenuOpen(false);
    setClosingView(false);
    viewer.current?.showModal();
  };
  const closeViewer = () => {
    setClosingView(true);
    setTimeout(() => {
      viewer.current?.close();
      setClosingView(false);
    }, 140);
  };

  const pick = (f?: File) => {
    if (!f) return;
    setError(null);
    if (f.size > MAX_SOURCE_BYTES) return setError(a.tooBig);
    setFile(f);
  };

  return (
    <div
      className={cn(
        "flex items-center gap-4",
        size === "xl" && "gap-5 sm:gap-7",
        className,
      )}
    >
      <span className="relative shrink-0">
        <button
          ref={trigger}
          type="button"
          onClick={() => (useMenu ? setMenuOpen((v) => !v) : openPicker())}
          disabled={busy}
          aria-label={useMenu ? a.label : src ? a.change : a.pick}
          aria-haspopup={useMenu ? "menu" : undefined}
          aria-expanded={useMenu ? menuOpen : undefined}
          className={cn(
            "press group relative grid shrink-0 place-items-center overflow-hidden rounded-full border-2 border-dashed border-line-strong bg-surface-sunken font-bold text-ink-muted transition-colors hover:border-volt",
            src && "border-solid border-volt",
            size === "xl"
              ? "size-24 text-[34px] sm:size-32 sm:text-[44px] lg:size-36"
              : size === "lg"
                ? "size-24 text-[34px]"
                : "size-16 text-[24px]",
          )}
        >
          {src ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={src} alt="" className="size-full object-cover" />
          ) : (
            <span>
              {name.trim().charAt(0) || <Camera className="size-7" />}
            </span>
          )}
          {!useMenu && (
            <span className="absolute inset-0 grid place-items-center bg-black/55 text-white opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100">
              <Camera className="size-6" />
            </span>
          )}
          {useMenu && (
            <span className="absolute inset-0 bg-black/0 transition-colors group-hover:bg-black/20" />
          )}
          {busy && (
            <span className="absolute inset-0 grid place-items-center bg-black/55 text-white">
              <Loader2 className="size-6 animate-spin" />
            </span>
          )}
        </button>
        {menu && (
          <span
            aria-hidden
            className={cn(
              "pointer-events-none absolute grid place-items-center rounded-full border-2 border-surface-raised bg-volt text-on-volt",
              size === "xl"
                ? "end-1 bottom-1 size-8 sm:end-2 sm:bottom-2 sm:size-9"
                : "end-0 bottom-0 size-7",
            )}
          >
            <Camera className="size-4" />
          </span>
        )}
      </span>

      {useMenu && (
        <Floating
          anchor={trigger}
          open={menuOpen}
          onClose={() => setMenuOpen(false)}
          minWidth={220}
          label={a.label}
        >
          <div role="menu" className="grid p-1.5">
            <MenuItem icon={Eye} label={a.view} onClick={openViewer} />
            <MenuItem
              icon={Camera}
              label={a.change}
              onClick={() => {
                setMenuOpen(false);
                openPicker();
              }}
            />
            {onRemove && (
              <MenuItem
                icon={Trash2}
                label={a.remove}
                danger
                onClick={() => {
                  setMenuOpen(false);
                  onRemove();
                }}
              />
            )}
          </div>
        </Floating>
      )}

      {useMenu && (
        <dialog
          ref={viewer}
          onCancel={(e) => {
            e.preventDefault();
            closeViewer();
          }}
          onClick={(e) => e.target === viewer.current && closeViewer()}
          aria-label={a.view}
          className={cn(
            "confirm m-auto overflow-visible border-0 bg-transparent p-0",
            closingView ? "animate-pop-out" : "animate-dialog-in",
          )}
        >
          <div className="relative">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={src!}
              alt={name}
              className="block size-[min(86vw,78dvh,560px)] rounded-md object-cover shadow-lift"
            />
            <button
              type="button"
              onClick={closeViewer}
              aria-label={t.common.close}
              className="absolute end-3 top-3 grid size-10 place-items-center rounded-full bg-black/60 text-white transition-colors hover:bg-black/80"
            >
              <X className="size-5" />
            </button>
          </div>
        </dialog>
      )}

      <div className="min-w-0 flex-1">
        {children}
        {!menu && (
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
            <button
              type="button"
              onClick={() => input.current?.click()}
              disabled={busy}
              className={cn(
                "inline-flex min-h-10 items-center gap-2 hover:text-accent disabled:opacity-50",
                size === "xl"
                  ? "text-[14px] font-medium"
                  : "text-[15px] font-semibold",
                tone === "onPhoto"
                  ? "text-chalk"
                  : size === "xl"
                    ? "text-ink-muted"
                    : "text-ink",
              )}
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
        )}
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

function MenuItem({
  icon: Icon,
  label,
  onClick,
  danger,
}: {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  onClick: () => void;
  danger?: boolean;
}) {
  return (
    <button
      type="button"
      role="menuitem"
      onClick={onClick}
      className={cn(
        "flex min-h-12 w-full items-center gap-3 rounded-sm px-3 text-start text-[15px] font-medium transition-colors",
        danger
          ? "text-danger hover:bg-danger-soft"
          : "text-ink hover:bg-volt-soft",
      )}
    >
      <Icon className={cn("size-5 shrink-0", !danger && "text-ink-muted")} />
      {label}
    </button>
  );
}
