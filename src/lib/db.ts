// Acceso a datos que requiere sesión (dashboard, formularios, admin).
// Usa supabase-js en carga diferida. El catálogo público NO pasa por aquí
// (ver features/catalog/api.ts).
import { getSupabase } from "./supabase";
import type { Database } from "./database.types";
import type { OptimizedImage } from "./images";

type PostUpdate = Database["public"]["Tables"]["posts"]["Update"];
export type PostStatus = "pending" | "published" | "rejected";

const POST_WITH_CATEGORIES = "*, post_categories(categories(id, nombre, color, slug))";
export const IMAGES_BUCKET = "post-images";

export async function getUserPosts(userId: string) {
  const supabase = await getSupabase();
  const { data, error } = await supabase
    .from("posts")
    .select(POST_WITH_CATEGORIES)
    .eq("usuario_id", userId)
    .order("created_at", { ascending: false });
  if (error) throw error;
  return data;
}

export async function getUserPostsCount(userId: string, status?: PostStatus) {
  const supabase = await getSupabase();
  let query = supabase.from("posts").select("id", { count: "exact", head: true }).eq("usuario_id", userId);
  if (status) query = query.eq("estado", status);
  const { count, error } = await query;
  if (error) throw error;
  return count ?? 0;
}

export async function getPostById(postId: string) {
  const supabase = await getSupabase();
  const { data, error } = await supabase.from("posts").select(POST_WITH_CATEGORIES).eq("id", postId).single();
  if (error) throw error;
  return data;
}

export async function getAllCategories() {
  const supabase = await getSupabase();
  const { data, error } = await supabase.from("categories").select("*").order("sort_order");
  if (error) throw error;
  return data;
}

export async function getProfileById(userId: string) {
  const supabase = await getSupabase();
  const { data, error } = await supabase.from("profiles").select("*").eq("id", userId).maybeSingle();
  if (error) throw error;
  return data;
}

// ── Imágenes ─────────────────────────────────────────────────────────

// Sube una imagen ya optimizada (ver lib/images.ts) y devuelve su URL pública.
// El nombre es único, así que se puede cachear un año sin riesgo.
export async function uploadPostImage(userId: string, { blob, type, ext }: Pick<OptimizedImage, "blob" | "type" | "ext">) {
  const supabase = await getSupabase();
  const filePath = `${userId}/${crypto.randomUUID()}.${ext}`;
  const { error } = await supabase.storage
    .from(IMAGES_BUCKET)
    .upload(filePath, blob, { contentType: type, cacheControl: "31536000", upsert: false });
  if (error) throw error;
  return supabase.storage.from(IMAGES_BUCKET).getPublicUrl(filePath).data.publicUrl;
}

export async function deleteImage(imageUrl: string) {
  const marker = `/storage/v1/object/public/${IMAGES_BUCKET}/`;
  const { pathname } = new URL(imageUrl);
  if (!pathname.includes(marker)) return; // no es una imagen de nuestro bucket
  const path = decodeURIComponent(pathname.split(marker)[1]);

  const supabase = await getSupabase();
  const { error } = await supabase.storage.from(IMAGES_BUCKET).remove([path]);
  if (error) throw error;
}

// Borrado "best effort": si falla solo queda un archivo huérfano, no se rompe nada.
export async function deleteImageSafe(imageUrl: string | null | undefined) {
  if (!imageUrl) return;
  try {
    await deleteImage(imageUrl);
  } catch (error) {
    console.warn("Could not delete image:", imageUrl, error);
  }
}

// ── Posts ────────────────────────────────────────────────────────────

// Borra el post (las categorías y favoritos caen en cascada) y después su imagen.
export async function deletePostCascade(postId: string) {
  const supabase = await getSupabase();
  const { data: post, error: fetchErr } = await supabase.from("posts").select("imagen").eq("id", postId).single();
  if (fetchErr) throw fetchErr;

  const { error } = await supabase.from("posts").delete().eq("id", postId);
  if (error) throw error;

  await deleteImageSafe(post?.imagen);
}

export async function userCreatePost(
  title: string,
  description: string,
  link: string,
  imageUrl: string | null,
  userId: string,
  categoryIds: number[],
) {
  const supabase = await getSupabase();
  const { data: post, error } = await supabase
    .from("posts")
    .insert({ titulo: title, descripcion: description, enlace: link, imagen: imageUrl, usuario_id: userId })
    .select("id")
    .single();
  if (error) throw error;

  const { error: catErr } = await supabase
    .from("post_categories")
    .insert(categoryIds.map((id) => ({ post_id: post.id, category_id: id })));
  if (catErr) {
    // Sin categorías el post quedaría huérfano: deshacer.
    await supabase.from("posts").delete().eq("id", post.id);
    throw catErr;
  }
  return post;
}

export async function updatePost(postId: string, fields: PostUpdate) {
  const supabase = await getSupabase();
  const { error } = await supabase.from("posts").update(fields).eq("id", postId);
  if (error) throw error;
}

export async function updatePostCategories(postId: string, categoryIds: number[]) {
  const supabase = await getSupabase();
  const { error: deleteErr } = await supabase.from("post_categories").delete().eq("post_id", postId);
  if (deleteErr) throw deleteErr;

  const { error } = await supabase
    .from("post_categories")
    .insert(categoryIds.map((id) => ({ post_id: postId, category_id: id })));
  if (error) throw error;
}

// Mensajes legibles para los errores de las reglas de la BD (Fase 1)
export function friendlyDbError(error: unknown): string {
  const e = error as { code?: string; message?: string } | null;
  if (e?.code === "23505") return "That link is already on Utools.";
  if (e?.code === "23514") return e.message ?? "Some fields are not valid.";
  return e?.message ?? "Something went wrong.";
}
