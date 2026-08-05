import { defineConfig } from "electron-vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

export default defineConfig({
  main: { build: { outDir: "out/main", rollupOptions: { input: "src/main/index.ts" } } },
  preload: { build: { outDir: "out/preload", rollupOptions: { input: "src/main/preload.ts" } } },
  renderer: {
    root: "src/renderer",
    build: { outDir: "out/renderer" },
    plugins: [react(), tailwindcss()],
  },
});
