import { useState } from "react";
import type { Category } from "@/features/catalog/types";
import Button from "@/ui/Button";
import SelectMenu from "@/ui/SelectMenu";
import { useModalDialog } from "@/ui/useModalDialog";

type Props = {
  /** null = cerrado */
  category: Category | null;
  postCount: number;
  others: Category[];
  onClose: () => void;
  onConfirm: (reassignTo?: number) => void;
};

// Borrar una categoría. Si tiene posts hay que elegir a cuál pasan: sin destino no se puede confirmar.
export default function DeleteCategoryDialog({ category, postCount, others, onClose, onConfirm }: Props) {
  const ref = useModalDialog(category !== null);
  const [target, setTarget] = useState("");
  const needsTarget = postCount > 0;

  const close = () => {
    setTarget("");
    onClose();
  };
  const confirm = () => {
    if (needsTarget && !target) return;
    setTarget("");
    onConfirm(needsTarget ? Number(target) : undefined);
  };

  return (
    <dialog
      ref={ref}
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
      onClick={(e) => e.target === ref.current && close()}
      aria-labelledby="delete-category-title"
      className="m-auto w-[calc(100%-2rem)] max-w-md rounded-2xl border border-white/20 bg-dark p-6 text-white shadow-2xl backdrop:bg-bg/60 backdrop:backdrop-blur-sm"
    >
      <h2 id="delete-category-title" className="mb-3 text-2xl font-bold">
        Delete “{category?.name}”?
      </h2>
      {needsTarget ? (
        <>
          <p className="mb-4 text-white/70">
            It has {postCount} {postCount === 1 ? "post" : "posts"}. Choose the category they move to (posts that already have it just lose this one).
          </p>
          <SelectMenu
            label="Move posts to"
            value={target}
            options={[["", "Choose a category…"] as const, ...others.map((c) => [String(c.id), c.name] as const)]}
            onChange={setTarget}
            align="left"
            className="mb-6"
          />
        </>
      ) : (
        <p className="mb-6 text-white/70">No posts use it. This can't be undone.</p>
      )}
      <div className="flex justify-end gap-2">
        <Button variant="neutral" onClick={close} className="min-w-[100px]">
          Cancel
        </Button>
        <Button variant="danger" onClick={confirm} disabled={needsTarget && !target} className="min-w-[100px]">
          Delete
        </Button>
      </div>
    </dialog>
  );
}
