// Edge Function notify-admin
//
//   POST { postId }  → { sent: boolean, reason? }
//
// La llama la app (sin esperar) después de que un usuario envía o reenvía un post.
// Manda un email al admin con Resend. Solo actúa si:
//   - quien llama tiene sesión y es el autor del post,
//   - el post está pendiente y ha cambiado hace menos de 5 minutos,
//   - no se ha avisado de ese post en los últimos 10 minutos (marca atómica en posts.notified_at).
// Sin RESEND_API_KEY (en local) escribe el email en el log en lugar de enviarlo.
//
// Secrets: RESEND_API_KEY, ADMIN_EMAIL · opcionales: EMAIL_FROM, APP_URL.
import { buildPendingPostEmail } from "../_shared/email.ts";

const TIMEOUT_MS = 5000;
const RECENT_MS = 5 * 60_000;
const COOLDOWN_MS = 10 * 60_000;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Max-Age": "86400",
};

class HttpError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
  ) {
    super(message);
  }
}

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { ...CORS, "Content-Type": "application/json" } });
}

function env(name: string) {
  const value = Deno.env.get(name);
  if (!value) throw new HttpError(500, "misconfigured", `Missing ${name}.`);
  return value;
}

type AuthUser = { id: string; email?: string; user_metadata?: Record<string, unknown> };

// Igual que fetch-metadata: el token se valida contra Auth (claves legacy y nuevas).
async function requireUser(req: Request): Promise<AuthUser> {
  const token = req.headers.get("Authorization")?.match(/^Bearer\s+(.+)$/i)?.[1];
  if (!token) throw new HttpError(401, "unauthorized", "Sign in to use this.");
  const res = await fetch(`${env("SUPABASE_URL")}/auth/v1/user`, {
    headers: { Authorization: `Bearer ${token}`, apikey: env("SUPABASE_ANON_KEY") },
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!res.ok) throw new HttpError(401, "unauthorized", "Sign in to use this.");
  const user = await res.json();
  if (!user?.id) throw new HttpError(401, "unauthorized", "Sign in to use this.");
  return user;
}

function displayName(user: AuthUser) {
  const meta = user.user_metadata ?? {};
  for (const key of ["full_name", "name", "user_name"]) {
    if (typeof meta[key] === "string" && meta[key]) return meta[key] as string;
  }
  return user.email?.split("@")[0] ?? "Someone";
}

// PostgREST con la service key (salta RLS: las comprobaciones de arriba son las que mandan).
async function rest(path: string, init: RequestInit = {}) {
  const key = env("SUPABASE_SERVICE_ROLE_KEY");
  const res = await fetch(`${env("SUPABASE_URL")}/rest/v1/${path}`, {
    ...init,
    headers: { apikey: key, Authorization: `Bearer ${key}`, "Content-Type": "application/json", ...init.headers },
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!res.ok) throw new HttpError(502, "db_error", `Database request failed (${res.status}).`);
  return res.status === 204 ? null : res.json();
}

type PostRow = {
  id: string;
  titulo: string;
  enlace: string;
  descripcion: string | null;
  estado: string;
  usuario_id: string | null;
  updated_at: string;
  reviewed_at: string | null;
  notified_at: string | null;
};

async function sendEmail(email: { subject: string; html: string; text: string }) {
  const apiKey = Deno.env.get("RESEND_API_KEY");
  if (!apiKey) {
    console.log(`[notify-admin] RESEND_API_KEY not set, email not sent:\n${email.subject}\n\n${email.text}`);
    return;
  }
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      from: Deno.env.get("EMAIL_FROM") || "Utools <onboarding@resend.dev>",
      to: [env("ADMIN_EMAIL")],
      subject: email.subject,
      html: email.html,
      text: email.text,
    }),
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!res.ok) {
    console.error(`[notify-admin] Resend error ${res.status}: ${await res.text().catch(() => "")}`);
    throw new HttpError(502, "email_error", "Could not send the email.");
  }
}

async function notify(user: AuthUser, postId: string) {
  const [post] = (await rest(
    `posts?id=eq.${postId}&select=id,titulo,enlace,descripcion,estado,usuario_id,updated_at,reviewed_at,notified_at`,
  )) as PostRow[];
  if (!post) throw new HttpError(404, "not_found", "Post not found.");
  if (post.usuario_id !== user.id) throw new HttpError(403, "forbidden", "That post isn't yours.");
  if (post.estado !== "pending") return { sent: false, reason: "not_pending" };
  if (Date.now() - Date.parse(post.updated_at) > RECENT_MS) return { sent: false, reason: "not_recent" };

  const [profile] = (await rest(`profiles?id=eq.${user.id}&select=is_admin`)) as { is_admin: boolean }[];
  if (profile?.is_admin) return { sent: false, reason: "admin" };

  // Marca atómica: si dos peticiones llegan a la vez, solo una actualiza la fila y envía.
  const cutoff = new Date(Date.now() - COOLDOWN_MS).toISOString();
  const marked = (await rest(`posts?id=eq.${postId}&or=(notified_at.is.null,notified_at.lt.${cutoff})&select=id`, {
    method: "PATCH",
    headers: { Prefer: "return=representation" },
    body: JSON.stringify({ notified_at: new Date().toISOString() }),
  })) as unknown[];
  if (marked.length === 0) return { sent: false, reason: "already_notified" };

  try {
    await sendEmail(
      buildPendingPostEmail({
        title: post.titulo,
        url: post.enlace,
        description: post.descripcion,
        author: displayName(user),
        resubmitted: post.reviewed_at !== null, // ya lo revisó alguien: es un reenvío tras un rechazo
        appUrl: Deno.env.get("APP_URL") || "https://utools.tonygt.dev",
      }),
    );
  } catch (error) {
    // Sin email enviado, se quita la marca para que un reintento sí avise
    await rest(`posts?id=eq.${postId}`, { method: "PATCH", body: JSON.stringify({ notified_at: post.notified_at }) }).catch(() => {});
    throw error;
  }
  return { sent: true };
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: CORS });
  if (req.method !== "POST") return json({ error: "method_not_allowed", message: "Use POST." }, 405);

  try {
    const user = await requireUser(req);
    const body = await req.json().catch(() => null);
    if (typeof body?.postId !== "string" || !UUID.test(body.postId)) throw new HttpError(400, "bad_request", "Send { postId }.");
    return json(await notify(user, body.postId));
  } catch (error) {
    if (error instanceof HttpError) return json({ error: error.code, message: error.message }, error.status);
    console.error("[notify-admin]", error);
    return json({ error: "internal", message: "Something went wrong." }, 500);
  }
});
