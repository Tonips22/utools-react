// Favoritos del usuario (tabla bookmarks, RLS: cada uno solo los suyos).
// getSupabase() descarga supabase-js solo cuando hace falta: sin sesión nunca se llama.
import { getSupabase } from "@/lib/supabase";

export async function listBookmarks(): Promise<string[]> {
  const supabase = await getSupabase();
  const { data, error } = await supabase.from("bookmarks").select("post_id").order("created_at", { ascending: false });
  if (error) throw error;
  return data.map((row) => row.post_id);
}

export async function addBookmark(postId: string) {
  const supabase = await getSupabase();
  const { error } = await supabase.from("bookmarks").insert({ post_id: postId });
  // Ya estaba guardado (p. ej. desde otra pestaña): el resultado es el mismo
  if (error && error.code !== "23505") throw error;
}

export async function removeBookmark(postId: string) {
  const supabase = await getSupabase();
  const { error } = await supabase.from("bookmarks").delete().eq("post_id", postId);
  if (error) throw error;
}
