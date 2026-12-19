import react from "@vitejs/plugin-react";
import path from "path";
import { defineConfig } from "vitest/config";

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
  test: {
    environment: "jsdom",
    setupFiles: ["./src/test/setup.ts"],
    globals: false,
    coverage: {
      provider: "v8",
      reporter: ["text", "lcov"],
      include: ["src/**/*.{ts,tsx}", "functions/**/*.ts"],
      exclude: [
        "src/main.tsx",
        "src/App.tsx",
        "src/components/ThemeProvider.tsx",
        "src/lib/searchUtils.ts",
        "src/test/**",
        "src/test-data.ts",
        "src/vite-env.d.ts",
        "src/types/**",
        "**/types.ts",
        "**/*.test.{ts,tsx}",
      ],
      thresholds: {
        lines: 80,
        statements: 78,
        functions: 75,
        branches: 70,
        "src/**/*.{ts,tsx}": {
          perFile: true,
          lines: 45,
          statements: 45,
        },
        "functions/**/*.ts": {
          perFile: true,
          lines: 80,
          statements: 80,
          functions: 80,
          branches: 70,
        },
      },
    },
  },
});
