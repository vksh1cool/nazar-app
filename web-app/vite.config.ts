import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
import path from 'path';

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.svg'],
      manifest: {
        name: 'Nazar - The City\'s Third Eye',
        short_name: 'Nazar',
        description: 'Civic reporting and emergency safety app for India',
        theme_color: '#ffffff',
        background_color: '#f4f4f5',
        display: 'standalone',
        icons: [
          {
            src: 'favicon.svg',
            sizes: 'any',
            type: 'image/svg+xml',
            purpose: 'any'
          }
        ]
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,ico,png,svg,jpg,jpeg,webp}'],
        // MapLibre (~1 MB) is not precached on install (UI-DIET P1 item 9): riders who never
        // open the map, and Save-Data users, skip it. It is cached the first time the map loads.
        globIgnores: ['**/maplibre-gl-*.js'],
        runtimeCaching: [
          {
            urlPattern: /\/assets\/maplibre-gl-.*\.js$/,
            handler: 'CacheFirst',
            options: { cacheName: 'maplibre', expiration: { maxEntries: 2 } }
          },
          // OpenFreeMap (MAP-SPEC 9): only tiles the user actually viewed are
          // cached. No prefetch or bulk download (their terms forbid it).
          {
            // Style JSON + TileJSON
            urlPattern: /^https:\/\/tiles\.openfreemap\.org\/(styles|planet|backup_planet)(\/[^/]*)?$/i,
            handler: 'NetworkFirst',
            options: {
              cacheName: 'ofm-style',
              networkTimeoutSeconds: 3,
              expiration: { maxEntries: 10, maxAgeSeconds: 60 * 60 * 24 * 7 }
            }
          },
          {
            // Versioned vector tiles, fonts and sprites (10-year cache-control upstream)
            urlPattern: /^https:\/\/tiles\.openfreemap\.org\/((?:backup_)?planet\/.+\.pbf|fonts\/.+|sprites\/.+)$/i,
            handler: 'CacheFirst',
            options: {
              cacheName: 'ofm-tiles',
              expiration: { maxEntries: 600, maxAgeSeconds: 60 * 60 * 24 * 7 },
              cacheableResponse: { statuses: [0, 200] }
            }
          }
        ]
      }
    })
  ],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
      '@components': path.resolve(__dirname, './src/components'),
      '@services': path.resolve(__dirname, './src/services'),
      '@hooks': path.resolve(__dirname, './src/hooks'),
      '@store': path.resolve(__dirname, './src/store'),
      '@types': path.resolve(__dirname, './src/types'),
      '@utils': path.resolve(__dirname, './src/utils')
    }
  },
  server: {
    port: 3000,
    host: true,
    open: true
  },
  build: {
    outDir: 'dist',
    sourcemap: 'hidden', // maps are built but not referenced from the served files (P1 item 12)
    rollupOptions: {
      output: {
        manualChunks: {
          'react-vendor': ['react', 'react-dom'],
          'state-vendor': ['zustand']
        }
      }
    }
  },
  optimizeDeps: {
    include: ['react', 'react-dom', 'zustand']
  }
});
