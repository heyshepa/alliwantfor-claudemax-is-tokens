import { fileURLToPath, URL } from 'node:url'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss()],
  // Le serveur Docker et un Vite lancé sur l'hôte ne doivent pas effacer le même cache.
  cacheDir: process.env.VITE_CACHE_DIR || 'node_modules/.vite',
  resolve: {
    // Doit rester synchronisé avec `paths` dans tsconfig.json et tsconfig.app.json.
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  server: {
    // Écoute sur toutes les interfaces pour être joignable depuis l'extérieur du conteneur Docker.
    host: true,
    port: 5173,
    strictPort: true,
    // Les appels /api partent vers l'API Node (npm run dev:api, port 3001).
    proxy: { '/api': 'http://localhost:3001' },
  },
})
