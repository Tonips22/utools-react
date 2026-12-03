// Utilidades de red puras (sin APIs de Deno): validación de URLs y detección
// de direcciones privadas para la protección SSRF de fetch-metadata.
// Se prueban con Vitest (net.test.ts).

/** Valida que la URL sea http(s) en el puerto por defecto y sin credenciales. */
export function parsePublicUrl(input: string): URL | null {
  let url: URL;
  try {
    url = new URL(input.trim());
  } catch {
    return null;
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") return null;
  if (url.port !== "") return null; // solo 80/443 (URL normaliza el puerto por defecto a "")
  if (url.username || url.password) return null;
  if (!url.hostname) return null;
  const host = bareHost(url.hostname);
  if (host === "localhost" || host.endsWith(".localhost") || host.endsWith(".local") || host.endsWith(".internal")) {
    return null;
  }
  return url;
}

/** Hostname sin corchetes de IPv6 ni punto final. */
export function bareHost(hostname: string): string {
  return hostname.replace(/^\[|\]$/g, "").replace(/\.$/, "").toLowerCase();
}

function parseIPv4(ip: string): number[] | null {
  const parts = ip.split(".");
  if (parts.length !== 4) return null;
  const bytes = parts.map((p) => (/^\d{1,3}$/.test(p) ? Number(p) : NaN));
  return bytes.every((b) => b >= 0 && b <= 255) ? bytes : null;
}

/** Expande una IPv6 a 8 grupos de 16 bits (admite "::" e IPv4 al final). */
function parseIPv6(ip: string): number[] | null {
  if (!ip.includes(":")) return null;
  let text = ip.split("%")[0]; // zona (fe80::1%eth0)
  const tail: number[] = [];
  const v4 = text.match(/(\d{1,3}(?:\.\d{1,3}){3})$/);
  if (v4) {
    const b = parseIPv4(v4[1]);
    if (!b) return null;
    tail.push((b[0] << 8) | b[1], (b[2] << 8) | b[3]);
    text = text.slice(0, -v4[1].length);
    if (text.endsWith(":") && !text.endsWith("::")) text = text.slice(0, -1);
  }
  const halves = text.split("::");
  if (halves.length > 2) return null;
  const toGroups = (s: string) => (s === "" ? [] : s.split(":"));
  const head = toGroups(halves[0]);
  const rest = halves.length === 2 ? toGroups(halves[1]) : [];
  const groupsCount = head.length + rest.length + tail.length;
  if (halves.length === 1 && groupsCount !== 8) return null;
  if (groupsCount > 8) return null;
  const fill = halves.length === 2 ? new Array(8 - groupsCount).fill("0") : [];
  const all = [...head, ...fill, ...rest];
  const nums = all.map((g) => (/^[0-9a-f]{1,4}$/i.test(g) ? parseInt(g, 16) : NaN));
  if (nums.some(Number.isNaN)) return null;
  return [...nums, ...tail];
}

function isPrivateIPv4([a, b, c]: number[]): boolean {
  return (
    a === 0 || // "this" network
    a === 10 ||
    a === 127 ||
    (a === 100 && b >= 64 && b <= 127) || // CGNAT
    (a === 169 && b === 254) || // link-local / metadata cloud
    (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && b === 0 && c === 0) || // IETF
    (a === 192 && b === 0 && c === 2) || // TEST-NET-1
    (a === 192 && b === 168) ||
    (a === 198 && (b === 18 || b === 19)) || // benchmarking
    (a === 198 && b === 51 && c === 100) || // TEST-NET-2
    (a === 203 && b === 0 && c === 113) || // TEST-NET-3
    a >= 224 // multicast, reservadas y broadcast
  );
}

function isPrivateIPv6(g: number[]): boolean {
  // IPv4 mapeada (::ffff:a.b.c.d) o compatible (::a.b.c.d): se evalúa como IPv4
  const zeros5 = g.slice(0, 5).every((x) => x === 0);
  if (zeros5 && (g[5] === 0xffff || g[5] === 0)) {
    if (g[5] === 0 && g[6] === 0 && g[7] <= 1) return true; // :: y ::1
    return isPrivateIPv4([g[6] >> 8, g[6] & 0xff, g[7] >> 8, g[7] & 0xff]);
  }
  // NAT64 (64:ff9b::/96) → la IPv4 embebida
  if (g[0] === 0x64 && g[1] === 0xff9b && g.slice(2, 6).every((x) => x === 0)) {
    return isPrivateIPv4([g[6] >> 8, g[6] & 0xff, g[7] >> 8, g[7] & 0xff]);
  }
  const first = g[0];
  return (
    (first & 0xfe00) === 0xfc00 || // ULA fc00::/7
    (first & 0xffc0) === 0xfe80 || // link-local fe80::/10
    (first & 0xffc0) === 0xfec0 || // site-local (obsoleta)
    (first & 0xff00) === 0xff00 || // multicast
    first === 0x2002 || // 6to4 (puede encapsular IPv4 privadas)
    (first === 0x2001 && g[1] === 0x0db8) || // documentación
    (first === 0x2001 && g[1] < 0x200) || // Teredo y otros bloques especiales 2001::/23
    (first === 0x0100 && g.slice(1, 4).every((x) => x === 0)) // discard 100::/64
  );
}

/** ¿Es una IP literal (v4 o v6)? */
export function isIpLiteral(host: string): boolean {
  const h = bareHost(host);
  return parseIPv4(h) !== null || parseIPv6(h) !== null;
}

/**
 * true si la IP no es pública (privada, loopback, link-local, CGNAT, multicast,
 * reservada…). Lo que no se puede interpretar como IP también cuenta como no pública.
 */
export function isPrivateIp(ip: string): boolean {
  const h = bareHost(ip);
  const v4 = parseIPv4(h);
  if (v4) return isPrivateIPv4(v4);
  const v6 = parseIPv6(h);
  if (v6) return isPrivateIPv6(v6);
  return true;
}
