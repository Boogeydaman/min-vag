/// <reference types="vitest" />
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig(({ mode }) => ({
  // Visas under Inställningar så att du kan se att telefonen har senaste versionen.
  define: { __APP_VERSION__: JSON.stringify(new Date().toLocaleString('sv-SE', { timeZone: 'Europe/Stockholm' }).slice(0, 16)) },
  base: './',
  server: { port: 5180 },
  plugins: [
    react(),
    VitePWA({
      disable: mode === 'android',
      registerType: 'autoUpdate',
      includeAssets: ['icon.svg', 'apple-touch-icon.png'],
      manifest: {
        name: 'Min väg',
        short_name: 'Min väg',
        description: 'Lugn, riktning och ett bättre liv. All data stannar på din enhet.',
        lang: 'sv',
        start_url: './',
        scope: './',
        display: 'standalone',
        orientation: 'portrait',
        background_color: '#f4efe6',
        theme_color: '#f4efe6',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' }
        ],
        shortcuts: [
          { name: 'Reset', url: './#/reset', icons: [{ src: 'icon-192.png', sizes: '192x192' }] },
          { name: 'Jag oroar mig', url: './#/verktyg/oro', icons: [{ src: 'icon-192.png', sizes: '192x192' }] }
        ]
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,woff,woff2,json}'],
        navigateFallback: 'index.html'
      }
    })
  ],
  test: { include: ['src/**/*.test.ts'] },
}));
