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

const LANDING_LUCIDE_ICON_FILES = new Set([
  "arrow-right.js",
  "bookmark-check.js",
  "bookmark.js",
  "check.js",
  "chevron-down.js",
  "circle-alert.js",
  "compass.js",
  "database-backup.js",
  "eye-off.js",
  "film.js",
  "globe.js",
  "house.js",
  "loader-circle.js",
  "moon.js",
  "refresh-cw.js",
  "search.js",
  "star.js",
  "sun.js",
  "tag.js",
  "tv.js",
  "x.js",
]);

const SHARED_LANDING_MODULES = [
  "/src/lib/utils.ts",
  "/src/lib/apiClient.ts",
  "/src/lib/fetchWithTimeout.ts",
  "/src/lib/focusableElements.ts",
  "/src/lib/structuredSearch.ts",
  "/src/lib/qualityPresets.ts",
  "/src/lib/toast.ts",
  "/src/lib/indexerSelectionSanitizer.ts",
  "/src/hooks/usePersistentState.ts",
  "/src/hooks/useDismissibleLayer.ts",
  "/src/hooks/useFocusRestoration.ts",
  "/src/lib/popoverPlacement.ts",
  "/src/components/ui/button.tsx",
  "/src/components/ui/button-variants.ts",
  "/src/components/ui/error-banner.tsx",
  "/src/components/ui/input.tsx",
  "/src/components/ui/lazy-popover-dialog.tsx",
  "/src/components/ui/loading-fallback.tsx",
  "/src/components/ui/popover-dialog.tsx",
  "/src/components/ui/scrollable-region.tsx",
];

const SHARED_DEFERRED_MODULES = [
  "/src/lib/formatWatchlistAge.ts",
  "/src/lib/torznabCategories.ts",
  "/src/components/ui/inline-field-error.tsx",
  "/src/components/ui/live-status-region.tsx",
];

const SEARCH_CORE_MODULES = [
  "/src/lib/audioBookParser.ts",
  "/src/lib/releaseParser.ts",
  "/src/lib/searchDisplay.ts",
  "/src/lib/sizeUtils.ts",
  "/src/lib/qualityProfiles.ts",
  "/src/lib/emptyFilterScoring.ts",
  "/src/lib/facetMatching.ts",
  "/src/lib/proxiedTorrentUrl.ts",
  "/src/lib/downloadStatus.ts",
  "/src/hooks/useReleaseRules.ts",
];

const RESULTS_SHARED_MODULES = [
  "/src/lib/qualityTierGrouping.ts",
  "/src/components/results/rowInteractionContext.ts",
  "/src/components/results/DownloadLinkIcon.tsx",
  "/src/components/results/HighlightedTitle.tsx",
  "/src/components/results/BestMatchScorePill.tsx",
];

const MODAL_CORE_MODULES = [
  "/src/components/ui/modal-dialog.tsx",
  "/src/hooks/useFocusTrap.ts",
];

const POPOVER_CORE_MODULES = [
  "/src/components/ui/status-disclosure-popover.tsx",
  "/src/lib/menuNavigation.ts",
  "/src/lib/modalStack.ts",
];

const DOWNLOAD_ROUTING_MODULES = [
  "/src/lib/downloadRouting.ts",
  "/src/lib/downloadRoutingSanitize.ts",
  "/src/lib/diskCapacity.ts",
  "/src/lib/storageSanitizers.ts",
  "/src/hooks/useSavedTorrents.ts",
  "/src/components/downloads/DiskCapacityBanner.tsx",
  "/src/components/downloads/TorrentLimitFieldGroup.tsx",
  "/src/components/downloads/TagChipsInput.tsx",
  "/src/components/ui/export-menu-button.tsx",
];

const DOWNLOAD_QUEUE_CORE_MODULES = [
  "/src/lib/downloadQueueUtils.ts",
  "/src/lib/torrentLimits.ts",
  "/src/components/downloads/InlineRemoveConfirm.tsx",
];

const DOWNLOAD_QUEUE_PANEL_MODULES = [
  "/src/lib/downloadQueueApi.ts",
  "/src/components/downloads/DownloadQueueAddPanel.tsx",
  "/src/components/downloads/DownloadQueueBulkBar.tsx",
  "/src/components/downloads/QueueOrganizePopover.tsx",
  "/src/components/downloads/QueueTorrentDiagnosticsPanel.tsx",
  "/src/components/downloads/QueueTorrentFilesPanel.tsx",
];

