import { useId, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { Check, ChevronDown } from "lucide-react";
import { useDismiss } from "./useDismiss";

type SelectMenuProps<T extends string> = {
  value: T;
  options: readonly (readonly [T, string])[];
  onChange: (value: T) => void;
  /** Nombre accesible del selector ("Sort by", "Status"…) */
  label: string;
  icon?: ReactNode;
  /** Texto del botón (por defecto, la etiqueta de la opción elegida) */
  display?: ReactNode;
  align?: "left" | "right";
  className?: string;
};

// Selector propio (los <select> nativos no encajan con el diseño), con el mismo popover que "More".
// Teclado: ↑/↓ abre · ↑/↓ mueven · Enter/Espacio elige · Esc o Tab cierran.
export default function SelectMenu<T extends string>({
  value,
  options,
  onChange,
  label,
  icon,
  display,
  align = "right",
  className = "",
}: SelectMenuProps<T>) {
  const [open, setOpen] = useState(false);
  const [highlight, setHighlight] = useState(0);
  const rootRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const listId = useId();
  useDismiss(rootRef, open, () => setOpen(false));

  const current = Math.max(0, options.findIndex(([key]) => key === value));
  const currentLabel = options[current]?.[1] ?? "";
  const show = () => {
    setHighlight(current);
    setOpen(true);
  };
  const choose = (key: T) => {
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
      setHighlight((highlight + step + options.length) % options.length);
    } else if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      choose(options[highlight][0]);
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
        aria-label={`${label}: ${currentLabel}`}
        onClick={() => (open ? setOpen(false) : show())}
        onKeyDown={onKeyDown}
        className={`hover-soft flex items-center gap-2 rounded-full border px-3 py-1.5 text-white cursor-pointer ${className}`}
      >
        {icon}
        {display ?? currentLabel}
        <ChevronDown size={14} className={`text-white/60 transition-transform duration-200 ${open ? "rotate-180" : ""}`} aria-hidden="true" />
      </button>

      {open && (
        <ul
          id={listId}
          role="listbox"
          aria-label={label}
          className={`absolute top-full z-30 mt-2 max-h-80 w-52 overflow-y-auto rounded-2xl border border-white/10 bg-dark/95 p-1.5 shadow-2xl backdrop-blur-md animate-scaleIn ${
            align === "right" ? "right-0 origin-top-right" : "left-0 origin-top-left"
          }`}
        >
          {options.map(([key, text], i) => (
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
              {text}
              {key === value && <Check size={14} aria-hidden="true" />}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
