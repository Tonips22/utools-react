import { normalize } from "@/features/catalog/filter";
import type { Category } from "@/features/catalog/types";

// Lógica pura de la sección Categories (sin React ni red): slug, validación, colores y orden.

export const NAME_MAX = 40;
export const DESCRIPTION_MAX = 160;
const SLUG_FORMAT = /^[a-z0-9]+(-[a-z0-9]+)*$/;

/** "Convert & Optimize" → "convert-optimize"; "Diseño 3D" → "diseno-3d". */
export function slugify(name: string): string {
  return normalize(name)
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export type CategoryDraft = { name: string; slug: string; description: string };
export type CategoryErrors = Partial<Record<keyof CategoryDraft, string>>;

/** Errores por campo; nombre y slug repetidos se comprueban contra las demás categorías. */
export function validateCategory(draft: CategoryDraft, others: Pick<Category, "name" | "slug">[]): CategoryErrors {
  const errors: CategoryErrors = {};
  const name = draft.name.trim();
  if (!name) errors.name = "Name is required.";
  else if (name.length > NAME_MAX) errors.name = `Use ${NAME_MAX} characters or fewer.`;
  else if (others.some((c) => c.name.trim().toLowerCase() === name.toLowerCase())) errors.name = "Another category already has this name.";

  if (!draft.slug) errors.slug = "Slug is required.";
  else if (!SLUG_FORMAT.test(draft.slug)) errors.slug = "Use lowercase letters, numbers and single hyphens.";
  else if (others.some((c) => c.slug === draft.slug)) errors.slug = "Another category already has this slug.";

  if (draft.description.trim().length > DESCRIPTION_MAX) errors.description = `Use ${DESCRIPTION_MAX} characters or fewer.`;
  return errors;
}

// Los colores se guardan como "#rrggbbcc" (80 % de opacidad), igual que los de siempre.
export const toStoredColor = (hex: string) => `${hex.slice(0, 7).toLowerCase()}cc`;
export function toInputColor(stored: string | null): string {
  const hex = (stored ?? "").replace(/^#?/, "#").slice(0, 7).toLowerCase();
  return /^#[0-9a-f]{6}$/.test(hex) ? hex : "#64748b";
}

/** Mueve un elemento de `from` a `to` sin mutar la lista. */
export function moveItem<T>(list: readonly T[], from: number, to: number): T[] {
  if (from === to || from < 0 || from >= list.length) return [...list];
  const next = [...list];
  const [item] = next.splice(from, 1);
  next.splice(Math.max(0, Math.min(to, next.length)), 0, item);
  return next;
}
