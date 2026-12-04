// Edge Function fetch-metadata
//
//   POST { url }    → JSON { url, title, description, image, favicon }
//   POST { image }  → bytes de la imagen (solo content-type image/*)
//
// Solo para usuarios con sesión. Protección SSRF: http(s) en puertos por defecto,
// DNS comprobado contra IPs privadas en cada salto, máx. 3 redirecciones,
// timeout de 5 s y límites de 1 MB (HTML) / 5 MB (imagen).
import { bareHost, isIpLiteral, isPrivateIp, parsePublicUrl } from "../_shared/net.ts";
import { extractMetadata } from "../_shared/metadata.ts";

const MAX_REDIRECTS = 3;
const TIMEOUT_MS = 5000;
const MAX_HTML_BYTES = 1024 * 1024;
const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const USER_AGENT = "Mozilla/5.0 (compatible; UtoolsBot/1.0; +https://utools.tonigt.dev)";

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
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...CORS, "Content-Type": "application/json" },
  });
}

// ── Autenticación ────────────────────────────────────────────────────
// Se valida el token contra Auth (funciona con claves legacy y con las nuevas
// publishable/secret). La clave anónima no es un usuario y no pasa.
async function requireUser(req: Request) {
  const token = req.headers.get("Authorization")?.match(/^Bearer\s+(.+)$/i)?.[1];
  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
  if (!token || !supabaseUrl || !anonKey) throw new HttpError(401, "unauthorized", "Sign in to use this.");
  const res = await fetch(`${supabaseUrl}/auth/v1/user`, {
    headers: { Authorization: `Bearer ${token}`, apikey: anonKey },
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!res.ok) throw new HttpError(401, "unauthorized", "Sign in to use this.");
  const user = await res.json();
  if (!user?.id) throw new HttpError(401, "unauthorized", "Sign in to use this.");
}

// ── SSRF ─────────────────────────────────────────────────────────────
async function resolveAll(host: string): Promise<string[]> {
  const lookups = await Promise.allSettled([Deno.resolveDns(host, "A"), Deno.resolveDns(host, "AAAA")]);
  return lookups.flatMap((r) => (r.status === "fulfilled" ? r.value : []));
}

async function assertPublicDestination(url: URL) {
  const host = bareHost(url.hostname);
  if (isIpLiteral(host)) {
    if (isPrivateIp(host)) throw new HttpError(422, "forbidden_host", "That address is not allowed.");
    return;
  }
  const addresses = await resolveAll(host);
  if (addresses.length === 0) throw new HttpError(422, "dns_error", "That domain doesn't resolve.");
  if (addresses.some(isPrivateIp)) throw new HttpError(422, "forbidden_host", "That address is not allowed.");
}

/** fetch que valida el destino en cada salto y sigue a mano hasta 3 redirecciones. */
async function safeFetch(input: string, accept: string, signal: AbortSignal): Promise<{ res: Response; finalUrl: string }> {
  let url = parsePublicUrl(input);
  for (let hop = 0; ; hop++) {
    if (!url) throw new HttpError(422, "invalid_url", "Only public http(s) links are allowed.");
    await assertPublicDestination(url);
    const res = await fetch(url, {
      redirect: "manual",
      signal,
      headers: { "User-Agent": USER_AGENT, Accept: accept, "Accept-Language": "en,*;q=0.5" },
    });
    if (res.status >= 300 && res.status < 400 && res.headers.has("location")) {
      await res.body?.cancel();
      if (hop >= MAX_REDIRECTS) throw new HttpError(502, "too_many_redirects", "Too many redirects.");
      let next: URL;
      try {
        next = new URL(res.headers.get("location")!, url);
      } catch {
        throw new HttpError(502, "bad_redirect", "The site redirected to an invalid address.");
      }
      url = parsePublicUrl(next.href);
      continue;
    }
    // La URL final (tras redirecciones) sirve para resolver rutas relativas
    return { res, finalUrl: url.href };
  }
}

/** Lee el cuerpo en streaming. Con `truncate` corta en el límite; si no, falla al superarlo. */
async function readLimited(res: Response, limit: number, truncate: boolean): Promise<Uint8Array> {
  const declared = Number(res.headers.get("content-length"));
  if (!truncate && declared > limit) throw new HttpError(413, "too_large", "The file is too large.");
  const reader = res.body?.getReader();
  if (!reader) return new Uint8Array();
  const chunks: Uint8Array[] = [];
  let size = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > limit) {
      await reader.cancel();
      if (!truncate) throw new HttpError(413, "too_large", "The file is too large.");
      chunks.push(value.subarray(0, value.byteLength - (size - limit)));
      size = limit;
      break;
    }
    chunks.push(value);
  }
  const out = new Uint8Array(size);
  let offset = 0;
  for (const c of chunks) {
    out.set(c, offset);
    offset += c.byteLength;
  }
  return out;
}

