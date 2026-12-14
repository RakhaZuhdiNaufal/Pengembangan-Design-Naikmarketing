import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import { fileURLToPath, URL } from "node:url";

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "");
  return {
    plugins: [react()],
    resolve: {
      alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) },
    },
    server: {
      port: 5175,
      strictPort: true,
      // Request /api diteruskan ke backend lokal, jadi tidak perlu menambah origin admin di CORS backend
      proxy: { "/api": { target: env.VITE_API_PROXY_TARGET || "http://localhost:3000", changeOrigin: true } },
    },
    preview: { port: 5175 },
    build: {
      rollupOptions: {
        output: {
          manualChunks: {
            react: ["react", "react-dom", "react-router-dom"],
            data: ["@tanstack/react-query", "@tanstack/react-table", "axios", "zustand"],
            form: ["react-hook-form", "@hookform/resolvers", "zod"],
          },
        },
      },
    },
  };
});
