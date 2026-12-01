import { useEffect, useRef } from "react";
import { Search, X } from "lucide-react";

type SearchBarProps = {
  value: string;
  onChange: (text: string) => void;
};

// Filtra en memoria, así que no necesita debounce. Atajos: "/" o Ctrl/⌘+K enfocan, Esc limpia.
export default function SearchBar({ value, onChange }: SearchBarProps) {
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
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
  }, []);

  return (
    <label className="relative flex items-center gap-3 bg-dark rounded-full px-6 py-4 w-full max-w-2xl cursor-text border border-white/10 hover:border-white/30 focus-within:border-white/40 transition-colors">
      <Search size={20} className="text-white/50 shrink-0" aria-hidden="true" />
      <input
        ref={inputRef}
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e) => e.key === "Escape" && value && (e.preventDefault(), onChange(""))}
        placeholder="Search tools…  ( / )"
        aria-label="Search tools"
        autoComplete="off"
        className="text-white bg-transparent outline-none w-full [&::-webkit-search-cancel-button]:hidden"
      />
      {value && (
        <button
          type="button"
          onClick={() => {
            onChange("");
            inputRef.current?.focus();
          }}
          aria-label="Clear search"
          className="text-white/70 hover:text-white cursor-pointer"
        >
          <X size={20} />
        </button>
      )}
    </label>
  );
}
