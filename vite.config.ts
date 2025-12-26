import { defineConfig } from "vite";
import react from "@vitejs/plugin-react-swc";
import path from "path";
import { componentTagger } from "lovable-tagger";
import { VitePWA } from "vite-plugin-pwa";

// https://vitejs.dev/config/
export default defineConfig(({ mode }) => ({
  server: {
    host: "::",
    port: 8080,
  },
  plugins: [
    react(),
    VitePWA({
      registerType: "autoUpdate",
      // Enable SW in dev so the install prompt can be tested in preview
      devOptions: {
        enabled: true,
      },
      includeAssets: ["logo.jpg", "icon.svg"],
      manifest: {
        name: "Raitu Bazar",
        short_name: "Raitu Bazar",
        description:
          "Fresh from Raitu to Your Home - Vegetables, Fruits, Flowers, Groceries & Milk Products",
        start_url: "/",
        display: "standalone",
        background_color: "#c5d8c5",
        theme_color: "#2d8c5a",
        orientation: "portrait",
        icons: [
          {
            src: "/logo.jpg",
            sizes: "192x192",
            type: "image/jpeg",
            purpose: "any maskable",
          },
          {
            src: "/logo.jpg",
            sizes: "512x512",
            type: "image/jpeg",
            purpose: "any maskable",
          },
        ],
        categories: ["food", "shopping"],
        lang: "en",
        dir: "ltr",
      },
      workbox: {
        globPatterns: ["**/*.{js,css,html,ico,png,svg,jpg,jpeg,webp,json}"],
      },
    }),
    mode === "development" && componentTagger(),
  ].filter(Boolean),
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
}));