const RESULTS_POPOVER_MODULES = [
  "/src/components/EmptyFilterState.tsx",
  "/src/components/results/CustomRangePopoverForm.tsx",
  "/src/components/results/SaveSearchForm.tsx",
  "/src/lib/structuredExport.ts",
];

const PRE_SEARCH_HELPER_MODULES = [
  "/src/lib/indexerApi.ts",
  "/src/lib/indexerCapabilities.ts",
  "/src/lib/smartQueryParser.ts",
  "/src/hooks/useIndexerProfiles.ts",
];

const SEARCH_STREAM_MODULES = [
  "/src/lib/sseSearchHelpers.ts",
  "/src/lib/watchlistBatchRunner.ts",
  "/src/lib/watchlistPollingPrefs.ts",
  "/src/lib/torrentInspectApi.ts",
  "/src/hooks/useHiddenReleases.ts",
  "/src/hooks/useWatchlistBatchRunner.ts",
];

const UI_DEFERRED_MODULES = [
  "/src/hooks/useSafeTimers.ts",
  "/src/lib/formatSize.ts",
  "/src/lib/liveStatusBadge.ts",
  "/src/components/ui/form-field.tsx",
  "/src/components/ui/toggle-button.tsx",
  "/src/components/ui/selection-checkbox.tsx",
  "/src/components/ui/select.tsx",
  "/src/components/ui/status-indicator.tsx",
  "/src/components/ui/tabs.tsx",
  "/src/components/ui/lazy-disclosure-panel.tsx",
];

function getManualChunk(id: string): string | undefined {
  const normalized = id.replace(/\\/g, "/");

  if (
    normalized.includes("vite/preload-helper") ||
    SHARED_LANDING_MODULES.some((suffix) => normalized.endsWith(suffix))
  ) {
    return "utils";
  }

  if (SHARED_DEFERRED_MODULES.some((suffix) => normalized.endsWith(suffix))) {
    return "shared-deferred";
  }

  if (SEARCH_CORE_MODULES.some((suffix) => normalized.endsWith(suffix))) {
    return "search-core";
  }

  if (RESULTS_SHARED_MODULES.some((suffix) => normalized.endsWith(suffix))) {
    return "results-shared";
  }

  if (MODAL_CORE_MODULES.some((suffix) => normalized.endsWith(suffix))) {
    return "modal-core";
  }

  if (POPOVER_CORE_MODULES.some((suffix) => normalized.endsWith(suffix))) {
    return "popover-core";
  }

  if (DOWNLOAD_ROUTING_MODULES.some((suffix) => normalized.endsWith(suffix))) {
    return "download-routing";
  }

  if (
    DOWNLOAD_QUEUE_CORE_MODULES.some((suffix) => normalized.endsWith(suffix))
  ) {
    return "download-queue-core";
  }

  if (
    DOWNLOAD_QUEUE_PANEL_MODULES.some((suffix) => normalized.endsWith(suffix))
  ) {
    return "download-queue-panels";
  }

  if (RESULTS_POPOVER_MODULES.some((suffix) => normalized.endsWith(suffix))) {
    return "results-popovers";
  }

  if (normalized.endsWith("/src/lib/fuzzySearch.ts")) {
    return "fuzzySearch";
  }

  if (PRE_SEARCH_HELPER_MODULES.some((suffix) => normalized.endsWith(suffix))) {
    return "pre-search-helpers";
  }

  if (SEARCH_STREAM_MODULES.some((suffix) => normalized.endsWith(suffix))) {
    return "search-stream";
  }

  if (UI_DEFERRED_MODULES.some((suffix) => normalized.endsWith(suffix))) {
    return "ui-deferred";
  }

  if (!normalized.includes("node_modules")) {
    return undefined;
  }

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

  const lucideIconMarker = "/node_modules/lucide-react/dist/esm/icons/";
  const iconIdx = normalized.indexOf(lucideIconMarker);
  if (iconIdx !== -1) {
    const iconFile = normalized.slice(iconIdx + lucideIconMarker.length);
    return LANDING_LUCIDE_ICON_FILES.has(iconFile)
      ? "utils"
      : "icons-deferred";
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
          experimentalMinChunkSize: 2048,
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
