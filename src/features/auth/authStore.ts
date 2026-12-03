import { create } from "zustand";
import type { Provider, User } from "@supabase/supabase-js";
import { getSupabase, hasStoredSession, isAuthCallback } from "@/lib/supabase";
import { addToast } from "@/lib/toast";
import type { Database } from "@/lib/database.types";

export type Profile = Database["public"]["Tables"]["profiles"]["Row"];

type AuthState = {
  status: "loading" | "ready";
  user: User | null;
  /** undefined = cargando; null = sin perfil */
  profile: Profile | null | undefined;
};

export const useAuthStore = create<AuthState>()(() => ({
  status: "loading",
  user: null,
  profile: undefined,
}));

export const useIsAdmin = () => useAuthStore((s) => s.profile?.is_admin === true);

// Aquí y no en lib/db.ts: el store está en el bundle inicial y db.ts no debe estarlo.
async function getProfileById(userId: string): Promise<Profile | null> {
  const supabase = await getSupabase();
  const { data, error } = await supabase.from("profiles").select("*").eq("id", userId).maybeSingle();
  if (error) throw error;
  return data;
}

let connected: Promise<void> | null = null;

// Carga supabase-js y se suscribe a los cambios de sesión (una sola vez).
function connect(): Promise<void> {
  connected ??= getSupabase().then((supabase) => {
    supabase.auth.onAuthStateChange((_event, session) => {
      const user = session?.user ?? null;
      const prev = useAuthStore.getState().user;
      useAuthStore.setState({ status: "ready", user });

      if (!user) {
        useAuthStore.setState({ profile: null });
      } else if (user.id !== prev?.id) {
        useAuthStore.setState({ profile: undefined });
        // Fuera del callback: supabase-js no admite llamadas que esperen dentro de él.
        setTimeout(() => {
          getProfileById(user.id)
            .then((profile) => {
              if (useAuthStore.getState().user?.id === user.id) useAuthStore.setState({ profile });
            })
            .catch((error) => {
              console.error("Could not load profile:", error);
              useAuthStore.setState({ profile: null });
            });
        }, 0);
      }
    });
  });
  return connected;
}

// Si el proveedor OAuth devuelve un error (?error_description=…), avisar y limpiar la URL.
function reportOAuthError() {
  const params = new URLSearchParams(`${window.location.search.slice(1)}&${window.location.hash.slice(1)}`);
  const message = params.get("error_description");
  if (!message) return;
  window.history.replaceState(null, "", window.location.pathname);
  setTimeout(() => addToast({ title: "Could not sign in", description: message, color: "danger" }), 300);
}

/** Se llama una vez al arrancar. Sin sesión guardada no descarga supabase-js. */
export function initAuth() {
  reportOAuthError();
  if (hasStoredSession() || isAuthCallback()) {
    connect().catch((error) => {
      console.error("Could not start auth:", error);
      useAuthStore.setState({ status: "ready", user: null, profile: null });
    });
  } else {
    useAuthStore.setState({ status: "ready", user: null, profile: null });
  }
}

const RETURN_KEY = "utools:return-to";

/** Ruta a la que volver tras el login OAuth (solo rutas internas). */
export function consumeReturnPath(): string | null {
  try {
    const path = sessionStorage.getItem(RETURN_KEY);
    sessionStorage.removeItem(RETURN_KEY);
    return path?.startsWith("/") && !path.startsWith("//") ? path : null;
  } catch {
    return null;
  }
}

export async function loginWithProvider(provider: Provider, returnTo?: string) {
  try {
    if (returnTo) sessionStorage.setItem(RETURN_KEY, returnTo);
  } catch {
    // sin sessionStorage se vuelve a la portada
  }
  await connect();
  const supabase = await getSupabase();
  const { error } = await supabase.auth.signInWithOAuth({
    provider,
    options: { redirectTo: `${window.location.origin}/` },
  });
  if (error) throw error;
}

/** Solo desarrollo: usuarios de supabase/seed.sql contra la BD local. */
export async function loginWithPassword(email: string, password: string) {
  await connect();
  const supabase = await getSupabase();
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) throw error;
}

export async function logout() {
  const supabase = await getSupabase();
  await supabase.auth.signOut();
}

/** Precarga supabase-js (p. ej. al entrar en /login) para que el clic sea instantáneo. */
export function preloadAuth() {
  void connect();
}
