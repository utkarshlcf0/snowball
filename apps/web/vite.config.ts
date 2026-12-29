import { fileURLToPath } from "node:url";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig, loadEnv } from "vite";

export default defineConfig(({ command, mode }) => {
  // Only the public OAuth audience belongs in the browser bundle.
  const clientId = command === "serve"
    ? loadEnv(mode, "../api", "GOOGLE_WEB_CLIENT_ID").GOOGLE_WEB_CLIENT_ID
    : process.env.GOOGLE_WEB_CLIENT_ID;

  return {
    plugins: [react(), tailwindcss()],
    resolve: { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) } },
    define: { "import.meta.env.VITE_GOOGLE_CLIENT_ID": JSON.stringify(clientId ?? "") },
    server: {
      port: 5173,
      strictPort: true,
      headers: { "Referrer-Policy": "no-referrer-when-downgrade" },
      proxy: { "/api/v1": { target: "http://127.0.0.1:3000", changeOrigin: false } },
    },
  };
});
