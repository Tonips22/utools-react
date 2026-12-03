import { displayHost } from "@/lib/url";
import type { CatalogPost } from "./types";

export const SORTS = {
  relevant: "Most relevant",
  newest: "Newest",
  az: "A → Z",
  za: "Z → A",
} as const;
export type SortKey = keyof typeof SORTS;
export const DEFAULT_SORT: SortKey = "relevant";

export const isSortKey = (value: string | null): value is SortKey => value !== null && value in SORTS;

/** Minúsculas y sin tildes: "Diseño" encuentra "diseno". */
export function normalize(text: string): string {
  return text.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();
}

/** Texto en el que se busca: título, dominio y descripción. Se calcula una vez por post. */
export function buildSearchIndex(posts: CatalogPost[]): Map<string, string> {
  return new Map(posts.map((p) => [p.id, normalize(`${p.title} ${displayHost(p.url)} ${p.description}`)]));
}

export type Filters = {
  query: string;
  categoryId: number | null;
  /** Solo estos ids (favoritos); null = sin filtro */
  onlyIds?: ReadonlySet<string> | null;
};

export function filterPosts(posts: CatalogPost[], index: Map<string, string>, { query, categoryId, onlyIds = null }: Filters) {
  const terms = normalize(query).split(/\s+/).filter(Boolean);
  return posts.filter((post) => {
    if (onlyIds && !onlyIds.has(post.id)) return false;
    if (categoryId !== null && !post.categoryIds.includes(categoryId)) return false;
    if (terms.length === 0) return true;
    const text = index.get(post.id) ?? "";
    return terms.every((term) => text.includes(term));
  });
}

const byTitle = (a: CatalogPost, b: CatalogPost) =>
  a.title.localeCompare(b.title, "en", { sensitivity: "base" }) || a.id.localeCompare(b.id);

const COMPARATORS: Record<SortKey, (a: CatalogPost, b: CatalogPost) => number> = {
  relevant: (a, b) => Number(b.featured) - Number(a.featured) || b.clicks - a.clicks || byTitle(a, b),
  newest: (a, b) => (b.publishedAt ?? "").localeCompare(a.publishedAt ?? "") || byTitle(a, b),
  az: byTitle,
  za: (a, b) => byTitle(b, a),
};

export function sortPosts(posts: CatalogPost[], sort: SortKey): CatalogPost[] {
  return [...posts].sort(COMPARATORS[sort]);
}
