// Filtro ?author=<uuid> de /admin/posts. Un valor que no sea un UUID se ignora
// (enlace manipulado o antiguo) en lugar de dejar la lista vacía sin motivo.
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function parseAuthorParam(value: string | null): string | null {
  const v = value?.trim().toLowerCase() ?? "";
  return UUID.test(v) ? v : null;
}

export const postsByAuthorUrl = (userId: string) => `/admin/posts?author=${userId}`;
