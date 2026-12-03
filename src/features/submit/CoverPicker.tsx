import { useEffect, useRef, useState, type DragEvent } from "react";
import { ClipboardPaste, ImagePlus, LoaderCircle, RotateCcw, Upload } from "lucide-react";
import { formatBytes } from "@/lib/images";
import type { Cover } from "./formState";

type Props = {
  cover: Cover | null;
  /** Hay imagen del sitio a la que volver */
  canUseSite: boolean;
  busy: boolean;
  error?: string;
  onFile: (file: Blob) => void;
  onUseSite: () => void;
};

/** Primera imagen del portapapeles (Clipboard API asíncrona; pide permiso al navegador). */
async function readClipboardImage(): Promise<Blob | null> {
  const items = await navigator.clipboard.read();
  for (const item of items) {
    const type = item.types.find((t) => t.startsWith("image/"));
    if (type) return item.getType(type);
  }
  return null;
}

/** Imagen de un evento paste (Ctrl+V), si la hay. */
function imageFromPaste(e: ClipboardEvent): File | null {
  const files = Array.from(e.clipboardData?.files ?? []);
  return files.find((f) => f.type.startsWith("image/")) ?? null;
}

// Imagen del recurso: la del sitio (OG) o una propia (seleccionada, arrastrada o pegada).
export default function CoverPicker({ cover, canUseSite, busy, error, onFile, onUseSite }: Props) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [pasteError, setPasteError] = useState<string>();

  // Ctrl+V con una imagen en cualquier parte de la página (p. ej. una captura de Flameshot)
  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      const image = imageFromPaste(e);
      if (!image) return; // texto: se pega normal en el campo enfocado
      e.preventDefault();
      setPasteError(undefined);
      onFile(image);
    };
    document.addEventListener("paste", onPaste);
    return () => document.removeEventListener("paste", onPaste);
  }, [onFile]);

  const pasteFromButton = async () => {
    setPasteError(undefined);
    try {
      const image = await readClipboardImage();
      if (image) onFile(image);
      else setPasteError("There's no image in the clipboard. Copy a screenshot and try again.");
    } catch {
      setPasteError("Your browser blocked clipboard access. Press Ctrl+V (⌘V) instead.");
    }
  };
  const src = cover?.kind === "new" ? cover.preview : cover?.image;

  const onDrop = (e: DragEvent) => {
    e.preventDefault();
    setDragging(false);
    const file = e.dataTransfer.files[0];
    if (file) onFile(file);
  };

  return (
    <div aria-describedby={error ? "cover-error" : undefined}>
      <div className="mb-2 flex items-center justify-between gap-4">
        <span className="text-sm font-medium">Image</span>
        {cover?.kind === "new" && (
          <span className="text-xs text-white/50">
            {cover.source === "site" ? "From the site · " : ""}
            {formatBytes(cover.originalSize)} → {formatBytes(cover.image.blob.size)} · {cover.image.width}×{cover.image.height}
          </span>
        )}
      </div>

      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={onDrop}
        className={`relative aspect-video overflow-hidden rounded-2xl border border-dashed transition-colors ${
          dragging ? "border-white/60 bg-white/10" : error ? "border-danger/60" : "border-white/15 bg-white/[0.03]"
        }`}
      >
        {src && <img src={src} alt="" className="size-full object-cover" />}

        {(!src || dragging || busy) && (
          <div className={`absolute inset-0 grid place-items-center p-4 text-center ${src ? "bg-black/60" : ""}`}>
            {busy ? (
              <span className="flex items-center gap-2 text-sm text-white/80">
                <LoaderCircle size={18} className="animate-spin" aria-hidden="true" /> Optimizing image…
              </span>
            ) : (
              <button
                type="button"
                onClick={() => inputRef.current?.click()}
                className="flex flex-col items-center gap-2 text-sm text-white/60 hover:text-white transition-colors cursor-pointer"
              >
                <ImagePlus size={28} aria-hidden="true" />
                {dragging ? "Drop the image" : "Drag, paste (Ctrl+V) or click to upload an image"}
                <span className="text-xs text-white/40">PNG, JPG, WebP, AVIF, GIF or SVG · max 25 MB</span>
              </button>
            )}
          </div>
        )}
      </div>

      <div className="mt-2 flex flex-wrap items-center gap-4 text-sm">
        {src && (
          <button type="button" onClick={() => inputRef.current?.click()} className="inline-flex items-center gap-1.5 text-white/70 hover:text-white cursor-pointer">
            <Upload size={14} aria-hidden="true" /> Upload my own
          </button>
        )}
        <button type="button" onClick={() => void pasteFromButton()} className="inline-flex items-center gap-1.5 text-white/70 hover:text-white cursor-pointer">
          <ClipboardPaste size={14} aria-hidden="true" /> Paste image
        </button>
        {canUseSite && (
          <button type="button" onClick={onUseSite} className="inline-flex items-center gap-1.5 text-white/70 hover:text-white cursor-pointer">
            <RotateCcw size={14} aria-hidden="true" /> Use the site's image
          </button>
        )}
      </div>

      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        hidden
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) onFile(file);
          e.target.value = "";
        }}
      />
      {(error || pasteError) && (
        <p id="cover-error" className="mt-2 text-sm text-danger">
          {error ?? pasteError}
        </p>
      )}
    </div>
  );
}
