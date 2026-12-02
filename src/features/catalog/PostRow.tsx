import { memo } from "react";
import { ArrowUpRight, Star } from "lucide-react";
import { displayHost, safeUrl } from "@/lib/url";
import SiteIcon from "./SiteIcon";
import { registerClick } from "./clicks";
import type { CatalogPost, Category } from "./types";

type PostRowProps = {
  post: CatalogPost;
  categoriesById: Map<number, Category>;
};

// Fila de la vista de lista, tipo resultado de Google: rápida de escanear.
function PostRow({ post, categoriesById }: PostRowProps) {
  const href = safeUrl(post.url) ?? undefined;
  const count = () => registerClick(post.id);
  const categories = post.categoryIds.map((id) => categoriesById.get(id)?.name).filter(Boolean);

  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      data-cursor="card"
      onClick={count}
      onAuxClick={(e) => e.button === 1 && count()}
      className="group flex items-center gap-4 rounded-xl px-3 py-3 sm:px-4 transition-colors hover:bg-white/5 focus-visible:outline-2 focus-visible:outline-white"
    >
      <SiteIcon url={post.url} favicon={post.favicon} size={36} className="rounded-lg" />
      <div className="min-w-0 flex-1">
        <p className="truncate text-xs text-white/50">
          {displayHost(post.url)}
          {categories.length > 0 && <span> › {categories.join(" · ")}</span>}
        </p>
        <h3 className="flex items-center gap-1.5 text-lg text-light-blue decoration-1 underline-offset-4 group-hover:underline">
          <span className="truncate">{post.title}</span>
          {post.featured && <Star size={12} className="shrink-0 fill-yellow-400 text-yellow-400" aria-label="Featured" />}
        </h3>
        <p className="truncate text-sm text-white/60">{post.description}</p>
      </div>
      <ArrowUpRight
        size={18}
        aria-hidden="true"
        className="hidden sm:block shrink-0 text-white/60 opacity-0 -translate-x-1 transition duration-200 group-hover:translate-x-0 group-hover:opacity-100"
      />
    </a>
  );
}

export default memo(PostRow);
