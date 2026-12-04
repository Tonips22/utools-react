import { useQuery } from "@tanstack/react-query";
import { fetchCatalog } from "./api";
import { readCachedCatalog, writeCachedCatalog } from "./cache";
import { CATALOG_STALE_MS } from "./catalogRequest";

const cached = typeof window === "undefined" ? undefined : readCachedCatalog();

export function useCatalog() {
  return useQuery({
    queryKey: ["catalog"],
    queryFn: async ({ signal }) => {
      const catalog = await fetchCatalog(signal);
      writeCachedCatalog(catalog);
      return catalog;
    },
    // Pinta al instante con la copia local y refresca en segundo plano si tiene más de 5 min.
    initialData: cached,
    initialDataUpdatedAt: cached?.fetchedAt,
    staleTime: CATALOG_STALE_MS,
  });
}
