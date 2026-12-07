import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { fileURLToPath, URL } from 'node:url'
import { defineConfig } from 'vitest/config'
import { VitePWA } from 'vite-plugin-pwa'

import pkg from './package.json' with { type: 'json' }

// https://vite.dev/config/
export default defineConfig({
  define: { __APP_VERSION__: JSON.stringify(pkg.version) },
  resolve: {
    alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
  },
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      // O usuário decide quando atualizar (prompt em vez de recarregar sozinho).
      registerType: 'prompt',
      includeAssets: ['favicon.svg', 'apple-touch-icon.png'],
      manifest: {
        name: 'LUME — Sua vida, em harmonia',
        short_name: 'LUME',
        description: 'Personal Life Assistant: finanças, planos e rotina. Tudo conectado.',
        lang: 'pt-BR',
        start_url: '/',
        scope: '/',
        display: 'standalone',
        orientation: 'portrait',
        background_color: '#09090D',
        theme_color: '#09090D',
        icons: [
          { src: 'pwa-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'pwa-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'pwa-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
        // atalhos ao segurar o ícone do app (Android e computador)
        shortcuts: [
          { name: 'Nova despesa', short_name: 'Despesa', url: '/?novo=despesa', icons: [{ src: 'pwa-192.png', sizes: '192x192', type: 'image/png' }] },
          { name: 'Nova entrada', short_name: 'Entrada', url: '/?novo=entrada', icons: [{ src: 'pwa-192.png', sizes: '192x192', type: 'image/png' }] },
          { name: 'Planner', url: '/planner', icons: [{ src: 'pwa-192.png', sizes: '192x192', type: 'image/png' }] },
          { name: 'Agenda', url: '/agenda', icons: [{ src: 'pwa-192.png', sizes: '192x192', type: 'image/png' }] },
          { name: 'Modo foco', short_name: 'Foco', url: '/planner/foco', icons: [{ src: 'pwa-192.png', sizes: '192x192', type: 'image/png' }] },
        ],
      },
      workbox: {
        // Shell do app em cache: abre offline. Dados offline entram na Etapa 2.
        globPatterns: ['**/*.{js,css,html,svg,png,woff2}'],
        // Só os subconjuntos latinos das fontes vão para o cache offline.
        globIgnores: ['**/*-{cyrillic,cyrillic-ext,greek,greek-ext,vietnamese}-*'],
        navigateFallback: '/index.html',
        // avisos no celular: eventos "push" e "notificationclick"
        importScripts: ['push-sw.js'],
      },
    }),
  ],
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
    // os testes de ponta a ponta rodam no Playwright (npm run e2e)
    exclude: ['**/node_modules/**', '**/dist/**', 'e2e/**'],
  },
})
