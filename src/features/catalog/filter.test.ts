import { describe, it, expect } from "vitest";
import { buildSearchIndex, filterPosts, normalize, sortPosts, isSortKey } from "./filter";
import type { CatalogPost } from "./types";

const post = (p: Partial<CatalogPost> & Pick<CatalogPost, "id" | "title">): CatalogPost => ({
  description: "",
  url: `https://${p.id}.example.com`,
  image: null,
  thumbnail: null,
  favicon: null,
  clicks: 0,
  featured: false,
  publishedAt: null,
  categoryIds: [],
  ...p,
});

const posts = [
  post({ id: "a", title: "Squoosh", description: "Image optimizer", url: "https://squoosh.app", categoryIds: [3], clicks: 5 }),
  post({ id: "b", title: "shadcn", description: "Componentes de diseño", categoryIds: [7], clicks: 50, publishedAt: "2025-01-01" }),
  post({ id: "c", title: "Lucide", description: "Icon toolkit", categoryIds: [11, 7], clicks: 50, publishedAt: "2026-06-01" }),
  post({ id: "d", title: "anime.js", description: "Animation library", categoryIds: [14], featured: true }),
];
const index = buildSearchIndex(posts);
const ids = (list: CatalogPost[]) => list.map((p) => p.id);

describe("normalize", () => {
  it("quita tildes y mayúsculas", () => expect(normalize("DiSeÑo Ágil")).toBe("diseno agil"));
});

describe("filterPosts", () => {
  it("sin filtros devuelve todo", () => {
    expect(ids(filterPosts(posts, index, { query: "", categoryId: null }))).toEqual(["a", "b", "c", "d"]);
  });
  it("busca en título, descripción y dominio, sin tildes", () => {
    expect(ids(filterPosts(posts, index, { query: "squoosh.app", categoryId: null }))).toEqual(["a"]);
    expect(ids(filterPosts(posts, index, { query: "diseno", categoryId: null }))).toEqual(["b"]);
    expect(ids(filterPosts(posts, index, { query: "ICON", categoryId: null }))).toEqual(["c"]);
  });
  it("todas las palabras deben aparecer (en cualquier orden)", () => {
    expect(ids(filterPosts(posts, index, { query: "library animation", categoryId: null }))).toEqual(["d"]);
    expect(ids(filterPosts(posts, index, { query: "library icon", categoryId: null }))).toEqual([]);
  });
  it("filtra por favoritos y combina con búsqueda y categoría", () => {
    const saved = new Set(["b", "c"]);
    expect(ids(filterPosts(posts, index, { query: "", categoryId: null, onlyIds: saved }))).toEqual(["b", "c"]);
    expect(ids(filterPosts(posts, index, { query: "icon", categoryId: 7, onlyIds: saved }))).toEqual(["c"]);
    expect(ids(filterPosts(posts, index, { query: "", categoryId: null, onlyIds: new Set() }))).toEqual([]);
  });
  it("filtra por una categoría y combina con la búsqueda", () => {
    expect(ids(filterPosts(posts, index, { query: "", categoryId: 7 }))).toEqual(["b", "c"]);
    expect(ids(filterPosts(posts, index, { query: "icon", categoryId: 7 }))).toEqual(["c"]);
  });
});

describe("sortPosts", () => {
  it("relevant: destacados, luego clics, luego título", () => {
    expect(ids(sortPosts(posts, "relevant"))).toEqual(["d", "c", "b", "a"]);
  });
  it("newest: por fecha de publicación, los que no tienen al final", () => {
    expect(ids(sortPosts(posts, "newest"))).toEqual(["c", "b", "d", "a"]);
  });
  it("az / za ignorando mayúsculas", () => {
    expect(ids(sortPosts(posts, "az"))).toEqual(["d", "c", "b", "a"]);
    expect(ids(sortPosts(posts, "za"))).toEqual(["a", "b", "c", "d"]);
  });
  it("no modifica el array original", () => {
    sortPosts(posts, "za");
    expect(ids(posts)).toEqual(["a", "b", "c", "d"]);
  });
});

describe("isSortKey", () => {
  it("valida los valores de la URL", () => {
    expect(isSortKey("newest")).toBe(true);
    expect(isSortKey("alphabetical-az")).toBe(false);
    expect(isSortKey(null)).toBe(false);
  });
});
