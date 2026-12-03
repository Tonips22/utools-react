import { useState } from "react";
import { Check, Search } from "lucide-react";
import CategoryIcon from "@/features/catalog/CategoryIcon";
import type { Category } from "@/features/catalog/types";
import { MAX_CATEGORIES } from "./formState";

type Props = {
  categories: Category[];
  selected: number[];
  onToggle: (id: number) => void;
  error?: string;
};

// Chips seleccionables (máx. 3) con filtro de texto.
export default function CategoryPicker({ categories, selected, onToggle, error }: Props) {
  const [filter, setFilter] = useState("");
  const query = filter.trim().toLowerCase();
  const visible = query ? categories.filter((c) => c.name.toLowerCase().includes(query) || c.slug.includes(query)) : categories;
  const full = selected.length >= MAX_CATEGORIES;

  return (
    <fieldset aria-describedby={error ? "categories-error" : undefined}>
      <div className="mb-2 flex items-center justify-between gap-4">
        <legend className="text-sm font-medium">Categories</legend>
        <span className={`text-xs ${full ? "text-white" : "text-white/50"}`}>
          {selected.length}/{MAX_CATEGORIES}
        </span>
      </div>

      <label className="mb-3 flex items-center gap-2 rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2 text-sm transition-colors hover:border-white/25 focus-within:border-white/40">
        <Search size={16} className="text-white/40" aria-hidden="true" />
        <input
          type="search"
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
          placeholder="Filter categories…"
          aria-label="Filter categories"
          className="min-w-0 flex-1 bg-transparent outline-none placeholder:text-white/30 [&::-webkit-search-cancel-button]:hidden"
        />
      </label>

      <div className="flex flex-wrap gap-2">
        {visible.map((c) => {
          const isOn = selected.includes(c.id);
          const disabled = !isOn && full;
          return (
            <button
              key={c.id}
              type="button"
              aria-pressed={isOn}
              disabled={disabled}
              onClick={() => onToggle(c.id)}
              style={isOn ? { borderColor: c.color ?? undefined, backgroundColor: `${c.color ?? "#ffffff"}26` } : undefined}
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-sm transition-colors cursor-pointer disabled:cursor-not-allowed disabled:opacity-35 ${
                isOn ? "text-white" : "border-white/10 text-white/70 hover-soft"
              }`}
            >
              {isOn ? <Check size={14} aria-hidden="true" /> : <CategoryIcon name={c.icon} size={14} />}
              {c.name}
            </button>
          );
        })}
        {visible.length === 0 && <p className="text-sm text-white/50">No categories match “{filter}”.</p>}
      </div>
      {error && (
        <p id="categories-error" className="mt-2 text-sm text-danger">
          {error}
        </p>
      )}
    </fieldset>
  );
}
