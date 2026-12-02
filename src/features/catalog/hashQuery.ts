import { normalize } from "./filter";
import type { Category } from "./types";

// "#categoria" en el buscador: el último token que empieza por "#" es una
// categoría a medio escribir. No se usa para filtrar (vaciaría los resultados
// mientras se escribe); se ofrece como sugerencia.
const HASH_TOKEN = /(?:^|\s)#([\p{L}\p{N}_-]*)$/u;

/** Separa el texto de búsqueda del "#token" final. */
export function parseHashQuery(text: string): { query: string; hash: string | null } {
  const match = HASH_TOKEN.exec(text);
  if (!match) return { query: text, hash: null };
  return { query: text.slice(0, match.index), hash: normalize(match[1]) };
}

/** Quita el "#token" final del texto. */
export function stripHash(text: string): string {
  return text.replace(HASH_TOKEN, "").trimEnd();
}

/** Categorías cuyo slug o nombre empieza por el token ("" → todas). */
export function matchCategories(categories: Category[], hash: string): Category[] {
  return categories.filter((c) => c.slug.startsWith(hash) || normalize(c.name).startsWith(hash));
}
