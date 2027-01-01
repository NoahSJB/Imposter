import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'
import { defineConfig } from 'vitest/config'

/**
 * GitHub Pages liefert Projektseiten unter https://<user>.github.io/<repo>/ aus.
 * Der Pfad muss exakt dem Repository-Namen entsprechen (Groß-/Kleinschreibung zählt).
 * Für einen anderen Ablageort lässt er sich per Umgebungsvariable überschreiben:
 *   BASE_PATH=/ npm run build
 */
const REPO_BASE = '/Imposter/'

export default defineConfig(() => {
  // Gilt für Entwicklung, Vorschau und Build gleichermaßen – so fallen Pfadfehler sofort auf.
  const base = process.env.BASE_PATH ?? REPO_BASE

  return {
    base,
    plugins: [
      react(),
      tailwindcss(),
      VitePWA({
        // Updates werden in src/pwa.ts nur eingespielt, wenn gerade keine Runde läuft.
        registerType: 'prompt',
        injectRegister: false,
        includeAssets: ['favicon.svg', 'apple-touch-icon.png'],
        manifest: {
          id: base,
          name: 'Impostor – Das Partyspiel',
          short_name: 'Impostor',
          description:
            'Ein Handy, ein geheimer Begriff und mindestens einer, der blufft. Das Partyspiel für 3 bis 20 Personen.',
          lang: 'de',
          dir: 'ltr',
          start_url: base,
          scope: base,
          display: 'standalone',
          orientation: 'portrait',
          background_color: '#1b35c4',
          theme_color: '#2b59ff',
          categories: ['games', 'entertainment'],
          icons: [
            { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' },
            { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' },
            {
              src: 'icons/icon-maskable-512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'maskable',
            },
          ],
        },
        workbox: {
          // Alles, was die App braucht, landet im Precache – danach läuft sie komplett offline.
          // Icons und Manifest ergänzt das Plugin selbst (includeAssets / manifest.icons).
          globPatterns: ['**/*.{js,css,html,woff2}'],
          cleanupOutdatedCaches: true,
        },
      }),
    ],
    build: {
      // Ein einziges Paket ist gewollt: Es enthält alle Begriffe und wird für den Offline-Betrieb
      // ohnehin komplett vorab gespeichert. Gepackt sind es rund 180 kB.
      chunkSizeWarningLimit: 800,
    },
    test: {
      include: ['src/**/*.test.ts'],
      environment: 'node',
    },
  }
})
