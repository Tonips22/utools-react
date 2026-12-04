// Acceso a datos que requiere sesión (dashboard, formularios, admin).
// Usa supabase-js en carga diferida. El catálogo público NO pasa por aquí
// (ver features/catalog/api.ts).
import { getSupabase } from "./supabase";
import type { Database } from "./database.types";
import type { OptimizedImage } from "./images";
import { env } from "./env";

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
  const { data, error } = await supabase.from("posts").select(POST_WITH_CATEGORIES).eq("id", postId).maybeSingle();
  if (error) throw error;
  return data; // null si no existe o RLS no deja verlo
}

export async function getAllCategories() {
  const supabase = await getSupabase();
  const { data, error } = await supabase.from("categories").select("*").order("sort_order");
  if (error) throw error;
  return data;
}

// getProfileById vive en authStore.ts: así este módulo no entra en el bundle inicial.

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

// Borra el post (las categorías y favoritos caen en cascada) y después sus imágenes.
export async function deletePostCascade(postId: string) {
  const supabase = await getSupabase();
  const { data: post, error: fetchErr } = await supabase
    .from("posts")
    .select("imagen, thumbnail, favicon")
    .eq("id", postId)
    .single();
  if (fetchErr) throw fetchErr;

  const { error } = await supabase.from("posts").delete().eq("id", postId);
  if (error) throw error;

  await Promise.all([post.imagen, post.thumbnail, post.favicon].map(deleteImageSafe));
}

export type PostInput = {
  title: string;
  description: string;
  url: string;
  image: string;
  thumbnail: string | null;
  favicon: string | null;
  categoryIds: number[];
};

/** Crea el post con sus categorías. El admin publica directamente; el resto queda pendiente (lo fuerza la BD). */
export async function createPost(userId: string, input: PostInput, { publish = false } = {}) {
  const supabase = await getSupabase();
  const { data: post, error } = await supabase
    .from("posts")
    .insert({
      titulo: input.title,
      descripcion: input.description || null,
      enlace: input.url,
      imagen: input.image,
      thumbnail: input.thumbnail,
      favicon: input.favicon,
      usuario_id: userId,
      ...(publish ? { estado: "published" } : {}),
    })
    .select("id, estado")
    .single();
  if (error) throw error;

  const { error: catErr } = await supabase
    .from("post_categories")
    .insert(input.categoryIds.map((id) => ({ post_id: post.id, category_id: id })));
  if (catErr) {
    // Sin categorías el post quedaría huérfano: deshacer.
    await supabase.from("posts").delete().eq("id", post.id);
    throw catErr;
  }
  return post as { id: string; estado: PostStatus };
}

