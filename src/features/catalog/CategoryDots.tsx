import type { Category } from "./types";

// Categorías de un post como puntos de color + nombre.
export default function CategoryDots({ categoryIds, categoriesById }: { categoryIds: number[]; categoriesById: Map<number, Category> }) {
  return (
    <ul className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-white/60">
      {categoryIds.map((id) => {
        const c = categoriesById.get(id);
        return (
          c && (
            <li key={id} className="inline-flex items-center gap-1.5">
              <span className="size-2 rounded-full" style={{ backgroundColor: c.color ?? undefined }} />
              {c.name}
            </li>
          )
        );
      })}
    </ul>
  );
}
