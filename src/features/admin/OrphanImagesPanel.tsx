import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ImageOff, Trash2 } from "lucide-react";
import { getOrphanImages, removeImages } from "@/lib/db";
import { formatBytes } from "@/lib/images";
import Button from "@/ui/Button";
import ConfirmDialog from "@/ui/ConfirmDialog";

const ORPHANS_KEY = ["admin", "orphans"] as const;
const BATCH = 100;

type Result = { removed: number; failed: number };

// Imágenes del bucket que no usa ningún post (de hace más de 24 h). Solo aparece si hay alguna.
export default function OrphanImagesPanel() {
  const queryClient = useQueryClient();
  const { data } = useQuery({ queryKey: ORPHANS_KEY, queryFn: getOrphanImages, staleTime: 5 * 60_000 });
  const [confirming, setConfirming] = useState(false);
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const [result, setResult] = useState<Result | null>(null);

  const orphans = data ?? [];
  const totalSize = orphans.reduce((sum, o) => sum + o.size, 0);
  const running = progress !== null;

  const clean = async () => {
    setResult(null);
    // La lista se vuelve a pedir justo antes: si algo ha cambiado desde que se pintó, manda la BD.
    const fresh = await queryClient.fetchQuery({ queryKey: ORPHANS_KEY, queryFn: getOrphanImages, staleTime: 0 }).catch(() => null);
    if (!fresh) {
      setResult({ removed: 0, failed: orphans.length });
      return;
    }
    const paths = fresh.map((o) => o.name);
    let removed = 0;
    setProgress({ done: 0, total: paths.length });
    for (let i = 0; i < paths.length; i += BATCH) {
      const batch = paths.slice(i, i + BATCH);
      removed += await removeImages(batch).catch(() => 0);
      setProgress({ done: Math.min(paths.length, i + BATCH), total: paths.length });
    }
    setProgress(null);
    setResult({ removed, failed: paths.length - removed });
    void queryClient.invalidateQueries({ queryKey: ORPHANS_KEY });
  };

  if (orphans.length === 0 && !running && !result) return null;
  const pct = progress ? Math.round((progress.done / Math.max(1, progress.total)) * 100) : 0;

  return (
    <section aria-label="Unused images" className="mb-6 rounded-2xl border border-white/10 bg-white/[0.03] p-4">
      <div className="flex flex-wrap items-center gap-3">
        <ImageOff size={20} className="text-pink" aria-hidden="true" />
        <p className="mr-auto text-sm" aria-live="polite">
          {progress ? (
            <>Deleting unused images… {progress.done}/{progress.total}</>
          ) : orphans.length > 0 ? (
            <>
              <strong>{orphans.length}</strong> {orphans.length === 1 ? "image isn't" : "images aren't"} used by any post ({formatBytes(totalSize)}).
              <span className="block text-xs text-white/50">Uploads from the last 24 hours are kept, in case someone is still submitting.</span>
            </>
          ) : (
            "No unused images left."
          )}
          {result && !running && (
            <span className="block text-xs text-white/60">
              Done: {result.removed} deleted{result.failed > 0 && <span className="text-danger">, {result.failed} failed</span>}.
            </span>
          )}
        </p>
        {!running && orphans.length > 0 && (
          <Button variant="danger" onClick={() => setConfirming(true)}>
            <Trash2 size={14} aria-hidden="true" /> Delete
          </Button>
        )}
      </div>

      {running && (
        <div role="progressbar" aria-label="Progress" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct} className="mt-3 h-1.5 overflow-hidden rounded-full bg-white/10">
          <div className="h-full rounded-full bg-danger transition-[width] duration-300" style={{ width: `${pct}%` }} />
        </div>
      )}

      <ConfirmDialog
        isOpen={confirming}
        onClose={() => setConfirming(false)}
        onConfirm={() => void clean()}
        title="Delete unused images?"
        message={`${orphans.length} ${orphans.length === 1 ? "file" : "files"} (${formatBytes(totalSize)}) will be deleted from storage. No post uses them. This can't be undone.`}
        confirmText="Delete"
        danger
      />
    </section>
  );
}
