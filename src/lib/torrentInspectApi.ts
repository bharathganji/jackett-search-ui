import { getApiBaseUrl, getApiHeaders, parseApiError } from "./apiClient";
import { fetchWithTimeout } from "./fetchWithTimeout";
import { convertSizeToGB } from "./searchUtils";

export const TORRENT_INSPECT_TIMEOUT_MS = 25_000;

export function formatBytesCompact(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0 B";
  if (bytes < 1024) return `${Math.round(bytes)} B`;
  if (bytes < 1024 ** 2) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 ** 3) return `${(bytes / 1024 ** 2).toFixed(1)} MB`;
  return convertSizeToGB(bytes);
}

export interface TorrentInspectFileItem {
  index?: number;
  path: string;
  size: number;
}

export interface TorrentInspectExtensionItem {
  extension: string;
  count: number;
  size: number;
}

export interface TorrentInspectResponse {
  source: "torrent" | "magnet";
  name: string | null;
  total_size: number;
  total_files: number;
  truncated: boolean;
  files: TorrentInspectFileItem[];
  extensions: TorrentInspectExtensionItem[];
  suspicious_files: string[];
  is_private: boolean;
  comment: string | null;
  creation_date: number | null;
  piece_length: number | null;
  piece_count: number | null;
  trackers: string[];
  info_hash: string | null;
}

export interface FileTreeNode {
  name: string;
  path: string;
  isFolder: boolean;
  size: number;
  fileCount: number;
  isSuspicious: boolean;
  fileIndex?: number;
  descendantFileIndices?: readonly number[];
  children: FileTreeNode[];
}

export function collectDescendantFileIndices(node: FileTreeNode): number[] {
  if (node.descendantFileIndices) {
    return [...node.descendantFileIndices];
  }
  if (!node.isFolder) {
    return typeof node.fileIndex === "number" ? [node.fileIndex] : [];
  }
  const indices: number[] = [];
  const visit = (children: readonly FileTreeNode[]) => {
    for (const child of children) {
      if (child.isFolder) {
        visit(child.children);
      } else if (typeof child.fileIndex === "number") {
        indices.push(child.fileIndex);
      }
    }
  };
  visit(node.children);
  return indices;
}

/**
 * Single-pass bottom-up computation mapping each folder path with at least one
 * unwanted descendant file to its unwanted descendant count.
 */
export function computeUnwantedCountByFolderPath(
  nodes: readonly FileTreeNode[],
  unwantedFileIndices: ReadonlySet<number>
): ReadonlyMap<string, number> {
  const counts = new Map<string, number>();
  if (unwantedFileIndices.size === 0) return counts;

  const visit = (node: FileTreeNode): number => {
    if (!node.isFolder) {
      return typeof node.fileIndex === "number" &&
        unwantedFileIndices.has(node.fileIndex)
        ? 1
        : 0;
    }
    let total = 0;
    for (let i = 0; i < node.children.length; i++) {
      total += visit(node.children[i]!);
    }
    if (total > 0) {
      counts.set(node.path, total);
    }
    return total;
  };

  for (let i = 0; i < nodes.length; i++) {
    visit(nodes[i]!);
  }
  return counts;
}

export const SUSPICIOUS_EXTENSIONS = new Set([
  ".exe",
  ".bat",
  ".scr",
  ".lnk",
  ".msi",
  ".vbs",
  ".ps1",
  ".cmd",
  ".com",
  ".pif",
  ".jar",
  ".sh",
]);

export const EXTENSIONLESS_SENTINEL = "(none)";

export function normalizeExtensionKey(ext: string): string {
  const trimmed = ext.trim().toLowerCase();
  if (!trimmed || trimmed === EXTENSIONLESS_SENTINEL) return "";
  return trimmed.startsWith(".") ? trimmed : `.${trimmed}`;
}

export function getFileExtension(path: string): string {
  const filename = path.split("/").pop() ?? path;
  const dotIndex = filename.lastIndexOf(".");
  if (dotIndex <= 0 || dotIndex === filename.length - 1) return "";
  return filename.slice(dotIndex).toLowerCase();
}

export function isSuspiciousFilePath(
  path: string,
  suspiciousSet?: ReadonlySet<string>
): boolean {
  if (suspiciousSet?.has(path)) return true;
  const ext = getFileExtension(path);
  return Boolean(ext && SUSPICIOUS_EXTENSIONS.has(ext));
}

interface MutableFolder {
  name: string;
  path: string;
  folders: Map<string, MutableFolder>;
  files: FileTreeNode[];
}

