import { Link } from "react-router";
import { ArrowUpRight, CircleAlert, Pencil, Trash2 } from "lucide-react";
import { displayHost, safeUrl } from "@/lib/url";
import CategoryDots from "@/features/catalog/CategoryDots";
import type { Category } from "@/features/catalog/types";
import type { PostStatus } from "@/lib/db";
import { STATUS_STYLES } from "./status";

export type MyPost = {
  id: string;
  title: string;
  url: string;
  image: string | null;
  status: PostStatus;
  rejectionReason: string | null;
  createdAt: string;
  categoryIds: number[];
};

const iconButton =
  "grid size-9 place-items-center rounded-full text-white/60 transition-colors hover:bg-white/8 hover:text-white cursor-pointer";

// Fila de "My posts": miniatura, estado, fecha, motivo de rechazo y acciones.
export default function MyPostRow({
  post,
  categoriesById,
  onDelete,
}: {
  post: MyPost;
  categoriesById: Map<number, Category>;
  onDelete: (post: MyPost) => void;
}) {
  const status = STATUS_STYLES[post.status];
  const href = post.status === "published" ? safeUrl(post.url) : null;
  const date = new Date(post.createdAt).toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric" });

  return (
    <li className="flex flex-col gap-3 rounded-2xl border border-white/10 bg-white/[0.02] p-3 sm:flex-row sm:items-center sm:gap-4">
      <div className="flex min-w-0 flex-1 items-center gap-4">
        <div className="aspect-video w-24 shrink-0 overflow-hidden rounded-lg bg-white/5 sm:w-32">
          {post.image && <img src={post.image} alt="" className="size-full object-cover" loading="lazy" decoding="async" />}
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${status.className}`}>{status.label}</span>
            <span className="text-xs text-white/40">{date}</span>
          </div>
          <h3 className="mt-1 truncate text-lg">{post.title}</h3>
          <p className="truncate text-xs text-white/50">{displayHost(post.url)}</p>
          <div className="mt-1 hidden sm:block">
            <CategoryDots categoryIds={post.categoryIds} categoriesById={categoriesById} />
          </div>
        </div>
      </div>

      {post.status === "rejected" && (
        <p className="flex items-start gap-2 rounded-xl bg-danger/10 px-3 py-2 text-sm text-white/80 sm:max-w-xs">
          <CircleAlert size={16} className="mt-0.5 shrink-0 text-danger" aria-hidden="true" />
          <span>{post.rejectionReason || "Rejected without a reason."}</span>
        </p>
      )}

      <div className="flex shrink-0 items-center justify-end gap-1">
        {href && (
          <a href={href} target="_blank" rel="noopener noreferrer" aria-label={`Open ${post.title}`} title="Open" className={iconButton}>
            <ArrowUpRight size={18} aria-hidden="true" />
          </a>
        )}
        <Link to={`/submit/${post.id}`} aria-label={`Edit ${post.title}`} title="Edit" className={iconButton}>
          <Pencil size={16} aria-hidden="true" />
        </Link>
        <button
          type="button"
          onClick={() => onDelete(post)}
          aria-label={`Delete ${post.title}`}
          title="Delete"
          data-cursor="danger"
          className={`${iconButton} hover:bg-danger/15 hover:text-danger`}
        >
          <Trash2 size={16} aria-hidden="true" />
        </button>
      </div>
    </li>
  );
}
