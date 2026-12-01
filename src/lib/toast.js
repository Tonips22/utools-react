import { toast } from "sonner";

// Mantiene la API que usaba HeroUI: addToast({ title, description, color })
export function addToast({ title, description, color } = {}) {
  const options = description ? { description } : undefined;
  switch (color) {
    case "success": return toast.success(title, options);
    case "danger":  return toast.error(title, options);
    case "warning": return toast.warning(title, options);
    default:        return toast(title, options);
  }
}
