import { lazy, Suspense, useDeferredValue, useEffect, useMemo, useRef, useState } from "react";
import { useLocation, useNavigationType, useSearchParams } from "react-router";
import Header from "@/layout/Header";
import Footer from "@/layout/Footer";
import Skeleton from "@/ui/Skeleton";
import SearchBar from "./SearchBar";
import CategoryTabs from "./CategoryTabs";
import PostCard from "./PostCard";
import ResultsToolbar from "./ResultsToolbar";
import { useBookmarks } from "@/features/bookmarks/useBookmarks";
import { useCatalog } from "./useCatalog";
import { buildSearchIndex, DEFAULT_SORT, filterPosts, isSortKey, sortPosts, type SortKey } from "./filter";
import { parseHashQuery } from "./hashQuery";
import { DEFAULT_VIEW, readStoredView, resolveView, storeView, type View } from "./view";
import type { Category } from "./types";

// Fuera del JS inicial: la vista de lista (la de por defecto es la cuadrícula) y los
// estados vacío o de error, que casi nunca se ven en la primera visita.
const PostRow = lazy(() => import("./PostRow"));
const EmptyState = lazy(() => import("./EmptyState").then((m) => ({ default: m.EmptyState })));
const ErrorState = lazy(() => import("./EmptyState").then((m) => ({ default: m.ErrorState })));
const NoSavedState = lazy(() => import("./EmptyState").then((m) => ({ default: m.NoSavedState })));

const PAGE_SIZE = 24;

/**
 * Imágenes que se piden ya y con prioridad: solo la primera fila de la cuadrícula (mismos
 * cortes que Results). En móvil, pedir más de una compite por la red con la que se ve (LCP).
 */
function firstRowSize() {
  if (typeof window === "undefined") return 1;
  const columns = [
    ["(min-width: 1280px)", 4],
    ["(min-width: 1024px)", 3],
    ["(min-width: 640px)", 2],
  ] as const;
  return columns.find(([query]) => window.matchMedia(query).matches)?.[1] ?? 1;
}
const EAGER_IMAGES = firstRowSize();

