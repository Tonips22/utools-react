import { useEffect, useRef, useState } from "react";
import { LoaderCircle } from "lucide-react";
import Button from "@/ui/Button";

const CONFIRM_WORD = "DELETE";

type Props = {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => Promise<void>;
  postCount: number;
};

// Borrado de cuenta: hay que escribir DELETE para habilitar el botón.
export default function DeleteAccountDialog({ isOpen, onClose, onConfirm, postCount }: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  const [typed, setTyped] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (isOpen && !dialog.open) dialog.showModal();
    if (!isOpen && dialog.open) dialog.close();
  }, [isOpen]);

  const close = () => {
    if (busy) return;
    setTyped("");
    onClose();
  };

  const confirm = async () => {
    setBusy(true);
    try {
      await onConfirm();
    } finally {
      setBusy(false);
    }
  };

  return (
    <dialog
      ref={ref}
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
      onClick={(e) => e.target === ref.current && close()}
      aria-labelledby="delete-account-title"
      className="m-auto w-[calc(100%-2rem)] max-w-md rounded-2xl border border-danger/40 bg-dark p-6 text-white shadow-2xl backdrop:bg-bg/60 backdrop:backdrop-blur-sm"
    >
      <h2 id="delete-account-title" className="mb-3 text-2xl font-bold">
        Delete account
      </h2>
      <p className="mb-2 text-white/70">This permanently deletes:</p>
      <ul className="mb-4 list-disc pl-5 text-sm text-white/70">
        <li>Your account and profile</li>
        <li>
          Your {postCount} {postCount === 1 ? "post" : "posts"} (published ones included) and their images
        </li>
        <li>Your saved tools</li>
      </ul>
      <p className="mb-6 text-sm font-medium text-danger">This can't be undone.</p>

      <label htmlFor="delete-confirm" className="mb-2 block text-sm">
        Type <strong className="font-mono">{CONFIRM_WORD}</strong> to confirm
      </label>
      <input
        id="delete-confirm"
        value={typed}
        onChange={(e) => setTyped(e.target.value)}
        autoComplete="off"
        spellCheck={false}
        disabled={busy}
        className="mb-6 w-full rounded-xl border border-white/10 bg-white/[0.03] px-4 py-2.5 font-mono outline-none transition-colors hover:border-white/25 focus:border-danger/60"
      />

      <div className="flex justify-end gap-2">
        <Button variant="neutral" onClick={close} disabled={busy} className="min-w-[100px]">
          Cancel
        </Button>
        <Button variant="danger" onClick={() => void confirm()} disabled={typed !== CONFIRM_WORD || busy} className="min-w-[100px]">
          {busy && <LoaderCircle size={16} className="animate-spin" aria-hidden="true" />}
          {busy ? "Deleting…" : "Delete account"}
        </Button>
      </div>
    </dialog>
  );
}
