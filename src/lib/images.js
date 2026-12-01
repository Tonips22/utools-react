// Optimización de imágenes en el navegador antes de subirlas a Storage.
//
// Las tarjetas muestran la imagen a ~350×140 px, así que 800 px de ancho
// cubre de sobra pantallas retina. Se codifica a WebP (o JPEG si el navegador
// no sabe codificar WebP, p. ej. algunas versiones de Safari).

const MAX_WIDTH = 800;
const MAX_HEIGHT = 800;
const TARGET_BYTES = 120 * 1024;           // objetivo de peso
export const MAX_UPLOAD_BYTES = 200 * 1024; // límite duro del bucket
export const MAX_SOURCE_BYTES = 25 * 1024 * 1024; // no intentar procesar archivos enormes

const QUALITIES = [0.85, 0.75, 0.65, 0.55];

function canvasToBlob(canvas, type, quality) {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error("Could not encode image"))),
      type,
      quality,
    );
  });
}

async function encode(canvas, quality) {
  const webp = await canvasToBlob(canvas, "image/webp", quality);
  // Si el navegador no soporta WebP, toBlob devuelve PNG: usar JPEG en su lugar.
  if (webp.type === "image/webp") return webp;
  return canvasToBlob(canvas, "image/jpeg", quality);
}

/**
 * Redimensiona y comprime una imagen.
 * @param {File} file
 * @returns {Promise<{ blob: Blob, type: string, ext: string, width: number, height: number }>}
 */
export async function optimizeImage(file) {
  if (!file?.type?.startsWith("image/")) {
    throw new Error("The file is not an image");
  }
  if (file.size > MAX_SOURCE_BYTES) {
    throw new Error("The image is too large (max 25 MB)");
  }

  let bitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    throw new Error("This image format can't be read by your browser");
  }

  try {
    let scale = Math.min(1, MAX_WIDTH / bitmap.width, MAX_HEIGHT / bitmap.height);
    let best = null;

    // Primero baja la calidad; si no basta, reduce dimensiones y repite.
    for (let attempt = 0; attempt < 3; attempt++) {
      const width = Math.max(1, Math.round(bitmap.width * scale));
      const height = Math.max(1, Math.round(bitmap.height * scale));

      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext("2d");
      ctx.imageSmoothingQuality = "high";
      ctx.drawImage(bitmap, 0, 0, width, height);

      for (const quality of QUALITIES) {
        const blob = await encode(canvas, quality);
        best = { blob, width, height };
        if (blob.size <= TARGET_BYTES) break;
      }
      if (best.blob.size <= TARGET_BYTES) break;
      scale *= 0.75;
    }

    if (best.blob.size > MAX_UPLOAD_BYTES) {
      throw new Error("Could not compress the image enough, try a simpler one");
    }

    const type = best.blob.type;
    return { ...best, type, ext: type === "image/webp" ? "webp" : "jpg" };
  } finally {
    bitmap.close?.();
  }
}

export function formatBytes(bytes) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}
