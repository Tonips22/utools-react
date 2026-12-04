import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate } from "react-router";
import { ArrowUpRight, Check, CircleCheckBig, Pencil, X } from "lucide-react";
import type { AdminPost } from "@/lib/db";
import { displayHost, safeUrl } from "@/lib/url";
import Button from "@/ui/Button";
import CategoryDots from "@/features/catalog/CategoryDots";
import SiteIcon from "@/features/catalog/SiteIcon";
import { useCatalog } from "@/features/catalog/useCatalog";
import AuthorBadge from "./AuthorBadge";
import { timeAgo } from "./format";
import RejectDialog from "./RejectDialog";
import { useAdminPosts, useSetStatus } from "./useAdminPosts";
import { useAdminUsers, useUsersById } from "./useAdminUsers";

/** No reaccionar a atajos mientras se escribe o hay un diálogo abierto. */
function shortcutsBlocked(e: KeyboardEvent) {
  if (e.ctrlKey || e.metaKey || e.altKey) return true;
  const el = e.target as HTMLElement | null;
  if (el?.closest("input, textarea, select, [contenteditable='true']")) return true;
  return document.querySelector("dialog[open]") !== null;
}

function Kbd({ children }: { children: string }) {
  return (
    <kbd aria-hidden="true" className="hidden sm:inline-grid min-w-5 place-items-center rounded border border-white/20 px-1 text-[11px] text-white/50">
      {children}
    </kbd>
  );
}

