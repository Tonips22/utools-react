// Fachada de avisos: el resto de la app no depende de la librería (sonner).
// sonner pesa ~10 KB gzip y casi ninguna visita muestra un aviso, así que no va en el
// arranque: el primer addToast() monta el <Toaster> (ver ui/LazyToaster) y descarga la
// librería; los avisos pedidos mientras tanto salen después, en orden.

type ToastColor = "success" | "danger" | "warning" | "default";
type ToastAction = { label: string; onClick: () => void };
type ToastInput = {
  title: string;
  description?: string;
  color?: ToastColor;
  /** Botón en el aviso (p. ej. "Undo") */
  action?: ToastAction;
};

// ── Estado mínimo para LazyToaster (useSyncExternalStore) ────────────
let requested = false;
const listeners = new Set<() => void>();
export const subscribeToaster = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};
export const isToasterRequested = () => requested;

// El <Toaster> de sonner se suscribe a los avisos al montarse: los que se lanzan antes se
// perderían, así que se espera a que avise de que ya está montado.
let markMounted: () => void = () => {};
const mounted = new Promise<void>((resolve) => {
  markMounted = resolve;
});
export const markToasterMounted = () => markMounted();

let sonner: Promise<typeof import("sonner")> | undefined;

export function addToast({ title, description, color = "default", action }: ToastInput) {
  if (!requested) {
    requested = true;
    listeners.forEach((listener) => listener());
  }
  sonner ??= import("sonner");
  const options = description || action ? { description, action } : undefined;
  void Promise.all([sonner, mounted]).then(([{ toast }]) => {
    if (color === "success") toast.success(title, options);
    else if (color === "danger") toast.error(title, options);
    else if (color === "warning") toast.warning(title, options);
    else toast(title, options);
  });
}
