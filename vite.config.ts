import path from "node:path";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
      "@shared": path.resolve(__dirname, "./shared"),
    },
  },
  server: {
    port: 5173,
    proxy: {
      "/api": {
        target: "http://localhost:3001",
        changeOrigin: true,
      },
    },
  },
  build: {
    outDir: "dist",
    sourcemap: false,
    rollupOptions: {
      output: {
        manualChunks(id) {
          const normalized = id.replace(/\\/g, "/");
          if (!normalized.includes("/node_modules/")) {
            return undefined;
          }
          if (
            normalized.includes("/node_modules/react/") ||
            normalized.includes("/node_modules/react-dom/") ||
            normalized.includes("/node_modules/react-router") ||
            normalized.includes("/node_modules/scheduler/")
          ) {
            return "react-vendor";
          }
          if (
            normalized.includes("/node_modules/motion") ||
            normalized.includes("/node_modules/framer-motion") ||
            normalized.includes("/node_modules/gsap") ||
            normalized.includes("/node_modules/@gsap/") ||
            normalized.includes("/node_modules/lenis")
          ) {
            return "motion-gsap-lenis";
          }
          if (normalized.includes("/node_modules/@supabase/")) {
            return "supabase-vendor";
          }
          if (normalized.includes("/node_modules/lucide-react/")) {
            return "lucide-vendor";
          }
          return undefined;
        },
      },
    },
  },
});
