import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { VitePWA } from "vite-plugin-pwa";

export default defineConfig(({ mode }) => {
const stable = mode === "stable";
const base = stable ? "/HomeFitness/main/" : "/HomeFitness/";
return {
  base,
  plugins: [
    react(),
    VitePWA({
      registerType: "autoUpdate",
      manifest: {
        name: "HomeFitness — Тренировка дня",
        short_name: "HomeFitness",
        lang: "ru",
        theme_color: "#163f36",
        background_color: "#f6f7f2",
        display: "standalone",
        start_url: base,
        scope: base,
        icons: [{ src: "icon.svg", sizes: "any", type: "image/svg+xml" }],
      },
      workbox: {
        navigateFallbackDenylist: stable ? [] : [/^\/HomeFitness\/main(?:\/|$)/],
        importScripts: ["reminders.js"],
        globPatterns: ["**/*.{html,js,css,svg,webp,woff2}"],
      },
    }),
  ],
};
});
