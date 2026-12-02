import { useEffect, useRef } from "react";
import Button from "./Button";

type ConfirmDialogProps = {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title?: string;
  message?: string;
  confirmText?: string;
  cancelText?: string;
  danger?: boolean;
};

// <dialog> nativo: foco atrapado, Escape y fondo modal sin código propio.
export default function ConfirmDialog({
  isOpen,
  onClose,
  onConfirm,
  title = "Confirm action",
  message = "Are you sure?",
  confirmText = "Confirm",
  cancelText = "Cancel",
  danger = false,
}: ConfirmDialogProps) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (isOpen && !dialog.open) dialog.showModal();
    if (!isOpen && dialog.open) dialog.close();
  }, [isOpen]);

  return (
    <dialog
      ref={ref}
      onClose={onClose}
      onClick={(e) => e.target === ref.current && onClose()} // clic en el fondo
      className="m-auto bg-dark text-white border border-white/20 rounded-2xl p-6 max-w-md w-[calc(100%-2rem)] shadow-2xl backdrop:bg-bg/60 backdrop:backdrop-blur-sm"
    >
      <h2 className="text-2xl font-bold mb-3">{title}</h2>
      <p className="text-white/70 mb-6">{message}</p>
      <div className="flex gap-2 justify-end">
        <Button onClick={onClose} variant="neutral" className="min-w-[100px]">
          {cancelText}
        </Button>
        <Button
          onClick={() => {
            onConfirm();
            onClose();
          }}
          variant={danger ? "danger" : "primary"}
          className="min-w-[100px]"
          autoFocus
        >
          {confirmText}
        </Button>
      </div>
    </dialog>
  );
}
