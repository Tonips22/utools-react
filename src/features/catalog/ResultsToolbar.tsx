import { ArrowUpDown, LayoutGrid, List } from "lucide-react";
import { SORTS, type SortKey } from "./filter";
import type { View } from "./view";

type ResultsToolbarProps = {
  count: number | null;
  sort: SortKey;
  onSort: (sort: SortKey) => void;
  view: View;
  onView: (view: View) => void;
};

const VIEWS = [
  { value: "grid", label: "Grid view", Icon: LayoutGrid },
  { value: "list", label: "List view", Icon: List },
] as const;

// Contador + orden + vista, sobre los resultados.
export default function ResultsToolbar({ count, sort, onSort, view, onView }: ResultsToolbarProps) {
  return (
    <div className="flex items-center justify-between gap-4 text-sm text-white/60">
      <p aria-live="polite">{count !== null && `${count} ${count === 1 ? "tool" : "tools"}`}</p>

      <div className="flex items-center gap-2">
        <label className="hover-soft relative flex items-center gap-2 rounded-full border px-3 py-1.5 cursor-pointer">
          <ArrowUpDown size={14} aria-hidden="true" />
          <span className="sr-only">Sort by</span>
          <select
            value={sort}
            onChange={(e) => onSort(e.target.value as SortKey)}
            className="appearance-none bg-transparent text-white outline-none cursor-pointer pr-1"
          >
            {Object.entries(SORTS).map(([key, label]) => (
              <option key={key} value={key} className="bg-dark">
                {label}
              </option>
            ))}
          </select>
        </label>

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
