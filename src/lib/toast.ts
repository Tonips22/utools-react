import { toast } from "sonner";

type ToastColor = "success" | "danger" | "warning" | "default";

// Fachada sobre sonner: el resto de la app no depende de la librería.
type ToastAction = { label: string; onClick: () => void };

export function addToast({
  title,
  description,
  color = "default",
  action,
}: {
  title: string;
  description?: string;
  color?: ToastColor;
  /** Botón en el aviso (p. ej. "Undo") */
  action?: ToastAction;
}) {
  const options = description || action ? { description, action } : undefined;
  if (color === "success") toast.success(title, options);
  else if (color === "danger") toast.error(title, options);
  else if (color === "warning") toast.warning(title, options);
  else toast(title, options);
}
