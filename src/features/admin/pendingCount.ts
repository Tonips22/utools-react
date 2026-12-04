// Contador de pendientes del header. Módulo ligero a propósito: el Header está en el
// bundle inicial y no debe arrastrar lib/db.ts ni el resto del panel.
import { useQuery } from "@tanstack/react-query";
import { useIsAdmin } from "@/features/auth/authStore";
import { getSupabase } from "@/lib/supabase";

export const PENDING_COUNT_KEY = ["admin", "pending-count"] as const;

async function getPendingCount(): Promise<number> {
  const supabase = await getSupabase();
  const { count, error } = await supabase.from("posts").select("id", { count: "exact", head: true }).eq("status", "pending");
  if (error) throw error;
  return count ?? 0;
}

/** Número de pendientes. Solo se consulta con perfil de admin. */
export function usePendingCount() {
  const isAdmin = useIsAdmin();
  return useQuery({
    queryKey: PENDING_COUNT_KEY,
    queryFn: getPendingCount,
    enabled: isAdmin,
    staleTime: 60_000,
    refetchOnWindowFocus: true,
  });
}
