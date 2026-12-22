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
  test: {
    env: { VITE_API_MOCK: "true", VITE_API_URL: "http://localhost/api/v1", VITE_SNAP_DEMO_URL: "" },
  },
});
