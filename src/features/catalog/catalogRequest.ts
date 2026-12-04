// Consulta del catálogo público, compartida por api.ts y prefetch.ts para que no diverjan.
// Sin dependencias: prefetch.ts se ejecuta antes que el resto del JS.

export const POST_FIELDS =
  "id,title,description,url,image,thumbnail,favicon,click_count,featured,published_at,post_categories(category_id)";
export const CATEGORY_FIELDS = "id,name,slug,icon,color,description,sort_order";

/** Rutas REST (relativas a /rest/v1/). RLS ya limita a anon a los publicados; el filtro es por claridad. */
export const CATALOG_PATHS = {
  posts: `posts?select=${POST_FIELDS}&status=eq.published`,
  categories: `categories?select=${CATEGORY_FIELDS}&order=sort_order`,
} as const;

/** Con una copia local más reciente que esto no se vuelve a pedir el catálogo (stale-while-revalidate). */
export const CATALOG_STALE_MS = 5 * 60_000;

/** Peticiones lanzadas por prefetch.ts mientras se descarga el resto del JS. */
export type CatalogPrefetch = { posts: Promise<Response>; categories: Promise<Response> };

declare global {
  interface Window {
    __catalogPrefetch?: CatalogPrefetch;
  }
}
