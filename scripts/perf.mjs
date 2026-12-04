// Medida de rendimiento de la portada (spec performance-budget).
//
//   pnpm perf            → build + medida
//   pnpm perf --no-build → solo medida (reutiliza dist-perf/)
//
// Condiciones fijas: build de producción contra el Supabase local (pnpm db:start),
// móvil 412×823, CPU 4× más lenta, red de 1,6 Mbps con 150 ms de latencia.
// Mide 5 veces cada caso (en frío y con caché) y da la mediana.
//
// Para medir como en producción, la app habla con la API local a través de un proxy que:
//  - comprime con gzip (la API local no comprime y la de producción sí: el catálogo pesa
//    87 KB en local frente a ~33 KB en producción);
//  - sirve también las imágenes. Las del seed están en el Storage de producción, otro dominio
//    que obligaría a abrir una conexión nueva (~450 ms con esta latencia); en producción la API
//    y el Storage comparten dominio y la conexión ya está abierta. El proxy las pide al Storage
//    público de producción (solo lectura).
import { execSync, spawn } from "node:child_process";
import { readFileSync } from "node:fs";
import { createServer } from "node:http";
import { gzipSync } from "node:zlib";
import { join } from "node:path";
import { chromium } from "playwright";

const OUT = "dist-perf";
const PORT = 4174;
const PROXY_PORT = 4175;
const RUNS = 5;
const BUDGET = { js: 110, lcpCold: 2500, lcpWarm: 1500, cls: 0.05, inp: 100 };

// Variables del Supabase local (las escribe scripts/local-env.mjs). Las variables del proceso
// tienen prioridad sobre .env en Vite, así el build de producción apunta a local.
function localEnv() {
  try {
    const text = readFileSync(".env.development.local", "utf8");
    return Object.fromEntries([...text.matchAll(/^(VITE_[A-Z_]+)=(.*)$/gm)].map((m) => [m[1], m[2].trim()]));
  } catch {
    console.error("Falta .env.development.local: arranca Supabase con `pnpm db:start`.");
    process.exit(1);
  }
}

/** JS que index.html carga de entrada (script + modulepreload), en KB gzip. */
function initialJs() {
  const html = readFileSync(join(OUT, "index.html"), "utf8");
  const files = [...html.matchAll(/(?:src|href)="\/(assets\/[^"]+\.js)"/g)].map((m) => m[1]);
  const bytes = files.reduce((sum, f) => sum + gzipSync(readFileSync(join(OUT, f))).length, 0);
  return { kb: bytes / 1024, files: files.length };
}

async function waitForServer(url) {
  for (let i = 0; i < 50; i++) {
    try {
      if ((await fetch(url)).ok) return;
    } catch {
      /* todavía no */
    }
    await new Promise((r) => setTimeout(r, 200));
  }
  throw new Error(`El servidor de ${url} no arrancó`);
}

const OBSERVERS = () => {
  window.__perf = { lcp: 0, cls: 0, inp: 0, events: [] };
  new PerformanceObserver((l) => {
    for (const e of l.getEntries()) window.__perf.lcp = e.startTime;
  }).observe({ type: "largest-contentful-paint", buffered: true });
  new PerformanceObserver((l) => {
    for (const e of l.getEntries()) if (!e.hadRecentInput) window.__perf.cls += e.value;
  }).observe({ type: "layout-shift", buffered: true });
  new PerformanceObserver((l) => {
    for (const e of l.getEntries()) {
      window.__perf.inp = Math.max(window.__perf.inp, e.duration);
      window.__perf.events.push(`${e.name} ${Math.round(e.duration)}ms (input ${Math.round(e.processingStart - e.startTime)} · proceso ${Math.round(e.processingEnd - e.processingStart)})`);
    }
  }).observe({ type: "event", durationThreshold: 16, buffered: true });
};

async function measure(browser, url, warm) {
  const context = await browser.newContext({ viewport: { width: 412, height: 823 }, isMobile: true, hasTouch: true, deviceScaleFactor: 1.75 });
  const page = await context.newPage();
  const cdp = await context.newCDPSession(page);
  await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });
  await cdp.send("Network.enable");
  await cdp.send("Network.emulateNetworkConditions", { offline: false, latency: 150, downloadThroughput: 1.6e6 / 8, uploadThroughput: 750e3 / 8 });
  await page.addInitScript(OBSERVERS);
  if (warm) {
    await page.goto(url);
    await page.waitForTimeout(4000);
  }
  await page.goto(url);
  await page.waitForTimeout(3000);
  // Interacciones de la spec: pestaña de categoría y escribir en el buscador
  await page.locator('nav[aria-label="Categories"] button[data-tab]').nth(1).tap();
  await page.waitForTimeout(800);
  await page.locator("input[type=search]").first().fill("icons");
  await page.waitForTimeout(800);
  const result = await page.evaluate(() => window.__perf);
  await context.close();
  return result;
}

