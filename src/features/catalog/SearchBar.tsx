import { useEffect, useId, useRef, useState } from "react";
import { Search, X } from "lucide-react";
import CategoryIcon from "./CategoryIcon";
import { matchCategories, parseHashQuery, stripHash } from "./hashQuery";
import type { Category } from "./types";

type SearchBarProps = {
  value: string;
  onChange: (text: string) => void;
  categories?: Category[];
  selected?: Category | null;
  /** Elegir o quitar la categoría. `text` es el texto sin el "#token" (cambian juntos en la URL). */
  onSelectCategory?: (category: Category | null, text?: string) => void;
  /** Atajos globales ("/" y Ctrl/⌘+K). Solo debe tenerlos la instancia visible. */
  shortcuts?: boolean;
  size?: "lg" | "sm";
};

const MAX_SUGGESTIONS = 8;

// Filtra en memoria, así que no necesita debounce. "#icons" sugiere categorías.
// Teclado: "/" o Ctrl/⌘+K enfocan · ↑/↓ + Enter eligen sugerencia · Esc limpia · Retroceso quita la categoría.
export default function SearchBar({ value, onChange, categories = [], selected = null, onSelectCategory, shortcuts = true, size = "lg" }: SearchBarProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const listId = useId();
  const [focused, setFocused] = useState(false);
  const [highlight, setHighlight] = useState(0);

  const { hash } = parseHashQuery(value);
  const suggestions = hash === null || !onSelectCategory ? [] : matchCategories(categories, hash).slice(0, MAX_SUGGESTIONS);
  const open = focused && suggestions.length > 0;
  const active = Math.min(highlight, suggestions.length - 1);

  useEffect(() => {
    if (!shortcuts) return;
    const onKey = (e: KeyboardEvent) => {
      const typing = e.target instanceof HTMLElement && e.target.closest("input, textarea, select, [contenteditable]");
      if ((e.key === "/" && !typing) || (e.key.toLowerCase() === "k" && (e.metaKey || e.ctrlKey))) {
        e.preventDefault();
        inputRef.current?.focus();
        inputRef.current?.select();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [shortcuts]);

  const pick = (category: Category) => {
    onSelectCategory?.(category, stripHash(value));
    setHighlight(0);
    inputRef.current?.focus();
  };

  const onKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (open && (e.key === "ArrowDown" || e.key === "ArrowUp")) {
      e.preventDefault();
      const step = e.key === "ArrowDown" ? 1 : -1;
      setHighlight((active + step + suggestions.length) % suggestions.length);
    } else if (open && (e.key === "Enter" || e.key === "Tab")) {
      e.preventDefault();
      pick(suggestions[active]);
    } else if (e.key === "Escape") {
      if (open) onChange(stripHash(value));
      else if (value) onChange("");
      else inputRef.current?.blur();
      e.preventDefault();
    } else if (e.key === "Backspace" && !value && selected) {
      onSelectCategory?.(null);
    }
  };

  const large = size === "lg";

  return (
    <div className="relative w-full">
      <label
        className={`flex items-center gap-3 w-full cursor-text rounded-full border bg-dark/80 backdrop-blur-sm transition-colors border-white/10 hover:border-white/25 focus-within:border-white/40 ${
          large ? "px-6 py-4 shadow-[0_10px_40px_-15px_rgb(144_27_202/0.5)]" : "px-4 py-2 text-sm"
        }`}
      >
        <Search size={large ? 20 : 16} className="text-white/50 shrink-0" aria-hidden="true" />
        {selected && (
          <button
            type="button"
            onClick={() => onSelectCategory?.(null)}
            aria-label={`Remove ${selected.name} filter`}
            className="inline-flex items-center gap-1 shrink-0 rounded-full pl-2 pr-1.5 py-0.5 text-xs text-white cursor-pointer"
            style={{ backgroundColor: selected.color ?? undefined }}
          >
            <CategoryIcon name={selected.icon} size={12} />
            {selected.name}
            <X size={12} aria-hidden="true" />
          </button>
        )}
        <input
          ref={inputRef}
          type="search"
          value={value}
          onChange={(e) => {
            onChange(e.target.value);
            setHighlight(0);
          }}
          onKeyDown={onKeyDown}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          placeholder={selected ? `Search in ${selected.name}…` : "Search tools… or type #icons"}
          aria-label="Search tools"
          role="combobox"
          aria-expanded={open}
          aria-controls={listId}
          aria-activedescendant={open ? `${listId}-${active}` : undefined}
          aria-autocomplete="list"
          autoComplete="off"
          enterKeyHint="search"
          className="min-w-0 w-full bg-transparent text-white outline-none placeholder:text-white/40 [&::-webkit-search-cancel-button]:hidden"
        />
        {value ? (
          <button
            type="button"
            onClick={() => {
              onChange("");
              inputRef.current?.focus();
            }}
            aria-label="Clear search"
            className="text-white/60 hover:text-white cursor-pointer"
          >
            <X size={large ? 20 : 16} />
          </button>
        ) : (
          shortcuts && (
            <kbd aria-hidden="true" className="hidden sm:inline-grid place-items-center size-6 rounded-md border border-white/15 text-xs text-white/50">
              /
            </kbd>
          )
        )}
      </label>

      {open && (
        <ul
          id={listId}
          role="listbox"
          aria-label="Categories"
          className="absolute inset-x-0 top-full z-30 mt-2 grid gap-0.5 rounded-2xl border border-white/10 bg-dark/95 p-1.5 shadow-2xl backdrop-blur-md sm:grid-cols-2"
        >
          {suggestions.map((c, i) => (
            <li
              key={c.id}
              id={`${listId}-${i}`}
              role="option"
              aria-selected={i === active}
              // mousedown: elegir antes de que el input pierda el foco
              onMouseDown={(e) => {
                e.preventDefault();
                pick(c);
              }}
              onMouseEnter={() => setHighlight(i)}
              className={`flex items-center gap-2 rounded-xl px-3 py-2 text-sm cursor-pointer ${i === active ? "bg-white/10 text-white" : "text-white/70"}`}
            >
              <span className="grid place-items-center size-6 rounded-md" style={{ backgroundColor: c.color ?? undefined }}>
                <CategoryIcon name={c.icon} size={13} />
              </span>
              {c.name}
              <span className="ml-auto text-xs text-white/40">#{c.slug}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
