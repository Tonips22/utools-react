import { useMemo, useState } from "react";
import { Link } from "react-router";
import { ArrowUpDown, Search, Shield, ShieldOff } from "lucide-react";
import type { AdminUser, PostStatus } from "@/lib/db";
import { useAuthStore } from "@/features/auth/authStore";
import { normalize } from "@/features/catalog/filter";
import { STATUS_STYLES } from "@/features/account/status";
import Button from "@/ui/Button";
import ConfirmDialog from "@/ui/ConfirmDialog";
import SelectMenu from "@/ui/SelectMenu";
import { UserAvatar } from "./AuthorBadge";
import { postsByAuthorUrl } from "./authorFilter";
import { timeAgo } from "./format";
import { useAdminUsers, useSetUserAdmin } from "./useAdminUsers";

const SORTS = { newest: "Newest", active: "Last active", posts: "Most posts" } as const;
type Sort = keyof typeof SORTS;
const SORT_OPTIONS = Object.entries(SORTS) as [Sort, string][];
const STATUSES: PostStatus[] = ["published", "pending", "rejected"];

const totalPosts = (u: AdminUser) => u.posts.published + u.posts.pending + u.posts.rejected;
const COMPARE: Record<Sort, (a: AdminUser, b: AdminUser) => number> = {
  newest: (a, b) => b.createdAt.localeCompare(a.createdAt),
  active: (a, b) => (b.lastSignInAt ?? "").localeCompare(a.lastSignInAt ?? ""),
  posts: (a, b) => totalPosts(b) - totalPosts(a) || b.createdAt.localeCompare(a.createdAt),
};

const PROVIDERS: Record<string, string> = { google: "Google", github: "GitHub", twitch: "Twitch", email: "Email" };

// Usuarios: quién usa Utools, cuántos posts tiene cada uno y quién es admin.
export default function AdminUsers() {
  const selfId = useAuthStore((s) => s.user?.id);
  const { data, isPending, isError, refetch } = useAdminUsers();
  const setAdmin = useSetUserAdmin();
  const [q, setQ] = useState("");
  const [sort, setSort] = useState<Sort>("newest");
  const [changing, setChanging] = useState<AdminUser | null>(null);

  const users = useMemo(() => {
    const term = normalize(q.trim());
    return (data ?? []).filter((u) => !term || normalize(`${u.name} ${u.email}`).includes(term)).sort(COMPARE[sort]);
  }, [data, q, sort]);

  if (isPending) return <div className="h-96 animate-pulse rounded-2xl bg-white/[0.04]" aria-busy="true" />;
  if (isError) {
    return (
      <div className="flex flex-col items-center gap-4 py-16 text-white/70">
        <p>Could not load the users.</p>
        <Button onClick={() => void refetch()}>Retry</Button>
      </div>
    );
  }

  return (
    <>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <label className="flex min-w-60 flex-1 items-center gap-2 rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2.5 transition-colors hover:border-white/25 focus-within:border-white/40">
          <Search size={16} className="text-white/40" aria-hidden="true" />
          <input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search by name or email…"
            aria-label="Search users"
            className="min-w-0 flex-1 bg-transparent outline-none placeholder:text-white/30 [&::-webkit-search-cancel-button]:hidden"
          />
        </label>
        <SelectMenu value={sort} options={SORT_OPTIONS} onChange={setSort} label="Sort by" icon={<ArrowUpDown size={14} className="text-white/60" aria-hidden="true" />} />
      </div>

      <p className="mb-2 text-sm text-white/50" aria-live="polite">
        {users.length} {users.length === 1 ? "user" : "users"}
      </p>

      {users.length === 0 ? (
        <p className="py-16 text-center text-white/60">No users match “{q}”.</p>
      ) : (
        <ul className="flex flex-col gap-2" aria-label="Users">
          {users.map((user) => {
            const isSelf = user.id === selfId;
            const total = totalPosts(user);
            return (
              <li key={user.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-2xl border border-white/10 bg-white/[0.02] px-4 py-3">
                <div className="flex min-w-0 flex-1 basis-64 items-center gap-3">
                  <UserAvatar user={user} size={40} />
                  <div className="min-w-0">
                    <p className="flex items-center gap-2">
                      <span className="truncate font-medium">{user.name}</span>
                      {user.isAdmin && <span className="rounded-full bg-purple/20 px-2 py-0.5 text-xs text-purple">Admin</span>}
                      {isSelf && <span className="text-xs text-white/40">(you)</span>}
                    </p>
                    <p className="truncate text-sm text-white/50">{user.email}</p>
                    <p className="text-xs text-white/40">
                      {PROVIDERS[user.provider] ?? user.provider} · joined <span title={new Date(user.createdAt).toLocaleString()}>{timeAgo(user.createdAt)}</span>
                      {" · "}
                      {user.lastSignInAt ? <>active <span title={new Date(user.lastSignInAt).toLocaleString()}>{timeAgo(user.lastSignInAt)}</span></> : "never signed in"}
                    </p>
                  </div>
                </div>

                {total > 0 ? (
                  <Link
                    to={postsByAuthorUrl(user.id)}
                    aria-label={`${total} posts by ${user.name}`}
                    className="flex items-center gap-1.5 rounded-full px-2 py-1 text-xs transition-colors hover:bg-white/8"
                  >
                    {STATUSES.filter((s) => user.posts[s] > 0).map((s) => (
                      <span key={s} className={`rounded-full px-2 py-0.5 font-medium tabular-nums ${STATUS_STYLES[s].className}`} title={STATUS_STYLES[s].label}>
                        {user.posts[s]} {STATUS_STYLES[s].label.toLowerCase()}
                      </span>
                    ))}
                  </Link>
                ) : (
                  <span className="px-2 text-xs text-white/40">No posts</span>
                )}

                {user.isAdmin ? (
                  <Button
                    variant="neutral"
                    disabled={isSelf || setAdmin.isPending}
                    title={isSelf ? "You can't remove your own admin role" : undefined}
                    onClick={() => setChanging(user)}
                  >
                    <ShieldOff size={14} aria-hidden="true" /> Remove admin
                  </Button>
                ) : (
                  <Button variant="neutral" disabled={setAdmin.isPending} onClick={() => setChanging(user)}>
                    <Shield size={14} aria-hidden="true" /> Make admin
                  </Button>
                )}
              </li>
            );
          })}
        </ul>
      )}

      <ConfirmDialog
        isOpen={changing !== null}
        onClose={() => setChanging(null)}
        onConfirm={() => changing && setAdmin.mutate({ user: changing, isAdmin: !changing.isAdmin })}
        title={changing?.isAdmin ? "Remove admin role?" : "Make admin?"}
        message={
          changing?.isAdmin
            ? `${changing.name} will lose access to the admin panel.`
            : `${changing?.name} will be able to moderate posts, manage categories and change roles.`
        }
        confirmText={changing?.isAdmin ? "Remove admin" : "Make admin"}
        danger={changing?.isAdmin}
      />
    </>
  );
}
