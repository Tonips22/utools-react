import { useMemo, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Bookmark, Calendar, LogOut, Mail, Plus, Trash2 } from "lucide-react";
import { logout, useAuthStore } from "@/features/auth/authStore";
import { useBookmarks } from "@/features/bookmarks/useBookmarks";
import { useCatalog } from "@/features/catalog/useCatalog";
import PostRow from "@/features/catalog/PostRow";
import { deleteMyAccount, deletePostCascade, friendlyDbError, getUserPosts, type PostStatus } from "@/lib/db";
import { addToast } from "@/lib/toast";
import Avatar from "@/ui/Avatar";
import Button, { Glow, buttonClasses } from "@/ui/Button";
import ConfirmDialog from "@/ui/ConfirmDialog";
import Header from "@/layout/Header";
import Footer from "@/layout/Footer";
import DeleteAccountDialog from "./DeleteAccountDialog";
import MyPostRow, { type MyPost } from "./MyPostRow";
import { STATUS_STYLES } from "./status";

const STATUSES: PostStatus[] = ["published", "pending", "rejected"];
const isStatus = (v: string | null): v is PostStatus => v !== null && (STATUSES as string[]).includes(v);

const tabClass = (active: boolean) =>
  `relative px-1 pb-3 text-sm transition-colors cursor-pointer ${
    active
      ? "text-white after:absolute after:inset-x-0 after:-bottom-px after:h-0.5 after:rounded-full after:bg-gradient-to-r after:from-light-blue after:via-purple after:to-pink"
      : "text-white/60 hover:text-white"
  }`;

