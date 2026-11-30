import react from "@vitejs/plugin-react-swc";
import { defineConfig } from "vite";
import framer from "vite-plugin-framer";
import mkcert from "vite-plugin-mkcert";

const NOTRA_PROXY_PATTERN = /^\/api\/notra/;

export default defineConfig({
  plugins: [react(), mkcert(), framer()],
  build: {
    target: "ES2023",
  },
  server: {
    proxy: {
      "/api/notra": {
        target: "https://api.usenotra.com",
        changeOrigin: true,
        rewrite: (path) => path.replace(NOTRA_PROXY_PATTERN, ""),
      },
    },
  },
});
