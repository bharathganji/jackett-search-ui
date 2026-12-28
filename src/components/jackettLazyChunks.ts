import { lazy } from "react";

export const ErrorDisplay = lazy(() =>
  import("./ErrorDisplay").then((m) => ({ default: m.ErrorDisplay }))
);

export const InfoDisplay = lazy(() =>
  import("./InfoDisplay").then((m) => ({ default: m.InfoDisplay }))
);

const loadSkeletonLoader = () =>
  import("./SkeletonLoader").then((m) => ({ default: m.SkeletonLoader }));
export const SkeletonLoader = lazy(loadSkeletonLoader);

const loadSearchStatusBar = () =>
  import("./search/SearchStatusBar").then((m) => ({
    default: m.SearchStatusBar,
  }));
export const SearchStatusBar = lazy(loadSearchStatusBar);

export const SearchSuggestions = lazy(() =>
  import("./SearchSuggestions").then((m) => ({
    default: m.SearchSuggestions,
  }))
);

export const SavedTorrentsDrawer = lazy(() =>
  import("./SavedTorrentsDrawer").then((m) => ({
    default: m.SavedTorrentsDrawer,
  }))
);

export const DownloadsQueueDrawer = lazy(() =>
  import("./DownloadsQueueDrawer").then((m) => ({
    default: m.DownloadsQueueDrawer,
  }))
);

export const BackupModal = lazy(() =>
  import("./BackupModal").then((m) => ({
    default: m.BackupModal,
  }))
);

export const QualityRulesStudioModal = lazy(() =>
  import("./studio/QualityRulesStudioModal").then((m) => ({
    default: m.QualityRulesStudioModal,
  }))
);

export const DownloadsSubsystemController = lazy(() =>
  import("./lazy/DownloadsSubsystemController").then((m) => ({
    default: m.DownloadsSubsystemController,
  }))
);

export const StudioAndListsController = lazy(() =>
  import("./lazy/StudioAndListsController").then((m) => ({
    default: m.StudioAndListsController,
  }))
);

const MOBILE_BREAKPOINT_PX = 640;

const loadSearchPipelineController = () =>
  import("./lazy/SearchPipelineController").then((m) => ({
    default: m.SearchPipelineController,
  }));

const loadIndexerChips = () =>
  import("./IndexerChips").then((m) => ({ default: m.IndexerChips }));
const loadResultsTable = () =>
  import("./ResultsTable").then((m) => ({ default: m.ResultsTable }));
const loadZeroResultsState = () =>
  import("./ZeroResultsState").then((m) => ({
    default: m.ZeroResultsState,
  }));
const loadMobileSortBar = () => import("./results/MobileSortBar");
const loadResultsMobileVirtuosoList = () =>
  import("./results/ResultsMobileVirtuosoList");

export const SearchPipelineController = lazy(loadSearchPipelineController);
export const IndexerChips = lazy(loadIndexerChips);
export const ResultsTable = lazy(loadResultsTable);
export const ZeroResultsState = lazy(loadZeroResultsState);

export function preloadResultsChunks() {
  const loaders: Array<Promise<unknown>> = [
    loadSearchPipelineController(),
    loadIndexerChips(),
    loadResultsTable(),
  ];
  if (
    typeof window !== "undefined" &&
    window.innerWidth < MOBILE_BREAKPOINT_PX
  ) {
    loaders.push(loadMobileSortBar(), loadResultsMobileVirtuosoList());
  }
  return Promise.allSettled(loaders);
}
