import { restRpc } from "@/lib/rest";

// Cuenta como máximo un clic por post y día en este navegador.
const KEY = "utools:clicks";

export function shouldCount(postId: string, today: string, storage: Storage = localStorage): boolean {
  try {
    const seen = JSON.parse(storage.getItem(KEY) ?? "{}") as Record<string, string>;
    if (seen[postId] === today) return false;
    // Solo se guardan los de hoy: el registro no crece indefinidamente.
    const next = Object.fromEntries(Object.entries(seen).filter(([, day]) => day === today));
    next[postId] = today;
    storage.setItem(KEY, JSON.stringify(next));
    return true;
  } catch {
    return true;
  }
}

export function registerClick(postId: string) {
  const today = new Date().toISOString().slice(0, 10);
  if (!shouldCount(postId, today)) return;
  // keepalive: la petición sobrevive aunque se abra el enlace en la misma pestaña.
  restRpc("register_click", { p_post_id: postId }, { keepalive: true }).catch(() => {});
}