/** Edita el post (sin categorías: ver updatePostCategories). Para un usuario normal la BD lo devuelve a revisión. */
export async function editPost(postId: string, input: Omit<PostInput, "categoryIds">) {
  const supabase = await getSupabase();
  const { data, error } = await supabase
    .from("posts")
    .update({
      titulo: input.title,
      descripcion: input.description || null,
      enlace: input.url,
      imagen: input.image,
      thumbnail: input.thumbnail,
      favicon: input.favicon,
    })
    .eq("id", postId)
    .select("id, estado")
    .single();
  if (error) throw error;
  return data as { id: string; estado: PostStatus };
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

// ── Admin (las políticas de RLS solo dejan hacerlo al admin) ─────────

export type AdminPost = {
  id: string;
  title: string;
  description: string;
  url: string;
  image: string | null;
  thumbnail: string | null;
  favicon: string | null;
  status: PostStatus;
  rejectionReason: string | null;
  featured: boolean;
  clicks: number;
  createdAt: string;
  publishedAt: string | null;
  userId: string | null;
  categoryIds: number[];
};

const ADMIN_POST_FIELDS =
  "id, titulo, descripcion, enlace, imagen, thumbnail, favicon, estado, rejection_reason, featured, click_count, created_at, published_at, usuario_id, post_categories(category_id)";

/** Todos los posts (cualquier estado). Son unos cientos: se filtran en el cliente. */
export async function getAllPostsForAdmin(): Promise<AdminPost[]> {
  const supabase = await getSupabase();
  const { data, error } = await supabase.from("posts").select(ADMIN_POST_FIELDS).order("created_at", { ascending: false });
  if (error) throw error;
  return data.map((row) => ({
    id: row.id,
    title: row.titulo,
    description: row.descripcion ?? "",
    url: row.enlace,
    image: row.imagen,
    thumbnail: row.thumbnail,
    favicon: row.favicon,
    status: row.estado as PostStatus,
    rejectionReason: row.rejection_reason,
    featured: row.featured,
    clicks: row.click_count,
    createdAt: row.created_at,
    publishedAt: row.published_at,
    userId: row.usuario_id,
    categoryIds: row.post_categories.map((pc) => pc.category_id),
  }));
}

/** El trigger registra quién y cuándo revisa, pone published_at y limpia el motivo si no es "rejected". */
export async function setPostStatus(postId: string, status: PostStatus, reason?: string) {
  await updatePost(postId, { estado: status, rejection_reason: status === "rejected" ? (reason ?? null) : null });
}

export async function setFeatured(postId: string, featured: boolean) {
  await updatePost(postId, { featured });
}

export async function updatePostImages(postId: string, images: { thumbnail?: string; favicon?: string }) {
  await updatePost(postId, images);
}

// ── Admin: usuarios (RPCs security definer, solo para el admin) ──────

export type AdminUser = {
  id: string;
  email: string;
  name: string;
  avatarUrl: string | null;
  provider: string;
  createdAt: string;
  lastSignInAt: string | null;
  isAdmin: boolean;
  posts: Record<PostStatus, number>;
};

export async function getAdminUsers(): Promise<AdminUser[]> {
  const supabase = await getSupabase();
  const { data, error } = await supabase.rpc("admin_list_users");
  if (error) throw error;
  return data.map((u) => ({
    id: u.id,
    email: u.email,
    name: u.name,
    avatarUrl: u.avatar_url ?? null,
    provider: u.provider,
    createdAt: u.created_at,
    lastSignInAt: u.last_sign_in_at ?? null,
    isAdmin: u.is_admin,
    posts: { published: u.published_count, pending: u.pending_count, rejected: u.rejected_count },
  }));
}

export async function setUserAdmin(userId: string, isAdmin: boolean) {
  const supabase = await getSupabase();
  const { error } = await supabase.rpc("set_user_admin", { p_user: userId, p_admin: isAdmin });
  if (error) throw error;
}

// ── Admin: categorías ────────────────────────────────────────────────

export type CategoryInput = {
  name: string;
  slug: string;
  icon: string;
  color: string;
  description: string | null;
};

/** Error de la BD traducido al campo que el formulario debe marcar. */
export class CategoryConflictError extends Error {
  constructor(public field: "name" | "slug") {
    super(field === "name" ? "Another category already has this name." : "Another category already has this slug.");
  }
}

function categoryError(error: { code?: string; message: string }) {
  if (error.code === "23505") return new CategoryConflictError(error.message.includes("slug") ? "slug" : "name");
  return error;
}

const toCategoryRow = (c: CategoryInput) => ({
  nombre: c.name.trim(),
  slug: c.slug,
  icon: c.icon,
  color: c.color,
  description: c.description?.trim() || null,
});

/** Las nuevas van al final del orden. */
export async function createCategory(input: CategoryInput, sortOrder: number) {
  const supabase = await getSupabase();
  const { error } = await supabase.from("categories").insert({ ...toCategoryRow(input), sort_order: sortOrder });
  if (error) throw categoryError(error);
}

export async function updateCategory(id: number, input: CategoryInput) {
  const supabase = await getSupabase();
  const { error } = await supabase.from("categories").update(toCategoryRow(input)).eq("id", id);
  if (error) throw categoryError(error);
}

/** Orden completo de una vez (la RPC exige todas las categorías). */
export async function reorderCategories(ids: number[]) {
  const supabase = await getSupabase();
  const { error } = await supabase.rpc("reorder_categories", { p_ids: ids });
  if (error) throw error;
}

/** Con posts hay que indicar a qué categoría pasan. */
export async function deleteCategory(id: number, reassignTo?: number) {
  const supabase = await getSupabase();
  const { error } = await supabase.rpc("delete_category", { p_id: id, p_reassign_to: reassignTo });
  if (error) throw error;
}

// ── Admin: imágenes huérfanas ────────────────────────────────────────

export type OrphanImage = { name: string; size: number; createdAt: string };

/** Archivos del bucket con más de 24 h que no usa ningún post. */
export async function getOrphanImages(): Promise<OrphanImage[]> {
  const supabase = await getSupabase();
  const { data, error } = await supabase.rpc("admin_orphan_images");
  if (error) throw error;
  return data.map((o) => ({ name: o.name, size: o.size, createdAt: o.created_at }));
}

/** Borra por rutas (la política post_images_admin_delete deja al admin). */
export async function removeImages(paths: string[]) {
  const supabase = await getSupabase();
  const { data, error } = await supabase.storage.from(IMAGES_BUCKET).remove(paths);
  if (error) throw error;
  return data.length; // los que de verdad se borraron
}

// ── Metadatos de enlaces (Edge Function fetch-metadata) ──────────────

export type LinkMetadata = {
  url: string;
  title: string | null;
  description: string | null;
  image: string | null;
  favicon: string | null;
};

async function callMetadataFunction(body: { url: string } | { image: string }, signal?: AbortSignal) {
  const supabase = await getSupabase();
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  if (!token) throw new Error("Sign in to fetch link details.");
  const res = await fetch(`${env.supabaseUrl}/functions/v1/fetch-metadata`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}`, apikey: env.supabaseKey },
    body: JSON.stringify(body),
    signal,
  });
  if (!res.ok) {
    const payload = await res.json().catch(() => null);
    throw new Error(payload?.message ?? "Could not fetch link details.");
  }
  return res;
}

/** Título, descripción, imagen OG y favicon de una URL pública. */
export async function fetchLinkMetadata(url: string, signal?: AbortSignal): Promise<LinkMetadata> {
  const res = await callMetadataFunction({ url }, signal);
  return res.json();
}

/** Descarga una imagen remota a través de la función (la mayoría de webs no permiten CORS). */
export async function fetchRemoteImage(url: string, signal?: AbortSignal): Promise<Blob> {
  const res = await callMetadataFunction({ image: url }, signal);
  return res.blob();
}

// ── Aviso al admin (Edge Function notify-admin) ──────────────────────

/**
 * Pide a notify-admin que avise por email de un post enviado a revisión.
 * "Fire and forget": no se espera ni se muestra ningún error al usuario.
 * La función comprueba que el post es suyo, está pendiente y no se ha avisado ya.
 */
export function notifyAdmin(postId: string) {
  void (async () => {
    try {
      const supabase = await getSupabase();
      const { data } = await supabase.auth.getSession();
      const token = data.session?.access_token;
      if (!token) return;
      await fetch(`${env.supabaseUrl}/functions/v1/notify-admin`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}`, apikey: env.supabaseKey },
        body: JSON.stringify({ postId }),
        keepalive: true, // que llegue aunque la página navegue justo después
      });
    } catch {
      // Sin aviso: el admin lo verá igualmente en la cola.
    }
  })();
}

