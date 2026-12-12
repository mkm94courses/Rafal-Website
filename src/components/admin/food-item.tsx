"use client";
import { useRef, useState } from "react";
import { useFormStatus } from "react-dom";
import { Check, Loader2, PencilLine, X } from "lucide-react";
import { useI18n } from "@/i18n/client";
import { deleteFood, updateFood } from "@/app/actions/admin";
import { ConfirmSubmit } from "@/components/admin/confirm-submit";
import { buttonClass } from "@/components/ui/button";
import { FOOD_CATS } from "@/lib/food-cats";
import { cn } from "@/lib/cn";

type Food = { id: string; nameAr: string; nameEn: string; category: string; used: boolean };
type Labels = { edit: string; chooseCat: string; foodName: string; foodNameEn: string; confirmDelete: string; cats: Record<string, string> };

/** A food source in its section. Tapping it opens an editor: rename, move to another section, or delete. */
export function FoodItem({ food, labels }: { food: Food; labels: Labels }) {
  const { locale, t } = useI18n();
  const dialog = useRef<HTMLDialogElement>(null);
  const form = useRef<HTMLFormElement>(null);
  const [closing, setClosing] = useState(false);
  const color = FOOD_CATS.find((c) => c.key === food.category)?.color ?? "#9a9a96";
  const primary = locale === "ar" ? food.nameAr : food.nameEn || food.nameAr;
  const secondary = locale === "ar" ? food.nameEn : food.nameAr;

  const open = () => dialog.current?.showModal();
  const close = () => {
    setClosing(true);
    setTimeout(() => {
      dialog.current?.close();
      form.current?.reset();
      setClosing(false);
    }, 140);
  };

  return (
    <li style={{ "--cat": color } as React.CSSProperties}>
      <button type="button" onClick={open} className="food-item group w-full text-start" aria-haspopup="dialog" title={labels.edit}>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[16px] font-semibold">{primary}</span>
          {secondary && secondary !== primary && (
            <span className="block truncate text-[12px] text-ink-muted" dir={locale === "ar" ? "ltr" : "rtl"}>
              {secondary}
            </span>
          )}
        </span>
        <span className="food-item__edit grid size-9 shrink-0 place-items-center rounded-sm text-ink-muted">
          <PencilLine className="size-4" />
        </span>
      </button>

      <dialog
        ref={dialog}
        onCancel={(e) => {
          e.preventDefault();
          close();
        }}
        onClick={(e) => e.target === dialog.current && close()}
        className={cn(
          "confirm m-auto w-[min(94vw,560px)] rounded-md border border-line bg-surface-raised p-0 text-ink shadow-lift",
          closing ? "animate-pop-out" : "animate-dialog-in",
        )}
      >
        <form
          ref={form}
          action={async (fd) => {
            await updateFood(fd);
            close();
          }}
        >
          <input type="hidden" name="id" value={food.id} />
          <header className="flex items-center gap-3 border-b border-line p-5">
            <span className="grid size-10 place-items-center rounded-sm bg-volt-soft text-accent">
              <PencilLine className="size-5" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="mono-label text-ink-muted">{labels.edit}</p>
              <p className="truncate text-[18px] font-bold">{primary}</p>
            </div>
            <button type="button" onClick={close} className="grid size-10 place-items-center rounded-sm text-ink-muted hover:bg-volt-soft hover:text-ink" aria-label={t.common.close}>
              <X className="size-5" />
            </button>
          </header>

          <div className="grid gap-5 p-5">
            <fieldset>
              <legend className="label">{labels.chooseCat}</legend>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                {FOOD_CATS.map((c) => (
                  <label key={c.key} className="food-pick" style={{ "--cat": c.color } as React.CSSProperties}>
                    <input type="radio" name="category" value={c.key} defaultChecked={c.key === food.category} className="peer sr-only" />
                    <span className="food-pick__box">
                      <c.icon className="size-5" />
                      {labels.cats[c.key] ?? c.key}
                    </span>
                  </label>
                ))}
              </div>
            </fieldset>
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="grid gap-1.5">
                <span className="label mb-0">{labels.foodName}</span>
                <input name="nameAr" required dir="rtl" defaultValue={food.nameAr} className="input" />
              </label>
              <label className="grid gap-1.5">
                <span className="label mb-0">{labels.foodNameEn}</span>
                <input name="nameEn" dir="ltr" defaultValue={food.nameEn === food.nameAr ? "" : food.nameEn} className="input text-start" />
              </label>
            </div>
          </div>

          <footer className="flex flex-wrap items-center gap-3 border-t border-line p-4">
            <SaveButton label={t.common.save} />
            <button type="button" onClick={close} className={buttonClass("secondary", "md")}>
              <X className="size-4" />
              {t.common.cancel}
            </button>
          </footer>
        </form>

        {/* Delete lives outside the edit form (forms can't nest); only for sources no plan uses */}
        {!food.used && (
          <form action={deleteFood} className="absolute bottom-4 end-4">
            <input type="hidden" name="id" value={food.id} />
            <ConfirmSubmit message={labels.confirmDelete} label={t.common.delete} />
          </form>
        )}
      </dialog>
    </li>
  );
}

function SaveButton({ label }: { label: string }) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" disabled={pending} className={buttonClass("primary", "md")}>
      {pending ? <Loader2 className="size-4 animate-spin" /> : <Check className="size-4" />}
      <span>{label}</span>
    </button>
  );
}
