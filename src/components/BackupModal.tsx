import { type RefObject, useId, useRef, useState } from "react";

import { AlertTriangle, CheckCircle2, Download, Upload, X } from "lucide-react";

import { Button } from "@/components/ui/button";
import { ModalDialog } from "@/components/ui/modal-dialog";
import { useFocusRestoration } from "@/hooks/useFocusRestoration";
import type { HiddenReleaseEntry } from "@/hooks/useHiddenReleases";
import type { IndexerProfile } from "@/hooks/useIndexerProfiles";
import type { ReleaseRules } from "@/hooks/useReleaseRules";
import type { SavedSearchRecipe } from "@/hooks/useSavedSearches";
import type { SavedTorrent } from "@/hooks/useSavedTorrents";
import {
  type JackettBackupPayload,
  buildBackupPayload,
  parseBackupJson,
  serializeBackupJson,
} from "@/lib/backupUtils";
import type { QualityProfile } from "@/lib/qualityProfiles";
import type { DownloadClientPrefs } from "@/lib/storageSanitizers";
import type { QualityPresetId } from "@/types/search";

interface BackupModalProps {
  open: boolean;
  onClose: () => void;
  indexerProfiles: IndexerProfile[];
  savedSearches: SavedSearchRecipe[];
  savedTorrents: SavedTorrent[];
  hiddenReleases?: HiddenReleaseEntry[] | undefined;
  customQualityProfiles?: QualityProfile[] | undefined;
  releaseRules?: ReleaseRules | undefined;
  downloadClientPrefs?: DownloadClientPrefs | undefined;
  qualityPreset: QualityPresetId;
  onImport: (payload: JackettBackupPayload, mode: "merge" | "replace") => void;
  restoreFocusTo?:
    RefObject<HTMLElement | null> | HTMLElement | null | undefined;
}

