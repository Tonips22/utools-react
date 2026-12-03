import { memo, type PointerEvent } from "react";
import { Star } from "lucide-react";
import { displayHost, safeUrl } from "@/lib/url";
import CategoryDots from "./CategoryDots";
import SiteIcon from "./SiteIcon";
import { registerClick } from "./clicks";
import BookmarkButton from "@/features/bookmarks/BookmarkButton";
import type { CatalogPost, Category } from "./types";
import "./postcard.css";

type PostCardProps = {
  post: CatalogPost;
  categoriesById: Map<number, Category>;
  /** Las primeras tarjetas cargan su imagen sin esperar (mejor LCP) */
  eager?: boolean;
  /** Vista previa del formulario: no registra clics */
  preview?: boolean;
  /** Favoritos: sin onToggleSave no se muestra el botón */
  saved?: boolean;
  onToggleSave?: (postId: string) => void;
};

// Inclinación 3D y brillo que siguen al ratón: se escriben como variables CSS
// desde el evento, sin estado de React (cero renders al mover el ratón).
function tilt(e: PointerEvent<HTMLElement>) {
  if (e.pointerType !== "mouse") return;
  const el = e.currentTarget;
  const r = el.getBoundingClientRect();
  const px = (e.clientX - r.left) / r.width;
  const py = (e.clientY - r.top) / r.height;
  el.style.setProperty("--rx", `${(0.5 - py) * 10}deg`);
  el.style.setProperty("--ry", `${(px - 0.5) * 12}deg`);
  el.style.setProperty("--mx", `${px * 100}%`);
  el.style.setProperty("--my", `${py * 100}%`);
}
function untilt(e: PointerEvent<HTMLElement>) {
  e.currentTarget.style.setProperty("--rx", "0deg");
  e.currentTarget.style.setProperty("--ry", "0deg");
}

// Tarjeta de la cuadrícula ("holo"). El enlace del título se estira (::after) para
// cubrir toda la tarjeta; el botón de guardar va encima (un botón no puede ir dentro de un <a>).
function PostCard({ post, categoriesById, eager = false, preview = false, saved = false, onToggleSave }: PostCardProps) {
  const href = safeUrl(post.url) ?? undefined;
  const count = () => {
    if (!preview) registerClick(post.id);
  };
  const image = post.thumbnail ?? post.image;

  return (
    <article
      onPointerMove={tilt}
      onPointerLeave={untilt}
      className="holo-card group relative flex flex-col rounded-2xl bg-dark border border-white/10 overflow-hidden has-[a:focus-visible]:outline-2 has-[a:focus-visible]:outline-offset-2 has-[a:focus-visible]:outline-white"
    >
      <div className="aspect-video overflow-hidden bg-white/5">
        {image && (
          <img
            className="size-full object-cover"
            src={image}
            alt=""
            width={800}
            height={450}
            loading={eager ? "eager" : "lazy"}
            fetchPriority={eager ? "high" : "auto"}
            decoding="async"
          />
        )}
      </div>
      <div className="flex flex-1 flex-col gap-2 p-4">
        <div className="flex items-center gap-2 text-xs text-white/50">
          <SiteIcon url={post.url} favicon={post.favicon} size={16} />
          <span className="truncate">{displayHost(post.url)}</span>
          {post.featured && <Star size={12} className="ml-auto shrink-0 fill-yellow-400 text-yellow-400" aria-label="Featured" />}
        </div>
        <h3 className="font-primary text-xl leading-tight">
          <a
            href={href}
            target="_blank"
            rel="noopener noreferrer"
            data-cursor="card"
            onClick={count}
            onAuxClick={(e) => e.button === 1 && count()}
            className="outline-none after:absolute after:inset-0 after:content-['']"
          >
            {post.title}
          </a>
        </h3>
        <p className="text-sm text-white/60 line-clamp-2">{post.description}</p>
        <div className="mt-auto pt-1">
          <CategoryDots categoryIds={post.categoryIds} categoriesById={categoriesById} />
        </div>
      </div>
      <span aria-hidden="true" className="holo-shine" />
      {onToggleSave && (
        <BookmarkButton
          postId={post.id}
          saved={saved}
          onToggle={onToggleSave}
          className="absolute right-3 top-3 size-9 bg-black/55 backdrop-blur-sm border border-white/15"
        />
      )}
    </article>
  );
}

export default memo(PostCard);
