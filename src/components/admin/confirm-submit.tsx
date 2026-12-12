"use client";
import { useRef, useState } from "react";
import { useFormStatus } from "react-dom";
import { Loader2, Trash2 } from "lucide-react";
import { useI18n } from "@/i18n/client";
import { buttonClass } from "@/components/ui/button";
import { cn } from "@/lib/cn";

/**
 * Submit that asks before running a destructive action (delete), in a themed modal
 * (not the browser's own confirm box). Confirming submits the surrounding form.
 */
export function ConfirmSubmit({
  message,
  label,
  iconOnly,
  className,
}: {
  message: string;
  label: string;
  iconOnly?: boolean;
  className?: string;
}) {
  const { t } = useI18n();
  const { pending } = useFormStatus();
  const trigger = useRef<HTMLButtonElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const [closing, setClosing] = useState(false);

  const close = (then?: () => void) => {
    setClosing(true);
    setTimeout(() => {
      dialog.current?.close();
      setClosing(false);
      then?.();
    }, 140);
  };

  return (
    <>
      <button
        ref={trigger}
        type="button"
        disabled={pending}
        aria-label={label}
        title={label}
        onClick={() => dialog.current?.showModal()}
        className={cn(
          iconOnly ? "press grid size-11 place-items-center rounded-sm text-ink-muted transition-colors duration-150 hover:bg-danger-soft hover:text-danger" : buttonClass("danger", "sm"),
          className,
        )}
      >
        {pending ? <Loader2 className="size-4 animate-spin" /> : <Trash2 className="size-4" />}
        {!iconOnly && <span>{label}</span>}
      </button>

      <dialog
        ref={dialog}
        onCancel={(e) => {
          e.preventDefault();
          close();
        }}
        onClick={(e) => e.target === dialog.current && close()}
        className={cn(
          "confirm m-auto w-[min(92vw,400px)] rounded-md border border-line bg-surface-raised p-0 text-ink shadow-lift",
          closing ? "animate-pop-out" : "animate-dialog-in",
        )}
      >
        <div className="p-5">
          <span className="grid size-11 place-items-center rounded-sm bg-danger-soft text-danger">
            <Trash2 className="size-5" />
          </span>
          <p className="mt-4 text-[17px] font-semibold">{label}</p>
          <p className="mt-1.5 text-[15px] text-ink-muted">{message}</p>
        </div>
        <div className="flex gap-3 border-t border-line p-4">
          <button type="button" autoFocus onClick={() => close()} className={cn(buttonClass("secondary", "sm"), "flex-1")}>
            {t.common.cancel}
          </button>
          <button
            type="button"
            onClick={() => close(() => trigger.current?.form?.requestSubmit())}
            className={cn(buttonClass("danger", "sm"), "flex-1")}
          >
            <Trash2 className="size-4" />
            {t.common.delete}
          </button>
        </div>
      </dialog>
    </>
  );
}
