// Genera .env.development.local apuntando al Supabase local (Docker).
// Vite solo carga ese fichero con `pnpm dev`; `pnpm dev:remote` y `pnpm build`
// siguen usando .env (producción).
import { execFileSync } from "node:child_process";
import { writeFileSync } from "node:fs";

const out = execFileSync("pnpm", ["exec", "supabase", "status", "-o", "env"], {
  encoding: "utf8",
  shell: process.platform === "win32",
});

const vars = Object.fromEntries(
  out
    .split(/\r?\n/)
    .map((line) => line.match(/^([A-Z_]+)="?(.*?)"?$/))
    .filter(Boolean)
    .map(([, k, v]) => [k, v]),
);

const url = vars.API_URL;
const key = vars.PUBLISHABLE_KEY || vars.ANON_KEY;
if (!url || !key) {
  console.error("No se pudo leer API_URL / ANON_KEY de `supabase status`.");
  process.exit(1);
}

writeFileSync(
  ".env.development.local",
  `# Generado por scripts/local-env.mjs — Supabase local\nVITE_SUPABASE_URL=${url}\nVITE_SUPABASE_ANON_KEY=${key}\n`,
);
console.log(`✔ .env.development.local → ${url}`);
