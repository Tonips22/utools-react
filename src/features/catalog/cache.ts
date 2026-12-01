import type { Catalog } from "./types";

// Copia local del catálogo: la siguiente visita pinta al instante y
// luego se actualiza en segundo plano (stale-while-revalidate).
const KEY = "utools:catalog:v1";

export function readCachedCatalog(storage: Storage = localStorage): Catalog | undefined {
  try {
    const raw = storage.getItem(KEY);
    if (!raw) return undefined;
    const data = JSON.parse(raw) as Catalog;
    if (!Array.isArray(data?.posts) || !Array.isArray(data?.categories) || typeof data.fetchedAt !== "number") {
      return undefined;
    }
    return data;
  } catch {
    return undefined;
  }
}

export function writeCachedCatalog(catalog: Catalog, storage: Storage = localStorage) {
  try {
    storage.setItem(KEY, JSON.stringify(catalog));
  } catch {
    // Sin espacio o modo privado: la app funciona igual, solo sin caché.
  }
}
