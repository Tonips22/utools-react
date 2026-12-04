import { useMutation, useQueryClient } from "@tanstack/react-query";
import { createCategory, deleteCategory, friendlyDbError, reorderCategories, updateCategory, type CategoryInput } from "@/lib/db";
import type { Catalog } from "@/features/catalog/types";
import { addToast } from "@/lib/toast";

const CATALOG_KEY = ["catalog"] as const;

/**
 * Cambios en las categorías. Tras cada uno se recarga el catálogo (y su copia en localStorage,
 * que escribe useCatalog), así el explorador del admin lo ve al momento. Tras borrar también
 * se recargan los posts del panel, porque la reasignación cambia sus categorías.
 */
export function useCategoryMutations() {
  const queryClient = useQueryClient();
  const refresh = (alsoPosts = false) => {
    void queryClient.invalidateQueries({ queryKey: CATALOG_KEY });
    if (alsoPosts) void queryClient.invalidateQueries({ queryKey: ["admin", "posts"] });
  };

  const save = useMutation({
    mutationFn: ({ id, input, sortOrder }: { id: number | null; input: CategoryInput; sortOrder: number }) =>
      id === null ? createCategory(input, sortOrder) : updateCategory(id, input),
    onSuccess: (_data, { id, input }) => addToast({ title: id === null ? "Category created" : "Category saved", description: input.name.trim(), color: "success" }),
    onSettled: () => refresh(),
  });

  // Optimista: la lista cambia al instante y vuelve atrás si la BD lo rechaza.
  const reorder = useMutation({
    mutationFn: reorderCategories,
    onMutate: async (ids: number[]) => {
      await queryClient.cancelQueries({ queryKey: CATALOG_KEY });
      const previous = queryClient.getQueryData<Catalog>(CATALOG_KEY);
      if (previous) {
        const byId = new Map(previous.categories.map((c) => [c.id, c]));
        const categories = ids.flatMap((id, i) => {
          const c = byId.get(id);
          return c ? [{ ...c, sortOrder: i + 1 }] : [];
        });
        queryClient.setQueryData<Catalog>(CATALOG_KEY, { ...previous, categories });
      }
      return { previous };
    },
    onError: (error, _ids, context) => {
      if (context?.previous) queryClient.setQueryData(CATALOG_KEY, context.previous);
      addToast({ title: "Could not save the order", description: friendlyDbError(error), color: "danger" });
    },
    onSettled: () => refresh(),
  });

  const remove = useMutation({
    mutationFn: ({ id, reassignTo }: { id: number; name: string; reassignTo?: number }) => deleteCategory(id, reassignTo),
    onSuccess: (_data, { name }) => addToast({ title: "Category deleted", description: name }),
    onError: (error) => addToast({ title: "Could not delete the category", description: friendlyDbError(error), color: "danger" }),
    onSettled: () => refresh(true),
  });

  return { save, reorder, remove };
}
