import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react-swc'
import tailwindcss from '@tailwindcss/vite'
import { fileURLToPath } from 'node:url'

// Fuentes de la primera vista (título y texto): se precargan para no esperar a que el CSS las descubra
const FIRST_VIEW_FONTS = /(inder-latin-400-normal|inter-latin-wght-normal)-[\w-]+\.woff2$/

/**
 * Carga temprana (spec performance-budget):
 *  - src/prefetch.ts es una entrada aparte que va la primera en <head> y con `async`: así pide
 *    el catálogo mientras se descarga el resto del JS, sin esperar al CSS como los scripts
 *    diferidos. (Si fuera un <script> más en index.html, Vite lo fusionaría con main.tsx.)
 *  - <link rel="preload"> de las fuentes de la primera vista, con su nombre final con hash.
 */
function earlyLoad() {
  let base = '/'
  return {
    name: 'utools-early-load',
    configResolved(config) {
      base = config.base
    },
    transformIndexHtml: {
      order: 'post',
      handler(_html, ctx) {
        if (!ctx.bundle) {
          return [{ tag: 'script', attrs: { type: 'module', async: true, src: '/src/prefetch.ts' }, injectTo: 'head-prepend' }]
        }
        const files = Object.values(ctx.bundle)
        const prefetch = files.find((f) => f.type === 'chunk' && f.isEntry && f.name === 'prefetch')
        const fonts = files.filter((f) => f.type === 'asset' && FIRST_VIEW_FONTS.test(f.fileName))
        return [
          ...(prefetch ? [{ tag: 'script', attrs: { type: 'module', async: true, crossorigin: true, src: base + prefetch.fileName }, injectTo: 'head-prepend' }] : []),
          ...fonts.map((f) => ({
            tag: 'link',
            attrs: { rel: 'preload', as: 'font', type: 'font/woff2', crossorigin: true, href: base + f.fileName },
            injectTo: 'head',
          })),
        ]
      },
    },
  }
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss(), earlyLoad()],
  resolve: {
    alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
  },
  build: {
    rolldownOptions: {
      input: {
        index: fileURLToPath(new URL('./index.html', import.meta.url)),
        prefetch: fileURLToPath(new URL('./src/prefetch.ts', import.meta.url)),
      },
      output: {
        // Vendors en chunks separados: cambian poco y el navegador los cachea entre despliegues
        codeSplitting: {
          groups: [
            { name: 'react', test: /node_modules[\\/](react|react-dom|scheduler)[\\/]/ },
            { name: 'router', test: /node_modules[\\/]react-router[\\/]/ },
            { name: 'supabase', test: /node_modules[\\/]@supabase[\\/]/ },
            { name: 'query', test: /node_modules[\\/]@tanstack[\\/]/ },
          ],
        },
      },
    },
  },
})
