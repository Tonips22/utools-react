import { useId, useRef, useState, type KeyboardEvent } from "react";
import { ArrowUpDown, Check, ChevronDown } from "lucide-react";
import { useDismiss } from "@/ui/useDismiss";
import { SORTS, type SortKey } from "./filter";

const OPTIONS = Object.entries(SORTS) as [SortKey, string][];

type SortMenuProps = { value: SortKey; onChange: (sort: SortKey) => void };

// Selector de orden con el mismo popover que "More" de las categorías.
// Teclado: Enter/Espacio/↓ abre · ↑/↓ mueven · Enter elige · Esc o Tab cierran.
export default function SortMenu({ value, onChange }: SortMenuProps) {
  const [open, setOpen] = useState(false);
  const [highlight, setHighlight] = useState(0);
  const rootRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const listId = useId();
  useDismiss(rootRef, open, () => setOpen(false));

  const current = OPTIONS.findIndex(([key]) => key === value);
  const show = () => {
    setHighlight(current);
    setOpen(true);
  };
  const choose = (key: SortKey) => {
    onChange(key);
    setOpen(false);
    buttonRef.current?.focus();
  };

  const onKeyDown = (e: KeyboardEvent<HTMLButtonElement>) => {
    if (!open) {
      if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        e.preventDefault();
        show();
      }
      return;
    }
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      const step = e.key === "ArrowDown" ? 1 : -1;
      setHighlight((highlight + step + OPTIONS.length) % OPTIONS.length);
    } else if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      choose(OPTIONS[highlight][0]);
    } else if (e.key === "Tab") {
      setOpen(false);
    }
  };

  return (
    <div ref={rootRef} className="relative">
      <button
        ref={buttonRef}
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listId}
        aria-activedescendant={open ? `${listId}-${highlight}` : undefined}
        aria-label={`Sort by: ${SORTS[value]}`}
        onClick={() => (open ? setOpen(false) : show())}
        onKeyDown={onKeyDown}
        className="hover-soft flex items-center gap-2 rounded-full border px-3 py-1.5 text-white cursor-pointer"
      >
        <ArrowUpDown size={14} className="text-white/60" aria-hidden="true" />
        {SORTS[value]}
        <ChevronDown size={14} className={`text-white/60 transition-transform duration-200 ${open ? "rotate-180" : ""}`} aria-hidden="true" />
      </button>

      {open && (
        <ul
          id={listId}
          role="listbox"
          aria-label="Sort by"
          className="absolute right-0 top-full z-30 mt-2 w-48 rounded-2xl border border-white/10 bg-dark/95 p-1.5 shadow-2xl backdrop-blur-md animate-scaleIn origin-top-right"
        >
          {OPTIONS.map(([key, label], i) => (
            <li
              key={key}
              id={`${listId}-${i}`}
              role="option"
              aria-selected={key === value}
              onClick={() => choose(key)}
              onMouseEnter={() => setHighlight(i)}
              className={`flex items-center justify-between gap-2 rounded-xl px-2.5 py-2 text-sm cursor-pointer transition-colors ${
                i === highlight ? "bg-white/8 text-white" : "text-white/75"
              }`}
            >
              {label}
              {key === value && <Check size={14} aria-hidden="true" />}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
