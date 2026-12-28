import react from "@vitejs/plugin-react";
import path from "path";
import { configDefaults, defineConfig } from "vitest/config";

const DOM_DEPENDENT_TS_TESTS = [
  "src/lib/dismissibleLayerStack.test.ts",
  "src/lib/savedTorrentsCount.test.ts",
  "src/lib/searchActionHelpers.test.ts",
  "src/lib/shellFallbackActions.test.ts",
  "src/lib/toast.test.ts",
  "src/components/details/useTorrentFileSelection.test.ts",
  "src/components/downloads/useDownloadsQueueActions.test.ts",
  "src/components/downloads/useDownloadsQueueFilters.test.ts",
  "src/components/downloads/useQueueOrganizeForm.test.ts",
  "src/components/jackettLazyChunks.test.ts",
  "src/components/lazy/useResultsPanelProps.test.ts",
];

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
  test: {
    globals: false,
    projects: [
      {
        extends: true,
        test: {
          name: "unit-node",
          environment: "node",
          setupFiles: [],
          include: [
            "src/lib/**/*.test.ts",
            "src/components/**/*.test.ts",
            "src/styles/**/*.test.ts",
            "src/test/**/*.test.ts",
            "scripts/**/*.test.mjs",
          ],
          exclude: [...configDefaults.exclude, ...DOM_DEPENDENT_TS_TESTS],
        },
      },
      {
        extends: true,
        test: {
          name: "dom-jsdom",
          environment: "jsdom",
          isolate: false,
          setupFiles: ["./src/test/setup.ts"],
          include: [
            "src/**/*.test.tsx",
            "src/hooks/**/*.test.ts",
            ...DOM_DEPENDENT_TS_TESTS,
          ],
          exclude: [...configDefaults.exclude],
        },
      },
    ],
    coverage: {
      provider: "v8",
      reporter: ["text", "lcov", "json-summary"],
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
      },
    },
  },
});
