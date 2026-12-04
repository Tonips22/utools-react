import { useMemo } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { friendlyDbError, getAdminUsers, setUserAdmin, type AdminUser } from "@/lib/db";
import { addToast } from "@/lib/toast";

export const ADMIN_USERS_KEY = ["admin", "users"] as const;

/** Todos los usuarios (RPC solo para el admin). La cola y la lista de posts la usan para pintar el autor. */
export function useAdminUsers() {
  return useQuery({ queryKey: ADMIN_USERS_KEY, queryFn: getAdminUsers, staleTime: 60_000 });
}

export function useUsersById() {
  const { data } = useAdminUsers();
  return useMemo(() => new Map((data ?? []).map((u) => [u.id, u])), [data]);
}

export function useSetUserAdmin() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ user, isAdmin }: { user: AdminUser; isAdmin: boolean }) => setUserAdmin(user.id, isAdmin),
    onSuccess: (_data, { user, isAdmin }) =>
      addToast({ title: isAdmin ? "Admin role granted" : "Admin role removed", description: user.name, color: isAdmin ? "success" : "default" }),
    onError: (error) => addToast({ title: "Could not change the role", description: friendlyDbError(error), color: "danger" }),
    onSettled: () => queryClient.invalidateQueries({ queryKey: ADMIN_USERS_KEY }),
  });
}
