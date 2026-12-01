import { useState, useEffect, useRef, useCallback } from "react";
import { useSearchParams } from 'react-router';
import Header from "@sections/Header.jsx";
import Post from "@components/Post.jsx";
import Button from "@components/Button.jsx";
import InputCheck from "@components/InputCheck.tsx";
import Footer from "@sections/Footer.jsx";
import { searchPosts, getAllCategories } from "@lib/db.js";
import Skeleton from "@components/Skeleton.jsx";
import SearchBar from "@components/SearchBar.tsx";
import Dropdown from "@components/Dropdown.tsx";
import { FaFilterCircleXmark } from "react-icons/fa6";
import ScrollToButton from "@components/ScrollToButton.tsx";

const PAGE_SIZE = 24;
const SKELETON_COUNT = 8;
const DEFAULT_ORDER = "alphabetical-az";

function Search() {
  // La URL es la única fuente de verdad para los filtros
  // (así funcionan los enlaces compartidos y el botón atrás).
  const [searchParams, setSearchParams] = useSearchParams();
  const searchTerm = searchParams.get("title") || "";
  const orderBy = searchParams.get("orderBy") || DEFAULT_ORDER;
  const categoriesKey = searchParams.getAll("category").join(",");

  // Identifica la combinación de filtros actual. Todo el estado de carga
  // se guarda "etiquetado" con esta clave, así al cambiar de filtros el
  // estado anterior deja de aplicar automáticamente (sin resets en efectos).
  const filtersKey = `${searchTerm}|${orderBy}|${categoriesKey}`;

  const [result, setResult] = useState({ key: null, posts: [], total: 0, page: 0 });
  const [error, setError] = useState(null);                   // { key, page }
  const [loadingMoreKey, setLoadingMoreKey] = useState(null); // filtersKey mientras carga "Load more"
  const [categories, setCategories] = useState([]);

  const abortRef = useRef(null);

  const isCurrent = (entry) => entry?.key === filtersKey;
  const errorPage = isCurrent(error) ? error.page : null;    // página que falló (null = sin error)
  const loading = !isCurrent(result) && errorPage !== 0;     // cargando la primera página
  const loadingMore = loadingMoreKey === filtersKey;
  const posts = isCurrent(result) ? result.posts : [];
  const total = isCurrent(result) ? result.total : 0;
  const hasMore = posts.length < total;

  useEffect(() => {
    document.title = "Search | Utools";
  }, []);

  // Carga una página. page 0 = reemplaza resultados; >0 = los añade al final.
  const loadPage = useCallback((pageToLoad) => {
    // Cancela la petición anterior: si el usuario escribe rápido,
    // una respuesta vieja nunca pisa a una nueva.
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    const { signal } = controller;

    searchPosts({
      term: searchTerm,
      categories: categoriesKey ? categoriesKey.split(",") : [],
      orderBy,
      page: pageToLoad,
      pageSize: PAGE_SIZE,
      signal,
    })
      .then(({ posts: newPosts, total: newTotal }) => {
        if (signal.aborted) return;
        setResult((prev) => ({
          key: filtersKey,
          posts: pageToLoad === 0 || prev.key !== filtersKey ? newPosts : [...prev.posts, ...newPosts],
          total: newTotal,
          page: pageToLoad,
        }));
        setError(null);
      })
      .catch((err) => {
        if (signal.aborted) return;
        console.error("Error fetching posts:", err);
        setError({ key: filtersKey, page: pageToLoad });
      })
      .finally(() => {
        if (!signal.aborted) setLoadingMoreKey(null);
      });
  }, [filtersKey, searchTerm, categoriesKey, orderBy]);

  // Cuando cambian los filtros, vuelve a la primera página.
  useEffect(() => {
    loadPage(0);
    return () => abortRef.current?.abort();
  }, [loadPage]);

  const handleLoadMore = () => {
    if (loadingMore) return;
    setLoadingMoreKey(filtersKey);
    loadPage(errorPage ?? result.page + 1);
  };

  useEffect(() => {
    getAllCategories()
      .then(setCategories)
      .catch((err) => console.error("Error fetching categories:", err));
  }, []);

  const selectedCategories = categoriesKey ? categoriesKey.split(",") : [];
  const isSelectedCategory = (name) => selectedCategories.includes(name.toLowerCase());

  const updateParams = (mutate) => {
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev);
      mutate(next);
      return next;
    }, { replace: true });
  };

  const handleCategoryChange = (name) => {
    const cat = name.toLowerCase();
    const next = isSelectedCategory(name)
      ? selectedCategories.filter((c) => c !== cat)
      : [...selectedCategories, cat];
    updateParams((p) => {
      p.delete("category");
      next.forEach((c) => p.append("category", c));
    });
  };

  const handleOrderChange = (order) => {
    updateParams((p) => (order === DEFAULT_ORDER ? p.delete("orderBy") : p.set("orderBy", order)));
  };

  const handleSearchChange = (text) => {
    updateParams((p) => (text ? p.set("title", text) : p.delete("title")));
  };

  const areFiltersApplied = selectedCategories.length > 0 || orderBy !== DEFAULT_ORDER;
  const onClearFilters = () => {
    updateParams((p) => {
      p.delete("orderBy");
      p.delete("category");
      p.delete("limit"); // parámetro antiguo
    });
  };

  return (
    <>
      <Header/>

      <ScrollToButton />

      <section className="min-h-[75vh] flex flex-col items-center justify-center">
        <h1 className="font-primary text-7xl font-bold pointer-events-none mb-8">Utools</h1>
        <SearchBar searchText={searchTerm} onSearch={handleSearchChange} />
        <div className="relative mt-4 flex items-center gap-4 text-white">
          {/* Categories Dropdown */}
          <Dropdown label="Categories" width="w-[500px]" flexWrap={true}>
            {categories.map((category) => (
              <InputCheck
                key={category.id}
                type="checkbox"
                name="categories"
                label={category.nombre}
                color={category.color}
                checked={isSelectedCategory(category.nombre)}
                onChange={() => handleCategoryChange(category.nombre)}
              />
            ))}
          </Dropdown>

          {/* Order Dropdown */}
          <Dropdown label="Order">
            <InputCheck
              type="radio"
              name="order"
              label="Alphabetical A-Z"
              checked={orderBy === "alphabetical-az"}
              onChange={() => handleOrderChange("alphabetical-az")}
            />
            <InputCheck
              type="radio"
              name="order"
              label="Alphabetical Z-A"
              checked={orderBy === "alphabetical-za"}
              onChange={() => handleOrderChange("alphabetical-za")}
            />
          </Dropdown>

          <button
            className={`hoverable ${areFiltersApplied ? 'opacity-100 bg-white text-dark' : 'opacity-50 pointer-events-none bg-dark text-white'} flex p-2 rounded-full hover:scale-105 active:scale-95 transition-transform duration-200 ease-in-out cursor-pointer`}
            onClick={onClearFilters}
            disabled={!areFiltersApplied}
            title="Clear filters"
          >
            <FaFilterCircleXmark className="text-lg" />
          </button>
        </div>
      </section>

      {!loading && errorPage !== 0 && total > 0 && (
        <p className="px-8 text-sm text-white/50">
          Showing {posts.length} of {total} {total === 1 ? "tool" : "tools"}
        </p>
      )}

      <main className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8 p-8 mb-8 z-20">
        {loading ? (
          Array.from({ length: SKELETON_COUNT }).map((_, index) => (
            <Skeleton key={index} />
          ))
        ) : errorPage === 0 ? (
          <p className="col-span-full text-center text-white/60 py-12">Something went wrong loading the posts.</p>
        ) : posts.length > 0 ? (
          <>
            {posts.map((post) => (
              <Post
                key={post.id}
                id={post.id}
                title={post.titulo}
                link={post.enlace}
                image={post.imagen}
                categories={post.post_categories}
              >
                {post.descripcion}
              </Post>
            ))}
            {/* Los skeletons se añaden DEBAJO: la página no se encoge y el scroll se queda donde estaba */}
            {loadingMore &&
              Array.from({ length: Math.min(SKELETON_COUNT, total - posts.length) }).map((_, index) => (
                <Skeleton key={`more-${index}`} />
              ))}
          </>
        ) : (
          <img src="/no-results.avif" alt="No results found" className="col-span-full mx-auto" loading="lazy" />
        )}
      </main>

      {!loading && (hasMore || errorPage !== null) && (
        <div className="flex justify-center mt-8">
          <Button
            className="font-semibold z-[990] min-w-[120px] min-h-[48px] text-white"
            onClick={handleLoadMore}
          >
            {loadingMore ? "Loading..." : errorPage !== null ? "Retry" : "Load more"}
          </Button>
        </div>
      )}

      <Footer />
    </>
  );
}

export default Search;
