// Relleno de miniaturas y favicons de posts antiguos (Fase 4 → decisión B).
// Orquestación pura: las operaciones reales (descargar, optimizar, subir, guardar)
// llegan como dependencias, así se prueba sin red (backfill.test.ts).

export type BackfillTarget = {
  id: string;
  title: string;
  url: string;
  image: string | null;
  needsThumbnail: boolean;
  needsFavicon: boolean;
};

export type BackfillDeps = {
  /** Genera y sube la miniatura a partir de la imagen; devuelve su URL pública */
  makeThumbnail: (imageUrl: string, signal: AbortSignal) => Promise<string>;
  /** Obtiene, optimiza y sube el favicon de la web; devuelve su URL pública */
  makeFavicon: (pageUrl: string, signal: AbortSignal) => Promise<string>;
  save: (postId: string, images: { thumbnail?: string; favicon?: string }) => Promise<void>;
  /** Borra un archivo subido que al final no se usa */
  discard: (url: string) => Promise<void>;
};

export type BackfillFailure = { id: string; title: string; error: string };
export type BackfillProgress = { done: number; total: number; failed: BackfillFailure[] };

const message = (e: unknown) => (e instanceof Error ? e.message : String(e));

async function processOne(target: BackfillTarget, deps: BackfillDeps, signal: AbortSignal): Promise<string | null> {
  const [thumbnail, favicon] = await Promise.allSettled([
    target.needsThumbnail && target.image ? deps.makeThumbnail(target.image, signal) : Promise.resolve(undefined),
    target.needsFavicon ? deps.makeFavicon(target.url, signal) : Promise.resolve(undefined),
  ]);
  const images: { thumbnail?: string; favicon?: string } = {};
  const errors: string[] = [];
  if (thumbnail.status === "fulfilled" && thumbnail.value) images.thumbnail = thumbnail.value;
  if (thumbnail.status === "rejected") errors.push(`thumbnail: ${message(thumbnail.reason)}`);
  if (favicon.status === "fulfilled" && favicon.value) images.favicon = favicon.value;
  if (favicon.status === "rejected") errors.push(`icon: ${message(favicon.reason)}`);
  if (target.needsThumbnail && !target.image) errors.push("thumbnail: the post has no image");

  // Lo que haya salido bien se guarda aunque la otra parte falle
  if (images.thumbnail || images.favicon) {
    try {
      await deps.save(target.id, images);
    } catch (error) {
      await Promise.all(Object.values(images).map((url) => deps.discard(url).catch(() => {})));
      errors.push(`save: ${message(error)}`);
    }
  }
  return errors.length ? errors.join(" · ") : null;
}

/** Procesa los posts con `concurrency` en paralelo. Si se aborta, no empieza ninguno más. */
export async function runBackfill(
  targets: BackfillTarget[],
  deps: BackfillDeps,
  { concurrency = 3, signal, onProgress }: { concurrency?: number; signal: AbortSignal; onProgress: (p: BackfillProgress) => void },
): Promise<BackfillProgress> {
  const progress: BackfillProgress = { done: 0, total: targets.length, failed: [] };
  onProgress({ ...progress });
  let next = 0;

  const worker = async () => {
    while (!signal.aborted && next < targets.length) {
      const target = targets[next++];
      let error: string | null;
      try {
        error = await processOne(target, deps, signal);
      } catch (e) {
        error = message(e);
      }
      if (error && !signal.aborted) progress.failed.push({ id: target.id, title: target.title, error });
      progress.done++;
      onProgress({ ...progress, failed: [...progress.failed] });
    }
  };
  await Promise.all(Array.from({ length: Math.min(concurrency, targets.length) }, worker));
  return progress;
}
