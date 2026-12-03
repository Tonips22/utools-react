// Extracción de metadatos de una página HTML (sin DOM ni APIs de Deno).
// Se procesa solo el <head> con expresiones regulares tolerantes: basta para
// las etiquetas <meta>/<link>/<title>. Se prueba con Vitest (metadata.test.ts).

export const TITLE_MAX = 80;
export const DESCRIPTION_MAX = 300;

export type LinkMetadata = {
  url: string;
  title: string | null;
  description: string | null;
  image: string | null;
  favicon: string | null;
};

const NAMED_ENTITIES: Record<string, string> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  nbsp: " ",
  ndash: "–",
  mdash: "—",
  hellip: "…",
  middot: "·",
  laquo: "«",
  raquo: "»",
  lsquo: "‘",
  rsquo: "’",
  ldquo: "“",
  rdquo: "”",
  copy: "©",
  reg: "®",
  trade: "™",
  bull: "•",
};

export function decodeEntities(text: string): string {
  return text.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (match, code: string) => {
    if (code[0] === "#") {
      const n = code[1].toLowerCase() === "x" ? parseInt(code.slice(2), 16) : parseInt(code.slice(1), 10);
      try {
        return Number.isFinite(n) && n > 0 ? String.fromCodePoint(n) : match;
      } catch {
        return match;
      }
    }
    return NAMED_ENTITIES[code.toLowerCase()] ?? match;
  });
}

/** Decodifica, colapsa espacios y recorta a `max` caracteres (cortando por palabra si se puede). */
export function cleanText(raw: string | null | undefined, max: number): string | null {
  if (!raw) return null;
  const text = decodeEntities(raw).replace(/\s+/g, " ").trim();
  if (!text) return null;
  if (text.length <= max) return text;
  const cut = text.slice(0, max - 1);
  const space = cut.lastIndexOf(" ");
  return `${(space > max * 0.6 ? cut.slice(0, space) : cut).replace(/[\s,.;:–—-]+$/, "")}…`;
}

/** Atributos de una etiqueta: `<meta property="og:title" content="x">` → { property, content }. */
export function parseAttributes(tag: string): Record<string, string> {
  const attrs: Record<string, string> = {};
  const re = /([a-z_:][-a-z0-9_:.]*)\s*(?:=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/gi;
  const body = tag.replace(/^<\s*[a-z]+/i, "").replace(/\/?>$/, "");
  for (let m; (m = re.exec(body)); ) {
    const name = m[1].toLowerCase();
    if (!(name in attrs)) attrs[name] = m[2] ?? m[3] ?? m[4] ?? "";
  }
  return attrs;
}

function resolveUrl(href: string | null | undefined, base: string): string | null {
  if (!href) return null;
  try {
    const url = new URL(decodeEntities(href.trim()), base);
    return url.protocol === "http:" || url.protocol === "https:" ? url.href : null;
  } catch {
    return null;
  }
}

/** Tamaño declarado de un icono (`sizes="180x180"`); "any" (SVG) cuenta como muy grande. */
function iconSize(sizes: string | undefined): number {
  if (!sizes) return 0;
  if (/any/i.test(sizes)) return 1024;
  return Math.max(0, ...sizes.split(/\s+/).map((s) => Number(s.toLowerCase().split("x")[0]) || 0));
}

/** El <head> (o el principio del documento si no hay </head>). */
function headOf(html: string): string {
  const end = html.search(/<\/head\s*>|<body[\s>]/i);
  return end === -1 ? html : html.slice(0, end);
}

export function extractMetadata(html: string, pageUrl: string): LinkMetadata {
  const head = headOf(html).replace(/<!--[\s\S]*?-->/g, "");

  // Base para URLs relativas: <base href> si existe
  const baseTag = head.match(/<base\s[^>]*>/i)?.[0];
  const base = resolveUrl(baseTag ? parseAttributes(baseTag).href : null, pageUrl) ?? pageUrl;

  const meta = new Map<string, string>();
  for (const tag of head.match(/<meta\s[^>]*>/gi) ?? []) {
    const a = parseAttributes(tag);
    const key = (a.property ?? a.name ?? a.itemprop)?.toLowerCase();
    if (key && a.content !== undefined && !meta.has(key)) meta.set(key, a.content);
  }
  const first = (...keys: string[]) => keys.map((k) => meta.get(k)).find((v) => v && v.trim()) ?? null;

  const titleTag = head.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1] ?? null;

  // Favicon: el icono declarado más grande (apple-touch-icon suele ser 180 px)
  let favicon: string | null = null;
  let bestSize = -1;
  for (const tag of head.match(/<link\s[^>]*>/gi) ?? []) {
    const a = parseAttributes(tag);
    const rel = a.rel?.toLowerCase().split(/\s+/) ?? [];
    if (!rel.includes("icon") && !rel.includes("apple-touch-icon") && !rel.includes("apple-touch-icon-precomposed")) {
      continue;
    }
    const href = resolveUrl(a.href, base);
    if (!href) continue;
    const size = iconSize(a.sizes) || (rel.includes("icon") ? 16 : 180);
    if (size > bestSize) {
      bestSize = size;
      favicon = href;
    }
  }

  return {
    url: pageUrl,
    title: cleanText(first("og:title", "twitter:title") ?? titleTag, TITLE_MAX),
    description: cleanText(first("og:description", "twitter:description", "description"), DESCRIPTION_MAX),
    image: resolveUrl(first("og:image", "og:image:url", "og:image:secure_url", "twitter:image", "twitter:image:src"), base),
    favicon: favicon ?? new URL("/favicon.ico", pageUrl).href,
  };
}
