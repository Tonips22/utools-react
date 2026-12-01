import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "./database.types";
import { env } from "./env";

export type Supabase = SupabaseClient<Database>;

// supabase-js pesa ~57 KB gzip. Solo se descarga cuando hace falta
// (login, dashboard o si ya hay una sesión guardada). El catálogo público
// se pide con fetch directo (ver features/catalog/api.ts).
let clientPromise: Promise<Supabase> | null = null;

export function getSupabase(): Promise<Supabase> {
  clientPromise ??= import("@supabase/supabase-js").then(({ createClient }) =>
    createClient<Database>(env.supabaseUrl, env.supabaseKey),
  );
  return clientPromise;
}

// Misma clave que usa supabase-js por defecto para guardar la sesión.
export const authStorageKey = `sb-${new URL(env.supabaseUrl).hostname.split(".")[0]}-auth-token`;

export function hasStoredSession(storage: Pick<Storage, "getItem"> = localStorage): boolean {
  try {
    return storage.getItem(authStorageKey) !== null;
  } catch {
    return false;
  }
}

// Vuelta de un login OAuth: ?code= (PKCE), #access_token= (implícito) o un error.
export function isAuthCallback(location: Pick<Location, "search" | "hash"> = window.location): boolean {
  return /[?&#](code|access_token|error_description)=/.test(location.search + location.hash);
}
