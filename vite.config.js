import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react-swc'
import tailwindcss from '@tailwindcss/vite'
import { fileURLToPath } from 'node:url'

const src = (dir) => fileURLToPath(new URL(`./src/${dir}`, import.meta.url))

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      '@components': src('components'),
      '@sections': src('sections'),
      '@styles': src('styles'),
      '@assets': src('assets'),
      '@lib': src('lib'),
      '@pages': src('pages'),
      '@store': src('store'),
    },
  },
  build: {
    rolldownOptions: {
      output: {
        // Vendors en chunks separados: cambian poco y el navegador los cachea entre despliegues
        codeSplitting: {
          groups: [
            { name: 'react', test: /node_modules[\\/](react|react-dom|scheduler)[\\/]/ },
            { name: 'router', test: /node_modules[\\/]react-router[\\/]/ },
            { name: 'supabase', test: /node_modules[\\/]@supabase[\\/]/ },
          ],
        },
      },
    },
  },
})
