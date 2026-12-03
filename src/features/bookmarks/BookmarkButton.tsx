import type { MouseEvent } from "react";
import { Bookmark } from "lucide-react";

type Props = {
  postId: string;
  saved: boolean;
  onToggle: (postId: string) => void;
  /** Tamaño del icono */
  size?: number;
  className?: string;
};

// Guardar en favoritos. Va encima del enlace estirado de la tarjeta/fila:
// no abre el recurso ni cuenta un clic.
export default function BookmarkButton({ postId, saved, onToggle, size = 16, className = "" }: Props) {
  const onClick = (e: MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    onToggle(postId);
  };

  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={saved}
      aria-label={saved ? "Remove from saved" : "Save"}
      title={saved ? "Remove from saved" : "Save"}
      className={`z-10 grid place-items-center rounded-full transition duration-200 cursor-pointer active:scale-90 focus-visible:opacity-100 focus-visible:outline-2 focus-visible:outline-white ${
        saved ? "text-pink opacity-100" : "text-white/80 hover:text-white opacity-0 group-hover:opacity-100 [@media(hover:none)]:opacity-100"
      } ${className}`}
    >
      <Bookmark size={size} className={saved ? "fill-current" : ""} aria-hidden="true" />
    </button>
  );
}
