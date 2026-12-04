import { describe, expect, it } from "vitest";
import { CATALOG_CACHE_KEY } from "@/features/catalog/cache";
import { CATALOG_PATHS, CATALOG_STALE_MS } from "@/features/catalog/catalogRequest";
import { PREFETCH_CACHE_KEY, PREFETCH_PATHS, PREFETCH_STALE_MS, shouldPrefetch } from "./prefetch";

const storage = (value: unknown) => ({ getItem: () => (value === undefined ? null : JSON.stringify(value)) });

describe("prefetch", () => {
  it("pide lo mismo que la app y lee la misma caché", () => {
    expect(PREFETCH_PATHS).toEqual(CATALOG_PATHS);
    expect(PREFETCH_CACHE_KEY).toBe(CATALOG_CACHE_KEY);
    expect(PREFETCH_STALE_MS).toBe(CATALOG_STALE_MS);
  });

  it("no pide nada con una copia reciente", () => {
    const now = 1_000_000_000;
    expect(shouldPrefetch(storage({ fetchedAt: now - 60_000 }), now)).toBe(false);
    expect(shouldPrefetch(storage({ fetchedAt: now - 10 * 60_000 }), now)).toBe(true);
    expect(shouldPrefetch(storage(undefined), now)).toBe(true);
    expect(shouldPrefetch({ getItem: () => "{roto" }, now)).toBe(true);
  });
});
