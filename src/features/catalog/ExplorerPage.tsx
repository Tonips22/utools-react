import { useDeferredValue, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "react-router";
import Header from "@/layout/Header";
import Footer from "@/layout/Footer";
import Button from "@/ui/Button";
import Skeleton from "@/ui/Skeleton";
import SearchBar from "./SearchBar";
import CategoryFilter from "./CategoryFilter";
import PostCard from "./PostCard";
import { useCatalog } from "./useCatalog";
import { buildSearchIndex, DEFAULT_SORT, filterPosts, isSortKey, sortPosts, SORTS, type SortKey } from "./filter";
import type { Category } from "./types";

const PAGE_SIZE = 24;
const EAGER_IMAGES = 4;

export default function ExplorerPage() {
  const { data, isPending, isError, refetch, isFetching } = useCatalog();

  // La URL es la fuente de verdad: ?q=&cat=&sort= (enlaces compartibles y botón atrás)
  const [params, setParams] = useSearchParams();
  const query = params.get("q") ?? "";
  const sortParam = params.get("sort");
  const sort: SortKey = isSortKey(sortParam) ? sortParam : DEFAULT_SORT;
  const categorySlug = params.get("cat");

  const update = (key: string, value: string | null) =>
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        if (value) next.set(key, value);
        else next.delete(key);
        return next;
      },
      { replace: true },
    );

  // El filtrado es instantáneo; useDeferredValue mantiene el input fluido al teclear.
  const deferredQuery = useDeferredValue(query);

  const posts = useMemo(() => data?.posts ?? [], [data]);
  const categories = useMemo(() => data?.categories ?? [], [data]);
  const categoriesById = useMemo(() => new Map(categories.map((c) => [c.id, c])), [categories]);
  const index = useMemo(() => buildSearchIndex(posts), [posts]);
  const selected: Category | null = categories.find((c) => c.slug === categorySlug) ?? null;

  const matching = useMemo(
    () => filterPosts(posts, index, { query: deferredQuery, categoryId: null }),
    [posts, index, deferredQuery],
  );
  const counts = useMemo(() => {
    const map = new Map<number, number>();
    for (const post of matching) for (const id of post.categoryIds) map.set(id, (map.get(id) ?? 0) + 1);
    return map;
  }, [matching]);
  const results = useMemo(() => {
    const inCategory = selected ? matching.filter((p) => p.categoryIds.includes(selected.id)) : matching;
    return sortPosts(inCategory, sort);
  }, [matching, selected, sort]);

  // Render incremental: 24 tarjetas y se añaden más al acercarse al final.
  // El contador va "etiquetado" con los filtros: al cambiarlos vuelve a 24 sin efectos.
  const filtersKey = `${deferredQuery}|${selected?.id}|${sort}`;
  const [shown, setShown] = useState({ key: filtersKey, count: PAGE_SIZE });
  const visibleCount = shown.key === filtersKey ? shown.count : PAGE_SIZE;
  const visible = results.slice(0, visibleCount);
  const hasMore = visibleCount < results.length;

  const sentinelRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const sentinel = sentinelRef.current;
    if (!sentinel || !hasMore) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setShown((prev) => ({
            key: filtersKey,
            count: (prev.key === filtersKey ? prev.count : PAGE_SIZE) + PAGE_SIZE,
          }));
        }
      },
      { rootMargin: "800px 0px" },
    );
    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [filtersKey, hasMore, visibleCount]);

  const hasFilters = Boolean(query || selected || sort !== DEFAULT_SORT);

  return (
    <>
      <title>Utools · Curated developer tools</title>
      <Header />

      <section className="flex flex-col items-center gap-6 px-4 pt-28 pb-8">
        <h1 className="font-primary text-6xl md:text-7xl font-bold">Utools</h1>
        <SearchBar value={query} onChange={(text) => update("q", text || null)} />
        {categories.length > 0 && (
          <CategoryFilter
            categories={categories}
            counts={counts}
            selected={selected}
            onSelect={(c) => update("cat", c?.slug ?? null)}
          />
        )}
        <div className="flex items-center gap-4 text-sm text-white/70">
          {data && (
            <p aria-live="polite">
              {results.length} {results.length === 1 ? "tool" : "tools"}
            </p>
          )}
          <label className="flex items-center gap-2">
            Sort
            <select
              value={sort}
              onChange={(e) => update("sort", e.target.value === DEFAULT_SORT ? null : e.target.value)}
              className="bg-dark text-white border border-white/10 rounded-full px-3 py-1 cursor-pointer"
            >
              {Object.entries(SORTS).map(([key, label]) => (
                <option key={key} value={key}>
                  {label}
                </option>
              ))}
            </select>
          </label>
          {hasFilters && (
            <button type="button" onClick={() => setParams({}, { replace: true })} className="underline hover:text-white cursor-pointer">
              Clear
            </button>
          )}
        </div>
      </section>

      <main className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6 px-4 md:px-8 pb-16 max-w-[1800px] mx-auto">
        {isPending ? (
          Array.from({ length: 8 }, (_, i) => <Skeleton key={i} />)
        ) : isError && !data ? (
          <div className="col-span-full flex flex-col items-center gap-4 py-16 text-white/70">
            <p>Could not load the tools.</p>
            <Button onClick={() => refetch()} disabled={isFetching}>
              {isFetching ? "Retrying…" : "Retry"}
            </Button>
          </div>
        ) : results.length === 0 ? (
          <div className="col-span-full flex flex-col items-center gap-4 py-16 text-white/70">
            <p>No tools match {query ? <strong className="text-white">“{query}”</strong> : "these filters"}.</p>
            <Button onClick={() => setParams({}, { replace: true })}>Clear filters</Button>
          </div>
        ) : (
          visible.map((post, i) => (
            <PostCard key={post.id} post={post} categoriesById={categoriesById} eager={i < EAGER_IMAGES} />
          ))
        )}
      </main>
      {hasMore && <div ref={sentinelRef} aria-hidden="true" />}

      <Footer />
    </>
  );
}
