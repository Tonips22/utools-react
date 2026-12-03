import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  deletePostCascade,
  friendlyDbError,
  getAllPostsForAdmin,
  setFeatured,
  setPostStatus,
  type AdminPost,
  type PostStatus,
} from "@/lib/db";
import { addToast } from "@/lib/toast";
import { PENDING_COUNT_KEY } from "./pendingCount";

export const ADMIN_POSTS_KEY = ["admin", "posts"] as const;
const MODERATE_KEY = ["admin", "moderate"] as const;

/** Todos los posts para el panel. La cola y la lista comparten esta consulta. */
export function useAdminPosts() {
  return useQuery({ queryKey: ADMIN_POSTS_KEY, queryFn: getAllPostsForAdmin, staleTime: 30_000 });
}

type Change =
  | { type: "status"; post: AdminPost; status: PostStatus; reason?: string }
  | { type: "featured"; post: AdminPost; featured: boolean }
  | { type: "delete"; post: AdminPost };

function apply(posts: AdminPost[], change: Change): AdminPost[] {
  switch (change.type) {
    case "status":
      return posts.map((p) =>
        p.id === change.post.id
          ? { ...p, status: change.status, rejectionReason: change.status === "rejected" ? (change.reason ?? null) : null }
          : p,
      );
    case "featured":
      return posts.map((p) => (p.id === change.post.id ? { ...p, featured: change.featured } : p));
    case "delete":
      return posts.filter((p) => p.id !== change.post.id);
  }
}

/** Deshace solo este cambio (no una foto de toda la lista: puede haber otros en vuelo). */
function revert(posts: AdminPost[], change: Change): AdminPost[] {
  if (change.type === "delete") {
    return [...posts.filter((p) => p.id !== change.post.id), change.post].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }
  return posts.map((p) => (p.id === change.post.id ? change.post : p));
}

function run(change: Change) {
  switch (change.type) {
    case "status":
      return setPostStatus(change.post.id, change.status, change.reason);
    case "featured":
      return setFeatured(change.post.id, change.featured);
    case "delete":
      return deletePostCascade(change.post.id);
  }
}

/** Cambios de moderación optimistas: la lista cambia al instante y se restaura si falla. */
export function useModerate() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: MODERATE_KEY,
    mutationFn: run,
    onMutate: async (change: Change) => {
      await queryClient.cancelQueries({ queryKey: ADMIN_POSTS_KEY });
      queryClient.setQueryData<AdminPost[]>(ADMIN_POSTS_KEY, (posts) => (posts ? apply(posts, change) : posts));
      const pending = queryClient.getQueryData<number>(PENDING_COUNT_KEY);
      if (pending !== undefined && change.post.status === "pending" && (change.type === "delete" || (change.type === "status" && change.status !== "pending"))) {
        queryClient.setQueryData(PENDING_COUNT_KEY, Math.max(0, pending - 1));
      }
      return { decremented: pending !== undefined && queryClient.getQueryData<number>(PENDING_COUNT_KEY) !== pending };
    },
    onError: (error, change, context) => {
      queryClient.setQueryData<AdminPost[]>(ADMIN_POSTS_KEY, (posts) => (posts ? revert(posts, change) : posts));
      if (context?.decremented) queryClient.setQueryData<number>(PENDING_COUNT_KEY, (n) => (n ?? 0) + 1);
      addToast({ title: "Could not update the post", description: friendlyDbError(error), color: "danger" });
    },
    onSettled: (_data, _error, change) => {
      // Moderando rápido hay varias en vuelo: recargar solo al terminar la última,
      // para que una recarga intermedia no devuelva a la cola lo que aún se está guardando.
      if (queryClient.isMutating({ mutationKey: MODERATE_KEY }) <= 1) void queryClient.invalidateQueries({ queryKey: ["admin"] });
      const touchesCatalog = change.post.status === "published" || (change.type === "status" && change.status === "published");
      if (touchesCatalog) void queryClient.invalidateQueries({ queryKey: ["catalog"] });
    },
  });
}

const STATUS_TOAST: Record<PostStatus, string> = { published: "Approved", rejected: "Rejected", pending: "Moved to pending" };

/** Cambiar el estado con aviso y "Undo" (vuelve al estado anterior). */
export function useSetStatus() {
  const moderate = useModerate();
  return (post: AdminPost, status: PostStatus, reason?: string) =>
    moderate.mutate(
      { type: "status", post, status, reason },
      {
        onSuccess: () =>
          addToast({
            title: STATUS_TOAST[status],
            description:
              status === "published" ? `“${post.title}” is live on Utools.` : status === "rejected" ? `“${post.title}” · ${reason}` : `“${post.title}”`,
            color: status === "published" ? "success" : "default",
            action: {
              label: "Undo",
              onClick: () =>
                moderate.mutate({
                  type: "status",
                  post: { ...post, status, rejectionReason: status === "rejected" ? (reason ?? null) : null },
                  status: post.status,
                  reason: post.rejectionReason ?? undefined,
                }),
            },
          }),
      },
    );
}
