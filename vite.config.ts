import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  // Relativne putanje: radi na GitHub Pages bez obzira na ime repozitorijuma.
  base: './',
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['icons/*.png'],
      manifest: {
        name: 'Moj planer',
        short_name: 'Planer',
        description: 'Dnevni raspored, rutine, ciljevi i obaveze.',
        lang: 'sr-Latn',
        start_url: './',
        scope: './',
        display: 'standalone',
        background_color: '#461312',
        theme_color: '#461312',
        icons: [
          { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: { globPatterns: ['**/*.{js,css,html,woff2,png}'] },
    }),
  ],
})
