import { execSync } from 'node:child_process';
import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

/** Data e commit da versão, para os recados de bug. */
function versao(): string {
  try {
    return execSync('git log -1 --format=%cs-%h', { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim();
  } catch {
    return 'sem-versao';
  }
}

export default defineConfig({
  define: { __VERSAO__: JSON.stringify(versao()) },
  // Caminhos relativos: funciona no GitHub Pages, no itch.io e dentro do Electron.
  base: './',
  build: { outDir: 'dist', chunkSizeWarningLimit: 2000 },
  plugins: [
    VitePWA({
      registerType: 'autoUpdate',
      // Quem registra é `src/jogo/atualizar.ts`, que também recarrega na hora certa.
      injectRegister: false,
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
      workbox: { skipWaiting: true, clientsClaim: true, globPatterns: ['**/*.{js,css,html,png,svg,webp,woff2,mp3}'], maximumFileSizeToCacheInBytes: 5_000_000 },
    }),
  ],
});
