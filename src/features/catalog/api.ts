import { restGet } from "@/lib/rest";
import { CATALOG_PATHS } from "./catalogRequest";
import type { Catalog, CatalogPost, Category } from "./types";

type PostRow = {
  id: string;
  title: string;
  description: string | null;
  url: string;
  image: string | null;
  thumbnail: string | null;
  favicon: string | null;
  click_count: number;
  featured: boolean;
  published_at: string | null;
  post_categories: { category_id: number }[];
};

type CategoryRow = {
  id: number;
  name: string;
  slug: string;
  icon: string | null;
  color: string | null;
  description: string | null;
  sort_order: number;
};

export const toPost = (row: PostRow): CatalogPost => ({
  id: row.id,
  title: row.title,
  description: row.description ?? "",
  url: row.url,
  image: row.image,
  thumbnail: row.thumbnail,
  favicon: row.favicon,
  clicks: row.click_count,
  featured: row.featured,
  publishedAt: row.published_at,
  categoryIds: row.post_categories.map((pc) => pc.category_id),
});

export const toCategory = (row: CategoryRow): Category => ({
  id: row.id,
  name: row.name,
  slug: row.slug,
  icon: row.icon,
  color: row.color,
  description: row.description,
  sortOrder: row.sort_order,
});

async function json<T>(response: Promise<Response>): Promise<T> {
  const res = await response;
  if (!res.ok) throw new Error(`Request failed (${res.status})`);
  return res.json() as Promise<T>;
}

// Todo el catálogo publicado de una vez (~15 KB gzip con 160 posts).
// La primera vez usa las peticiones que ya lanzó prefetch.ts (si las hay).
export async function fetchCatalog(signal?: AbortSignal): Promise<Catalog> {
  const prefetched = window.__catalogPrefetch;
  window.__catalogPrefetch = undefined;
  const [posts, categories] = await Promise.all([
    prefetched ? json<PostRow[]>(prefetched.posts) : restGet<PostRow[]>(CATALOG_PATHS.posts, signal),
    prefetched ? json<CategoryRow[]>(prefetched.categories) : restGet<CategoryRow[]>(CATALOG_PATHS.categories, signal),
  ]);
  return { posts: posts.map(toPost), categories: categories.map(toCategory), fetchedAt: Date.now() };
}
