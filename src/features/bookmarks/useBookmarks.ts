import { useCallback, useEffect } from "react";
import { useLocation, useNavigate } from "react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useAuthStore } from "@/features/auth/authStore";
import { addToast } from "@/lib/toast";
import { addBookmark, listBookmarks, removeBookmark } from "./api";
import { savePendingBookmark, takePendingBookmark } from "./pending";

const EMPTY: ReadonlySet<string> = new Set();

/**
 * Favoritos del usuario como Set de ids.
 * - Cambios optimistas: la estrella responde al instante y se deshace si falla.
 * - Sin sesión, `toggle` lleva al login y el favorito se guarda al volver.
 * Úsalo una vez por página y pasa `saved`/`toggle` a las tarjetas (son memo).
 */
export function useBookmarks() {
  const user = useAuthStore((s) => s.user);
  const status = useAuthStore((s) => s.status);
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const location = useLocation();
  const key = ["bookmarks", user?.id] as const;

  const query = useQuery({
    queryKey: key,
    queryFn: async () => new Set(await listBookmarks()) as ReadonlySet<string>,
    enabled: user !== null,
    staleTime: Infinity,
  });

  const { mutate } = useMutation({
    mutationFn: ({ postId, save }: { postId: string; save: boolean }) => (save ? addBookmark(postId) : removeBookmark(postId)),
    onMutate: async ({ postId, save }) => {
      await queryClient.cancelQueries({ queryKey: key });
      const previous = queryClient.getQueryData<ReadonlySet<string>>(key);
      const next = new Set(previous);
      if (save) next.add(postId);
      else next.delete(postId);
      queryClient.setQueryData(key, next);
      return { previous };
    },
    onError: (_error, { save }, context) => {
      queryClient.setQueryData(key, context?.previous);
      addToast({ title: save ? "Could not save" : "Could not remove", description: "Check your connection and try again.", color: "danger" });
    },
  });

  const saved = query.data ?? EMPTY;
  const from = location.pathname + location.search;

  const toggle = useCallback(
    (postId: string) => {
      if (status !== "ready") return; // todavía se está restaurando la sesión
      if (!user) {
        savePendingBookmark(postId);
        navigate("/login", { state: { from } });
        return;
      }
      const current = queryClient.getQueryData<ReadonlySet<string>>(["bookmarks", user.id]) ?? EMPTY;
      mutate({ postId, save: !current.has(postId) });
    },
    [status, user, from, navigate, queryClient, mutate],
  );

  // Vuelta del login con un favorito pendiente: se guarda una sola vez
  const loaded = query.isSuccess;
  useEffect(() => {
    if (!user || !loaded) return;
    const pending = takePendingBookmark();
    const current = queryClient.getQueryData<ReadonlySet<string>>(["bookmarks", user.id]) ?? EMPTY;
    if (pending && !current.has(pending)) mutate({ postId: pending, save: true });
  }, [user, loaded, queryClient, mutate]);

  return { saved, toggle, enabled: user !== null, loading: user !== null && query.isPending };
}
