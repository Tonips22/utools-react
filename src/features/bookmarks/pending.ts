// Favorito pulsado sin sesión: se recuerda durante el login y se guarda al volver.
const KEY = "utools:pending-bookmark";

export function savePendingBookmark(postId: string, storage: Pick<Storage, "setItem"> = sessionStorage) {
  try {
    storage.setItem(KEY, postId);
  } catch {
    // sin sessionStorage simplemente no se guarda al volver
  }
}

/** Devuelve el favorito pendiente (una sola vez) o null. */
export function takePendingBookmark(storage: Pick<Storage, "getItem" | "removeItem"> = sessionStorage): string | null {
  try {
    const postId = storage.getItem(KEY);
    storage.removeItem(KEY);
    return postId;
  } catch {
    return null;
  }
}