export default function ExplorerPage() {
  const { data, isPending, isError, refetch, isFetching } = useCatalog();
  const bookmarks = useBookmarks();

  // Filtros en la URL: ?q=&cat=&sort=&view=&saved=1 (enlaces compartibles y botón atrás)
  const [params, setParams] = useSearchParams();

  // El texto del buscador vive en estado local: React Router aplica los cambios de URL
  // en una transición y, al escribir rápido, un input ligado a la URL perdería letras.
  // Se vuelve a leer de la URL solo al navegar (atrás/adelante o un enlace), no con
  // nuestras propias actualizaciones (REPLACE).
  const location = useLocation();
  const navigationType = useNavigationType();
  const [text, setTextState] = useState(() => params.get("q") ?? "");
  const [seenKey, setSeenKey] = useState(location.key);
  if (location.key !== seenKey) {
    setSeenKey(location.key);
    if (navigationType !== "REPLACE") setTextState(params.get("q") ?? "");
  }
  const sortParam = params.get("sort");
  const sort: SortKey = isSortKey(sortParam) ? sortParam : DEFAULT_SORT;
  const categorySlug = params.get("cat");
  const [storedView] = useState(readStoredView);
  const view = resolveView(params.get("view"), storedView);
  // "Saved" solo tiene sentido con sesión: sin ella se ignora
  const onlySaved = params.get("saved") === "1" && bookmarks.enabled;

  // Varias claves a la vez. `q` se escribe siempre desde el estado local, por si
  // la URL anterior aún no refleja lo último que se escribió.
  const update = (changes: Record<string, string | null>) =>
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        for (const [key, value] of Object.entries({ q: text || null, ...changes })) {
          if (value) next.set(key, value);
          else next.delete(key);
        }
        return next;
      },
      { replace: true },
    );
  const setText = (next: string, changes: Record<string, string | null> = {}) => {
    setTextState(next);
    update({ q: next || null, ...changes });
  };
  const setView = (next: View) => {
    storeView(next);
    update({ view: next === DEFAULT_VIEW ? null : next });
  };

  // El "#token" a medio escribir no filtra; useDeferredValue mantiene el input fluido.
  const query = useDeferredValue(parseHashQuery(text).query);

  const posts = useMemo(() => data?.posts ?? [], [data]);
  const categories = useMemo(() => data?.categories ?? [], [data]);
  const categoriesById = useMemo(() => new Map(categories.map((c) => [c.id, c])), [categories]);
  const index = useMemo(() => buildSearchIndex(posts), [posts]);
  const selected: Category | null = categories.find((c) => c.slug === categorySlug) ?? null;

  const onlyIds = onlySaved ? bookmarks.saved : null;
  const matching = useMemo(() => filterPosts(posts, index, { query, categoryId: null, onlyIds }), [posts, index, query, onlyIds]);
  const counts = useMemo(() => {
    const map = new Map<number, number>();
    for (const post of matching) for (const id of post.categoryIds) map.set(id, (map.get(id) ?? 0) + 1);
    return map;
  }, [matching]);
  const results = useMemo(() => {
    const inCategory = selected ? matching.filter((p) => p.categoryIds.includes(selected.id)) : matching;
    return sortPosts(inCategory, sort);
  }, [matching, selected, sort]);

  // Render incremental: 24 y se añaden más al acercarse al final.
  // El contador va "etiquetado" con los filtros: al cambiarlos vuelve a 24 sin efectos.
  const filtersKey = `${query}|${selected?.id}|${sort}|${view}|${onlySaved}`;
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

  const searchProps = {
    value: text,
    onChange: (next: string) => setText(next),
    categories,
    selected,
    onSelectCategory: (category: Category | null, nextText?: string) =>
      nextText === undefined ? update({ cat: category?.slug ?? null }) : setText(nextText, { cat: category?.slug ?? null }),
  };

  const skeletons = (
    <Results view={view}>{Array.from({ length: 8 }, (_, i) => <Skeleton key={i} variant={view === "list" ? "row" : "card"} />)}</Results>
  );

  return (
    <>
      <title>Utools · Curated developer tools</title>
      <Header />

      {/* Primera vista tipo buscador. Su altura no cambia al filtrar: así la página no salta. */}
      <section className="flex min-h-[74svh] flex-col items-center justify-center gap-6 px-4 pt-24 pb-10">
        <div className="flex flex-col items-center gap-3 text-center">
          <h1 className="font-primary text-6xl md:text-8xl font-bold tracking-tight">Utools</h1>
          <p className="text-white/60 md:text-lg">
            {data ? `${posts.length} curated tools` : "Curated tools"} for developers and designers.
          </p>
        </div>
        <div className="w-full max-w-2xl">
          <SearchBar {...searchProps} />
        </div>
        {categories.length > 0 && (
          <CategoryTabs
            categories={categories}
            counts={counts}
            total={matching.length}
            selected={selected}
            onSelect={(category) => update({ cat: category?.slug ?? null })}
          />
        )}
      </section>

      <main className="mx-auto flex min-h-svh w-full max-w-[1400px] flex-col gap-4 px-4 md:px-8 pb-20">
        <ResultsToolbar
          count={data ? results.length : null}
          sort={sort}
          onSort={(next) => update({ sort: next === DEFAULT_SORT ? null : next })}
          view={view}
          onView={setView}
          saved={
            bookmarks.enabled
              ? { active: onlySaved, count: bookmarks.saved.size, onToggle: () => update({ saved: onlySaved ? null : "1" }) }
              : undefined
          }
        />

        <Suspense fallback={skeletons}>
          {isPending || (onlySaved && bookmarks.loading) ? (
            skeletons
          ) : isError && !data ? (
            <ErrorState retrying={isFetching} onRetry={() => void refetch()} />
          ) : onlySaved && bookmarks.saved.size === 0 ? (
            <NoSavedState onShowAll={() => update({ saved: null })} />
          ) : results.length === 0 ? (
            <EmptyState
              query={query}
              category={selected}
              onClearQuery={() => setText("")}
              onClearCategory={() => update({ cat: null })}
            />
          ) : (
            <Results view={view}>
              {visible.map((post, i) =>
                view === "list" ? (
                  <PostRow
                    key={post.id}
                    post={post}
                    categoriesById={categoriesById}
                    saved={bookmarks.saved.has(post.id)}
                    onToggleSave={bookmarks.toggle}
                  />
                ) : (
                  <PostCard
                    key={post.id}
                    post={post}
                    categoriesById={categoriesById}
                    eager={i < EAGER_IMAGES}
                    saved={bookmarks.saved.has(post.id)}
                    onToggleSave={bookmarks.toggle}
                  />
                ),
              )}
            </Results>
          )}
        </Suspense>
        {hasMore && <div ref={sentinelRef} aria-hidden="true" />}
      </main>

      <Footer />
    </>
  );
}

function Results({ view, children }: { view: View; children: React.ReactNode }) {
  return view === "list" ? (
    <div className="mx-auto flex w-full max-w-4xl flex-col">{children}</div>
  ) : (
    <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">{children}</div>
  );
}
