import { useDeferredValue, useEffect, useMemo, useRef, useState } from "react";
import { useLocation, useNavigationType, useSearchParams } from "react-router";
import Header from "@/layout/Header";
import Footer from "@/layout/Footer";
import Skeleton from "@/ui/Skeleton";
import SearchBar from "./SearchBar";
import CategoryTabs from "./CategoryTabs";
import PostCard from "./PostCard";
import PostRow from "./PostRow";
import ResultsToolbar from "./ResultsToolbar";
import { EmptyState, ErrorState } from "./EmptyState";
import { useCatalog } from "./useCatalog";
import { buildSearchIndex, DEFAULT_SORT, filterPosts, isSortKey, sortPosts, type SortKey } from "./filter";
import { parseHashQuery } from "./hashQuery";
import { DEFAULT_VIEW, readStoredView, resolveView, storeView, type View } from "./view";
import type { Category } from "./types";

const PAGE_SIZE = 24;
const EAGER_IMAGES = 4;
const HEADER_HEIGHT = 72;

export default function ExplorerPage() {
  const { data, isPending, isError, refetch, isFetching } = useCatalog();

  // Filtros en la URL: ?q=&cat=&sort=&view= (enlaces compartibles y botón atrás)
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

  const matching = useMemo(() => filterPosts(posts, index, { query, categoryId: null }), [posts, index, query]);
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
  const filtersKey = `${query}|${selected?.id}|${sort}|${view}`;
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

  // Cuando el buscador principal sale de la pantalla, el header muestra el suyo.
  const heroSearchRef = useRef<HTMLDivElement>(null);
  const [heroVisible, setHeroVisible] = useState(true);
  useEffect(() => {
    const el = heroSearchRef.current;
    if (!el) return;
    const observer = new IntersectionObserver(([entry]) => setHeroVisible(entry.isIntersecting), {
      rootMargin: `-${HEADER_HEIGHT}px 0px 0px 0px`,
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  // Mientras se escribe en el buscador del header, el header sigue compacto aunque
  // los resultados cambien la altura de la página (si no, perdería el foco).
  const [headerSearchFocused, setHeaderSearchFocused] = useState(false);
  const compactHeader = !heroVisible || headerSearchFocused;

  // La primera vista se compacta al filtrar, pero solo mientras está a la vista:
  // filtrar desde el header no debe mover el contenido de arriba.
  const filtering = Boolean(text || selected);
  const [heroCompact, setHeroCompact] = useState(filtering);
  if (heroVisible && !headerSearchFocused && heroCompact !== filtering) setHeroCompact(filtering);

  const searchProps = {
    value: text,
    onChange: (next: string) => setText(next),
    categories,
    selected,
    onSelectCategory: (category: Category | null, nextText?: string) =>
      nextText === undefined ? update({ cat: category?.slug ?? null }) : setText(nextText, { cat: category?.slug ?? null }),
  };

  return (
    <>
      <title>Utools · Curated developer tools</title>
      <Header
        compact={compactHeader}
        search={
          <div onFocus={() => setHeaderSearchFocused(true)} onBlur={() => setHeaderSearchFocused(false)}>
            <SearchBar {...searchProps} size="sm" shortcuts={compactHeader} />
          </div>
        }
      />

      {/* Primera vista tipo buscador; se compacta al filtrar para que se vean los resultados */}
      <section
        className={`flex flex-col items-center justify-center gap-6 px-4 transition-[padding] duration-300 ${
          heroCompact ? "pt-28 pb-8" : "min-h-[74svh] pt-24 pb-10"
        }`}
      >
        <div className="flex flex-col items-center gap-3 text-center">
          <h1 className="font-primary text-6xl md:text-8xl font-bold tracking-tight">Utools</h1>
          {!heroCompact && (
            <p className="text-white/60 md:text-lg animate-fadeIn">
              {data ? `${posts.length} curated tools` : "Curated tools"} for developers and designers.
            </p>
          )}
        </div>
        <div ref={heroSearchRef} className="w-full max-w-2xl">
          <SearchBar {...searchProps} shortcuts={!compactHeader} />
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

      <main className="mx-auto flex w-full max-w-[1400px] flex-col gap-4 px-4 md:px-8 pb-20">
        <ResultsToolbar
          count={data ? results.length : null}
          sort={sort}
          onSort={(next) => update({ sort: next === DEFAULT_SORT ? null : next })}
          view={view}
          onView={setView}
        />

        {isPending ? (
          <Results view={view}>{Array.from({ length: 8 }, (_, i) => <Skeleton key={i} variant={view === "list" ? "row" : "card"} />)}</Results>
        ) : isError && !data ? (
          <ErrorState retrying={isFetching} onRetry={() => void refetch()} />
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
                <PostRow key={post.id} post={post} categoriesById={categoriesById} />
              ) : (
                <PostCard key={post.id} post={post} categoriesById={categoriesById} eager={i < EAGER_IMAGES} />
              ),
            )}
          </Results>
        )}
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
