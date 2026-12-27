import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import svgr from "vite-plugin-svgr";
import { VitePWA } from "vite-plugin-pwa";

// https://vite.dev/config/
export default defineConfig({
  // Development server only; none of this affects the production build.
  server: {
    allowedHosts: ["whatsbanking.ngrok.dev"],
    // Forward the API and the consultation WebSocket to the local backend, so one tunnel serves everything.
    proxy: {
      "/api": {
        target: "http://localhost:8080",
        ws: true,
        // The backend only accepts known origins, and the tunnel's address isn't one of them.
        headers: { origin: "http://localhost:5173" },
      },
    },
  },
  plugins: [
    react(),
    svgr({
      svgrOptions: {
        icon: true,
        // This will transform your SVG to a React component
        exportType: "named",
        namedExport: "ReactComponent",
      },
    }),
    VitePWA({
      registerType: "autoUpdate",
      injectRegister: "auto",
      includeAssets: ["favicon.png", "apple-touch-icon.png"],
      manifest: {
        id: "/",
        name: "Pocket Health",
        short_name: "Pocket Health",
        description: "Book appointments, manage records and reach emergency help from your pocket.",
        start_url: "/",
        scope: "/",
        display: "standalone",
        orientation: "portrait",
        background_color: "#ffffff",
        theme_color: "#465FFF",
        categories: ["health", "medical", "lifestyle"],
        icons: [
          { src: "pwa-192x192.png", sizes: "192x192", type: "image/png", purpose: "any" },
          { src: "pwa-512x512.png", sizes: "512x512", type: "image/png", purpose: "any" },
          { src: "maskable-icon-512x512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
        ],
      },
      workbox: {
        // Precache only the app shell; images are cached on demand below
        globPatterns: ["**/*.{js,css,html,ico,png,svg,woff2}"],
        globIgnores: ["images/**"],
        maximumFileSizeToCacheInBytes: 6 * 1024 * 1024,
        // Client-side routes (e.g. /dashboard) load index.html when offline
        navigateFallback: "/index.html",
        // Never serve index.html for API calls, app downloads or Android asset links
        navigateFallbackDenylist: [/^\/api\//, /^\/downloads\//, /^\/\.well-known\//],
        cleanupOutdatedCaches: true,
        runtimeCaching: [
          {
            urlPattern: /\/images\//,
            handler: "CacheFirst",
            options: {
              cacheName: "images",
              expiration: { maxEntries: 200, maxAgeSeconds: 30 * 24 * 60 * 60 },
            },
          },
        ],
      },
    }),
  ],
});
