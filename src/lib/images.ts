// Optimización de imágenes en el navegador antes de subirlas a Storage.
//
// Por cada recurso se guardan tres archivos:
//  - imagen principal (800 px): cubre de sobra la tarjeta en pantallas retina
//  - miniatura (400 px): la que se pinta en el grid del explorador
//  - favicon (64 px)
// Se codifica a WebP (o JPEG si el navegador no sabe codificar WebP, p. ej.
// algunas versiones de Safari). El bucket solo admite esos dos tipos.

export type ImagePreset = { maxSize: number; targetBytes: number };

export const PRESETS = {
  image: { maxSize: 800, targetBytes: 120 * 1024 },
  thumbnail: { maxSize: 400, targetBytes: 40 * 1024 },
  favicon: { maxSize: 64, targetBytes: 8 * 1024 },
} satisfies Record<string, ImagePreset>;

export const MAX_UPLOAD_BYTES = 200 * 1024; // límite duro del bucket
export const MAX_SOURCE_BYTES = 25 * 1024 * 1024; // no intentar procesar archivos enormes

const QUALITIES = [0.85, 0.75, 0.65, 0.55];
const JPEG_BACKGROUND = "#100F14"; // JPEG no tiene transparencia: fondo de la app

export type OptimizedImage = { blob: Blob; type: string; ext: "webp" | "jpg"; width: number; height: number };

type Decoded = { source: CanvasImageSource; width: number; height: number; close: () => void };

// createImageBitmap no acepta SVG (y en algunos navegadores tampoco ICO):
// en ese caso se decodifica con un <img>.
async function decodeWithImg(blob: Blob, fallbackSize: number): Promise<Decoded> {
  const url = URL.createObjectURL(blob);
  const img = new Image();
  img.decoding = "async";
  img.src = url;
  try {
    await img.decode();
  } catch {
    URL.revokeObjectURL(url);
    throw new Error("This image format can't be read by your browser");
  }
  // Un SVG sin width/height puede no tener tamaño intrínseco
  const width = img.naturalWidth || fallbackSize;
  const height = img.naturalHeight || fallbackSize;
  return { source: img, width, height, close: () => URL.revokeObjectURL(url) };
}

async function decode(blob: Blob, fallbackSize: number): Promise<Decoded> {
  if (!blob.type.startsWith("image/") && blob.type !== "") throw new Error("The file is not an image");
  if (blob.size > MAX_SOURCE_BYTES) throw new Error("The image is too large (max 25 MB)");
  if (blob.type !== "image/svg+xml") {
    try {
      const bitmap = await createImageBitmap(blob);
      return { source: bitmap, width: bitmap.width, height: bitmap.height, close: () => bitmap.close() };
    } catch {
      // se intenta con <img>
    }
  }
  return decodeWithImg(blob, fallbackSize);
}

function canvasToBlob(canvas: HTMLCanvasElement, type: string, quality: number): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("Could not encode image"))), type, quality);
  });
}

let webp: boolean | undefined;
// Safari antiguo no codifica WebP: toDataURL devuelve PNG en ese caso
function supportsWebp(): boolean {
  if (webp === undefined) {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 1;
    webp = canvas.toDataURL("image/webp").startsWith("data:image/webp");
  }
  return webp;
}

async function render(image: Decoded, width: number, height: number, preset: ImagePreset): Promise<Blob> {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Your browser can't process images");
  ctx.imageSmoothingQuality = "high";

  const type = supportsWebp() ? "image/webp" : "image/jpeg";
  if (type === "image/jpeg") {
    ctx.fillStyle = JPEG_BACKGROUND;
    ctx.fillRect(0, 0, width, height);
  }
  ctx.drawImage(image.source, 0, 0, width, height);

  let blob = await canvasToBlob(canvas, type, QUALITIES[0]);
  for (const quality of QUALITIES.slice(1)) {
    if (blob.size <= preset.targetBytes) break;
    blob = await canvasToBlob(canvas, type, quality);
  }
  return blob;
}

async function optimizeDecoded(image: Decoded, preset: ImagePreset): Promise<OptimizedImage> {
  let scale = Math.min(1, preset.maxSize / image.width, preset.maxSize / image.height);
  // Primero baja la calidad; si no basta, reduce dimensiones y repite.
  for (let attempt = 0; ; attempt++) {
    const width = Math.max(1, Math.round(image.width * scale));
    const height = Math.max(1, Math.round(image.height * scale));
    const blob = await render(image, width, height, preset);
    if (blob.size <= preset.targetBytes || attempt === 2) {
      if (blob.size > MAX_UPLOAD_BYTES) throw new Error("Could not compress the image enough, try a simpler one");
      const type = blob.type;
      return { blob, width, height, type, ext: type === "image/webp" ? "webp" : "jpg" };
    }
    scale *= 0.75;
  }
}

/** Redimensiona y comprime una imagen según el preset (por defecto, la principal de 800 px). */
export async function optimizeImage(source: Blob, preset: ImagePreset = PRESETS.image): Promise<OptimizedImage> {
  const image = await decode(source, preset.maxSize);
  try {
    return await optimizeDecoded(image, preset);
  } finally {
    image.close();
  }
}

/** Imagen principal + miniatura decodificando el original una sola vez. */
export async function optimizeCover(source: Blob): Promise<{ image: OptimizedImage; thumbnail: OptimizedImage }> {
  const decoded = await decode(source, PRESETS.image.maxSize);
  try {
    const image = await optimizeDecoded(decoded, PRESETS.image);
    const thumbnail = await optimizeDecoded(decoded, PRESETS.thumbnail);
    return { image, thumbnail };
  } finally {
    decoded.close();
  }
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}
