import react from "@vitejs/plugin-react";
import fs from "fs";
import path from "path";
import { defineConfig, loadEnv, type Plugin } from "vite";

function injectCspApiOrigin(apiUrl: string | undefined): Plugin {
  return {
    name: "inject-csp-api-origin",
    closeBundle() {
      if (!apiUrl) return;
      let origin: string;
      try {
        origin = new URL(apiUrl).origin;
      } catch {
        return;
      }

      const headersPath = path.resolve(__dirname, "dist/_headers");
      if (!fs.existsSync(headersPath)) return;

      const content = fs.readFileSync(headersPath, "utf-8");
      const updated = content.replace(
        /(connect-src\s+[^;\n]+)/,
        (match) => (match.includes(origin) ? match : `${match} ${origin}`)
      );

      if (updated !== content) {
        fs.writeFileSync(headersPath, updated, "utf-8");
      }
    },
  };
}

// https://vitejs.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "VITE_");
  const apiUrl = env.VITE_JACKETT_API_URL || process.env.VITE_JACKETT_API_URL;

  return {
    plugins: [react(), injectCspApiOrigin(apiUrl)],
    base: "/", // Ensure proper base path for deployment
    publicDir: "public", // Explicit public directory
    resolve: {
      alias: {
        "@": path.resolve(__dirname, "./src"),
      },
    },
    build: {
      // Enable CSS code splitting
      cssCodeSplit: true,

      // Configure chunking strategy without circular vendor/ui dependencies
      rollupOptions: {
        output: {
          manualChunks: {
            vendor: ["react", "react-dom"],
            utils: ["clsx", "tailwind-merge", "class-variance-authority"],
          },
        },
      },

      // Enable minification
      minify: "terser",

      // Terser options for better minification
      terserOptions: {
        compress: {
          drop_console: true,
          drop_debugger: true,
          pure_funcs: ["console.info", "console.debug"],
        },
      },

      // Enable reporting of compressed sizes
      reportCompressedSize: true,

      // Reduce chunk size warnings limit
      chunkSizeWarningLimit: 1000,
    },
  };
});
