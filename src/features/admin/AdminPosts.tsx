import { useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router";
import { ArrowUpDown, ArrowUpRight, Pencil, Search, Star, Tag, Trash2, X } from "lucide-react";
import type { AdminPost, PostStatus } from "@/lib/db";
import { displayHost, safeUrl } from "@/lib/url";
import { useAuthStore } from "@/features/auth/authStore";
import { normalize } from "@/features/catalog/filter";
import SiteIcon from "@/features/catalog/SiteIcon";
import { useCatalog } from "@/features/catalog/useCatalog";
import { STATUS_STYLES } from "@/features/account/status";
import Button from "@/ui/Button";
import ConfirmDialog from "@/ui/ConfirmDialog";
import SelectMenu from "@/ui/SelectMenu";
import AuthorBadge, { UserAvatar } from "./AuthorBadge";
import { parseAuthorParam } from "./authorFilter";
import BackfillPanel from "./BackfillPanel";
import OrphanImagesPanel from "./OrphanImagesPanel";
import RejectDialog from "./RejectDialog";
import { timeAgo } from "./format";
import { useAdminPosts, useModerate, useSetStatus } from "./useAdminPosts";
import { useAdminUsers, useUsersById } from "./useAdminUsers";

const SORTS = { newest: "Newest", oldest: "Oldest", clicks: "Most clicks", az: "A → Z" } as const;
type Sort = keyof typeof SORTS;
const SORT_OPTIONS = Object.entries(SORTS) as [Sort, string][];
const STATUSES: PostStatus[] = ["pending", "published", "rejected"];
const STATUS_OPTIONS = STATUSES.map((s) => [s, STATUS_STYLES[s].label] as const);
const PAGE = 50;

const COMPARE: Record<Sort, (a: AdminPost, b: AdminPost) => number> = {
  newest: (a, b) => b.createdAt.localeCompare(a.createdAt),
  oldest: (a, b) => a.createdAt.localeCompare(b.createdAt),
  clicks: (a, b) => b.clicks - a.clicks || b.createdAt.localeCompare(a.createdAt),
  az: (a, b) => a.title.localeCompare(b.title, "en", { sensitivity: "base" }),
};

const iconButton = "grid size-8 place-items-center rounded-full text-white/60 transition-colors hover:bg-white/8 hover:text-white cursor-pointer";

// Todos los posts: búsqueda, filtros y orden en la URL; estado, destacado, editar y borrar.
export default function AdminPosts() {
  const adminId = useAuthStore((s) => s.user?.id ?? "");
  const { data, isPending, isError, refetch } = useAdminPosts();
  const catalog = useCatalog();
  const categories = useMemo(() => catalog.data?.categories ?? [], [catalog.data]);
  const categoriesById = useMemo(() => new Map(categories.map((c) => [c.id, c])), [categories]);
  const moderate = useModerate();
  const setStatus = useSetStatus();
  const usersLoading = useAdminUsers().isPending;
  const usersById = useUsersById();

  const [params, setParams] = useSearchParams();
  const q = params.get("q") ?? "";
  const statusParam = params.get("status");
  const status = (STATUSES as string[]).includes(statusParam ?? "") ? (statusParam as PostStatus) : null;
  const cat = params.get("cat");
  const category = categories.find((c) => c.slug === cat) ?? null;
  const author = parseAuthorParam(params.get("author"));
  const sortParam = params.get("sort");
  const sort: Sort = sortParam && sortParam in SORTS ? (sortParam as Sort) : "newest";
  const update = (changes: Record<string, string | null>) =>
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        for (const [k, v] of Object.entries(changes)) {
          if (v) next.set(k, v);
          else next.delete(k);
        }
        return next;
      },
      { replace: true },
    );

  const posts = useMemo(() => data ?? [], [data]);
  const counts = useMemo(() => {
    const c: Record<PostStatus, number> = { pending: 0, published: 0, rejected: 0 };
    for (const p of posts) c[p.status]++;
    return c;
  }, [posts]);
  const results = useMemo(() => {
    const terms = normalize(q).split(/\s+/).filter(Boolean);
    return posts
      .filter((p) => !status || p.status === status)
      .filter((p) => !category || p.categoryIds.includes(category.id))
      .filter((p) => !author || p.userId === author)
      .filter((p) => {
        if (!terms.length) return true;
        const text = normalize(`${p.title} ${displayHost(p.url)} ${p.description}`);
        return terms.every((t) => text.includes(t));
      })
      .sort(COMPARE[sort]);
  }, [posts, q, status, category, author, sort]);

  const filtersKey = `${q}|${status}|${cat}|${author}|${sort}`;
  const [shown, setShown] = useState({ key: filtersKey, count: PAGE });
  const visibleCount = shown.key === filtersKey ? shown.count : PAGE;

  const [rejecting, setRejecting] = useState<AdminPost | null>(null);
  const [deleting, setDeleting] = useState<AdminPost | null>(null);
  const changeStatus = (post: AdminPost, next: PostStatus) => {
    if (next === post.status) return;
    if (next === "rejected") setRejecting(post);
    else setStatus(post, next);
  };

  const statusMenu = (post: AdminPost) => (
    <SelectMenu
      value={post.status}
      options={STATUS_OPTIONS}
      onChange={(next) => changeStatus(post, next)}
      label={`Status of ${post.title}`}
      display={<span className={`rounded-full px-2 py-0.5 text-xs font-medium ${STATUS_STYLES[post.status].className}`}>{STATUS_STYLES[post.status].label}</span>}
      align="left"
      className="border-transparent! px-1.5! py-1!"
    />
  );

  if (isPending) return <div className="h-96 animate-pulse rounded-2xl bg-white/[0.04]" aria-busy="true" />;
  if (isError) {
    return (
      <div className="flex flex-col items-center gap-4 py-16 text-white/70">
        <p>Could not load the posts.</p>
        <Button onClick={() => void refetch()}>Retry</Button>
      </div>
    );
  }

  const categoryOptions = [["", "All categories"] as const, ...categories.map((c) => [c.slug, c.name] as const)];

  return (
    <>
      {adminId && <BackfillPanel posts={posts} adminId={adminId} />}
      <OrphanImagesPanel />

      {/* Filtros */}
      <div className="mb-4 flex flex-col gap-3">
        <label className="flex items-center gap-2 rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2.5 transition-colors hover:border-white/25 focus-within:border-white/40">
          <Search size={16} className="text-white/40" aria-hidden="true" />
          <input
            type="search"
            value={q}
            onChange={(e) => update({ q: e.target.value || null })}
            placeholder="Search posts…"
            aria-label="Search posts"
            className="min-w-0 flex-1 bg-transparent outline-none placeholder:text-white/30 [&::-webkit-search-cancel-button]:hidden"
          />
        </label>
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <div role="group" aria-label="Filter by status" className="flex flex-wrap gap-2">
            {[null, ...STATUSES].map((s) => (
              <button
                key={s ?? "all"}
                type="button"
                aria-pressed={status === s}
                onClick={() => update({ status: s })}
                className={`rounded-full border px-3 py-1.5 transition-colors cursor-pointer ${
                  status === s ? "border-white bg-white text-dark" : "border-white/10 text-white/70 hover-soft"
                }`}
              >
                {s ? STATUS_STYLES[s].label : "All"}{" "}
                <span className={status === s ? "text-dark/50" : "text-white/40"}>{s ? counts[s] : posts.length}</span>
              </button>
            ))}
          </div>
          {author && (
            <button
              type="button"
              onClick={() => update({ author: null })}
              aria-label={`Remove author filter: ${usersById.get(author)?.name ?? "user"}`}
              className="inline-flex items-center gap-1.5 rounded-full border border-white/40 bg-white/10 py-1 pr-2 pl-1.5 text-white transition-colors hover:bg-white/15 cursor-pointer"
            >
              <UserAvatar user={usersById.get(author)} size={18} />
              By {usersById.get(author)?.name ?? "user"}
              <X size={14} aria-hidden="true" />
            </button>
          )}
          <div className="ml-auto flex gap-2">
            <SelectMenu
              value={category?.slug ?? ""}
              options={categoryOptions}
              onChange={(slug) => update({ cat: slug || null })}
              label="Category"
              icon={<Tag size={14} className="text-white/60" aria-hidden="true" />}
            />
            <SelectMenu
              value={sort}
              options={SORT_OPTIONS}
              onChange={(s) => update({ sort: s === "newest" ? null : s })}
              label="Sort by"
              icon={<ArrowUpDown size={14} className="text-white/60" aria-hidden="true" />}
            />
          </div>
        </div>
      </div>

      <p className="mb-2 text-sm text-white/50" aria-live="polite">
        {results.length} {results.length === 1 ? "post" : "posts"}
      </p>

      {results.length === 0 ? (
        <p className="py-16 text-center text-white/60">No posts match these filters.</p>
      ) : (
        <div className="rounded-2xl border border-white/10">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-white/10 text-xs uppercase tracking-wide text-white/40">
              <tr>
                <th scope="col" className="px-4 py-3 font-medium">Post</th>
                <th scope="col" className="hidden px-2 py-3 font-medium sm:table-cell">Status</th>
                <th scope="col" className="hidden px-2 py-3 font-medium lg:table-cell">Categories</th>
                <th scope="col" className="hidden px-2 py-3 text-right font-medium md:table-cell">Clicks</th>
                <th scope="col" className="px-2 py-3 font-medium"><span className="sr-only">Featured</span></th>
                <th scope="col" className="hidden px-2 py-3 font-medium md:table-cell">Added</th>
                <th scope="col" className="px-4 py-3 text-right font-medium"><span className="sr-only">Actions</span></th>
              </tr>
            </thead>
            <tbody>
              {results.slice(0, visibleCount).map((post) => {
                const href = safeUrl(post.url) ?? undefined;
                const thumb = post.thumbnail ?? post.image;
                return (
                  <tr key={post.id} className="border-b border-white/5 last:border-0 hover:bg-white/[0.02]">
                    <td className="max-w-0 w-full px-3 py-2.5 sm:px-4">
                      <div className="flex items-center gap-3">
                        <div className="hidden aspect-video w-16 shrink-0 overflow-hidden rounded-md bg-white/5 sm:block">
                          {thumb && <img src={thumb} alt="" className="size-full object-cover" loading="lazy" decoding="async" />}
                        </div>
                        <div className="min-w-0">
                          <p className="truncate font-medium">{post.title}</p>
                          <p className="flex min-w-0 items-center gap-1.5 text-xs text-white/50">
                            <SiteIcon url={post.url} favicon={post.favicon} size={12} /> <span className="truncate">{displayHost(post.url)}</span>
                            <span aria-hidden="true">·</span>
                            <AuthorBadge user={post.userId ? usersById.get(post.userId) : undefined} loading={usersLoading} />
                          </p>
                          <div className="-ml-1.5 sm:hidden">{statusMenu(post)}</div>
                          {post.status === "rejected" && post.rejectionReason && (
                            <p className="truncate text-xs text-danger/80" title={post.rejectionReason}>
                              {post.rejectionReason}
                            </p>
                          )}
                        </div>
                      </div>
                    </td>
                    <td className="hidden px-2 py-2.5 sm:table-cell">{statusMenu(post)}</td>
                    <td className="hidden px-2 py-2.5 lg:table-cell">
                      <span className="block max-w-48 truncate text-xs text-white/60">
                        {post.categoryIds.map((id) => categoriesById.get(id)?.name).filter(Boolean).join(", ")}
                      </span>
                    </td>
                    <td className="hidden px-2 py-2.5 text-right tabular-nums text-white/70 md:table-cell">{post.clicks}</td>
                    <td className="px-2 py-2.5">
                      <button
                        type="button"
                        aria-pressed={post.featured}
                        aria-label={post.featured ? `Unfeature ${post.title}` : `Feature ${post.title}`}
                        title={post.featured ? "Featured" : "Feature"}
                        onClick={() => moderate.mutate({ type: "featured", post, featured: !post.featured })}
                        className={iconButton}
                      >
                        <Star size={16} className={post.featured ? "fill-yellow-400 text-yellow-400" : ""} aria-hidden="true" />
                      </button>
                    </td>
                    <td className="hidden whitespace-nowrap px-2 py-2.5 text-xs text-white/50 md:table-cell" title={new Date(post.createdAt).toLocaleString()}>
                      {timeAgo(post.createdAt)}
                    </td>
                    <td className="px-4 py-2.5">
                      <div className="flex justify-end gap-0.5">
                        {href && (
                          <a href={href} target="_blank" rel="noopener noreferrer" aria-label={`Open ${post.title}`} title="Open" className={`${iconButton} hidden! sm:grid!`}>
                            <ArrowUpRight size={16} aria-hidden="true" />
                          </a>
                        )}
                        <Link to={`/submit/${post.id}`} aria-label={`Edit ${post.title}`} title="Edit" className={iconButton}>
                          <Pencil size={14} aria-hidden="true" />
                        </Link>
                        <button
                          type="button"
                          onClick={() => setDeleting(post)}
                          aria-label={`Delete ${post.title}`}
                          title="Delete"
                          data-cursor="danger"
                          className={`${iconButton} hover:bg-danger/15 hover:text-danger`}
                        >
                          <Trash2 size={14} aria-hidden="true" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {visibleCount < results.length && (
        <div className="mt-4 flex justify-center">
          <Button variant="neutral" onClick={() => setShown({ key: filtersKey, count: visibleCount + PAGE })}>
            Show more ({results.length - visibleCount})
          </Button>
        </div>
      )}

      <RejectDialog
        title={rejecting?.title ?? null}
        onClose={() => setRejecting(null)}
        onConfirm={(reason) => {
          if (rejecting) setStatus(rejecting, "rejected", reason);
          setRejecting(null);
        }}
      />
      <ConfirmDialog
        isOpen={deleting !== null}
        onClose={() => setDeleting(null)}
        onConfirm={() => deleting && moderate.mutate({ type: "delete", post: deleting })}
        title="Delete post"
        message={deleting ? `Delete “${deleting.title}” and its images? This can't be undone.` : ""}
        confirmText="Delete"
        danger
      />
    </>
  );
}
