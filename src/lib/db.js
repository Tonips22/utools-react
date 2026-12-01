import { supabase } from '@lib/supabase.js'

// Obtener posts de un usuario específico
export const getUserPosts = async (userId, state = "all") => {
  let query = supabase
    .from("posts")
    .select(`*, post_categories( categories (nombre, color) )`)
    .eq("usuario_id", userId)
    .order("created_at", { ascending: false });

  // Si se especifica estado, traer todos los posts del usuario con filtro por estado
  if (state && state !== "all") {
    query = query.eq("estado", state);
  }

  const { data, error } = await query;
  if (error) throw error;
  return data;
}

// Obtener número de posts publicados por un usuario
export const getUserPostsCount = async (userId, state = "all") => {
  let query = supabase
    .from("posts")
    .select("id", { count: "exact", head: true })
    .eq("usuario_id", userId);

  if (state && state !== "all") {
    query = query.eq("estado", state);
  }

  const { count, error } = await query;
  if (error) throw error;
  return count;
}

// Búsqueda paginada en servidor (RPC public.search_posts).
// Devuelve { posts, total }. Las categorías se filtran con lógica AND.
export async function searchPosts({
  term = "",
  categories = [],
  orderBy = "alphabetical-az",
  page = 0,
  pageSize = 24,
  state = "published",
  signal,
} = {}) {
  const from = page * pageSize;
  const to = from + pageSize - 1;
  const ascending = orderBy !== "alphabetical-za";
  const cats = [...new Set(categories.map((c) => c.toLowerCase()))];

  let query = supabase
    .rpc("search_posts", { p_term: term, p_categories: cats }, { count: "exact" })
    .select("*, post_categories(categories(nombre, color))");

  if (state) query = query.eq("estado", state);

  query = query
    .order("titulo", { ascending })
    .order("id", { ascending: true }) // desempate estable para que range() no repita ni salte posts
    .range(from, to);

  if (signal) query = query.abortSignal(signal);

  const { data, count, error } = await query;
  if (error) throw error;
  return { posts: data ?? [], total: count ?? 0 };
}

export const getPostById = async (postId) => {
  const { data, error } = await supabase
    .from("posts")
    .select("*, post_categories(categories(id, nombre, color))")
    .eq("id", postId)
    .single();

  if (error) throw error;
  return data;
}

export const deletePost = async (postId) => {
  const { data, error } = await supabase
    .from("posts")
    .delete()
    .eq("id", postId);

  if (error) throw error;
  return data;
}

const IMAGES_BUCKET = "post-images";

// Sube una imagen ya optimizada (ver lib/images.js) y devuelve su URL pública.
// El nombre es único, así que se puede cachear un año sin riesgo.
export const uploadPostImage = async (userId, { blob, type, ext }) => {
  const filePath = `${userId}/${crypto.randomUUID()}.${ext}`;
  const { error } = await supabase.storage
    .from(IMAGES_BUCKET)
    .upload(filePath, blob, {
      contentType: type,
      cacheControl: "31536000",
      upsert: false,
    });
  if (error) throw error;

  const { data } = supabase.storage.from(IMAGES_BUCKET).getPublicUrl(filePath);
  return data.publicUrl;
};

export const deleteImage = async (imageUrl) => {
  const marker = `/storage/v1/object/public/${IMAGES_BUCKET}/`;
  const { pathname } = new URL(imageUrl);
  if (!pathname.includes(marker)) return; // no es una imagen de nuestro bucket
  const path = decodeURIComponent(pathname.split(marker)[1]);

  const { error } = await supabase.storage.from(IMAGES_BUCKET).remove([path]);
  if (error) throw error;
};

// Borrado "best effort": si falla solo queda un archivo huérfano, no se rompe nada.
export const deleteImageSafe = async (imageUrl) => {
  if (!imageUrl) return;
  try {
    await deleteImage(imageUrl);
  } catch (error) {
    console.warn("Could not delete image:", imageUrl, error);
  }
};

// Borra relaciones, post y, solo si todo fue bien, su imagen.
export const deletePostCascade = async (postId) => {
  const { data: postRow, error: fetchErr } = await supabase
    .from("posts")
    .select("imagen")
    .eq("id", postId)
    .single();
  if (fetchErr) throw fetchErr;

  const { error: pcErr } = await supabase
    .from("post_categories")
    .delete()
    .eq("post_id", postId);
  if (pcErr) throw pcErr;

  const { error: postErr } = await supabase
    .from("posts")
    .delete()
    .eq("id", postId);
  if (postErr) throw postErr;

  await deleteImageSafe(postRow?.imagen);
};

export const getAllCategories = async () => {
  const { data, error } = await supabase
    .from("categories")
    .select("*")
    .order("id", { ascending: true });

  if (error) throw error;
  return data;
}

export const createNewPost = async (
  title, description, link, imageUrl, userId, estado = "pending"
) => {
  const { data, error } = await supabase
    .from("posts")
    .insert([{
      titulo: title,
      descripcion: description,
      enlace: link,
      imagen: imageUrl,
      usuario_id: userId,
      estado
    }])
    .select("id");

  if (error) throw error;
  return data[0];
};

export const createNewPostCategories = async (postId, categoryIds) => {
  const payload = categoryIds.map(id => ({
    post_id: postId,
    category_id: id
  }));
  const { data, error } = await supabase
    .from("post_categories")
    .insert(payload);

  if (error) throw error;
  return data;
};

export const userCreatePost = async (
  title, description, link, imageUrl, userId, categoryIds, estado = "pending"
) => {
  const post = await createNewPost(
    title, description, link, imageUrl, userId, estado
  );
  try {
    const categories = await createNewPostCategories(post.id, categoryIds);
    return { post, categories };
  } catch (error) {
    // Sin categorías el post quedaría huérfano: deshacer.
    await supabase.from("posts").delete().eq("id", post.id);
    throw error;
  }
};

export const updatePost = async (postId, updatedFields) => {
  const { data, error } = await supabase
    .from("posts")
    .update(updatedFields)
    .eq("id", postId);

  if (error) throw error;
  return data;
};

export const updatePostCategories = async (postId, newCategoryIds) => {
  const { error: deleteErr } = await supabase
    .from("post_categories")
    .delete()
    .eq("post_id", postId);

  if (deleteErr) throw deleteErr;

  const payload = newCategoryIds.map((id) => ({
    post_id: postId,
    category_id: id,
  }));

  const { data, error: insertErr } = await supabase
    .from("post_categories")
    .insert(payload);

  if (insertErr) throw insertErr;
  return data;
};


export const getProfileById = async (userId) => {
  const { data, error } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", userId)
    .single()

  if (error) throw error;
  return data;
}
