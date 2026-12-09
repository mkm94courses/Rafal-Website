"use client";
import { useId, useRef, useState } from "react";
import { Floating } from "@/components/ui/floating";
import { HoverHighlight } from "@/components/motion/hover-highlight";

/**
 * Free-text input with themed suggestions (replaces <datalist>, whose popup the browser draws).
 * Typing filters; ↓/↑ move through matches, Enter picks, Esc closes.
 */
export function SuggestInput({
  name,
  suggestions,
  defaultValue = "",
  required,
  className = "input",
}: {
  name: string;
  suggestions: string[];
  defaultValue?: string;
  required?: boolean;
  className?: string;
}) {
  const [value, setValue] = useState(defaultValue);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const input = useRef<HTMLInputElement>(null);
  const listId = useId();
  const q = value.trim().toLowerCase();
  const matches = suggestions.filter((s) => s.toLowerCase().includes(q) && s.toLowerCase() !== q).slice(0, 8);
  const show = open && matches.length > 0;

  const pick = (s: string) => {
    setValue(s);
    setOpen(false);
    setActive(-1);
  };

  return (
    <>
      <input
        ref={input}
        name={name}
        required={required}
        value={value}
        autoComplete="off"
        role="combobox"
        aria-expanded={show}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={show && active >= 0 ? `${listId}-${active}` : undefined}
        onChange={(e) => {
          setValue(e.target.value);
          setOpen(true);
          setActive(-1);
        }}
        onFocus={() => setOpen(true)}
        onKeyDown={(e) => {
          if (!show) return;
          if (e.key === "ArrowDown") setActive((i) => (i + 1) % matches.length);
          else if (e.key === "ArrowUp") setActive((i) => (i <= 0 ? matches.length - 1 : i - 1));
          else if (e.key === "Enter" && active >= 0) pick(matches[active]);
          else if (e.key === "Tab") return setOpen(false);
          else return;
          e.preventDefault();
        }}
        className={className}
      />
      <Floating anchor={input} open={show} onClose={() => setOpen(false)} minWidth={200}>
        <div id={listId} role="listbox" className="min-h-0 overflow-y-auto overscroll-contain p-1.5">
          <HoverHighlight>
            {matches.map((s, i) => (
              <div
                key={s}
                id={`${listId}-${i}`}
                role="option"
                aria-selected={i === active}
                data-hl
                onPointerDown={(e) => e.preventDefault()}
                onClick={() => pick(s)}
                className={`opt relative z-10 flex min-h-11 cursor-pointer items-center rounded-sm px-3 text-[15px] ${i === active ? "bg-volt-soft" : ""}`}
                style={{ animationDelay: `${i * 22}ms` }}
              >
                {s}
              </div>
            ))}
          </HoverHighlight>
        </div>
      </Floating>
    </>
  );
}
