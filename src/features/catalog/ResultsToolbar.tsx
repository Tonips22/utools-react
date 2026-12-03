import { Bookmark, LayoutGrid, List } from "lucide-react";
import SortMenu from "./SortMenu";
import type { SortKey } from "./filter";
import type { View } from "./view";

type ResultsToolbarProps = {
  count: number | null;
  sort: SortKey;
  onSort: (sort: SortKey) => void;
  view: View;
  onView: (view: View) => void;
  /** Filtro de favoritos: solo con sesión (undefined = no se muestra) */
  saved?: { active: boolean; count: number; onToggle: () => void };
};

const VIEWS = [
  { value: "grid", label: "Grid view", Icon: LayoutGrid },
  { value: "list", label: "List view", Icon: List },
] as const;

// Contador + orden + vista, sobre los resultados.
export default function ResultsToolbar({ count, sort, onSort, view, onView, saved }: ResultsToolbarProps) {
  return (
    <div className="flex items-center justify-between gap-4 text-sm text-white/60">
      <p aria-live="polite">{count !== null && `${count} ${count === 1 ? "tool" : "tools"}`}</p>

      <div className="flex items-center gap-2">
        {saved && (
          <button
            type="button"
            aria-pressed={saved.active}
            onClick={saved.onToggle}
            className={`flex h-9 items-center gap-1.5 rounded-full border px-3 cursor-pointer transition-colors ${
              saved.active ? "border-white bg-white text-dark" : "border-white/10 text-white/70 hover-soft"
            }`}
          >
            <Bookmark size={14} className={saved.active ? "fill-current" : ""} aria-hidden="true" />
            Saved
            <span className={saved.active ? "text-dark/60" : "text-white/40"}>{saved.count}</span>
          </button>
        )}
        <SortMenu value={sort} onChange={onSort} />

        <div role="radiogroup" aria-label="View" className="flex rounded-full border border-white/10 p-0.5">
          {VIEWS.map(({ value, label, Icon }) => (
            <button
              key={value}
              type="button"
              role="radio"
              aria-checked={view === value}
              aria-label={label}
              title={label}
              onClick={() => onView(value)}
              className={`grid place-items-center size-8 rounded-full cursor-pointer transition-colors ${
                view === value ? "bg-white text-dark" : "text-white/60 hover:text-white hover:bg-white/5"
              }`}
            >
              <Icon size={15} aria-hidden="true" />
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
