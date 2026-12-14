import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig(({ mode }) => {
  // Backend address: BACKEND_URL from the shell or client/.env, else port 8001
  // (port 8000 is used by another project on this machine).
  const env = loadEnv(mode, process.cwd(), "");
  const backend = env.BACKEND_URL || "http://127.0.0.1:8001";

  return {
    plugins: [react()],
    server: {
      host: true, // reachable from phones on the same Wi-Fi for QR testing
      proxy: { "/api": backend, "/media": backend },
    },
  };
});
