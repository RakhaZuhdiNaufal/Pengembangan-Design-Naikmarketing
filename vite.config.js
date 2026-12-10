import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  build: {
    // Dukungan browser lama
    target: "es2017",
  },
  server: {
    port: 5174,
    host: true,
  },
});
