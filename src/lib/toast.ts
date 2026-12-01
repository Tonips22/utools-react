import { toast } from "sonner";

type ToastColor = "success" | "danger" | "warning" | "default";

// Fachada sobre sonner: el resto de la app no depende de la librería.
export function addToast({ title, description, color = "default" }: { title: string; description?: string; color?: ToastColor }) {
  const options = description ? { description } : undefined;
  if (color === "success") toast.success(title, options);
  else if (color === "danger") toast.error(title, options);
  else if (color === "warning") toast.warning(title, options);
  else toast(title, options);
}