// /account: perfil, mis posts (por estado), favoritos, sesión y borrado de cuenta.
export default function AccountPage() {
  const user = useAuthStore((s) => s.user)!; // RequireAuth
  const isAdmin = useAuthStore((s) => s.profile?.is_admin === true);
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [params, setParams] = useSearchParams();
  const tab = params.get("tab") === "saved" ? "saved" : "posts";
  const statusParam = params.get("status");
  const status = isStatus(statusParam) ? statusParam : null;

  const catalog = useCatalog();
  const bookmarks = useBookmarks();
  const categoriesById = useMemo(() => new Map((catalog.data?.categories ?? []).map((c) => [c.id, c])), [catalog.data]);

  const postsQuery = useQuery({
    queryKey: ["my-posts", user.id],
    queryFn: async (): Promise<(MyPost & { thumbnail: string | null; favicon: string | null; fullImage: string | null })[]> =>
      (await getUserPosts(user.id)).map((row) => ({
        id: row.id,
        title: row.titulo,
        url: row.enlace,
        image: row.thumbnail ?? row.imagen,
        fullImage: row.imagen,
        thumbnail: row.thumbnail,
        favicon: row.favicon,
        status: row.estado as PostStatus,
        rejectionReason: row.rejection_reason,
        createdAt: row.created_at,
        categoryIds: row.post_categories.flatMap((pc) => (pc.categories ? [pc.categories.id] : [])),
      })),
    staleTime: 0,
  });
  const posts = useMemo(() => postsQuery.data ?? [], [postsQuery.data]);
  const counts = useMemo(() => {
    const c: Record<PostStatus, number> = { published: 0, pending: 0, rejected: 0 };
    for (const p of posts) c[p.status]++;
    return c;
  }, [posts]);
  const visiblePosts = status ? posts.filter((p) => p.status === status) : posts;

  const savedPosts = useMemo(() => {
    const byId = new Map((catalog.data?.posts ?? []).map((p) => [p.id, p]));
    return [...bookmarks.saved].flatMap((id) => byId.get(id) ?? []);
  }, [catalog.data, bookmarks.saved]);

  const setParam = (changes: Record<string, string | null>) =>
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

  // ── Borrar un post ───────────────────────────────────────────────────
  const [toDelete, setToDelete] = useState<MyPost | null>(null);
  const deletePost = async (post: MyPost) => {
    try {
      await deletePostCascade(post.id);
      addToast({ title: "Post deleted", description: `“${post.title}” has been deleted.`, color: "success" });
      await queryClient.invalidateQueries({ queryKey: ["my-posts", user.id] });
      if (post.status === "published") await queryClient.invalidateQueries({ queryKey: ["catalog"] });
    } catch (error) {
      addToast({ title: "Could not delete the post", description: friendlyDbError(error), color: "danger" });
    }
  };

  // ── Sesión y cuenta ──────────────────────────────────────────────────
  const [confirmLogout, setConfirmLogout] = useState(false);
  const [deletingAccount, setDeletingAccount] = useState(false);
  const deleteAccount = async () => {
    try {
      await deleteMyAccount(
        user.id,
        posts.flatMap((p) => [p.fullImage, p.thumbnail, p.favicon]),
      );
      queryClient.clear();
      navigate("/", { replace: true });
      addToast({ title: "Account deleted", description: "Your account and all your data have been deleted.", color: "success" });
    } catch (error) {
      addToast({ title: "Could not delete your account", description: friendlyDbError(error), color: "danger" });
    }
  };

  const meta = user.user_metadata ?? {};
  const name: string = meta.name || meta.full_name || user.email?.split("@")[0] || "User";
  const providers: string[] = user.app_metadata?.providers ?? [];
  const memberSince = new Date(user.created_at).toLocaleDateString("en-US", { year: "numeric", month: "long" });

  return (
    <div className="relative flex min-h-svh flex-col">
      <title>My account | Utools</title>
      <Header />
      <div className="px-4 py-4 md:px-8">
        <Link to="/" className="inline-flex h-10 items-center gap-2 font-primary text-2xl hover:opacity-80 transition-opacity">
          <ArrowLeft size={18} aria-hidden="true" /> Utools
        </Link>
      </div>

      <main className="mx-auto w-full max-w-4xl flex-1 px-4 pt-6 pb-20 md:px-8">
        {/* Perfil */}
        <section className="flex flex-col gap-6 sm:flex-row sm:items-center">
          <div className="relative shrink-0 self-start">
            <Avatar user={user} size={88} className="size-22 rounded-full border-2 border-white/20" />
            <span aria-hidden="true" className="absolute -inset-1 -z-10 rounded-full bg-gradient-to-r from-light-blue via-purple to-pink opacity-50 blur" />
          </div>
          <div className="min-w-0 flex-1">
            <h1 className="truncate font-primary text-4xl md:text-5xl">{name}</h1>
            <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-white/60">
              {user.email && (
                <span className="inline-flex items-center gap-1.5">
                  <Mail size={14} aria-hidden="true" /> {user.email}
                </span>
              )}
              <span className="inline-flex items-center gap-1.5">
                <Calendar size={14} aria-hidden="true" /> Member since {memberSince}
              </span>
              {providers.map((p) => (
                <span key={p} className="rounded-full bg-white/10 px-2.5 py-0.5 text-xs capitalize text-white/80">
                  {p}
                </span>
              ))}
            </div>
          </div>
        </section>

        {/* Contadores: también filtran la lista */}
        <section aria-label="Your posts by status" className="mt-8 grid grid-cols-3 gap-3">
          {STATUSES.map((s) => (
            <button
              key={s}
              type="button"
              aria-pressed={tab === "posts" && status === s}
              onClick={() => setParam({ tab: null, status: status === s ? null : s })}
              className={`rounded-2xl border p-4 text-left transition-colors cursor-pointer ${
                tab === "posts" && status === s ? "border-white/40 bg-white/8" : "border-white/10 bg-white/[0.02] hover-soft"
              }`}
            >
              <p className="text-2xl font-bold">{postsQuery.isPending ? "–" : counts[s]}</p>
              <p className="text-sm text-white/60">{STATUS_STYLES[s].label}</p>
            </button>
          ))}
        </section>

        {/* Pestañas */}
        <div role="tablist" aria-label="Account sections" className="mt-10 flex gap-6 border-b border-white/10">
          <button type="button" role="tab" aria-selected={tab === "posts"} onClick={() => setParam({ tab: null })} className={tabClass(tab === "posts")}>
            My posts <span className="text-white/40">{posts.length}</span>
          </button>
          <button type="button" role="tab" aria-selected={tab === "saved"} onClick={() => setParam({ tab: "saved", status: null })} className={tabClass(tab === "saved")}>
            Saved <span className="text-white/40">{bookmarks.saved.size}</span>
          </button>
        </div>

        <div role="tabpanel" className="mt-6">
          {tab === "posts" ? (
            <>
              {status && (
                <div className="mb-4 flex items-center gap-2 text-sm text-white/60">
                  Showing {STATUS_STYLES[status].label.toLowerCase()} posts
                  <button type="button" onClick={() => setParam({ status: null })} className="underline underline-offset-4 hover:text-white cursor-pointer">
                    Show all
                  </button>
                </div>
              )}
              {postsQuery.isPending ? (
                <div className="flex flex-col gap-3" aria-busy="true">
                  {Array.from({ length: 3 }, (_, i) => (
                    <div key={i} className="h-24 animate-pulse rounded-2xl bg-white/[0.04]" />
                  ))}
                </div>
              ) : postsQuery.isError ? (
                <Empty text="Could not load your posts." action={<Button onClick={() => void postsQuery.refetch()}>Retry</Button>} />
              ) : visiblePosts.length === 0 ? (
                <Empty
                  text={status ? `You have no ${STATUS_STYLES[status].label.toLowerCase()} posts.` : "You haven't added any tools yet."}
                  action={
                    <Link to="/submit" data-cursor="primary" className={buttonClasses}>
                      <Plus size={18} aria-hidden="true" /> Add tool
                      <Glow />
                    </Link>
                  }
                />
              ) : (
                <ul className="flex flex-col gap-3">
                  {visiblePosts.map((post) => (
                    <MyPostRow key={post.id} post={post} categoriesById={categoriesById} onDelete={setToDelete} />
                  ))}
                </ul>
              )}
            </>
          ) : bookmarks.loading || !catalog.data ? (
            <div className="h-40 animate-pulse rounded-2xl bg-white/[0.04]" aria-busy="true" />
          ) : savedPosts.length === 0 ? (
            <Empty
              text="No saved tools yet."
              hint={
                <>
                  Tap <Bookmark size={14} className="inline align-[-2px]" aria-label="the bookmark" /> on any tool to keep it here.
                </>
              }
              action={<Button onClick={() => navigate("/")}>Browse tools</Button>}
            />
          ) : (
            <div className="flex flex-col">
              {savedPosts.map((post) => (
                <PostRow key={post.id} post={post} categoriesById={categoriesById} saved onToggleSave={bookmarks.toggle} />
              ))}
            </div>
          )}
        </div>

        {/* Sesión y cuenta */}
        <section className="mt-16 flex flex-col gap-4 rounded-2xl border border-white/10 p-6 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="font-medium">Account</h2>
            <p className="text-sm text-white/50">
              {isAdmin ? "The admin account can't be deleted from the app." : "Deleting your account removes all your posts and saved tools."}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button variant="neutral" onClick={() => setConfirmLogout(true)}>
              <LogOut size={16} aria-hidden="true" /> Sign out
            </Button>
            {!isAdmin && (
              <Button variant="danger" onClick={() => setDeletingAccount(true)}>
                <Trash2 size={16} aria-hidden="true" /> Delete account
              </Button>
            )}
          </div>
        </section>
      </main>
      <Footer />

      <ConfirmDialog
        isOpen={toDelete !== null}
        onClose={() => setToDelete(null)}
        onConfirm={() => toDelete && void deletePost(toDelete)}
        title="Delete post"
        message={toDelete ? `Delete “${toDelete.title}”? This can't be undone.` : ""}
        confirmText="Delete"
        danger
      />
      <ConfirmDialog
        isOpen={confirmLogout}
        onClose={() => setConfirmLogout(false)}
        onConfirm={() => void logout().then(() => navigate("/"))}
        title="Sign out"
        message="Are you sure you want to sign out?"
        confirmText="Sign out"
        danger
      />
      <DeleteAccountDialog
        isOpen={deletingAccount}
        onClose={() => setDeletingAccount(false)}
        onConfirm={deleteAccount}
        postCount={posts.length}
      />
    </div>
  );
}

function Empty({ text, hint, action }: { text: string; hint?: React.ReactNode; action?: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-3 py-16 text-center text-white/70">
      <p className="text-lg">{text}</p>
      {hint && <p className="-mt-1 text-sm text-white/50">{hint}</p>}
      {action}
    </div>
  );
}
