// Modelo del catálogo (camelCase). El paso desde las filas de la BD (snake_case)
// vive solo en api.ts.
export type Category = {
  id: number;
  name: string;
  slug: string;
  icon: string | null;
  color: string | null;
  description: string | null;
  sortOrder: number;
};

export type CatalogPost = {
  id: string;
  title: string;
  description: string;
  url: string;
  image: string | null;
  thumbnail: string | null;
  favicon: string | null;
  clicks: number;
  featured: boolean;
  publishedAt: string | null;
  categoryIds: number[];
};

export type Catalog = {
  posts: CatalogPost[];
  categories: Category[];
  fetchedAt: number;
};
