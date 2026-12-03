// Estado del formulario de alta/edición (useReducer). Puro: se prueba en formState.test.ts.
import type { OptimizedImage } from "@/lib/images";

export const TITLE_MAX = 80;
export const DESCRIPTION_MAX = 300;
export const MAX_CATEGORIES = 3;

/** Imagen ya subida (URLs de Storage) o recién optimizada en el navegador (pendiente de subir). */
export type Cover =
  | { kind: "stored"; image: string; thumbnail: string | null }
  | { kind: "new"; source: "site" | "upload"; image: OptimizedImage; thumbnail: OptimizedImage; preview: string; originalSize: number };

export type Favicon = { kind: "stored"; url: string } | { kind: "new"; image: OptimizedImage; preview: string };

export type FormState = {
  url: string;
  title: string;
  description: string;
  categoryIds: number[];
  cover: Cover | null;
  favicon: Favicon | null;
  /** Imagen OG ya optimizada, para volver a ella si el usuario quita la suya */
  siteCover: Extract<Cover, { kind: "new" }> | null;
  /** Campos que el usuario ha tocado: el autocompletado no los pisa */
  dirty: { title: boolean; description: boolean; cover: boolean };
};

export type Action =
  | { type: "url"; value: string }
  | { type: "title"; value: string }
  | { type: "description"; value: string }
  | { type: "toggleCategory"; id: number }
  | { type: "autofillText"; title: string | null; description: string | null }
  | { type: "siteCover"; cover: Extract<Cover, { kind: "new" }> | null }
  | { type: "uploadCover"; cover: Extract<Cover, { kind: "new" }> }
  | { type: "useSiteCover" }
  | { type: "removeCover" }
  | { type: "favicon"; favicon: Favicon | null };

export function initialState(post?: {
  url: string;
  title: string;
  description: string;
  categoryIds: number[];
  image: string | null;
  thumbnail: string | null;
  favicon: string | null;
}): FormState {
  if (!post) {
    return {
      url: "",
      title: "",
      description: "",
      categoryIds: [],
      cover: null,
      favicon: null,
      siteCover: null,
      dirty: { title: false, description: false, cover: false },
    };
  }
  // Al editar, lo guardado cuenta como escrito por el usuario
  return {
    url: post.url,
    title: post.title,
    description: post.description,
    categoryIds: post.categoryIds,
    cover: post.image ? { kind: "stored", image: post.image, thumbnail: post.thumbnail } : null,
    favicon: post.favicon ? { kind: "stored", url: post.favicon } : null,
    siteCover: null,
    dirty: { title: true, description: true, cover: post.image !== null },
  };
}

export function reducer(state: FormState, action: Action): FormState {
  switch (action.type) {
    case "url":
      return { ...state, url: action.value };
    case "title":
      return { ...state, title: action.value.slice(0, TITLE_MAX), dirty: { ...state.dirty, title: action.value !== "" } };
    case "description":
      return {
        ...state,
        description: action.value.slice(0, DESCRIPTION_MAX),
        dirty: { ...state.dirty, description: action.value !== "" },
      };
    case "toggleCategory": {
      const selected = state.categoryIds.includes(action.id);
      if (!selected && state.categoryIds.length >= MAX_CATEGORIES) return state;
      return {
        ...state,
        categoryIds: selected ? state.categoryIds.filter((id) => id !== action.id) : [...state.categoryIds, action.id],
      };
    }
    case "autofillText":
      return {
        ...state,
        title: state.dirty.title ? state.title : (action.title ?? ""),
        description: state.dirty.description ? state.description : (action.description ?? ""),
      };
    case "siteCover":
      return { ...state, siteCover: action.cover, cover: state.dirty.cover ? state.cover : action.cover };
    case "uploadCover":
      return { ...state, cover: action.cover, dirty: { ...state.dirty, cover: true } };
    case "useSiteCover":
      return { ...state, cover: state.siteCover, dirty: { ...state.dirty, cover: false } };
    case "removeCover":
      return { ...state, cover: null, dirty: { ...state.dirty, cover: false } };
    case "favicon":
      return { ...state, favicon: action.favicon };
  }
}

export type FieldErrors = Partial<Record<"url" | "title" | "description" | "categories" | "cover", string>>;

export function validate(state: FormState, normalizedUrl: string | null): FieldErrors {
  const errors: FieldErrors = {};
  if (!normalizedUrl) errors.url = "Enter a valid http(s) link.";
  if (!state.title.trim()) errors.title = "Add a title.";
  if (state.description.length > DESCRIPTION_MAX) errors.description = `Max ${DESCRIPTION_MAX} characters.`;
  if (state.categoryIds.length === 0) errors.categories = "Pick at least one category.";
  if (!state.cover) errors.cover = "Add an image.";
  return errors;
}