// Cola de moderación: pendientes del más antiguo al más reciente, con atajos de teclado.
export default function ModerationQueue() {
  const navigate = useNavigate();
  const { data, isPending, isError, refetch } = useAdminPosts();
  const catalog = useCatalog();
  const usersLoading = useAdminUsers().isPending;
  const usersById = useUsersById();
  const categoriesById = useMemo(() => new Map((catalog.data?.categories ?? []).map((c) => [c.id, c])), [catalog.data]);

  const queue = useMemo(
    () => (data ?? []).filter((p) => p.status === "pending").sort((a, b) => a.createdAt.localeCompare(b.createdAt)),
    [data],
  );
  // Por posición: al aprobar o rechazar, el siguiente ocupa su sitio y queda seleccionado
  const [index, setIndex] = useState(0);
  const current = Math.min(index, Math.max(0, queue.length - 1));
  const selected = queue[current] as AdminPost | undefined;
  const [rejecting, setRejecting] = useState<AdminPost | null>(null);

  const decide = useSetStatus();
  const approve = (post: AdminPost) => decide(post, "published");
  const edit = (post: AdminPost) => navigate(`/submit/${post.id}`);

  // Atajos: J/K moverse · Shift+A aprobar · Shift+R rechazar · Shift+E editar.
  // Las acciones llevan Shift para no dispararlas con una tecla suelta (Ctrl+R/E/A ya son del navegador).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (shortcutsBlocked(e) || !selected) return;
      const key = e.code; // independiente de la distribución y de Shift
      if (!e.shiftKey && (key === "KeyJ" || key === "KeyK")) {
        e.preventDefault();
        setIndex(Math.min(queue.length - 1, Math.max(0, current + (key === "KeyJ" ? 1 : -1))));
      } else if (!e.shiftKey) {
        return;
      } else if (key === "KeyA") {
        e.preventDefault();
        approve(selected);
      } else if (key === "KeyR") {
        e.preventDefault();
        setRejecting(selected);
      } else if (key === "KeyE") {
        e.preventDefault();
        edit(selected);
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  });

  // La tarjeta seleccionada siempre a la vista
  const listRef = useRef<HTMLOListElement>(null);
  useEffect(() => {
    listRef.current?.querySelector("[aria-current='true']")?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [current]);

  if (isPending) {
    return (
      <div className="flex flex-col gap-4" aria-busy="true">
        {Array.from({ length: 2 }, (_, i) => (
          <div key={i} className="h-56 animate-pulse rounded-2xl bg-white/[0.04]" />
        ))}
      </div>
    );
  }
  if (isError) {
    return (
      <div className="flex flex-col items-center gap-4 py-16 text-white/70">
        <p>Could not load the posts.</p>
        <Button onClick={() => void refetch()}>Retry</Button>
      </div>
    );
  }
  if (queue.length === 0) {
    return (
      <div className="flex flex-col items-center gap-3 py-20 text-center text-white/70">
        <CircleCheckBig size={44} className="text-success" aria-hidden="true" />
        <p className="text-2xl font-primary text-white">All caught up</p>
        <p>There are no posts waiting for review.</p>
        <Link to="/admin/posts" className="mt-2 text-sm underline underline-offset-4 hover:text-white">
          Manage all posts
        </Link>
      </div>
    );
  }

  return (
    <>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2 text-sm text-white/60">
        <p aria-live="polite">
          {queue.length} {queue.length === 1 ? "post" : "posts"} waiting for review
        </p>
        <p className="hidden sm:flex items-center gap-1.5">
          <Kbd>J</Kbd>
          <Kbd>K</Kbd> move · <Kbd>⇧A</Kbd> approve · <Kbd>⇧R</Kbd> reject · <Kbd>⇧E</Kbd> edit
        </p>
      </div>

      <ol ref={listRef} className="flex flex-col gap-4">
        {queue.map((post, i) => {
          const isSelected = i === current;
          const href = safeUrl(post.url) ?? undefined;
          return (
            <li
              key={post.id}
              aria-current={isSelected}
              onClick={() => setIndex(i)}
              className={`grid gap-5 rounded-2xl border p-4 transition-colors md:grid-cols-[320px_minmax(0,1fr)] ${
                isSelected ? "border-white/40 bg-white/[0.05]" : "border-white/10 bg-white/[0.02]"
              }`}
            >
              <div className="aspect-video overflow-hidden rounded-xl bg-white/5">
                {(post.thumbnail ?? post.image) && (
                  <img src={post.image ?? post.thumbnail ?? undefined} alt="" className="size-full object-cover" loading="lazy" decoding="async" />
                )}
              </div>
              <div className="flex min-w-0 flex-col gap-2">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-white/50">
                  <SiteIcon url={post.url} favicon={post.favicon} size={16} />
                  <a href={href} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-0.5 truncate hover:text-white">
                    {displayHost(post.url)} <ArrowUpRight size={12} aria-hidden="true" />
                  </a>
                  <span>· submitted {timeAgo(post.createdAt)} by</span>
                  <AuthorBadge user={post.userId ? usersById.get(post.userId) : undefined} loading={usersLoading} />
                </div>
                <h2 className="font-primary text-2xl leading-tight">{post.title}</h2>
                <p className="text-sm text-white/70">{post.description || <em className="text-white/40">No description</em>}</p>
                <CategoryDots categoryIds={post.categoryIds} categoriesById={categoriesById} />
                <div className="mt-auto flex flex-wrap items-center gap-2 pt-3">
                  <Button variant="success" onClick={() => approve(post)} aria-keyshortcuts={isSelected ? "Shift+A" : undefined}>
                    <Check size={16} aria-hidden="true" /> Approve {isSelected && <Kbd>⇧A</Kbd>}
                  </Button>
                  <Button variant="danger" onClick={() => setRejecting(post)} aria-keyshortcuts={isSelected ? "Shift+R" : undefined}>
                    <X size={16} aria-hidden="true" /> Reject {isSelected && <Kbd>⇧R</Kbd>}
                  </Button>
                  <Button variant="neutral" data-cursor="transparent" onClick={() => edit(post)} aria-keyshortcuts={isSelected ? "Shift+E" : undefined}>
                    <Pencil size={14} aria-hidden="true" /> Edit {isSelected && <Kbd>⇧E</Kbd>}
                  </Button>
                </div>
              </div>
            </li>
          );
        })}
      </ol>

      <RejectDialog
        title={rejecting?.title ?? null}
        onClose={() => setRejecting(null)}
        onConfirm={(reason) => {
          if (rejecting) decide(rejecting, "rejected", reason);
          setRejecting(null);
        }}
      />
    </>
  );
}
