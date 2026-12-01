import { memo } from "react";
import Label from "@/ui/Label";
import { displayHost, safeUrl } from "@/lib/url";
import { registerClick } from "./clicks";
import type { CatalogPost, Category } from "./types";

type PostCardProps = {
  post: CatalogPost;
  categoriesById: Map<number, Category>;
  /** Las primeras tarjetas cargan su imagen sin esperar (mejor LCP) */
  eager?: boolean;
};

function PostCard({ post, categoriesById, eager = false }: PostCardProps) {
  const href = safeUrl(post.url) ?? undefined;
  const count = () => registerClick(post.id);

  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      onClick={count}
      onAuxClick={(e) => e.button === 1 && count()}
      className="group flex flex-col rounded-2xl bg-dark border border-white/10 hover:border-white/30 overflow-hidden h-[425px] shadow-lg hover:shadow-2xl hover:scale-102 active:scale-98 transition duration-200 ease-in-out focus-visible:outline-2 focus-visible:outline-white"
    >
      <div className="h-1/3 overflow-hidden bg-white/5">
        {(post.thumbnail || post.image) && (
          <img
            className="w-full h-full object-cover transition-transform duration-200 group-hover:scale-105"
            src={post.thumbnail ?? post.image ?? undefined}
            alt=""
            width={800}
            height={420}
            loading={eager ? "eager" : "lazy"}
            fetchPriority={eager ? "high" : "auto"}
            decoding="async"
          />
        )}
      </div>

      <div className="flex flex-col justify-between gap-4 p-4 h-2/3">
        <div className="flex flex-col gap-2 min-h-0">
          <h3 className="font-primary text-3xl leading-tight">{post.title}</h3>
          <p className="text-xs text-white/50">{displayHost(post.url)}</p>
          <p className="text-sm text-white/80 line-clamp-4">{post.description}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {post.categoryIds.map((id) => {
            const c = categoriesById.get(id);
            return c && <Label key={id} text={c.name} color={c.color} />;
          })}
        </div>
      </div>
    </a>
  );
}

export default memo(PostCard);
