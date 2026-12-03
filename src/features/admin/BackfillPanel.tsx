import { useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { ImageUp, Square } from "lucide-react";
import { deleteImageSafe, fetchLinkMetadata, fetchRemoteImage, updatePostImages, uploadPostImage, type AdminPost } from "@/lib/db";
import { optimizeImage, PRESETS } from "@/lib/images";
import Button from "@/ui/Button";
import { runBackfill, type BackfillDeps, type BackfillProgress, type BackfillTarget } from "./backfill";
import { ADMIN_POSTS_KEY } from "./useAdminPosts";

/** Imagen como Blob: directa si el servidor permite CORS (nuestro Storage), si no a través de fetch-metadata. */
async function loadImage(url: string, signal: AbortSignal): Promise<Blob> {
  try {
    const res = await fetch(url, { signal, mode: "cors" });
    if (res.ok && res.headers.get("content-type")?.startsWith("image/")) return await res.blob();
  } catch (error) {
    if (signal.aborted) throw error;
  }
  return fetchRemoteImage(url, signal);
}

function realDeps(adminId: string): BackfillDeps {
  return {
    makeThumbnail: async (imageUrl, signal) => {
      const image = await optimizeImage(await loadImage(imageUrl, signal), PRESETS.thumbnail);
      return uploadPostImage(adminId, image);
    },
    makeFavicon: async (pageUrl, signal) => {
      const meta = await fetchLinkMetadata(pageUrl, signal);
      if (!meta.favicon) throw new Error("no icon");
      const image = await optimizeImage(await fetchRemoteImage(meta.favicon, signal), PRESETS.favicon);
      return uploadPostImage(adminId, image);
    },
    save: (postId, images) => updatePostImages(postId, images),
    discard: (url) => deleteImageSafe(url),
  };
}

function backfillTargets(posts: AdminPost[]): BackfillTarget[] {
  return posts
    .filter((p) => (!p.thumbnail && p.image) || !p.favicon)
    .map((p) => ({ id: p.id, title: p.title, url: p.url, image: p.image, needsThumbnail: !p.thumbnail && p.image !== null, needsFavicon: !p.favicon }));
}

// Aviso + proceso de relleno de miniaturas y favicons en /admin/posts.
export default function BackfillPanel({ posts, adminId }: { posts: AdminPost[]; adminId: string }) {
  const queryClient = useQueryClient();
  const [progress, setProgress] = useState<BackfillProgress | null>(null);
  const [running, setRunning] = useState(false);
  const controller = useRef<AbortController | null>(null);

  const targets = backfillTargets(posts);
  const failedIds = new Set(progress?.failed.map((f) => f.id));

  const start = async (list: BackfillTarget[]) => {
    const ctrl = new AbortController();
    controller.current = ctrl;
    setRunning(true);
    try {
      await runBackfill(list, realDeps(adminId), { concurrency: 3, signal: ctrl.signal, onProgress: setProgress });
    } finally {
      setRunning(false);
      await queryClient.invalidateQueries({ queryKey: ADMIN_POSTS_KEY });
      await queryClient.invalidateQueries({ queryKey: ["catalog"] });
    }
  };

  if (targets.length === 0 && !running && !progress?.failed.length) return null;
  const pct = progress && progress.total ? Math.round((progress.done / progress.total) * 100) : 0;

  return (
    <section aria-label="Missing images" className="mb-6 rounded-2xl border border-white/10 bg-white/[0.03] p-4">
      <div className="flex flex-wrap items-center gap-3">
        <ImageUp size={20} className="text-light-blue" aria-hidden="true" />
        <p className="mr-auto text-sm">
          {running && progress ? (
            <>
              Filling in images… {progress.done}/{progress.total}
              {progress.failed.length > 0 && <span className="text-danger"> · {progress.failed.length} failed</span>}
              <span className="block text-xs text-white/50">Keep this tab open until it finishes.</span>
            </>
          ) : (
            <>
              <strong>{targets.length}</strong> {targets.length === 1 ? "post is" : "posts are"} missing an icon or thumbnail.
              <span className="block text-xs text-white/50">They're generated in your browser and stored in Utools. It takes a few minutes.</span>
            </>
          )}
        </p>
        {running ? (
          <Button variant="neutral" onClick={() => controller.current?.abort()}>
            <Square size={14} aria-hidden="true" /> Stop
          </Button>
        ) : (
          targets.length > 0 && (
            <Button onClick={() => void start(targets)}>
              <ImageUp size={16} aria-hidden="true" /> Fill in
            </Button>
          )
        )}
      </div>

      {(running || progress) && (
        <div
          role="progressbar"
          aria-label="Progress"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={pct}
          className="mt-3 h-1.5 overflow-hidden rounded-full bg-white/10"
        >
          <div className="h-full rounded-full bg-gradient-to-r from-light-blue via-purple to-pink transition-[width] duration-300" style={{ width: `${pct}%` }} />
        </div>
      )}

      {!running && progress && (
        <div className="mt-3 text-sm">
          <p className="text-white/70">
            Done: {progress.done - progress.failed.length} updated
            {progress.failed.length > 0 && `, ${progress.failed.length} failed`}.
          </p>
          {progress.failed.length > 0 && (
            <>
              <details className="mt-2">
                <summary className="cursor-pointer text-white/60 hover:text-white">See failures</summary>
                <ul className="mt-2 max-h-48 overflow-y-auto text-xs text-white/60">
                  {progress.failed.map((f) => (
                    <li key={f.id} className="py-0.5">
                      <span className="text-white/80">{f.title}</span> — {f.error}
                    </li>
                  ))}
                </ul>
              </details>
              <Button variant="neutral" className="mt-3" onClick={() => void start(targets.filter((t) => failedIds.has(t.id)))}>
                Retry failed
              </Button>
            </>
          )}
        </div>
      )}
    </section>
  );
}