export function BackupModal({
  open,
  onClose,
  indexerProfiles,
  savedSearches,
  savedTorrents,
  hiddenReleases,
  customQualityProfiles,
  releaseRules,
  downloadClientPrefs,
  qualityPreset,
  onImport,
  restoreFocusTo,
}: BackupModalProps) {
  const titleId = useId();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const chooseFileButtonRef = useRef<HTMLButtonElement | null>(null);
  const { scheduleFocus, cancelPendingFocus } = useFocusRestoration();
  const [importMode, setImportMode] = useState<"merge" | "replace">("merge");
  const [parsedPayload, setParsedPayload] =
    useState<JackettBackupPayload | null>(null);
  const [warnings, setWarnings] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);

  const handleClose = () => {
    cancelPendingFocus();
    setParsedPayload(null);
    setWarnings([]);
    setError(null);
    onClose();
  };

  const handleExport = () => {
    const payload = buildBackupPayload({
      indexerProfiles,
      savedSearches,
      savedTorrents,
      hiddenReleases,
      customQualityProfiles,
      releaseRules,
      downloadClientPrefs,
      qualityPreset,
    });
    const json = serializeBackupJson(payload);
    const blob = new Blob([json], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `jackett-search-backup-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    try {
      const text = await file.text();
      const outcome = parseBackupJson(text);
      if (!outcome.ok) {
        setParsedPayload(null);
        setWarnings([]);
        setError(outcome.error);
        return;
      }
      setParsedPayload(outcome.payload);
      setWarnings(outcome.warnings);
      setError(null);
    } catch {
      setParsedPayload(null);
      setWarnings([]);
      setError("Failed to read the selected file.");
    }
  };

  const handleConfirmImport = () => {
    if (!parsedPayload) return;
    onImport(parsedPayload, importMode);
    handleClose();
  };

  return (
    <ModalDialog
      open={open}
      onClose={handleClose}
      labelledBy={titleId}
      restoreFocusTo={restoreFocusTo}
      panelClassName="max-w-lg w-full rounded-2xl border border-border bg-background shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-150"
    >
      <div className="flex-1 min-h-0 overflow-y-auto p-5 space-y-5">
        <div className="flex items-center justify-between gap-2 border-b border-border/60 pb-3">
          <div>
            <h2 id={titleId} className="text-base font-bold text-foreground">
              Backup &amp; Restore Settings
            </h2>
            <p className="text-xs text-muted-foreground mt-0.5">
              Export or import indexer profiles, saved searches, saved torrents,
              and quality preset.
            </p>
          </div>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={handleClose}
            aria-label="Close backup modal"
            className="h-8 w-8 rounded-full"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </Button>
        </div>

        {/* Export section */}
        <div className="rounded-xl border border-border/70 bg-secondary/20 p-4 space-y-3">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-semibold text-foreground">
                Export JSON
              </h3>
              <p className="text-xs text-muted-foreground">
                {indexerProfiles.length} profiles · {savedSearches.length} saved
                searches · {savedTorrents.length} saved torrents
              </p>
            </div>
            <Button
              type="button"
              variant="default"
              size="sm"
              onClick={handleExport}
              className="rounded-full gap-1.5 shrink-0"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              Export JSON
            </Button>
          </div>
        </div>

        {/* Import section */}
        <div className="rounded-xl border border-border/70 bg-secondary/20 p-4 space-y-3">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-semibold text-foreground">
                Import JSON
              </h3>
              <p className="text-xs text-muted-foreground">
                Validate and restore from a previously exported JSON backup.
              </p>
            </div>
            <div className="relative shrink-0">
              <input
                ref={fileInputRef}
                type="file"
                accept="application/json,.json"
                onChange={handleFileChange}
                tabIndex={-1}
                aria-hidden="true"
                className="sr-only"
              />
              <Button
                ref={chooseFileButtonRef}
                type="button"
                variant="outline"
                size="sm"
                onClick={() => fileInputRef.current?.click()}
                className="rounded-full gap-1.5"
              >
                <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                Choose File
              </Button>
            </div>
          </div>

          <div
            role="radiogroup"
            aria-label="Import mode"
            className="flex items-center gap-4 pt-1"
          >
            <label className="inline-flex items-center gap-1.5 text-xs font-medium text-foreground cursor-pointer">
              <input
                type="radio"
                name="backup-import-mode"
                value="merge"
                checked={importMode === "merge"}
                onChange={() => setImportMode("merge")}
                className="accent-primary"
              />
              Merge with existing
            </label>
            <label className="inline-flex items-center gap-1.5 text-xs font-medium text-foreground cursor-pointer">
              <input
                type="radio"
                name="backup-import-mode"
                value="replace"
                checked={importMode === "replace"}
                onChange={() => setImportMode("replace")}
                className="accent-primary"
              />
              Replace existing
            </label>
          </div>

          {error && (
            <div
              role="alert"
              className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-destructive flex items-center gap-2"
            >
              <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{error}</span>
            </div>
          )}

          <div
            className={
              parsedPayload
                ? "rounded-lg border border-primary/30 bg-primary/5 p-3 space-y-2"
                : undefined
            }
          >
            <div role="status" aria-live="polite" aria-atomic="true">
              {parsedPayload && (
                <div className="space-y-2">
                  <div className="flex items-center gap-2 text-xs font-semibold text-foreground">
                    <CheckCircle2
                      className="h-4 w-4 text-primary shrink-0"
                      aria-hidden="true"
                    />
                    <span>
                      Ready to {importMode}:{" "}
                      {parsedPayload.indexerProfiles.length} profiles,{" "}
                      {parsedPayload.savedSearches.length} searches,{" "}
                      {parsedPayload.savedTorrents.length} torrents
                    </span>
                  </div>
                  {warnings.length > 0 && (
                    <ul className="list-disc pl-5 text-[11px] text-muted-foreground space-y-0.5">
                      {warnings.map((w) => (
                        <li key={w}>{w}</li>
                      ))}
                    </ul>
                  )}
                </div>
              )}
            </div>
            {parsedPayload && (
              <div className="flex justify-end gap-2 pt-1">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    setParsedPayload(null);
                    setWarnings([]);
                    scheduleFocus(chooseFileButtonRef);
                  }}
                >
                  Cancel
                </Button>
                <Button
                  type="button"
                  variant="default"
                  size="sm"
                  onClick={handleConfirmImport}
                >
                  Apply Import
                </Button>
              </div>
            )}
          </div>
        </div>
      </div>
    </ModalDialog>
  );
}
