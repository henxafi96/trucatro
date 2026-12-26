import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  // Caminhos relativos: funciona no GitHub Pages, no itch.io e dentro do Electron.
  base: './',
  build: { outDir: 'dist', chunkSizeWarningLimit: 2000 },
  plugins: [
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['icones/apple-touch-icon.png'],
      manifest: {
        name: 'Pago Assombrado',
        short_name: 'Assombrado',
        description: 'Roguelike de truco gaudério',
        lang: 'pt-BR',
        start_url: './',
        scope: './',
        display: 'standalone',
        orientation: 'any',
        background_color: '#17202a',
        theme_color: '#17202a',
        icons: [
          { src: 'icones/icone-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icones/icone-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icones/icone-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: { globPatterns: ['**/*.{js,css,html,png,svg,webp,woff2,mp3}'], maximumFileSizeToCacheInBytes: 5_000_000 },
    }),
  ],
});
