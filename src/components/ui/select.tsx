"use client";
import { useEffect, useId, useRef, useState } from "react";
import { Check, ChevronDown } from "lucide-react";
import { Floating } from "@/components/ui/floating";
import { HoverHighlight } from "@/components/motion/hover-highlight";
import { cn } from "@/lib/cn";

export type SelectOption = { value: string; label: string; disabled?: boolean; group?: string };

/**
 * Themed dropdown that replaces the native <select> (whose popup the browser draws in its own
 * style). Posts with the form through a hidden input; `required` is enforced via a proxy input.
 * Keyboard: ↑/↓ Home/End move, Enter/Space pick, Esc closes, typing jumps to a match.
 */
export function Select({
  name,
  options,
  defaultValue = "",
  onChange,
  placeholder,
  required,
  disabled,
  className,
  buttonClassName,
  "aria-label": ariaLabel,
}: {
  name?: string;
  options: SelectOption[];
  defaultValue?: string;
  onChange?: (value: string) => void;
  placeholder?: string;
  required?: boolean;
  disabled?: boolean;
  className?: string;
  buttonClassName?: string;
  "aria-label"?: string;
}) {
  const [value, setValue] = useState(defaultValue);
  const [open, setOpen] = useState(false);
  const btn = useRef<HTMLButtonElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const listId = useId();
  const typed = useRef({ text: "", at: 0 });
  const wrap = useRef<HTMLDivElement>(null);
  // React resets action forms after a successful submit: follow it back to the default
  useEffect(() => {
    const form = wrap.current?.closest("form");
    const onReset = () => setValue(defaultValue);
    form?.addEventListener("reset", onReset);
    return () => form?.removeEventListener("reset", onReset);
  }, [defaultValue]);
  const current = options.find((o) => o.value === value && value !== "");

  const items = () => [...(list.current?.querySelectorAll<HTMLButtonElement>("[role=option]:not(:disabled)") ?? [])];
  const focusAt = (i: number) => {
    const all = items();
    all[Math.max(0, Math.min(all.length - 1, i))]?.focus();
  };
  const openList = () => {
    if (disabled) return;
    setOpen(true);
    // focus the selected option once the panel is in the top layer
    requestAnimationFrame(() => {
      const all = items();
      const i = all.findIndex((b) => b.dataset.value === value);
      all[i < 0 ? 0 : i]?.focus({ preventScroll: true });
      all[i < 0 ? 0 : i]?.scrollIntoView({ block: "nearest" });
    });
  };
  const close = () => setOpen(false);
  const pick = (v: string) => {
    setValue(v);
    onChange?.(v);
    close();
    btn.current?.focus();
  };

  const onListKey = (e: React.KeyboardEvent) => {
    const all = items();
    const i = all.indexOf(document.activeElement as HTMLButtonElement);
    if (e.key === "ArrowDown") focusAt(i + 1);
    else if (e.key === "ArrowUp") focusAt(i - 1);
    else if (e.key === "Home") focusAt(0);
    else if (e.key === "End") focusAt(all.length - 1);
    else if (e.key === "Tab") return close();
    else if (e.key.length === 1 && /\S/.test(e.key)) {
      const now = Date.now();
      typed.current.text = (now - typed.current.at < 700 ? typed.current.text : "") + e.key.toLowerCase();
      typed.current.at = now;
      const hit = all.findIndex((b) => b.textContent?.trim().toLowerCase().startsWith(typed.current.text));
      if (hit >= 0) focusAt(hit);
    } else return;
    e.preventDefault();
  };

  // group consecutive options by `group`
  const groups: { group?: string; items: SelectOption[] }[] = [];
  for (const o of options) {
    const last = groups[groups.length - 1];
    if (last && last.group === o.group) last.items.push(o);
    else groups.push({ group: o.group, items: [o] });
  }

  return (
    <div ref={wrap} className={cn("relative", className)}>
      {name && <input type="hidden" name={name} value={value} />}
      {required && (
        // Proxy so the browser's form validation still blocks an empty required choice
        <input
          tabIndex={-1}
          aria-hidden
          required
          value={value}
          onChange={() => {}}
          onFocus={() => btn.current?.focus()}
          className="pointer-events-none absolute inset-x-0 bottom-0 h-px w-full opacity-0"
        />
      )}
      <button
        ref={btn}
        type="button"
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listId}
        aria-label={ariaLabel}
        onClick={() => (open ? close() : openList())}
        onKeyDown={(e) => {
          if (["ArrowDown", "ArrowUp", "Enter", " "].includes(e.key)) {
            e.preventDefault();
            openList();
          }
        }}
        className={cn(
          "input flex items-center gap-2 text-start disabled:opacity-50",
          open && "border-ink",
          buttonClassName,
        )}
      >
        <span className={cn("min-w-0 flex-1 truncate", !current && "text-ink-muted/70")}>{current?.label ?? placeholder ?? "—"}</span>
        <ChevronDown className={cn("size-4 shrink-0 text-ink-muted transition-transform duration-300 ease-[var(--ease-out-soft)]", open && "rotate-180 text-ink")} />
      </button>

      <Floating anchor={btn} open={open} onClose={close} minWidth={200} label={ariaLabel ?? placeholder}>
        <div ref={list} id={listId} role="listbox" onKeyDown={onListKey} className="min-h-0 overflow-y-auto overscroll-contain p-1.5">
          <HoverHighlight>
            {groups.map((g, gi) => (
              <div key={gi} role={g.group ? "group" : undefined} aria-label={g.group}>
                {g.group && <p className="mono-label relative z-10 px-3 pt-3 pb-1.5 text-ink-muted">{g.group}</p>}
                {g.items.map((o, oi) => {
                  const selected = o.value === value && value !== "";
                  return (
                    <button
                      key={o.value + oi}
                      type="button"
                      role="option"
                      aria-selected={selected}
                      disabled={o.disabled}
                      data-value={o.value}
                      data-hl
                      onClick={() => pick(o.value)}
                      className="opt relative z-10 flex min-h-11 w-full items-center gap-3 rounded-sm px-3 text-start text-[15px] outline-none disabled:hidden"
                      style={{ animationDelay: `${Math.min(gi * 3 + oi, 10) * 22}ms` }}
                    >
                      <span className={cn("min-w-0 flex-1 truncate", selected && "font-semibold text-accent")}>{o.label}</span>
                      <Check className={cn("size-4 shrink-0 text-accent transition-[opacity,scale] duration-200", selected ? "opacity-100" : "scale-50 opacity-0")} />
                    </button>
                  );
                })}
              </div>
            ))}
          </HoverHighlight>
        </div>
      </Floating>
    </div>
  );
}