function finalizeFolder(folder: MutableFolder): FileTreeNode {
  const childFolders = Array.from(folder.folders.values())
    .map(finalizeFolder)
    .sort((a, b) => a.name.localeCompare(b.name));
  const childFiles = [...folder.files].sort((a, b) =>
    a.name.localeCompare(b.name)
  );
  const children = [...childFolders, ...childFiles];
  let size = 0;
  let fileCount = 0;
  let isSuspicious = false;
  const descendantFileIndices: number[] = [];
  for (const child of children) {
    size += child.size;
    fileCount += child.fileCount;
    if (child.isSuspicious) isSuspicious = true;
    if (child.descendantFileIndices) {
      for (let i = 0; i < child.descendantFileIndices.length; i++) {
        descendantFileIndices.push(child.descendantFileIndices[i]!);
      }
    } else if (!child.isFolder && typeof child.fileIndex === "number") {
      descendantFileIndices.push(child.fileIndex);
    }
  }
  return {
    name: folder.name,
    path: folder.path,
    isFolder: true,
    size,
    fileCount,
    isSuspicious,
    descendantFileIndices,
    children,
  };
}

/**
 * Build a sorted collapsible folder/file tree from flat torrent file paths.
 */
export function buildFileTree(
  files: readonly TorrentInspectFileItem[],
  suspiciousFiles: readonly string[] = []
): FileTreeNode[] {
  const suspiciousSet = new Set(suspiciousFiles);
  const root: MutableFolder = {
    name: "",
    path: "",
    folders: new Map(),
    files: [],
  };

  for (let idx = 0; idx < files.length; idx++) {
    const file = files[idx]!;
    const fileIndex =
      typeof file.index === "number" &&
      Number.isInteger(file.index) &&
      file.index >= 0
        ? file.index
        : idx;
    const cleanPath = file.path.replace(/^\/+/, "");
    const parts = cleanPath.split("/").filter(Boolean);
    if (parts.length === 0) continue;

    let current = root;
    for (let i = 0; i < parts.length - 1; i++) {
      const segment = parts[i]!;
      const folderPath = current.path ? `${current.path}/${segment}` : segment;
      let childFolder = current.folders.get(segment);
      if (!childFolder) {
        childFolder = {
          name: segment,
          path: folderPath,
          folders: new Map(),
          files: [],
        };
        current.folders.set(segment, childFolder);
      }
      current = childFolder;
    }

    const fileName = parts[parts.length - 1]!;
    current.files.push({
      name: fileName,
      path: cleanPath,
      isFolder: false,
      size: file.size,
      fileCount: 1,
      isSuspicious: isSuspiciousFilePath(file.path, suspiciousSet),
      fileIndex,
      descendantFileIndices: [fileIndex],
      children: [],
    });
  }

  return finalizeFolder(root).children;
}

export interface FlatFileTreeRow {
  node: FileTreeNode;
  depth: number;
  isCollapsed: boolean;
}

/**
 * Flatten a FileTreeNode hierarchy into depth-first visible rows for virtualized rendering,
 * skipping children of collapsed folders.
 */
export function flattenVisibleFileTree(
  nodes: readonly FileTreeNode[],
  collapsedPaths: ReadonlySet<string>
): FlatFileTreeRow[] {
  const rows: FlatFileTreeRow[] = [];

  const visit = (list: readonly FileTreeNode[], depth: number) => {
    for (let i = 0; i < list.length; i++) {
      const node = list[i]!;
      const isCollapsed = node.isFolder && collapsedPaths.has(node.path);
      rows.push({ node, depth, isCollapsed });
      if (node.isFolder && !isCollapsed && node.children.length > 0) {
        visit(node.children, depth + 1);
      }
    }
  };

  visit(nodes, 0);
  return rows;
}

/**
 * Fetch parsed torrent file tree and metadata on demand via
 * GET /api/downloads/torrent/inspect?url=...
 */
export async function inspectTorrent(
  downloadUrl: string,
  signal?: AbortSignal
): Promise<TorrentInspectResponse> {
  const params = new URLSearchParams();
  params.set("url", downloadUrl);
  const url = `${getApiBaseUrl()}/downloads/torrent/inspect?${params.toString()}`;

  const response = await fetchWithTimeout(url, {
    method: "GET",
    headers: getApiHeaders({ Accept: "application/json" }),
    signal: signal ?? null,
    timeoutMs: TORRENT_INSPECT_TIMEOUT_MS,
    timeoutMessage: "Request timed out while inspecting torrent file",
  });

  if (!response.ok) {
    const message = await parseApiError(response);
    throw new Error(message);
  }

  return (await response.json()) as TorrentInspectResponse;
}
