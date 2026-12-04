import { useState } from "react";
import type { AdminUser } from "@/lib/db";

const FALLBACK = "/user-icon.svg";

/** Avatar del proveedor con imagen de reserva (no-referrer: los de Google dan 403 con referrer). */
export function UserAvatar({ user, size = 20 }: { user: Pick<AdminUser, "avatarUrl"> | undefined; size?: number }) {
  const src = user?.avatarUrl || FALLBACK;
  const [failed, setFailed] = useState<string | null>(null);
  return (
    <img
      src={failed === src ? FALLBACK : src}
      alt=""
      width={size}
      height={size}
      referrerPolicy="no-referrer"
      loading="lazy"
      decoding="async"
      onError={() => setFailed(src)}
      className="shrink-0 rounded-full object-cover"
    />
  );
}

/** Autor de un post: avatar y nombre, o "Deleted user" si la cuenta ya no existe. */
export default function AuthorBadge({ user, loading = false }: { user: AdminUser | undefined; loading?: boolean }) {
  if (loading) return <span className="inline-block h-4 w-20 animate-pulse rounded bg-white/10" aria-hidden="true" />;
  return (
    <span className="inline-flex min-w-0 items-center gap-1.5">
      <UserAvatar user={user} size={16} />
      <span className="truncate">{user ? user.name : "Deleted user"}</span>
    </span>
  );
}
