// Réplica exacta de public.url_key() (migración data_model_v2): la clave con la
// que la BD impide URLs duplicadas. Sirve para avisar antes de enviar.
// Si cambia la función SQL, hay que cambiar esta y los casos de urlKey.test.ts
// (los mismos que en supabase/tests/database/data_model.test.sql).
export function urlKey(url: string): string {
  return url
    .replace(/^ +| +$/g, "") // btrim(): solo espacios
    .replace(/^https?:\/\/(www\.)?/i, "")
    .replace(/#.*$/s, "")
    .replace(/\/+$/, "")
    .toLowerCase();
}