function decodeHtml(bytes: Uint8Array, contentType: string): string {
  let charset = contentType.match(/charset=["']?([\w-]+)/i)?.[1];
  if (!charset) {
    const head = new TextDecoder("latin1").decode(bytes.subarray(0, 2048));
    charset = head.match(/<meta[^>]+charset=["']?([\w-]+)/i)?.[1];
  }
  try {
    return new TextDecoder(charset ?? "utf-8").decode(bytes);
  } catch {
    return new TextDecoder("utf-8").decode(bytes);
  }
}

// ── Modos ────────────────────────────────────────────────────────────
async function metadataMode(input: string, signal: AbortSignal) {
  const { res, finalUrl } = await safeFetch(input, "text/html,application/xhtml+xml;q=0.9,*/*;q=0.5", signal);
  if (!res.ok) {
    await res.body?.cancel();
    throw new HttpError(502, "upstream_status", `The site answered with an error (${res.status}).`);
  }
  const type = res.headers.get("content-type") ?? "";
  if (!/html|xml/i.test(type)) {
    await res.body?.cancel();
    // No es una página (PDF, imagen…): solo la URL final y el favicon por defecto.
    return json({ url: finalUrl, title: null, description: null, image: null, favicon: new URL("/favicon.ico", finalUrl).href });
  }
  const html = decodeHtml(await readLimited(res, MAX_HTML_BYTES, true), type);
  return json(extractMetadata(html, finalUrl));
}

async function imageMode(input: string, signal: AbortSignal) {
  const { res } = await safeFetch(input, "image/avif,image/webp,image/png,image/svg+xml,image/*;q=0.8", signal);
  if (!res.ok) {
    await res.body?.cancel();
    throw new HttpError(502, "upstream_status", `The image could not be downloaded (${res.status}).`);
  }
  const type = (res.headers.get("content-type") ?? "").split(";")[0].trim().toLowerCase();
  if (!type.startsWith("image/")) {
    await res.body?.cancel();
    throw new HttpError(415, "not_an_image", "That link is not an image.");
  }
  const bytes = await readLimited(res, MAX_IMAGE_BYTES, false);
  return new Response(bytes, {
    headers: {
      ...CORS,
      "Content-Type": type,
      "Cache-Control": "private, max-age=600",
      "X-Content-Type-Options": "nosniff",
      "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'; sandbox",
    },
  });
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: CORS });
  if (req.method !== "POST") return json({ error: "method_not_allowed", message: "Use POST." }, 405);

  const signal = AbortSignal.timeout(TIMEOUT_MS);
  try {
    await requireUser(req);
    const body = await req.json().catch(() => null);
    if (typeof body?.url === "string") return await metadataMode(body.url, signal);
    if (typeof body?.image === "string") return await imageMode(body.image, signal);
    throw new HttpError(400, "bad_request", "Send { url } or { image }.");
  } catch (error) {
    if (error instanceof HttpError) return json({ error: error.code, message: error.message }, error.status);
    if (error instanceof DOMException && (error.name === "TimeoutError" || error.name === "AbortError")) {
      return json({ error: "timeout", message: "The site took too long to answer." }, 504);
    }
    console.error(error);
    return json({ error: "fetch_failed", message: "The site could not be reached." }, 502);
  }
});
