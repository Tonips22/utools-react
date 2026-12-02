// Vista del catálogo: cuadrícula (por defecto) o lista. Se guarda en ?view= y en el navegador.
export type View = "grid" | "list";
export const DEFAULT_VIEW: View = "grid";
const STORAGE_KEY = "utools:view";

const isView = (value: string | null): value is View => value === "grid" || value === "list";

/** La URL manda; si no dice nada, la última vista elegida; si no, cuadrícula. */
export function resolveView(param: string | null, stored: string | null): View {
  if (isView(param)) return param;
  if (isView(stored)) return stored;
  return DEFAULT_VIEW;
}

export function readStoredView(): string | null {
  try {
    return localStorage.getItem(STORAGE_KEY);
  } catch {
    return null;
  }
}

export function storeView(view: View) {
  try {
    localStorage.setItem(STORAGE_KEY, view);
  } catch {
    // modo privado o almacenamiento lleno: no pasa nada
  }
}
