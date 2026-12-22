import react from "@vitejs/plugin-react";
import fs from "fs";
import path from "path";
import { type Plugin, defineConfig, loadEnv } from "vite";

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
      const updated = content.replace(/(connect-src\s+[^;\n]+)/, (match) =>
        match.includes(origin) ? match : `${match} ${origin}`
      );

      if (updated !== content) {
        fs.writeFileSync(headersPath, updated, "utf-8");
      }
    },
  };
}

function getManualChunk(id: string): string | undefined {
  if (!id.includes("node_modules")) {
    return undefined;
  }

  const normalized = id.replace(/\\/g, "/");

  if (
    normalized.includes("/node_modules/react/") ||
    normalized.includes("/node_modules/react-dom/") ||
    normalized.includes("/node_modules/scheduler/")
  ) {
    return "vendor";
  }

  if (
    normalized.includes("/node_modules/clsx/") ||
    normalized.includes("/node_modules/class-variance-authority/") ||
    normalized.includes("/node_modules/lucide-react/dist/esm/createLucideIcon")
  ) {
    return "utils";
  }

  if (normalized.includes("/node_modules/fuse.js/")) {
    return "search-vendor";
  }

  if (normalized.includes("/node_modules/react-virtuoso/")) {
    return "virtuoso-vendor";
  }

  if (
    normalized.includes("/node_modules/lucide-react/dist/esm/icons/keyboard.js")
  ) {
    return "icon-keyboard";
  }

  return undefined;
}

// https://vitejs.dev/config/
export default defineConfig(({ mode }) => {
  const clientEnv = loadEnv(mode, process.cwd(), "VITE_");
  const serverEnv = loadEnv(mode, process.cwd(), "");
  const apiUrl =
    clientEnv.VITE_JACKETT_API_URL || process.env.VITE_JACKETT_API_URL;
  const proxyTarget =
    (
      serverEnv.JACKETT_API_URL ||
      process.env.JACKETT_API_URL ||
      "http://localhost:9889"
    ).trim() || "http://localhost:9889";
  const appAuthToken = (
    serverEnv.APP_AUTH_TOKEN ||
    process.env.APP_AUTH_TOKEN ||
    ""
  ).trim();

  return {
    plugins: [react(), injectCspApiOrigin(apiUrl)],
    base: "/", // Ensure proper base path for deployment
    publicDir: "public", // Explicit public directory
    resolve: {
      alias: {
        "@": path.resolve(__dirname, "./src"),
      },
    },
    server: {
      proxy: {
        "/api": {
          target: proxyTarget,
          changeOrigin: true,
          rewrite: (p) => p.replace(/^\/api/, ""),
          ...(appAuthToken
            ? {
                headers: {
                  Authorization: `Bearer ${appAuthToken}`,
                },
              }
            : {}),
        },
      },
    },
    build: {
      // Generate deterministic Rollup chunk manifest for bundle-budget closure checks
      manifest: true,

      // Enable CSS code splitting
      cssCodeSplit: true,

      // Function-form manualChunks isolating React runtime, icons, and post-search libraries
      rollupOptions: {
        onwarn(warning, defaultHandler) {
          if (warning.code === "CIRCULAR_DEPENDENCY") {
            throw new Error(
              `Circular dependency detected during build: ${warning.message}`
            );
          }
          defaultHandler(warning);
        },
        output: {
          manualChunks: getManualChunk,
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
