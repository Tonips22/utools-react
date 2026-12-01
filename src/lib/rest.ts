import { env } from "./env";

// Llamadas públicas (rol anon) a la API REST de Supabase sin cargar supabase-js.
// Solo cabecera `apikey`: vale tanto para la anon key clásica como para las
// publishable keys nuevas (que no son JWT y no van en Authorization).
const headers = { apikey: env.supabaseKey };

export async function restGet<T>(path: string, signal?: AbortSignal): Promise<T> {
  const res = await fetch(`${env.supabaseUrl}/rest/v1/${path}`, { headers, signal });
  if (!res.ok) throw new Error(`Request failed (${res.status})`);
  return res.json() as Promise<T>;
}

export function restRpc(fn: string, body: unknown, init: RequestInit = {}): Promise<Response> {
  return fetch(`${env.supabaseUrl}/rest/v1/rpc/${fn}`, {
    ...init,
    method: "POST",
    headers: { ...headers, "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}
