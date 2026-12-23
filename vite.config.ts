import path from "node:path";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { midenVitePlugin } from "@miden-sdk/vite-plugin";

export default defineConfig({
  plugins: [react(), midenVitePlugin({ crossOriginIsolation: true })],
  build: {
    // The Miden SDK ships a large WASM binary that cannot be split by Rollup.
    chunkSizeWarningLimit: 25_000,
    rollupOptions: {
      input: {
        counter: path.resolve(__dirname, "index.html"),
        miniApp: path.resolve(__dirname, "mini-app.html"),
      },
    },
  },
  resolve: {
    dedupe: ["react", "react-dom", "react/jsx-runtime"],
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
});
