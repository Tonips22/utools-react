import { restGet } from "@/lib/rest";
import type { Catalog, CatalogPost, Category } from "./types";

type PostRow = {
  id: string;
  titulo: string;
  descripcion: string | null;
  enlace: string;
  imagen: string | null;
  thumbnail: string | null;
  favicon: string | null;
  click_count: number;
  featured: boolean;
  published_at: string | null;
  post_categories: { category_id: number }[];
};

type CategoryRow = {
  id: number;
  nombre: string;
  slug: string;
  icon: string | null;
  color: string | null;
  description: string | null;
  sort_order: number;
};

const POST_FIELDS =
  "id,titulo,descripcion,enlace,imagen,thumbnail,favicon,click_count,featured,published_at,post_categories(category_id)";
const CATEGORY_FIELDS = "id,nombre,slug,icon,color,description,sort_order";

export const toPost = (row: PostRow): CatalogPost => ({
  id: row.id,
  title: row.titulo,
  description: row.descripcion ?? "",
  url: row.enlace,
  image: row.imagen,
  thumbnail: row.thumbnail,
  favicon: row.favicon,
  clicks: row.click_count,
  featured: row.featured,
  publishedAt: row.published_at,
  categoryIds: row.post_categories.map((pc) => pc.category_id),
});

export const toCategory = (row: CategoryRow): Category => ({
  id: row.id,
  name: row.nombre,
  slug: row.slug,
  icon: row.icon,
  color: row.color,
  description: row.description,
  sortOrder: row.sort_order,
});

// Todo el catálogo publicado de una vez (~15 KB gzip con 160 posts).
// RLS ya limita a anon a los publicados; el filtro es por claridad.
export async function fetchCatalog(signal?: AbortSignal): Promise<Catalog> {
  const [posts, categories] = await Promise.all([
    restGet<PostRow[]>(`posts?select=${POST_FIELDS}&estado=eq.published`, signal),
    restGet<CategoryRow[]>(`categories?select=${CATEGORY_FIELDS}&order=sort_order`, signal),
  ]);
  return { posts: posts.map(toPost), categories: categories.map(toCategory), fetchedAt: Date.now() };
}
