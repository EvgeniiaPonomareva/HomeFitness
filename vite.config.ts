import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import { VitePWA } from "vite-plugin-pwa";

const branch = loadEnv("production", ".", "HF_").HF_PREVIEW_BRANCH;
if (branch && !/^codex\/[A-Za-z0-9_-][A-Za-z0-9_.-]*$/.test(branch)) {
  throw new Error("Invalid preview branch");
}
const base = branch ? `/HomeFitness/${branch}/` : "/HomeFitness/";

export default defineConfig({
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
        navigateFallbackDenylist: branch ? [] : [/^\/HomeFitness\/codex\//],
        importScripts: ["reminders.js"],
        globPatterns: ["**/*.{html,js,css,svg,webp,woff2}"],
      },
    }),
  ],
});
