import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

// GitHub Pages serves the app at /<repo name>/.
const repo = process.env.GITHUB_REPOSITORY?.split('/')[1] ?? 'travel-planner'

export default defineConfig({
  base: `/${repo}/`,
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'prompt',
      // The map library ships its worker as .mjs.
      workbox: { globPatterns: ['**/*.{js,mjs,css,html}'] },
      includeAssets: ['icon.svg', 'apple-touch-icon.png'],
      manifest: {
        name: 'Trips',
        short_name: 'Trips',
        display: 'standalone',
        background_color: '#eceeef',
        theme_color: '#eceeef',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
    }),
  ],
  build: { chunkSizeWarningLimit: 900 },
})
