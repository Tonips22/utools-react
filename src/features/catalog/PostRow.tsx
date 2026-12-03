import { memo } from "react";
import { ArrowUpRight, Star } from "lucide-react";
import { displayHost, safeUrl } from "@/lib/url";
import SiteIcon from "./SiteIcon";
import { registerClick } from "./clicks";
import BookmarkButton from "@/features/bookmarks/BookmarkButton";
import type { CatalogPost, Category } from "./types";

type PostRowProps = {
  post: CatalogPost;
  categoriesById: Map<number, Category>;
  saved?: boolean;
  onToggleSave?: (postId: string) => void;
};

// Fila de la vista de lista, tipo resultado de Google: rápida de escanear.
// El enlace del título cubre toda la fila (::after); el botón de guardar va encima.
function PostRow({ post, categoriesById, saved = false, onToggleSave }: PostRowProps) {
  const href = safeUrl(post.url) ?? undefined;
  const count = () => registerClick(post.id);
  const categories = post.categoryIds.map((id) => categoriesById.get(id)?.name).filter(Boolean);

  return (
    <article className="group relative flex items-center gap-4 rounded-xl px-3 py-3 sm:px-4 transition-colors hover:bg-white/5 has-[a:focus-visible]:outline-2 has-[a:focus-visible]:outline-white">
      <SiteIcon url={post.url} favicon={post.favicon} size={36} className="rounded-lg" />
      <div className="min-w-0 flex-1">
        <p className="truncate text-xs text-white/50">
          {displayHost(post.url)}
          {categories.length > 0 && <span> › {categories.join(" · ")}</span>}
        </p>
        <h3 className="flex items-center gap-1.5 text-lg text-light-blue decoration-1 underline-offset-4 group-hover:underline">
          <a
            href={href}
            target="_blank"
            rel="noopener noreferrer"
            data-cursor="card"
            onClick={count}
            onAuxClick={(e) => e.button === 1 && count()}
            className="truncate outline-none after:absolute after:inset-0 after:content-['']"
          >
            {post.title}
          </a>
          {post.featured && <Star size={12} className="shrink-0 fill-yellow-400 text-yellow-400" aria-label="Featured" />}
        </h3>
        <p className="truncate text-sm text-white/60">{post.description}</p>
      </div>
      {onToggleSave && <BookmarkButton postId={post.id} saved={saved} onToggle={onToggleSave} size={18} className="relative size-9 shrink-0" />}
      <ArrowUpRight
        size={18}
        aria-hidden="true"
        className="hidden sm:block shrink-0 text-white/60 opacity-0 -translate-x-1 transition duration-200 group-hover:translate-x-0 group-hover:opacity-100"
      />
    </article>
  );
}

export default memo(PostRow);