// ── Cuenta ───────────────────────────────────────────────────────────

/**
 * Borra la cuenta del usuario actual:
 *  1. La RPC delete_my_account() borra el usuario y, en cascada, perfil, posts y favoritos.
 *     Va primero: si falla, no se ha tocado nada (sus posts conservan sus imágenes).
 *  2. Sus imágenes en Storage (su carpeta y las de sus posts que estén en otra). El token sigue
 *     siendo válido unos minutos y las políticas de Storage solo miran el uid del token.
 *     "Best effort": si algo falla solo quedan archivos huérfanos.
 *  3. Cierra la sesión en este navegador.
 */
export async function deleteMyAccount(userId: string, postImageUrls: (string | null)[]) {
  const supabase = await getSupabase();
  const { error } = await supabase.rpc("delete_my_account");
  if (error) throw error;

  const bucket = supabase.storage.from(IMAGES_BUCKET);
  try {
    for (;;) {
      const { data, error: listErr } = await bucket.list(userId, { limit: 100 });
      if (listErr || !data?.length) break;
      const { error: removeErr } = await bucket.remove(data.map((f) => `${userId}/${f.name}`));
      if (removeErr || data.length < 100) break;
    }
    await Promise.all(postImageUrls.map(deleteImageSafe));
  } catch (cleanupError) {
    console.warn("Could not clean up images:", cleanupError);
  }
  await supabase.auth.signOut({ scope: "local" });
}

// Mensajes legibles para los errores de las reglas de la BD (Fase 1)
export function friendlyDbError(error: unknown): string {
  const e = error as { code?: string; message?: string } | null;
  if (e?.code === "23505") return "That link is already on Utools.";
  if (e?.code === "23514") return e.message ?? "Some fields are not valid.";
  if (e?.code === "42501" && e.message) return e.message;
  if (e?.code === "PGRST116") return "That post doesn't exist or you can't edit it.";
  return e?.message ?? "Something went wrong.";
}
