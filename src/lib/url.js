// Normaliza un enlace introducido por el usuario y devuelve una URL http(s)
// válida, o null si no lo es. Evita enlaces tipo "javascript:..." y arregla
// los que vienen sin protocolo ("www.example.com" → "https://www.example.com/").
export function safeUrl(raw) {
  if (typeof raw !== "string") return null;
  const value = raw.trim();
  if (!value) return null;

  try {
    const url = new URL(value.includes("://") ? value : `https://${value}`);
    if (url.protocol !== "http:" && url.protocol !== "https:") return null;
    if (!url.hostname.includes(".")) return null;
    return url.href;
  } catch {
    return null;
  }
}
