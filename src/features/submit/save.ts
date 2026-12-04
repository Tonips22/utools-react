// Guardado en orden seguro (sin archivos huérfanos ni posts rotos):
//  1. Subir las imágenes nuevas (principal, miniatura y favicon) en paralelo.
//  2. Insertar o actualizar el post; después, sus categorías.
//  3. Si falla antes de guardar el post, borrar lo recién subido.
//  4. Si sale bien, borrar las imágenes sustituidas.
//  5. Si es un envío para revisión (nuevo o tras un rechazo), avisar al admin por email.
import {
  createPost,
  deleteImageSafe,
  editPost,
  notifyAdmin,
  updatePostCategories,
  uploadPostImage,
  type PostInput,
  type PostStatus,
} from "@/lib/db";
import type { OptimizedImage } from "@/lib/images";
import type { FormState } from "./formState";

type Original = { id: string; status?: PostStatus; image: string | null; thumbnail: string | null; favicon: string | null };

export async function savePost({
  state,
  url,
  userId,
  isAdmin,
  original,
}: {
  state: FormState;
  url: string;
  userId: string;
  isAdmin: boolean;
  /** El post que se edita (undefined al crear) */
  original?: Original;
}): Promise<{ id: string; status: PostStatus }> {
  const uploaded: string[] = [];
  const upload = async (image: OptimizedImage) => {
    const publicUrl = await uploadPostImage(userId, image);
    uploaded.push(publicUrl);
    return publicUrl;
  };

  let saved: { id: string; status: PostStatus };
  let input: PostInput;
  try {
    const { cover, favicon } = state;
    if (!cover) throw new Error("Add an image.");
    const [images, faviconUrl] = await Promise.all([
      cover.kind === "new"
        ? Promise.all([upload(cover.image), upload(cover.thumbnail)])
        : Promise.resolve([cover.image, cover.thumbnail] as const),
      favicon?.kind === "new" ? upload(favicon.image) : Promise.resolve(favicon?.url ?? null),
    ]);
    input = {
      title: state.title.trim(),
      description: state.description.trim(),
      url,
      image: images[0],
      thumbnail: images[1],
      favicon: faviconUrl,
      categoryIds: state.categoryIds,
    };
    saved = original ? await editPost(original.id, input) : await createPost(userId, input, { publish: isAdmin });
  } catch (error) {
    await Promise.all(uploaded.map(deleteImageSafe));
    throw error;
  }

  // El post ya apunta a las imágenes nuevas: desde aquí no se borran aunque algo falle.
  if (original) {
    await updatePostCategories(original.id, input.categoryIds);
    const kept = new Set([input.image, input.thumbnail, input.favicon]);
    await Promise.all([original.image, original.thumbnail, original.favicon].filter((u) => u && !kept.has(u)).map(deleteImageSafe));
  }
  // Sin esperar ni avisar de errores: si el email falla, el post ya está guardado.
  if (!isAdmin && saved.status === "pending" && (!original || original.status === "rejected")) notifyAdmin(saved.id);
  return { id: saved.id, status: saved.status };
}
