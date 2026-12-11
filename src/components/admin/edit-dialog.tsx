"use client";
import { useRef, useState } from "react";
import { PencilLine, Plus, X } from "lucide-react";
import { useI18n } from "@/i18n/client";
import { cn } from "@/lib/cn";

/**
 * A pencil button that opens a themed dialog holding an edit form (passed as children).
 * Submitting the form, Cancel ([data-close]), Esc or a click outside closes it; closing resets the form.
 * `button` replaces the pencil with your own trigger content (styled by `buttonClassName`); `wide` fits two-column forms.
 */
export function EditDialog({
  label,
  title,
  children,
  button,
  buttonClassName,
  add,
  wide,
}: {
  label: string;
  title: string;
  children: React.ReactNode;
  button?: React.ReactNode;
  buttonClassName?: string;
  /** Dialog for adding (plus icon) rather than editing */
  add?: boolean;
  wide?: boolean;
}) {
  const { t } = useI18n();
  const dialog = useRef<HTMLDialogElement>(null);
  const [closing, setClosing] = useState(false);

  const close = (reset = true) => {
    setClosing(true);
    setTimeout(() => {
      dialog.current?.close();
      if (reset) dialog.current?.querySelectorAll("form").forEach((f) => f.reset());
      setClosing(false);
    }, 140);
  };

  return (
    <>
      <button
        type="button"
        onClick={() => dialog.current?.showModal()}
        aria-label={button ? undefined : label}
        title={button ? undefined : label}
        className={buttonClassName ?? "press grid size-11 place-items-center rounded-sm text-ink-muted transition-colors duration-150 hover:bg-volt-soft hover:text-ink"}
      >
        {button ?? <PencilLine className="size-4" />}
      </button>
      <dialog
        ref={dialog}
        onCancel={(e) => {
          e.preventDefault();
          close();
        }}
        onClick={(e) => {
          if (e.target === dialog.current || (e.target as HTMLElement).closest("[data-close]")) close();
        }}
        onSubmit={() => close(false)}
        className={cn(
          "confirm m-auto rounded-md border border-line bg-surface-raised p-0 text-ink shadow-lift",
          wide ? "w-[min(94vw,760px)]" : "w-[min(94vw,520px)]",
          closing ? "animate-pop-out" : "animate-dialog-in",
        )}
      >
        <header className="flex items-center gap-3 border-b border-line p-5">
          <span className="grid size-10 place-items-center rounded-sm bg-volt-soft text-accent">
            {add ? <Plus className="size-5" /> : <PencilLine className="size-5" />}
          </span>
          <div className="min-w-0 flex-1">
            <p className="mono-label text-ink-muted">{label}</p>
            <p className="truncate text-[18px] font-bold">{title}</p>
          </div>
          <button type="button" data-close className="grid size-10 place-items-center rounded-sm text-ink-muted hover:bg-volt-soft hover:text-ink" aria-label={t.common.close}>
            <X className="size-5" />
          </button>
        </header>
        <div className="max-h-[75dvh] overflow-y-auto p-5">{children}</div>
      </dialog>
    </>
  );
}
