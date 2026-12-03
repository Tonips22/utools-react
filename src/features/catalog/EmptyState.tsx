import { Bookmark, SearchX, WifiOff } from "lucide-react";
import Button from "@/ui/Button";
import type { Category } from "./types";

type EmptyStateProps = {
  query: string;
  category: Category | null;
  onClearQuery: () => void;
  onClearCategory: () => void;
};

// Sin resultados: dice qué filtros hay y ofrece quitarlos uno a uno.
export function EmptyState({ query, category, onClearQuery, onClearCategory }: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center gap-4 py-20 text-center text-white/70">
      <SearchX size={40} className="text-white/30" aria-hidden="true" />
      <p className="text-lg">
        Nothing
        {category && (
          <>
            {" "}in <strong className="text-white">{category.name}</strong>
          </>
        )}
        {query.trim() && (
          <>
            {" "}matches <strong className="text-white">“{query.trim()}”</strong>
          </>
        )}
        {!category && !query.trim() && " here yet"}.
      </p>
      <div className="flex flex-wrap justify-center gap-3">
        {category && query.trim() && (
          <Button variant="neutral" onClick={onClearCategory}>
            Search all categories
          </Button>
        )}
        {query.trim() && <Button onClick={onClearQuery}>Clear search</Button>}
        {category && !query.trim() && <Button onClick={onClearCategory}>Show all tools</Button>}
      </div>
    </div>
  );
}

// Filtro "Saved" sin ningún favorito todavía
export function NoSavedState({ onShowAll }: { onShowAll: () => void }) {
  return (
    <div className="flex flex-col items-center gap-4 py-20 text-center text-white/70">
      <Bookmark size={40} className="text-white/30" aria-hidden="true" />
      <p className="text-lg">No saved tools yet.</p>
      <p className="-mt-2 text-sm text-white/50">
        Tap <Bookmark size={14} className="inline align-[-2px]" aria-label="the bookmark" /> on any tool to keep it here.
      </p>
      <Button onClick={onShowAll}>Browse all tools</Button>
    </div>
  );
}

// El catálogo no se pudo descargar y no hay copia local.
export function ErrorState({ retrying, onRetry }: { retrying: boolean; onRetry: () => void }) {
  return (
    <div className="flex flex-col items-center gap-4 py-20 text-center text-white/70">
      <WifiOff size={40} className="text-white/30" aria-hidden="true" />
      <p className="text-lg">Could not load the tools.</p>
      <Button onClick={onRetry} disabled={retrying}>
        {retrying ? "Retrying…" : "Retry"}
      </Button>
    </div>
  );
}
