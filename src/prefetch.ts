// Primer script de la página (lo inyecta vite.config.js antes que main.tsx): pide el catálogo
// mientras se descarga el resto del JS, en lugar de esperar a que React arranque.
// fetchCatalog() (features/catalog/api.ts) recoge estas peticiones la primera vez.
//
// Sin imports en tiempo de ejecución a propósito: cualquier módulo compartido con la app
// acabaría en otro chunk que se descarga a la vez que todo lo demás y retrasaría la petición.
// prefetch.test.ts comprueba que estas constantes coinciden con las de la app.
import type {} from "@/features/catalog/catalogRequest"; // tipo global window.__catalogPrefetch

export const PREFETCH_PATHS = {
  posts: "posts?select=id,title,description,url,image,thumbnail,favicon,click_count,featured,published_at,post_categories(category_id)&status=eq.published",
  categories: "categories?select=id,name,slug,icon,color,description,sort_order&order=sort_order",
};
export const PREFETCH_CACHE_KEY = "utools:catalog:v1";
export const PREFETCH_STALE_MS = 5 * 60_000;

/** Con una copia local reciente, useCatalog no va a pedir nada: aquí tampoco. */
export function shouldPrefetch(storage: Pick<Storage, "getItem">, now: number): boolean {
  try {
    const fetchedAt = JSON.parse(storage.getItem(PREFETCH_CACHE_KEY) ?? "null")?.fetchedAt;
    return !(typeof fetchedAt === "number" && now - fetchedAt < PREFETCH_STALE_MS);
  } catch {
    return true;
  }
}

if (typeof window !== "undefined" && shouldPrefetch(localStorage, Date.now())) {
  const base = `${import.meta.env.VITE_SUPABASE_URL}/rest/v1/`;
  const headers = { apikey: import.meta.env.VITE_SUPABASE_ANON_KEY as string };
  window.__catalogPrefetch = {
    posts: fetch(base + PREFETCH_PATHS.posts, { headers }),
    categories: fetch(base + PREFETCH_PATHS.categories, { headers }),
  };
}