const PROXY = `http://127.0.0.1:${PROXY_PORT}`;
// https://<ref>.supabase.co/storage/v1/object/public/… ⇄ <proxy>/__storage/<ref>/…
const REMOTE_STORAGE = /https:\/\/([a-z0-9]+)\.supabase\.co\/storage\/v1\/object\/public\//g;

/** Proxy hacia la API local con gzip y las imágenes en el mismo origen, como Supabase en producción. */
function startGzipProxy(target) {
  const server = createServer(async (req, res) => {
    const storage = req.url.match(/^\/__storage\/([a-z0-9]+)\/(.*)$/);
    if (storage) {
      const image = await fetch(`https://${storage[1]}.supabase.co/storage/v1/object/public/${storage[2]}`);
      res.writeHead(image.status, { "content-type": image.headers.get("content-type") ?? "application/octet-stream", "access-control-allow-origin": "*", "cache-control": "public, max-age=31536000" });
      res.end(Buffer.from(await image.arrayBuffer()));
      return;
    }
    const chunks = [];
    for await (const chunk of req) chunks.push(chunk);
    const headers = { ...req.headers };
    delete headers.host;
    delete headers["accept-encoding"];
    const upstream = await fetch(target + req.url, {
      method: req.method,
      headers,
      body: chunks.length ? Buffer.concat(chunks) : undefined,
    });
    let body = Buffer.from(await upstream.arrayBuffer());
    if (/json/.test(upstream.headers.get("content-type") ?? "")) {
      body = Buffer.from(body.toString("utf8").replace(REMOTE_STORAGE, `${PROXY}/__storage/$1/`));
    }
    const out = Object.fromEntries(
      [...upstream.headers].filter(([k]) => !["content-length", "content-encoding", "transfer-encoding", "connection"].includes(k)),
    );
    const compress = /gzip/.test(req.headers["accept-encoding"] ?? "") && /json|text/.test(out["content-type"] ?? "") && body.length > 1024;
    if (compress) out["content-encoding"] = "gzip";
    res.writeHead(upstream.status, out);
    res.end(compress ? gzipSync(body) : body);
  });
  return new Promise((resolve) => server.listen(PROXY_PORT, "127.0.0.1", () => resolve(server)));
}

const median = (values) => [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)];

const env = localEnv();
const proxy = await startGzipProxy(env.VITE_SUPABASE_URL);
if (!process.argv.includes("--no-build")) {
  console.log("Build de producción contra el Supabase local (vía proxy)…");
  execSync(`pnpm exec vite build --outDir ${OUT} --emptyOutDir`, {
    stdio: "ignore",
    env: { ...process.env, ...env, VITE_SUPABASE_URL: PROXY },
  });
}

const server = spawn(`pnpm exec vite preview --outDir ${OUT} --port ${PORT} --strictPort`, { stdio: "ignore", shell: true });
const url = `http://localhost:${PORT}/`;
try {
  await waitForServer(url);
  const browser = await chromium.launch();
  const runs = { cold: [], warm: [] };
  for (let i = 0; i < RUNS; i++) {
    runs.cold.push(await measure(browser, url, false));
    runs.warm.push(await measure(browser, url, true));
  }
  await browser.close();

  const js = initialJs();
  const row = (label, value, limit, unit, digits = 0) =>
    console.log(`${value <= limit ? "✔" : "✘"} ${label.padEnd(22)} ${value.toFixed(digits).padStart(7)} ${unit.padEnd(3)} (≤ ${limit})`);
  console.log("");
  row(`JS inicial (${js.files} archivos)`, js.kb, BUDGET.js, "KB", 1);
  row("LCP en frío", median(runs.cold.map((r) => r.lcp)), BUDGET.lcpCold, "ms");
  row("LCP con caché", median(runs.warm.map((r) => r.lcp)), BUDGET.lcpWarm, "ms");
  row("CLS", Math.max(...runs.cold.map((r) => r.cls), ...runs.warm.map((r) => r.cls)), BUDGET.cls, "", 3);
  row("Peor interacción", median([...runs.cold, ...runs.warm].map((r) => r.inp)), BUDGET.inp, "ms");
  console.log(`\nLCP en frío por ejecución: ${runs.cold.map((r) => Math.round(r.lcp)).join(", ")} ms`);
  if (process.argv.includes("--debug")) {
    console.log("Eventos lentos (> 16 ms) de cada ejecución:");
    for (const r of [...runs.cold, ...runs.warm]) console.log("  " + r.events.join(" | "));
  }
} finally {
  proxy.close();
  server.kill();
  if (process.platform === "win32") {
    try {
      execSync(`for /f "tokens=5" %a in ('netstat -ano ^| findstr :${PORT} ^| findstr LISTENING') do taskkill /F /PID %a`, { stdio: "ignore", shell: "cmd.exe" });
    } catch {
      /* ya cerrado */
    }
  }
}
