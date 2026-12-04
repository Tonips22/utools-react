import { useEffect, useMemo, useRef, useState, type DragEvent } from "react";
import { Link } from "react-router";
import { ArrowDown, ArrowUp, GripVertical, Pencil, Plus, Trash2 } from "lucide-react";
import type { Category } from "@/features/catalog/types";
import CategoryIcon from "@/features/catalog/CategoryIcon";
import { useCatalog } from "@/features/catalog/useCatalog";
import Button from "@/ui/Button";
import CategoryDialog from "./CategoryDialog";
import DeleteCategoryDialog from "./DeleteCategoryDialog";
import { moveItem } from "./categories";
import { useAdminPosts } from "./useAdminPosts";
import { useCategoryMutations } from "./useAdminCategories";

const iconButton =
  "grid size-8 place-items-center rounded-full text-white/60 transition-colors hover:bg-white/8 hover:text-white cursor-pointer disabled:pointer-events-none disabled:opacity-30";

// Categorías: alta, edición, orden (arrastrar o flechas) y borrado con reasignación.
export default function AdminCategories() {
  const catalog = useCatalog();
  const posts = useAdminPosts();
  const { save, reorder, remove } = useCategoryMutations();

  const categories = useMemo(() => catalog.data?.categories ?? [], [catalog.data]);
  const postCounts = useMemo(() => {
    const counts = new Map<number, number>();
    for (const p of posts.data ?? []) for (const id of p.categoryIds) counts.set(id, (counts.get(id) ?? 0) + 1);
    return counts;
  }, [posts.data]);

  // Diálogo de edición: undefined = cerrado, null = nueva. `formKey` lo monta de nuevo en cada apertura.
  const [editing, setEditing] = useState<Category | null | undefined>(undefined);
  const [formKey, setFormKey] = useState(0);
  const openForm = (category: Category | null) => {
    setFormKey((k) => k + 1);
    setEditing(category);
  };
  const [deleting, setDeleting] = useState<Category | null>(null);

  // Arrastrar: el orden se previsualiza en local y se guarda al soltar.
  const [dragOrder, setDragOrder] = useState<Category[] | null>(null);
  const [dragging, setDragging] = useState<number | null>(null);
  const list = dragOrder ?? categories;

  const commit = (next: Category[]) => {
    if (next.some((c, i) => c.id !== categories[i]?.id)) reorder.mutate(next.map((c) => c.id));
  };

  // Con el teclado: el foco sigue al botón pulsado cuando la fila cambia de sitio.
  // Si llega al principio o al final su flecha se desactiva: entonces se enfoca la contraria.
  const focusAfterMove = useRef<string | null>(null);
  useEffect(() => {
    const id = focusAfterMove.current;
    if (!id) return;
    focusAfterMove.current = null;
    const button = document.getElementById(id) as HTMLButtonElement | null;
    const other = document.getElementById(id.includes("-up-") ? id.replace("-up-", "-down-") : id.replace("-down-", "-up-"));
    (button && !button.disabled ? button : other)?.focus();
  }, [categories]);
  const move = (from: number, to: number, buttonId: string) => {
    if (reorder.isPending || to < 0 || to >= categories.length) return;
    focusAfterMove.current = buttonId;
    commit(moveItem(categories, from, to));
  };

  // Al pasar por encima de otra fila, la arrastrada ocupa su sitio (por id: los eventos llegan
  // más rápido que los renders y los índices de la lista anterior ya no valdrían).
  const onDragOver = (e: DragEvent, overId: number) => {
    if (dragging === null) return;
    e.preventDefault();
    setDragOrder((prev) => {
      const current = prev ?? categories;
      const from = current.findIndex((c) => c.id === dragging);
      const to = current.findIndex((c) => c.id === overId);
      return from === to || from < 0 || to < 0 ? current : moveItem(current, from, to);
    });
  };
  const endDrag = () => {
    if (dragOrder) commit(dragOrder);
    setDragOrder(null);
    setDragging(null);
  };

  if (catalog.isPending) {
    return <div className="h-96 animate-pulse rounded-2xl bg-white/[0.04]" aria-busy="true" />;
  }

  return (
    <>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-white/60">
          {categories.length} categories · drag them or use the arrows to set their order (used in the submit form and to break ties in the explorer tabs, which go by number of posts)
        </p>
        <Button onClick={() => openForm(null)}>
          <Plus size={16} aria-hidden="true" /> New category
        </Button>
      </div>

      <ol className="flex flex-col gap-2" aria-label="Categories">
        {list.map((category, i) => {
          const count = postCounts.get(category.id) ?? 0;
          return (
            <li
              key={category.id}
              draggable
              onDragStart={(e) => {
                e.dataTransfer.effectAllowed = "move";
                setDragging(category.id);
              }}
              onDragOver={(e) => onDragOver(e, category.id)}
              onDrop={(e) => e.preventDefault()}
              onDragEnd={endDrag}
              className={`flex items-center gap-3 rounded-2xl border bg-white/[0.02] px-3 py-2.5 transition-colors ${
                dragging === category.id ? "border-white/40 opacity-60" : "border-white/10 hover:border-white/20"
              }`}
            >
              <GripVertical size={16} className="hidden shrink-0 cursor-grab text-white/30 sm:block" aria-hidden="true" />
              <span
                className="grid size-9 shrink-0 place-items-center rounded-xl"
                style={{ backgroundColor: category.color ?? undefined }}
              >
                <CategoryIcon name={category.icon} size={18} />
              </span>
              <div className="min-w-0 flex-1">
                <p className="flex flex-wrap items-baseline gap-x-2">
                  <span className="font-medium">{category.name}</span>
                  <span className="hidden font-mono text-xs text-white/40 sm:inline">{category.slug}</span>
                </p>
                {category.description && <p className="hidden truncate text-sm text-white/50 sm:block">{category.description}</p>}
              </div>
              <Link
                to={`/admin/posts?cat=${category.slug}`}
                className="shrink-0 text-sm text-white/60 tabular-nums hover:text-white"
                aria-label={`${count} posts in ${category.name}`}
              >
                {count} {count === 1 ? "post" : "posts"}
              </Link>
              <div className="flex shrink-0 items-center">
                <button
                  id={`move-up-${category.id}`}
                  type="button"
                  className={iconButton}
                  aria-label={`Move ${category.name} up`}
                  disabled={i === 0}
                  onClick={() => move(i, i - 1, `move-up-${category.id}`)}
                >
                  <ArrowUp size={15} aria-hidden="true" />
                </button>
                <button
                  id={`move-down-${category.id}`}
                  type="button"
                  className={iconButton}
                  aria-label={`Move ${category.name} down`}
                  disabled={i === list.length - 1}
                  onClick={() => move(i, i + 1, `move-down-${category.id}`)}
                >
                  <ArrowDown size={15} aria-hidden="true" />
                </button>
                <button type="button" className={iconButton} aria-label={`Edit ${category.name}`} onClick={() => openForm(category)}>
                  <Pencil size={14} aria-hidden="true" />
                </button>
                <button
                  type="button"
                  className={`${iconButton} hover:text-danger`}
                  aria-label={`Delete ${category.name}`}
                  data-cursor="danger"
                  disabled={categories.length <= 1 || posts.isPending}
                  onClick={() => setDeleting(category)}
                >
                  <Trash2 size={14} aria-hidden="true" />
                </button>
              </div>
            </li>
          );
        })}
      </ol>

      <CategoryDialog
        key={formKey}
        category={editing}
        others={categories.filter((c) => c.id !== editing?.id)}
        saving={save.isPending}
        onClose={() => setEditing(undefined)}
        onSave={async (input) => {
          const sortOrder = Math.max(0, ...categories.map((c) => c.sortOrder)) + 1;
          await save.mutateAsync({ id: editing?.id ?? null, input, sortOrder });
          setEditing(undefined);
        }}
      />
      <DeleteCategoryDialog
        category={deleting}
        postCount={deleting ? (postCounts.get(deleting.id) ?? 0) : 0}
        others={categories.filter((c) => c.id !== deleting?.id)}
        onClose={() => setDeleting(null)}
        onConfirm={(reassignTo) => {
          if (deleting) remove.mutate({ id: deleting.id, name: deleting.name, reassignTo });
          setDeleting(null);
        }}
      />
    </>
  );
}
