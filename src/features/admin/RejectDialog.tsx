import { useEffect, useRef, useState } from "react";
import Button from "@/ui/Button";

const REJECTION_REASONS = [
  "Broken link",
  "Duplicate",
  "Not a developer/design tool",
  "Low quality or spam",
  "Wrong or missing details",
] as const;
const MAX = 500;

type Props = {
  /** Título del post a rechazar; null = cerrado */
  title: string | null;
  onClose: () => void;
  onConfirm: (reason: string) => void;
};

// Rechazo con motivo: chips de motivos rápidos + texto libre. El autor lo verá al editar su post.
export default function RejectDialog({ title, onClose, onConfirm }: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  const [reason, setReason] = useState("");
  const isOpen = title !== null;

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (isOpen && !dialog.open) dialog.showModal();
    if (!isOpen && dialog.open) dialog.close();
  }, [isOpen]);

  const close = () => {
    setReason("");
    onClose();
  };
  const confirm = () => {
    const text = reason.trim();
    if (!text) return;
    setReason("");
    onConfirm(text);
  };

  return (
    <dialog
      ref={ref}
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
      onClick={(e) => e.target === ref.current && close()}
      aria-labelledby="reject-title"
      className="m-auto w-[calc(100%-2rem)] max-w-lg rounded-2xl border border-white/20 bg-dark p-6 text-white shadow-2xl backdrop:bg-bg/60 backdrop:backdrop-blur-sm"
    >
      <h2 id="reject-title" className="mb-1 text-2xl font-bold">
        Reject post
      </h2>
      <p className="mb-5 truncate text-white/60">{title}</p>

      <p className="mb-2 text-sm font-medium">Reason</p>
      <div className="mb-3 flex flex-wrap gap-2">
        {REJECTION_REASONS.map((r) => (
          <button
            key={r}
            type="button"
            aria-pressed={reason === r}
            onClick={() => setReason(r)}
            className={`rounded-full border px-3 py-1.5 text-sm transition-colors cursor-pointer ${
              reason === r ? "border-danger bg-danger/15 text-white" : "border-white/10 text-white/70 hover-soft"
            }`}
          >
            {r}
          </button>
        ))}
      </div>
      <textarea
        value={reason}
        onChange={(e) => setReason(e.target.value.slice(0, MAX))}
        onKeyDown={(e) => {
          if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) confirm();
        }}
        rows={3}
        maxLength={MAX}
        placeholder="Or write a reason the author will see…"
        aria-label="Rejection reason"
        className="w-full resize-y rounded-xl border border-white/10 bg-white/[0.03] px-4 py-3 outline-none transition-colors placeholder:text-white/30 hover:border-white/25 focus:border-white/40"
      />
      <p className="mt-1 mb-6 text-right text-xs text-white/40">
        {reason.length}/{MAX}
      </p>

      <div className="flex justify-end gap-2">
        <Button variant="neutral" onClick={close} className="min-w-[100px]">
          Cancel
        </Button>
        <Button variant="danger" onClick={confirm} disabled={!reason.trim()} className="min-w-[100px]">
          Reject
        </Button>
      </div>
    </dialog>
  );
}
