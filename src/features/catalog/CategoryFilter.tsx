import type { Category } from "./types";

type CategoryFilterProps = {
  categories: Category[];
  counts: Map<number, number>;
  selected: Category | null;
  onSelect: (category: Category | null) => void;
};

// Selección única: radio buttons reales (accesibles con teclado) con aspecto de chip.
export default function CategoryFilter({ categories, counts, selected, onSelect }: CategoryFilterProps) {
  const chip = "inline-flex items-center gap-1.5 shrink-0 rounded-full px-3 py-1.5 text-sm border transition-colors cursor-pointer has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-white";

  return (
    <fieldset className="w-full">
      <legend className="sr-only">Category</legend>
      <div className="flex flex-wrap justify-center gap-2">
        <label className={`${chip} ${selected === null ? "bg-white text-dark border-white" : "bg-dark border-white/10 hover:border-white/30"}`}>
          <input type="radio" name="category" className="sr-only" checked={selected === null} onChange={() => onSelect(null)} />
          All
        </label>
        {categories.map((category) => {
          const active = selected?.id === category.id;
          return (
            <label
              key={category.id}
              title={category.description ?? undefined}
              style={active ? { backgroundColor: category.color ?? undefined } : undefined}
              className={`${chip} ${active ? "text-white border-transparent" : "bg-dark border-white/10 hover:border-white/30"}`}
            >
              <input type="radio" name="category" className="sr-only" checked={active} onChange={() => onSelect(category)} />
              {category.name}
              <span className="text-xs opacity-60">{counts.get(category.id) ?? 0}</span>
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}
