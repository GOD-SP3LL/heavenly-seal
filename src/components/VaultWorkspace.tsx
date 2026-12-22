import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { listen, type UnlistenFn } from "@tauri-apps/api/event";
import { getCurrentWebview } from "@tauri-apps/api/webview";
import { open } from "@tauri-apps/plugin-dialog";
import {
  AlertCircle,
  ArrowLeft,
  ArrowUpDown,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Download,
  Eye,
  File,
  FileCode,
  FileImage,
  FileText,
  Film,
  Flame,
  Folder,
  KeyRound,
  Lock,
  Maximize2,
  Music,
  PanelLeft,
  RotateCcw,
  Search,
  Settings,
  ShieldAlert,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import appLogoClean from "../assets/app_logo_clean.png";
import conceptDBackdrop from "../assets/concept_d_backdrop.jpg";
import {
  SEAL_PROGRESS_EVENT,
  createPreviewObjectUrl,
  decodePreviewBytes,
  formatVaultError,
  vaultApi,
  type SealProgressEvent,
  type SessionInitInfo,
  type VaultFileCategory,
  type VaultFileEntry,
} from "../types/vault";
import { FilePreviewModal } from "./FilePreviewModal";
import { SecuritySettingsModal } from "./SecuritySettingsModal";
import { VaultEmptyState } from "./VaultEmptyState";

export interface VaultWorkspaceProps {
  files: VaultFileEntry[];
  isDecoySession: boolean;
  initInfo: SessionInitInfo;
  onFilesChanged: (files: VaultFileEntry[]) => void;
  onPanicLock: () => void;
  onAutoLockTimeoutChange?: (seconds: number) => void;
}

type NavFilter =
  | { kind: "all" }
  | { kind: "category"; category: VaultFileCategory }
  | { kind: "folder"; folderPath: string }
  | { kind: "trash" };

type SortField = "sealed_at" | "original_name" | "size_bytes" | "category";
type SortDirection = "asc" | "desc";

interface WorkspaceBanner {
  kind: "success" | "error" | "info";
  text: string;
}

interface QuickLookData {
  fileId: string;
  loading: boolean;
  textSnippet: string | null;
  imageUrl: string | null;
}

const SERIF_FONT = '"Georgia", "Palatino Linotype", "Book Antiqua", serif';

const CATEGORY_NAV: Array<{
  id: VaultFileCategory;
  label: string;
  barColor: string;
  icon: React.ReactNode;
}> = [
  {
    id: "image",
    label: "Images",
    barColor: "#2a8686",
    icon: <FileImage size={14} />,
  },
  {
    id: "document",
    label: "Documents",
    barColor: "#c89b3c",
    icon: <FileText size={14} />,
  },
  {
    id: "media",
    label: "Media",
    barColor: "#8b7ec8",
    icon: <Film size={14} />,
  },
  {
    id: "other",
    label: "Other",
    barColor: "#52525b",
    icon: <File size={14} />,
  },
];

const RELIC_TONES: Record<
  VaultFileCategory,
  { bg: string; outerBorder: string; innerBorder: string; icon: string }
> = {
  image: {
    bg: "rgba(42, 134, 134, 0.09)",
    outerBorder: "rgba(42, 134, 134, 0.34)",
    innerBorder: "rgba(42, 134, 134, 0.16)",
    icon: "#237373",
  },
  document: {
    bg: "rgba(184, 139, 42, 0.10)",
    outerBorder: "rgba(184, 139, 42, 0.38)",
    innerBorder: "rgba(184, 139, 42, 0.18)",
    icon: "#9f761d",
  },
  media: {
    bg: "rgba(139, 126, 200, 0.11)",
    outerBorder: "rgba(139, 126, 200, 0.38)",
    innerBorder: "rgba(139, 126, 200, 0.18)",
    icon: "#6f61b4",
  },
  other: {
    bg: "rgba(82, 82, 91, 0.07)",
    outerBorder: "rgba(82, 82, 91, 0.25)",
    innerBorder: "rgba(82, 82, 91, 0.12)",
    icon: "#52525b",
  },
};

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  const units = ["KB", "MB", "GB", "TB"];
  let value = bytes / 1024;
  let unitIdx = 0;
  while (value >= 1024 && unitIdx < units.length - 1) {
    value /= 1024;
    unitIdx += 1;
  }
  return `${value.toFixed(value >= 100 ? 0 : value >= 10 ? 1 : 2)} ${units[unitIdx]}`;
}

function formatShortDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function getFolderLabel(entry: VaultFileEntry): string | null {
  const rel = entry.relative_path?.trim();
  if (!rel) return null;
  const normalized = rel.replace(/\\/g, "/");
  const lastSlash = normalized.lastIndexOf("/");
  if (lastSlash > 0) {
    return normalized.slice(0, lastSlash);
  }
  if (normalized !== entry.original_name) {
    return normalized;
  }
  return null;
}

function glyphForEntry(
  entry: VaultFileEntry,
  color: string,
  size = 14
): React.ReactNode {
  const mime = entry.mime_type.toLowerCase();
  const ext = entry.extension.replace(/^\./, "").toLowerCase();
  switch (entry.category) {
    case "image":
      return <FileImage size={size} style={{ color }} />;
    case "media":
      return mime.startsWith("audio/") ? (
        <Music size={size} style={{ color }} />
      ) : (
        <Film size={size} style={{ color }} />
      );
    case "document":
      if (
        mime.includes("json") ||
        mime.includes("xml") ||
        ["rs", "ts", "tsx", "js", "jsx", "py", "json", "md", "css", "html"].includes(ext)
      ) {
        return <FileCode size={size} style={{ color }} />;
      }
      return <FileText size={size} style={{ color }} />;
    default:
      return <File size={size} style={{ color }} />;
  }
}

function isPreviewableText(entry: VaultFileEntry, mime: string, isTextFlag: boolean): boolean {
  if (isTextFlag) return true;
  const lowerMime = mime.toLowerCase();
  const ext = entry.extension.replace(/^\./, "").toLowerCase();
  return (
    lowerMime.startsWith("text/") ||
    lowerMime === "application/json" ||
    lowerMime === "application/xml" ||
    ["txt", "md", "json", "yaml", "yml", "toml", "csv", "log", "rs", "ts", "tsx", "js", "py"].includes(ext)
  );
}

/**
 * Live Production Unlocked Heavenly Seal Workspace (Clean Light Edition).
 * Wired to all real Tauri v2 IPC commands, drag-drop sealing, in-memory preview,
 * SecuritySettingsModal, FilePreviewModal, and Space-toggled Quick Look Inspector.
 */
export const VaultWorkspace: React.FC<VaultWorkspaceProps> = ({
  files,
  isDecoySession,
  initInfo,
  onFilesChanged,
  onPanicLock,
  onAutoLockTimeoutChange,
}) => {
  const [navFilter, setNavFilter] = useState<NavFilter>({ kind: "all" });
  const [foldersExpanded, setFoldersExpanded] = useState(true);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [sortField, setSortField] = useState<SortField>("sealed_at");
  const [sortDirection, setSortDirection] = useState<SortDirection>("desc");

  const [selectedIds, setSelectedIds] = useState<Set<string>>(() => new Set());
  const [inspectedId, setInspectedId] = useState<string | null>(
    () => files[0]?.id ?? null
  );
  const [inspectorOpen, setInspectorOpen] = useState(false);

  const [isDragActive, setIsDragActive] = useState(false);
  const [isSealing, setIsSealing] = useState(false);
  const [sealProgress, setSealProgress] = useState<SealProgressEvent | null>(null);
  const [isExporting, setIsExporting] = useState(false);
  const [isShredding, setIsShredding] = useState(false);
  const [isUpdatingTrash, setIsUpdatingTrash] = useState(false);
  const [marqueeBox, setMarqueeBox] = useState<{
    left: number;
    top: number;
    width: number;
    height: number;
  } | null>(null);
  const listContainerRef = useRef<HTMLDivElement | null>(null);
  const dragStartRef = useRef<{
    x: number;
    y: number;
    additive: boolean;
    baseSelected: Set<string>;
  } | null>(null);
  const isDraggingRef = useRef(false);
  const dragJustFinishedRef = useRef(false);

  const [previewFile, setPreviewFile] = useState<VaultFileEntry | null>(null);
  const [previewPlaylist, setPreviewPlaylist] = useState<VaultFileEntry[]>([]);
  const [securityOpen, setSecurityOpen] = useState(false);
  const [confirmShredIds, setConfirmShredIds] = useState<string[] | null>(null);
  const [banner, setBanner] = useState<WorkspaceBanner | null>(null);

  const [quickLookData, setQuickLookData] = useState<QuickLookData | null>(null);
  const quickLookRevokeRef = useRef<(() => void) | null>(null);

  // Keep selected & inspected IDs valid when files list changes
  useEffect(() => {
    const validIds = new Set(files.map((f) => f.id));
    setSelectedIds((prev) => {
      if (prev.size === 0) return prev;
      const next = new Set<string>();
      prev.forEach((id) => {
        if (validIds.has(id)) next.add(id);
      });
      return next.size === prev.size ? prev : next;
    });
    if (previewFile && !validIds.has(previewFile.id)) {
      setPreviewFile(null);
    }
    if (inspectedId && !validIds.has(inspectedId)) {
      setInspectedId(files[0]?.id ?? null);
    } else if (!inspectedId && files.length > 0) {
      setInspectedId(files[0].id);
    }
  }, [files, previewFile, inspectedId]);

  // Listen to backend seal progress events
  useEffect(() => {
    let active = true;
    let unlisten: UnlistenFn | undefined;

    const setupProgress = async () => {
      try {
        const fn = await listen<SealProgressEvent>(SEAL_PROGRESS_EVENT, (event) => {
          if (active) {
            setSealProgress(event.payload);
          }
        });
        if (!active) {
          fn();
        } else {
          unlisten = fn;
        }
      } catch {
        // Non-Tauri browser environment fallback
      }
    };

    void setupProgress();

    return () => {
      active = false;
      unlisten?.();
    };
  }, []);

  const refreshFiles = useCallback(async () => {
    const latest = await vaultApi.listVaultFiles(isDecoySession);
    onFilesChanged(latest);
  }, [isDecoySession, onFilesChanged]);

  const sealFilePaths = useCallback(
    async (paths: string[]) => {
      if (paths.length === 0 || isSealing) return;
      setIsSealing(true);
      setBanner(null);
      setSealProgress({
        current: 0,
        total: paths.length,
        file_name: paths[0].split(/[\\/]/).pop() || "Preparing...",
        stage: "encrypting",
      });

      try {
        const report = await vaultApi.addFilesToVault(paths, isDecoySession);
        await refreshFiles();

        if (report.failed.length > 0 && report.added.length === 0) {
          setBanner({
            kind: "error",
            text: `Failed to seal ${report.failed.length} file(s): ${report.failed[0].reason}`,
          });
        } else if (report.failed.length > 0) {
          setBanner({
            kind: "info",
            text: `Sealed ${report.added.length} file(s) and shredded ${report.shredded_originals} original(s); ${report.failed.length} failed.`,
          });
        } else {
          setBanner({
            kind: "success",
            text: `Sealed ${report.added.length} file(s) with AES-256-GCM and multi-pass shredded ${report.shredded_originals} original(s).`,
          });
        }
      } catch (err: unknown) {
        setBanner({
          kind: "error",
          text: formatVaultError(err),
        });
      } finally {
        setIsSealing(false);
        setSealProgress(null);
      }
    },
    [isDecoySession, isSealing, refreshFiles]
  );

  const sealPathsRef = useRef(sealFilePaths);
  sealPathsRef.current = sealFilePaths;

  // Listen to native Tauri v2 file drag-and-drop events
  useEffect(() => {
    let active = true;
    let unlisten: UnlistenFn | undefined;

    const setupDragDrop = async () => {
      try {
        const webview = getCurrentWebview();
        const fn = await webview.onDragDropEvent((event) => {
          if (!active) return;
          if (event.payload.type === "enter" || event.payload.type === "over") {
            setIsDragActive(true);
          } else if (event.payload.type === "leave") {
            setIsDragActive(false);
          } else if (event.payload.type === "drop") {
            setIsDragActive(false);
            if (event.payload.paths.length > 0) {
              void sealPathsRef.current(event.payload.paths);
            }
          }
        });
        if (!active) {
          fn();
        } else {
          unlisten = fn;
        }
      } catch {
        // Non-Tauri browser fallback
      }
    };

    void setupDragDrop();

    return () => {
      active = false;
      unlisten?.();
    };
  }, []);

  const handleOpenFilePicker = async () => {
    if (isSealing) return;
    try {
      const selected = await open({
        multiple: true,
        directory: false,
        title: "Select Files to Seal & Shred Originals",
      });
      const paths = Array.isArray(selected)
        ? selected
        : typeof selected === "string"
          ? [selected]
          : [];
      if (paths.length > 0) {
        await sealFilePaths(paths);
      }
    } catch (err: unknown) {
      setBanner({ kind: "error", text: formatVaultError(err) });
    }
  };

  const handleExportFiles = async (targetIds: string[]) => {
    if (targetIds.length === 0 || isExporting) return;
    setIsExporting(true);
    setBanner(null);
    try {
      const selected = await open({
        directory: true,
        multiple: false,
        title: "Choose Destination Folder for Decrypted Export",
      });
      const destDir = Array.isArray(selected)
        ? selected[0] ?? null
        : typeof selected === "string"
          ? selected
          : null;
      if (!destDir) {
        return;
      }

      const report = await vaultApi.exportVaultFiles(
        targetIds,
        destDir,
        isDecoySession
      );
      if (report.failed.length > 0 && report.exported_paths.length === 0) {
        setBanner({
          kind: "error",
          text: `Export failed: ${report.failed[0].reason}`,
        });
      } else if (report.failed.length > 0) {
        setBanner({
          kind: "info",
          text: `Exported ${report.exported_paths.length} file(s); ${report.failed.length} failed.`,
        });
      } else {
        setBanner({
          kind: "success",
          text: `Exported ${report.exported_paths.length} decrypted file(s) to ${destDir}.`,
        });
      }
    } catch (err: unknown) {
      setBanner({ kind: "error", text: formatVaultError(err) });
    } finally {
      setIsExporting(false);
    }
  };

  const executeShredFiles = async (targetIds: string[]) => {
    if (targetIds.length === 0 || isShredding) return;
    setIsShredding(true);
    setBanner(null);
    try {
      const report = await vaultApi.shredVaultFiles(targetIds, isDecoySession);
      await refreshFiles();
      setSelectedIds((prev) => {
        const next = new Set(prev);
        report.shredded_ids.forEach((id) => next.delete(id));
        return next;
      });
      if (previewFile && report.shredded_ids.includes(previewFile.id)) {
        setPreviewFile(null);
      }

      if (report.failed.length > 0 && report.shredded_ids.length === 0) {
        setBanner({
          kind: "error",
          text: `Unable to shred item(s): ${report.failed[0].reason}`,
        });
      } else {
        setBanner({
          kind: "success",
          text: `Permanently shredded ${report.shredded_ids.length} sealed item(s) across 4 overwrite passes.`,
        });
      }
    } catch (err: unknown) {
      setBanner({ kind: "error", text: formatVaultError(err) });
    } finally {
      setIsShredding(false);
      setConfirmShredIds(null);
    }
  };

  const executeMoveToTrash = async (targetIds: string[]) => {
    if (targetIds.length === 0 || isUpdatingTrash) return;
    setIsUpdatingTrash(true);
    setBanner(null);
    try {
      const report = await vaultApi.moveFilesToTrash(targetIds, isDecoySession);
      await refreshFiles();
      setSelectedIds((prev) => {
        const next = new Set(prev);
        report.updated_ids.forEach((id) => next.delete(id));
        return next;
      });
      if (previewFile && report.updated_ids.includes(previewFile.id)) {
        setPreviewFile(null);
      }
      if (report.failed.length > 0 && report.updated_ids.length === 0) {
        setBanner({
          kind: "error",
          text: `Unable to move item(s) to Trash: ${report.failed[0].reason}`,
        });
      } else {
        setBanner({
          kind: "success",
          text: `Moved ${report.updated_ids.length} item(s) to Trash.`,
        });
      }
    } catch (err: unknown) {
      setBanner({ kind: "error", text: formatVaultError(err) });
    } finally {
      setIsUpdatingTrash(false);
    }
  };

  const executeRestoreFromTrash = async (targetIds: string[]) => {
    if (targetIds.length === 0 || isUpdatingTrash) return;
    setIsUpdatingTrash(true);
    setBanner(null);
    try {
      const report = await vaultApi.restoreFilesFromTrash(targetIds, isDecoySession);
      await refreshFiles();
      setSelectedIds((prev) => {
        const next = new Set(prev);
        report.updated_ids.forEach((id) => next.delete(id));
        return next;
      });
      if (report.failed.length > 0 && report.updated_ids.length === 0) {
        setBanner({
          kind: "error",
          text: `Unable to restore item(s): ${report.failed[0].reason}`,
        });
      } else {
        setBanner({
          kind: "success",
          text: `Restored ${report.updated_ids.length} item(s) from Trash.`,
        });
      }
    } catch (err: unknown) {
      setBanner({ kind: "error", text: formatVaultError(err) });
    } finally {
      setIsUpdatingTrash(false);
    }
  };

  const isTrashView = navFilter.kind === "trash";

  const activeFiles = useMemo(
    () => files.filter((f) => !f.trashed_at),
    [files]
  );

  const trashedFiles = useMemo(
    () => files.filter((f) => Boolean(f.trashed_at)),
    [files]
  );

  // Clear selection when switching between folders / categories / Trash
  useEffect(() => {
    setSelectedIds(new Set());
  }, [navFilter]);

  const categoryCounts = useMemo(() => {
    const counts: Record<VaultFileCategory, number> = {
      image: 0,
      document: 0,
      media: 0,
      other: 0,
    };
    activeFiles.forEach((f) => {
      counts[f.category] += 1;
    });
    return counts;
  }, [activeFiles]);

  const totalVaultSize = useMemo(
    () => activeFiles.reduce((acc, f) => acc + f.size_bytes, 0),
    [activeFiles]
  );

  const folderGroups = useMemo(() => {
    const map = new Map<string, number>();
    activeFiles.forEach((f) => {
      const folder = getFolderLabel(f);
      if (folder) {
        map.set(folder, (map.get(folder) ?? 0) + 1);
      }
    });
    return Array.from(map.entries()).sort((a, b) => a[0].localeCompare(b[0]));
  }, [activeFiles]);

  const filteredFiles = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const source = isTrashView ? trashedFiles : activeFiles;
    const list = source.filter((entry) => {
      if (navFilter.kind === "category" && entry.category !== navFilter.category) {
        return false;
      }
      if (navFilter.kind === "folder") {
        if (getFolderLabel(entry) !== navFilter.folderPath) return false;
      }
      if (!q) return true;
      return (
        entry.original_name.toLowerCase().includes(q) ||
        (entry.relative_path?.toLowerCase().includes(q) ?? false) ||
        entry.extension.toLowerCase().includes(q) ||
        entry.mime_type.toLowerCase().includes(q)
      );
    });

    list.sort((a, b) => {
      let cmp = 0;
      switch (sortField) {
        case "original_name":
          cmp = a.original_name.localeCompare(b.original_name, undefined, {
            numeric: true,
            sensitivity: "base",
          });
          break;
        case "size_bytes":
          cmp = a.size_bytes - b.size_bytes;
          break;
        case "category":
          cmp =
            a.category.localeCompare(b.category) ||
            a.original_name.localeCompare(b.original_name);
          break;
        case "sealed_at":
        default: {
          const ta = Date.parse(a.sealed_at) || 0;
          const tb = Date.parse(b.sealed_at) || 0;
          cmp = ta - tb;
          break;
        }
      }
      return sortDirection === "asc" ? cmp : -cmp;
    });

    return list;
  }, [activeFiles, trashedFiles, isTrashView, navFilter, searchQuery, sortField, sortDirection]);

  const inspectedFile = useMemo(() => {
    if (files.length === 0) return null;
    return (
      filteredFiles.find((f) => f.id === inspectedId) ??
      files.find((f) => f.id === inspectedId) ??
      filteredFiles[0] ??
      null
    );
  }, [files, filteredFiles, inspectedId]);

  // Strict in-memory Quick Look preview fetcher with immediate RAM revocation
  useEffect(() => {
    const clearQuickLookBlob = () => {
      if (quickLookRevokeRef.current) {
        quickLookRevokeRef.current();
        quickLookRevokeRef.current = null;
      }
    };

    if (!inspectorOpen || !inspectedFile || previewFile !== null) {
      clearQuickLookBlob();
      setQuickLookData(null);
      return;
    }

    const mime = inspectedFile.mime_type.toLowerCase();
    const shouldFetchInline =
      inspectedFile.category === "image" ||
      inspectedFile.category === "document" ||
      isPreviewableText(inspectedFile, mime, false);

    if (!shouldFetchInline || inspectedFile.size_bytes > 8_000_000) {
      clearQuickLookBlob();
      setQuickLookData({
        fileId: inspectedFile.id,
        loading: false,
        textSnippet: null,
        imageUrl: null,
      });
      return;
    }

    let cancelled = false;
    clearQuickLookBlob();
    setQuickLookData({
      fileId: inspectedFile.id,
      loading: true,
      textSnippet: null,
      imageUrl: null,
    });

    vaultApi
      .previewVaultFile(inspectedFile.id, isDecoySession)
      .then((res) => {
        if (cancelled) return;
        const resolvedMime = (res.mime_type || inspectedFile.mime_type || "").toLowerCase();

        if (isPreviewableText(inspectedFile, resolvedMime, res.is_text)) {
          const bytes = decodePreviewBytes(res);
          const text = new TextDecoder("utf-8", { fatal: false }).decode(
            bytes.subarray(0, 1800)
          );
          bytes.fill(0);
          let formatted = text;
          if (
            (resolvedMime === "application/json" ||
              inspectedFile.extension.replace(/^\./, "").toLowerCase() === "json") &&
            text.length < 1800
          ) {
            try {
              formatted = JSON.stringify(JSON.parse(text), null, 2);
            } catch {
              formatted = text;
            }
          }
          const clippedLines = formatted.split(/\r?\n/).slice(0, 11).join("\n");
          setQuickLookData({
            fileId: inspectedFile.id,
            loading: false,
            textSnippet: clippedLines,
            imageUrl: null,
          });
        } else if (resolvedMime.startsWith("image/")) {
          const created = createPreviewObjectUrl(res);
          if (cancelled) {
            created.revoke();
            return;
          }
          quickLookRevokeRef.current = created.revoke;
          setQuickLookData({
            fileId: inspectedFile.id,
            loading: false,
            textSnippet: null,
            imageUrl: created.url,
          });
        } else {
          setQuickLookData({
            fileId: inspectedFile.id,
            loading: false,
            textSnippet: null,
            imageUrl: null,
          });
        }
      })
      .catch(() => {
        if (!cancelled) {
          setQuickLookData({
            fileId: inspectedFile.id,
            loading: false,
            textSnippet: null,
            imageUrl: null,
          });
        }
      });

    return () => {
      cancelled = true;
      clearQuickLookBlob();
    };
  }, [inspectorOpen, inspectedFile?.id, isDecoySession, previewFile]);

  // Keyboard shortcuts: Esc closes topmost overlay first (handled alongside App.tsx);
  // Space -> Quick Look toggle; Enter -> Fullscreen Preview.
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.isComposing) return;

      if (e.key === "Escape") {
        if (confirmShredIds && confirmShredIds.length > 0) {
          e.preventDefault();
          e.stopPropagation();
          if (!isShredding) {
            setConfirmShredIds(null);
          }
          return;
        }
        if (previewFile !== null) {
          e.preventDefault();
          e.stopPropagation();
          setPreviewFile(null);
          return;
        }
        if (securityOpen) {
          e.preventDefault();
          e.stopPropagation();
          setSecurityOpen(false);
          return;
        }
        if (inspectorOpen) {
          e.preventDefault();
          e.stopPropagation();
          setInspectorOpen(false);
          return;
        }
        return;
      }

      if (previewFile !== null || securityOpen || (confirmShredIds && confirmShredIds.length > 0)) {
        return;
      }
      const target = e.target as HTMLElement | null;
      const isTextField =
        target?.tagName === "INPUT" ||
        target?.tagName === "TEXTAREA" ||
        target?.tagName === "SELECT" ||
        target?.isContentEditable;
      if (isTextField) return;

      if (e.code === "Space" && files.length > 0 && inspectedFile) {
        e.preventDefault();
        setInspectorOpen((prev) => !prev);
      } else if (e.key === "Enter" && files.length > 0 && inspectedFile) {
        e.preventDefault();
        setPreviewFile(inspectedFile);
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [
    files.length,
    inspectedFile,
    inspectorOpen,
    previewFile,
    securityOpen,
    confirmShredIds,
    isShredding,
  ]);

  // Global pointer drag-select (supports both mouse drag & touchpad double-tap-and-drag)
  useEffect(() => {
    const handlePointerMove = (e: PointerEvent) => {
      const start = dragStartRef.current;
      const container = listContainerRef.current;
      if (!start || !container) return;

      const dx = e.clientX - start.x;
      const dy = e.clientY - start.y;
      if (!isDraggingRef.current && Math.hypot(dx, dy) < 6) {
        return;
      }

      isDraggingRef.current = true;
      const rect = container.getBoundingClientRect();
      const leftPx = Math.min(start.x, e.clientX);
      const rightPx = Math.max(start.x, e.clientX);
      const topPx = Math.min(start.y, e.clientY);
      const bottomPx = Math.max(start.y, e.clientY);

      setMarqueeBox({
        left: leftPx - rect.left + container.scrollLeft,
        top: topPx - rect.top + container.scrollTop,
        width: rightPx - leftPx,
        height: bottomPx - topPx,
      });

      const next = start.additive ? new Set(start.baseSelected) : new Set<string>();
      const rows = container.querySelectorAll<HTMLElement>("[data-file-id]");
      rows.forEach((row) => {
        const id = row.dataset.fileId;
        if (!id) return;
        const r = row.getBoundingClientRect();
        const intersects =
          r.right >= leftPx &&
          r.left <= rightPx &&
          r.bottom >= topPx &&
          r.top <= bottomPx;
        if (intersects) {
          next.add(id);
        }
      });
      setSelectedIds(next);
    };

    const handlePointerUp = () => {
      if (isDraggingRef.current) {
        dragJustFinishedRef.current = true;
        window.setTimeout(() => {
          dragJustFinishedRef.current = false;
        }, 120);
      }
      isDraggingRef.current = false;
      dragStartRef.current = null;
      setMarqueeBox(null);
    };

    window.addEventListener("pointermove", handlePointerMove);
    window.addEventListener("pointerup", handlePointerUp);
    window.addEventListener("pointercancel", handlePointerUp);
    return () => {
      window.removeEventListener("pointermove", handlePointerMove);
      window.removeEventListener("pointerup", handlePointerUp);
      window.removeEventListener("pointercancel", handlePointerUp);
    };
  }, []);

  const handleListPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    const target = e.target as HTMLElement | null;
    if (target?.closest("button, input, select, a")) return;
    dragStartRef.current = {
      x: e.clientX,
      y: e.clientY,
      additive: e.ctrlKey || e.metaKey || e.shiftKey,
      baseSelected: new Set(selectedIds),
    };
    isDraggingRef.current = false;
  };

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const selectedArray = useMemo(() => Array.from(selectedIds), [selectedIds]);
  const hasSelection = selectedArray.length > 0;
  const allVisibleSelected =
    filteredFiles.length > 0 && filteredFiles.every((f) => selectedIds.has(f.id));
  const primarySelected = useMemo(
    () => files.find((f) => selectedIds.has(f.id)) ?? inspectedFile,
    [files, selectedIds, inspectedFile]
  );

  const toggleSelectAllVisible = () => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (allVisibleSelected) {
        filteredFiles.forEach((f) => next.delete(f.id));
      } else {
        filteredFiles.forEach((f) => next.add(f.id));
      }
      return next;
    });
  };

  const progressRatio =
    sealProgress && sealProgress.total > 0
      ? Math.max(0.08, Math.min(1, sealProgress.current / sealProgress.total))
      : 0.08;
  const progressPercent =
    sealProgress && sealProgress.total > 0
      ? Math.min(100, Math.round((sealProgress.current / sealProgress.total) * 100))
      : 0;

  return (
    <div
      onDragOver={(e) => {
        e.preventDefault();
      }}
      onDrop={(e) => {
        e.preventDefault();
      }}
      style={{
        width: "100%",
        height: "100%",
        backgroundColor: "#f3f1f6",
        color: "#18181b",
        display: "flex",
        flexDirection: "column",
        overflow: "hidden",
      }}
    >
      <style>{`
        .hs-vw-nav {
          transition: background-color 140ms cubic-bezier(0.22, 1, 0.36, 1), color 140ms ease;
        }
        .hs-vw-nav:hover {
          background-color: rgba(255, 255, 255, 0.72) !important;
          color: #18181b !important;
        }
        .hs-vw-row {
          transition: background 130ms cubic-bezier(0.22, 1, 0.36, 1), border-color 130ms ease;
        }
        .hs-vw-row:hover {
          background: rgba(184, 139, 42, 0.055) !important;
        }
        .hs-vw-row .hs-vw-hover-check {
          opacity: 0;
          transition: opacity 120ms ease;
        }
        .hs-vw-row:hover .hs-vw-hover-check {
          opacity: 1;
        }
        .hs-vw-row:hover .hs-vw-hover-relic {
          opacity: 0.14;
        }
        .hs-vw-icon-btn {
          transition: background-color 130ms ease, color 130ms ease, transform 130ms cubic-bezier(0.22, 1, 0.36, 1);
        }
        .hs-vw-icon-btn:hover {
          background-color: rgba(24, 24, 27, 0.06) !important;
          color: #18181b !important;
        }
        .hs-vw-panic {
          transition: transform 140ms cubic-bezier(0.22, 1, 0.36, 1), background 140ms ease;
        }
        .hs-vw-panic:hover {
          background: linear-gradient(180deg, #d8222d 0%, #b91822 100%) !important;
        }
        .hs-vw-seal-btn:hover {
          background-color: #faf8fc !important;
        }
        .hs-vw-search::placeholder {
          color: #646470;
          opacity: 0.78;
        }
        @keyframes hs-vw-inspector-in {
          from {
            opacity: 0;
            transform: translate3d(12px, 0, 0);
          }
          to {
            opacity: 1;
            transform: translate3d(0, 0, 0);
          }
        }
        .hs-vw-inspector {
          animation: hs-vw-inspector-in 210ms cubic-bezier(0.22, 1, 0.36, 1) both;
          will-change: transform, opacity;
          contain: layout style paint;
          backface-visibility: hidden;
        }
        @keyframes hs-vw-shred-backdrop {
          from { opacity: 0; }
          to { opacity: 1; }
        }
        .hs-vw-shred-backdrop {
          animation: hs-vw-shred-backdrop 180ms cubic-bezier(0.22, 1, 0.36, 1) both;
          will-change: opacity;
        }
        @media (prefers-reduced-motion: reduce) {
          .hs-vw-inspector,
          .hs-vw-nav,
          .hs-vw-row,
          .hs-vw-icon-btn,
          .hs-vw-panic {
            animation: none !important;
            transition: none !important;
          }
        }
      `}</style>

      {/* Seamless Top Chrome Directly on #f3f1f6 */}
      <header
        style={{
          height: 50,
          padding: "0 14px",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          flexShrink: 0,
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <div
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 10,
              paddingRight: 6,
            }}
          >
            <div
              style={{
                width: 32,
                height: 32,
                borderRadius: "50%",
                padding: 1.5,
                border: "1.5px solid #b88b2a",
                backgroundColor: "#ffffff",
                boxShadow: "0 2px 10px rgba(184, 139, 42, 0.22)",
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
                flexShrink: 0,
              }}
            >
              <img
                src={appLogoClean}
                alt="Heavenly Seal Emblem"
                draggable={false}
                style={{
                  width: "100%",
                  height: "100%",
                  borderRadius: "50%",
                  objectFit: "cover",
                  display: "block",
                }}
              />
            </div>

            <div style={{ display: "flex", alignItems: "baseline", gap: 7 }}>
              <span
                style={{
                  fontFamily: SERIF_FONT,
                  fontSize: 14,
                  fontWeight: 700,
                  color: "#18181b",
                  letterSpacing: "-0.015em",
                }}
              >
                Heavenly Seal
              </span>
              <span
                style={{
                  fontSize: 10.5,
                  color: "#767384",
                  letterSpacing: "0.02em",
                }}
              >
                Local Vault
              </span>
            </div>
          </div>

          <button
            type="button"
            className="hs-vw-icon-btn"
            aria-label={sidebarOpen ? "Collapse sidebar" : "Expand sidebar"}
            title={sidebarOpen ? "Collapse sidebar" : "Expand sidebar"}
            onClick={() => setSidebarOpen((v) => !v)}
            style={topIconBtnStyle}
          >
            <PanelLeft size={14} />
          </button>

          <button
            type="button"
            className="hs-vw-icon-btn"
            aria-label="Reset filter to All Files"
            title="Show All Files"
            onClick={() => setNavFilter({ kind: "all" })}
            style={{
              ...topIconBtnStyle,
              opacity: navFilter.kind === "all" ? 0.38 : 1,
            }}
          >
            <ArrowLeft size={14} />
          </button>
        </div>

        <div style={{ display: "inline-flex", alignItems: "center", gap: 10 }}>
          {files.length > 0 && (
            <div
              style={{
                display: "inline-flex",
                alignItems: "center",
                borderRadius: 9999,
                border: "1px solid rgba(184, 139, 42, 0.22)",
                backgroundColor: "rgba(255, 255, 255, 0.72)",
                overflow: "hidden",
              }}
            >
              <select
                aria-label="Sort locked files"
                value={sortField}
                onChange={(e) => setSortField(e.target.value as SortField)}
                style={{
                  height: 24,
                  padding: "0 6px 0 10px",
                  border: "none",
                  backgroundColor: "transparent",
                  color: "#52525b",
                  fontSize: 11,
                  fontWeight: 550,
                  outline: "none",
                  cursor: "pointer",
                }}
              >
                <option value="sealed_at">Date Added</option>
                <option value="original_name">Name</option>
                <option value="size_bytes">Size</option>
                <option value="category">Category</option>
              </select>
              <button
                type="button"
                onClick={() =>
                  setSortDirection((d) => (d === "asc" ? "desc" : "asc"))
                }
                aria-label="Toggle sort direction"
                title={`Sort ${sortDirection === "asc" ? "ascending" : "descending"}`}
                style={{
                  width: 24,
                  height: 24,
                  border: "none",
                  borderLeft: "1px solid rgba(24, 24, 27, 0.08)",
                  backgroundColor: "transparent",
                  color: "#646470",
                  display: "inline-flex",
                  alignItems: "center",
                  justifyContent: "center",
                  cursor: "pointer",
                }}
              >
                <ArrowUpDown size={11.5} />
              </button>
            </div>
          )}
        </div>
      </header>

      {/* Main Seamless Row: Borderless #f3f1f6 Sidebar + Recessed Ivory #ffffff Canvas */}
      <div
        style={{
          flex: 1,
          minHeight: 0,
          display: "flex",
          overflow: "hidden",
        }}
      >
        {sidebarOpen && (
          <aside
            style={{
              width: 234,
              flexShrink: 0,
              padding: "4px 0 10px 10px",
              display: "flex",
              flexDirection: "column",
              justifyContent: "space-between",
              overflow: "hidden",
            }}
          >
            <div style={{ display: "flex", flexDirection: "column", gap: 12, minHeight: 0, overflowY: "auto" }}>
              {/* Tactile Collector's Key Seal Files Trigger */}
              <div style={{ paddingRight: 10 }}>
                <button
                  type="button"
                  className="hs-press hs-vw-seal-btn"
                  onClick={() => void handleOpenFilePicker()}
                  disabled={isSealing}
                  style={{
                    width: "100%",
                    height: 36,
                    padding: "0 12px",
                    borderRadius: 9,
                    border: "1.5px solid #18181b",
                    backgroundColor: "#ffffff",
                    boxShadow: "2px 2px 0 rgba(184, 139, 42, 0.22)",
                    color: "#18181b",
                    fontSize: 12.5,
                    fontWeight: 650,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    cursor: isSealing ? "wait" : "pointer",
                    opacity: isSealing ? 0.65 : 1,
                  }}
                >
                  <span style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
                    <KeyRound size={14} strokeWidth={2.2} style={{ color: "#b88b2a" }} />
                    <span>{isSealing ? "Encrypting..." : "Lock Files"}</span>
                  </span>
                </button>
              </div>

              {/* Borderless Nav Links with Flush Right-Edge Colored Zen Vertical Bars */}
              <nav aria-label="Vault sections" style={{ display: "flex", flexDirection: "column", gap: 2 }}>
                <button
                  type="button"
                  className="hs-vw-nav"
                  onClick={() => setNavFilter({ kind: "all" })}
                  style={editorialNavStyle(navFilter.kind === "all")}
                >
                  <span style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
                    <Lock
                      size={13.5}
                      style={{
                        color: navFilter.kind === "all" ? "#e62733" : "#646470",
                      }}
                    />
                    <span>All Files</span>
                  </span>
                  <span
                    style={{
                      fontSize: 11,
                      color: navFilter.kind === "all" ? "#18181b" : "#767384",
                      fontVariantNumeric: "tabular-nums",
                    }}
                  >
                    {activeFiles.length}
                  </span>
                  <RightEdgeBar
                    color="#e62733"
                    bright={navFilter.kind === "all" || activeFiles.length > 0}
                  />
                </button>

                {CATEGORY_NAV.map((cat) => {
                  const active =
                    navFilter.kind === "category" && navFilter.category === cat.id;
                  const count = categoryCounts[cat.id];
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      className="hs-vw-nav"
                      onClick={() => setNavFilter({ kind: "category", category: cat.id })}
                      style={editorialNavStyle(active)}
                    >
                      <span style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
                        <span style={{ color: active ? cat.barColor : "#646470", display: "inline-flex" }}>
                          {cat.icon}
                        </span>
                        <span>{cat.label}</span>
                      </span>
                      <span
                        style={{
                          fontSize: 11,
                          color: active ? "#18181b" : "#767384",
                          fontVariantNumeric: "tabular-nums",
                        }}
                      >
                        {count}
                      </span>
                      <RightEdgeBar color={cat.barColor} bright={active || count > 0} />
                    </button>
                  );
                })}
              </nav>

              {/* Borderless Folders Section derived dynamically from relative_path */}
              <div style={{ paddingTop: 6 }}>
                <button
                  type="button"
                  onClick={() => setFoldersExpanded((v) => !v)}
                  style={{
                    width: "100%",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    padding: "4px 14px 4px 8px",
                    border: "none",
                    background: "transparent",
                    color: "#646470",
                    fontSize: 11.5,
                    fontWeight: 600,
                    cursor: "pointer",
                    marginBottom: 2,
                  }}
                >
                  <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
                    <Folder size={12.5} style={{ color: "#b88b2a" }} />
                    <span>Folders</span>
                  </span>
                  {foldersExpanded ? <ChevronDown size={12.5} /> : <ChevronRight size={12.5} />}
                </button>

                {foldersExpanded && (
                  <div style={{ display: "flex", flexDirection: "column", gap: 1 }}>
                    {folderGroups.length === 0 ? (
                      <div
                        style={{
                          padding: "5px 12px 5px 8px",
                          fontSize: 11.5,
                          color: "#8c8999",
                        }}
                      >
                        No folders yet
                      </div>
                    ) : (
                      folderGroups.map(([folderPath, count]) => {
                        const active =
                          navFilter.kind === "folder" && navFilter.folderPath === folderPath;
                        return (
                          <button
                            key={folderPath}
                            type="button"
                            className="hs-vw-nav"
                            onClick={() => setNavFilter({ kind: "folder", folderPath })}
                            style={editorialNavStyle(active)}
                          >
                            <span
                              style={{
                                display: "inline-flex",
                                alignItems: "center",
                                gap: 8,
                                minWidth: 0,
                              }}
                            >
                              <Folder
                                size={13}
                                style={{
                                  color: active ? "#e62733" : "#646470",
                                  flexShrink: 0,
                                }}
                              />
                              <span
                                title={folderPath}
                                style={{
                                  overflow: "hidden",
                                  textOverflow: "ellipsis",
                                  whiteSpace: "nowrap",
                                }}
                              >
                                {folderPath}
                              </span>
                            </span>
                            <span
                              style={{
                                fontSize: 11,
                                color: "#767384",
                                fontVariantNumeric: "tabular-nums",
                              }}
                            >
                              {count}
                            </span>
                            {active && <RightEdgeBar color="#e62733" bright />}
                          </button>
                        );
                      })
                    )}
                  </div>
                )}
              </div>

              {/* Trash Folder (soft-deleted encrypted items; bypassed & wiped on 4 wrong attempts) */}
              <div style={{ paddingTop: 4 }}>
                <button
                  type="button"
                  className="hs-vw-nav"
                  onClick={() => setNavFilter({ kind: "trash" })}
                  style={editorialNavStyle(isTrashView)}
                >
                  <span style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
                    <Trash2
                      size={13.5}
                      style={{
                        color: isTrashView ? "#c81e28" : "#646470",
                      }}
                    />
                    <span>Trash</span>
                  </span>
                  <span
                    style={{
                      fontSize: 11,
                      color: isTrashView ? "#c81e28" : "#767384",
                      fontVariantNumeric: "tabular-nums",
                    }}
                  >
                    {trashedFiles.length}
                  </span>
                  <RightEdgeBar
                    color="#c81e28"
                    bright={isTrashView || trashedFiles.length > 0}
                  />
                </button>
              </div>
            </div>

            {/* Bottom-Left Footer: Security + Wax-Seal Crimson Panic Seal */}
            <div style={{ display: "flex", flexDirection: "column", gap: 7, paddingTop: 8, paddingRight: 10 }}>
              <button
                type="button"
                className="hs-vw-nav"
                onClick={() => setSecurityOpen(true)}
                style={{
                  ...editorialNavStyle(false),
                  padding: "0 8px",
                  color: "#52525b",
                }}
              >
                <span style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
                  <Settings size={14} style={{ color: "#646470" }} />
                  <span>Security</span>
                </span>
                <span style={{ fontSize: 10.5, color: "#8c8999", fontFamily: "var(--font-mono)" }}>
                  DPAPI
                </span>
              </button>

              <button
                type="button"
                className="hs-press hs-vw-panic"
                onClick={onPanicLock}
                title="Panic Lock (Esc or Ctrl+Shift+L)"
                style={{
                  width: "100%",
                  height: 38,
                  padding: "0 10px",
                  borderRadius: 9,
                  border: "1.5px solid #18181b",
                  background: "linear-gradient(180deg, #ee313d 0%, #d4202b 100%)",
                  boxShadow:
                    "inset 0 0 0 1px rgba(255, 232, 184, 0.34), 2px 2px 0 rgba(24, 24, 27, 0.16)",
                  color: "#ffffff",
                  fontSize: 12.5,
                  fontWeight: 650,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  cursor: "pointer",
                }}
              >
                <span style={{ display: "inline-flex", alignItems: "center", gap: 7 }}>
                  <ShieldAlert size={14} color="#ffffff" />
                  <span>Panic Lock</span>
                </span>
                <kbd
                  style={{
                    fontFamily: "var(--font-mono)",
                    fontSize: 10,
                    fontWeight: 600,
                    padding: "2px 6px",
                    borderRadius: 5,
                    border: "1px solid rgba(255, 224, 166, 0.45)",
                    backgroundColor: "rgba(24, 24, 27, 0.3)",
                    color: "#fce7b2",
                  }}
                >
                  Esc
                </kbd>
              </button>
            </div>
          </aside>
        )}

        {/* Recessed Ivory Canvas (#ffffff) Carved Into #f3f1f6 */}
        <main
          style={{
            flex: 1,
            minWidth: 0,
            margin: sidebarOpen ? "0 10px 10px 0" : "0 10px 10px 10px",
            borderRadius: 14,
            border: "1px solid rgba(184, 139, 42, 0.22)",
            backgroundColor: "#ffffff",
            boxShadow: "0 10px 32px rgba(24, 24, 27, 0.05)",
            display: "flex",
            overflow: "hidden",
            position: "relative",
          }}
        >
          {/* Antique-Gold L Corner Filigree on ALL 4 Corners */}
          <CornerFiligree />

          {/* Main Sheet Column */}
          <div
            style={{
              flex: 1,
              minWidth: 0,
              display: "flex",
              flexDirection: "column",
              position: "relative",
              overflow: "hidden",
            }}
          >
            {/* Status Banners & Encryption Progress Strip (GPU transform scaleX) */}
            {(isSealing && sealProgress) || banner ? (
              <div
                style={{
                  position: "relative",
                  zIndex: 4,
                  padding: "12px 22px 0",
                  display: "flex",
                  flexDirection: "column",
                  gap: 8,
                  flexShrink: 0,
                }}
              >
                {isSealing && sealProgress && (
                  <div
                    style={{
                      padding: "9px 13px",
                      borderRadius: 10,
                      border: "1px solid rgba(184, 139, 42, 0.32)",
                      backgroundColor: "#fbfafc",
                      display: "flex",
                      flexDirection: "column",
                      gap: 6,
                    }}
                  >
                    <div
                      style={{
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "space-between",
                        fontSize: 12,
                        color: "#18181b",
                      }}
                    >
                      <span style={{ fontWeight: 600 }}>
                        {sealProgress.stage === "shredding"
                          ? "Shredding original:"
                          : "Encrypting:"}{" "}
                        <span style={{ color: "#9f761d" }}>{sealProgress.file_name}</span>
                      </span>
                      <span
                        style={{
                          fontFamily: "var(--font-mono)",
                          fontSize: 11,
                          color: "#646470",
                          fontVariantNumeric: "tabular-nums",
                        }}
                      >
                        {sealProgress.current}/{sealProgress.total} ({progressPercent}%)
                      </span>
                    </div>
                    <div
                      style={{
                        height: 4,
                        borderRadius: 999,
                        backgroundColor: "rgba(184, 139, 42, 0.16)",
                        overflow: "hidden",
                      }}
                    >
                      <div
                        style={{
                          width: "100%",
                          height: "100%",
                          borderRadius: 999,
                          background: "linear-gradient(90deg, #b88b2a, #e62733)",
                          transform: `scaleX(${progressRatio})`,
                          transformOrigin: "left",
                          transition: "transform 180ms cubic-bezier(0.22, 1, 0.36, 1)",
                          willChange: "transform",
                        }}
                      />
                    </div>
                  </div>
                )}

                {banner && (
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      gap: 10,
                      padding: "8px 12px",
                      borderRadius: 10,
                      border:
                        banner.kind === "error"
                          ? "1px solid rgba(230, 39, 51, 0.3)"
                          : banner.kind === "success"
                            ? "1px solid rgba(42, 134, 134, 0.32)"
                            : "1px solid rgba(184, 139, 42, 0.32)",
                      backgroundColor:
                        banner.kind === "error"
                          ? "rgba(230, 39, 51, 0.065)"
                          : banner.kind === "success"
                            ? "rgba(42, 134, 134, 0.085)"
                            : "rgba(184, 139, 42, 0.09)",
                      color:
                        banner.kind === "error"
                          ? "#b41822"
                          : banner.kind === "success"
                            ? "#1e6666"
                            : "#7c5c14",
                      fontSize: 12.5,
                      fontWeight: 550,
                    }}
                  >
                    <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                      {banner.kind === "error" ? (
                        <AlertCircle size={15} />
                      ) : (
                        <CheckCircle2 size={15} />
                      )}
                      <span>{banner.text}</span>
                    </div>
                    <button
                      type="button"
                      aria-label="Dismiss message"
                      onClick={() => setBanner(null)}
                      style={{
                        border: "none",
                        background: "transparent",
                        color: "inherit",
                        cursor: "pointer",
                        display: "flex",
                        padding: 2,
                      }}
                    >
                      <X size={14} />
                    </button>
                  </div>
                )}
              </div>
            ) : null}

            {/* Primary Viewport: Empty Sanctuary, Empty Trash, or Populated Ledger */}
            {!isTrashView && activeFiles.length === 0 ? (
              <VaultEmptyState
                onSealFiles={() => void handleOpenFilePicker()}
                isSealing={isSealing}
                isDragActive={isDragActive}
              />
            ) : (
              <div
                style={{
                  flex: 1,
                  minHeight: 0,
                  position: "relative",
                  display: "flex",
                  flexDirection: "column",
                  overflow: "hidden",
                }}
              >
                {/* Ultra-Subtle Masked Pastel Backdrop Wash */}
                <img
                  src={conceptDBackdrop}
                  alt=""
                  draggable={false}
                  style={{
                    position: "absolute",
                    top: 0,
                    right: 0,
                    width: "60%",
                    height: "56%",
                    objectFit: "cover",
                    objectPosition: "right top",
                    opacity: 0.14,
                    maskImage:
                      "radial-gradient(ellipse 84% 78% at 90% 8%, rgba(0,0,0,0.96) 0%, rgba(0,0,0,0.42) 48%, transparent 80%)",
                    WebkitMaskImage:
                      "radial-gradient(ellipse 84% 78% at 90% 8%, rgba(0,0,0,0.96) 0%, rgba(0,0,0,0.42) 48%, transparent 80%)",
                    pointerEvents: "none",
                  }}
                />
                <img
                  src={conceptDBackdrop}
                  alt=""
                  draggable={false}
                  style={{
                    position: "absolute",
                    bottom: 0,
                    left: 0,
                    width: "52%",
                    height: "48%",
                    objectFit: "cover",
                    objectPosition: "left bottom",
                    opacity: 0.09,
                    maskImage:
                      "radial-gradient(ellipse 80% 76% at 8% 92%, rgba(0,0,0,0.9) 0%, rgba(0,0,0,0.35) 44%, transparent 78%)",
                    WebkitMaskImage:
                      "radial-gradient(ellipse 80% 76% at 8% 92%, rgba(0,0,0,0.9) 0%, rgba(0,0,0,0.35) 44%, transparent 78%)",
                    pointerEvents: "none",
                  }}
                />

                {filteredFiles.length === 0 ? (
                  <div
                    style={{
                      flex: 1,
                      position: "relative",
                      zIndex: 1,
                      display: "flex",
                      flexDirection: "column",
                      alignItems: "center",
                      justifyContent: "center",
                      padding: "24px 24px 124px",
                      textAlign: "center",
                      gap: 10,
                    }}
                  >
                    {isTrashView && trashedFiles.length === 0 ? (
                      <>
                        <Trash2 size={28} style={{ color: "#8c8999" }} />
                        <div style={{ fontFamily: SERIF_FONT, fontSize: 17, fontWeight: 700, color: "#18181b" }}>
                          Trash is empty
                        </div>
                        <div style={{ fontSize: 12.5, color: "#646470", maxWidth: 360 }}>
                          Items removed from the main vault stay encrypted here until you restore or permanently shred them.
                        </div>
                      </>
                    ) : (
                      <>
                        <Search size={26} style={{ color: "#8c8999" }} />
                        <div style={{ fontFamily: SERIF_FONT, fontSize: 17, fontWeight: 700, color: "#18181b" }}>
                          No matching locked files
                        </div>
                        <div style={{ fontSize: 12.5, color: "#646470", maxWidth: 360 }}>
                          Adjust your filter or search terms to view other entries in your local vault.
                        </div>
                        <button
                          type="button"
                          className="hs-press"
                          onClick={() => {
                            setSearchQuery("");
                            setNavFilter({ kind: "all" });
                          }}
                          style={{
                            marginTop: 6,
                            height: 32,
                            padding: "0 14px",
                            borderRadius: 9999,
                            border: "1px solid rgba(184, 139, 42, 0.36)",
                            backgroundColor: "#ffffff",
                            color: "#18181b",
                            fontSize: 12,
                            fontWeight: 600,
                            cursor: "pointer",
                          }}
                        >
                          Reset Filters
                        </button>
                      </>
                    )}
                  </div>
                ) : (
                  <div
                    ref={listContainerRef}
                    onPointerDown={handleListPointerDown}
                    style={{
                      flex: 1,
                      minHeight: 0,
                      overflowY: "auto",
                      padding: "16px 22px 124px",
                      position: "relative",
                      zIndex: 1,
                      userSelect: "none",
                      touchAction: "pan-y",
                    }}
                  >
                  {marqueeBox && (
                    <div
                      aria-hidden="true"
                      style={{
                        position: "absolute",
                        left: marqueeBox.left,
                        top: marqueeBox.top,
                        width: marqueeBox.width,
                        height: marqueeBox.height,
                        border: "1.5px solid #b88b2a",
                        backgroundColor: "rgba(184, 139, 42, 0.12)",
                        borderRadius: 6,
                        pointerEvents: "none",
                        zIndex: 25,
                      }}
                    />
                  )}
                  {/* Editorial Table Header */}
                  <div
                    style={{
                      display: "grid",
                      gridTemplateColumns: hasSelection
                        ? "28px minmax(180px, 1fr) 84px 102px"
                        : "minmax(180px, 1fr) 84px 102px",
                      alignItems: "center",
                      padding: "6px 10px 9px",
                      fontSize: 11,
                      fontWeight: 600,
                      letterSpacing: "0.02em",
                      color: "#767384",
                    }}
                  >
                    {hasSelection && (
                      <button
                        type="button"
                        aria-label={allVisibleSelected ? "Deselect all visible" : "Select all visible"}
                        onClick={toggleSelectAllVisible}
                        style={{
                          border: "none",
                          padding: 0,
                          background: "transparent",
                          cursor: "pointer",
                          display: "inline-flex",
                        }}
                      >
                        <CheckboxSquare checked={allVisibleSelected} />
                      </button>
                    )}
                    <span>Name</span>
                    <span style={{ textAlign: "right" }}>Size</span>
                    <span style={{ textAlign: "right" }}>{isTrashView ? "Trashed" : "Locked"}</span>
                  </div>

                  <GoldHairlineRule />

                    <div style={{ paddingTop: 4 }}>
                      {filteredFiles.map((entry) => {
                        const isFocused = inspectedFile?.id === entry.id;
                        const isChecked = selectedIds.has(entry.id);
                        const folder = getFolderLabel(entry);
                        const leadingEdgeColor = isChecked
                          ? "#e62733"
                          : isFocused
                            ? "#b88b2a"
                            : null;

                        return (
                          <div
                            key={entry.id}
                            data-file-id={entry.id}
                            className="hs-vw-row"
                            onClick={() => {
                              if (dragJustFinishedRef.current) return;
                              setInspectedId(entry.id);
                            }}
                            onDoubleClick={() => {
                              if (dragJustFinishedRef.current) return;
                              setPreviewFile(entry);
                            }}
                            style={{
                              position: "relative",
                              display: "grid",
                              gridTemplateColumns: hasSelection
                                ? "28px minmax(180px, 1fr) 84px 102px"
                                : "minmax(180px, 1fr) 84px 102px",
                              alignItems: "center",
                              padding: "9px 10px",
                              borderRadius: 10,
                              border: isChecked
                                ? "1px solid rgba(230, 39, 51, 0.22)"
                                : isFocused
                                  ? "1px solid rgba(184, 139, 42, 0.24)"
                                  : "1px solid transparent",
                              background: isChecked
                                ? "linear-gradient(90deg, rgba(230, 39, 51, 0.085) 0%, rgba(230, 39, 51, 0.03) 100%)"
                                : isFocused
                                  ? "linear-gradient(90deg, rgba(184, 139, 42, 0.09) 0%, rgba(243, 241, 246, 0.7) 100%)"
                                  : "transparent",
                              cursor: "pointer",
                              marginTop: 3,
                              overflow: "hidden",
                            }}
                          >
                            {leadingEdgeColor && (
                              <span
                                aria-hidden="true"
                                style={{
                                  position: "absolute",
                                  left: 0,
                                  top: 8,
                                  bottom: 8,
                                  width: 2.5,
                                  borderRadius: 9999,
                                  backgroundColor: leadingEdgeColor,
                                }}
                              />
                            )}

                            {hasSelection && (
                              <button
                                type="button"
                                aria-label={`Select ${entry.original_name}`}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  toggleSelect(entry.id);
                                }}
                                style={{
                                  border: "none",
                                  padding: 0,
                                  background: "transparent",
                                  cursor: "pointer",
                                  display: "inline-flex",
                                }}
                              >
                                <CheckboxSquare checked={isChecked} />
                              </button>
                            )}

                            <div style={{ display: "flex", alignItems: "center", gap: 11, minWidth: 0 }}>
                              {!hasSelection ? (
                                <button
                                  type="button"
                                  aria-label={`Select ${entry.original_name}`}
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    toggleSelect(entry.id);
                                  }}
                                  style={{
                                    position: "relative",
                                    width: 28,
                                    height: 28,
                                    border: "none",
                                    padding: 0,
                                    background: "transparent",
                                    cursor: "pointer",
                                    display: "inline-flex",
                                    alignItems: "center",
                                    justifyContent: "center",
                                    flexShrink: 0,
                                  }}
                                >
                                  <span
                                    className="hs-vw-hover-relic"
                                    style={{
                                      display: "inline-flex",
                                      transition: "opacity 120ms ease",
                                    }}
                                  >
                                    <RelicFileBadge entry={entry} />
                                  </span>
                                  <span
                                    className="hs-vw-hover-check"
                                    style={{
                                      position: "absolute",
                                      inset: 0,
                                      display: "inline-flex",
                                      alignItems: "center",
                                      justifyContent: "center",
                                    }}
                                  >
                                    <CheckboxSquare checked={false} />
                                  </span>
                                </button>
                              ) : (
                                <RelicFileBadge entry={entry} />
                              )}

                              <div style={{ minWidth: 0 }}>
                                <div
                                  title={entry.original_name}
                                  style={{
                                    fontSize: 13,
                                    fontWeight: isFocused ? 600 : 500,
                                    color: "#18181b",
                                    whiteSpace: "nowrap",
                                    overflow: "hidden",
                                    textOverflow: "ellipsis",
                                  }}
                                >
                                  {entry.original_name}
                                </div>
                                {folder && (
                                  <div
                                    title={folder}
                                    style={{
                                      display: "inline-flex",
                                      alignItems: "center",
                                      gap: 4,
                                      fontSize: 10.5,
                                      fontFamily: "var(--font-mono)",
                                      color: "#646470",
                                      marginTop: 1,
                                      whiteSpace: "nowrap",
                                      overflow: "hidden",
                                      textOverflow: "ellipsis",
                                    }}
                                  >
                                    <Folder size={10} style={{ color: "#b88b2a", flexShrink: 0 }} />
                                    <span>{folder}</span>
                                  </div>
                                )}
                              </div>
                            </div>

                            <span
                              style={{
                                textAlign: "right",
                                fontSize: 12,
                                color: "#52525b",
                                fontVariantNumeric: "tabular-nums",
                              }}
                            >
                              {formatBytes(entry.size_bytes)}
                            </span>

                            <span
                              style={{
                                textAlign: "right",
                                fontSize: 11.5,
                                color: "#767384",
                                fontVariantNumeric: "tabular-nums",
                              }}
                            >
                              {formatShortDate(
                                isTrashView && entry.trashed_at ? entry.trashed_at : entry.sealed_at
                              )}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Floating Command / Drop Dock with Gold Sheen & Corner Pips */}
            <div
              style={{
                position: "absolute",
                bottom: 18,
                left: "50%",
                transform: "translateX(-50%)",
                width: "min(620px, calc(100% - 36px))",
                borderRadius: 15,
                border: "1px solid rgba(184, 139, 42, 0.28)",
                backgroundColor: "#f9f8fb",
                boxShadow: "0 18px 44px rgba(24, 24, 27, 0.11)",
                overflow: "hidden",
                zIndex: 10,
              }}
            >
              <div
                aria-hidden="true"
                style={{
                  height: 1.5,
                  width: "100%",
                  background:
                    "linear-gradient(90deg, transparent 4%, rgba(184, 139, 42, 0.52) 50%, transparent 96%)",
                }}
              />

              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  padding: "7px 14px",
                  borderBottom: "1px solid rgba(184, 139, 42, 0.22)",
                  backgroundColor: "#f3f1f6",
                  fontSize: 11.5,
                  color: "#646470",
                }}
              >
                <div style={{ display: "flex", alignItems: "center", gap: 9 }}>
                  <span style={{ display: "inline-flex", alignItems: "center", gap: 5 }}>
                    <Lock size={11.5} style={{ color: "#b88b2a" }} />
                    <span>AES-256-GCM</span>
                  </span>
                  <span aria-hidden="true" style={{ color: "#9c98a8" }}>&middot;</span>
                  <span style={{ display: "inline-flex", alignItems: "center", gap: 5 }}>
                    <Upload size={11.5} />
                    <span>Drop files or folders</span>
                  </span>
                </div>
                <span style={{ fontVariantNumeric: "tabular-nums" }}>
                  {isTrashView
                    ? `${trashedFiles.length} in Trash`
                    : activeFiles.length === 0
                      ? "4-Pass Wipe"
                      : `${activeFiles.length} ${activeFiles.length === 1 ? "item" : "items"} · ${formatBytes(totalVaultSize)}`}
                </span>
              </div>

              <div style={{ padding: "10px 12px 10px 14px" }}>
                <input
                  type="text"
                  className="hs-vw-search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  autoComplete="off"
                  spellCheck={false}
                  autoCorrect="off"
                  autoCapitalize="none"
                  placeholder={
                    files.length === 0
                      ? "Drop files anywhere, or search vault..."
                      : "Search locked files, folders, or extensions..."
                  }
                  aria-label="Filter locked files"
                  style={{
                    width: "100%",
                    height: 28,
                    border: "none",
                    background: "transparent",
                    color: "#18181b",
                    fontSize: 13,
                    outline: "none",
                    marginBottom: 8,
                  }}
                />

                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    gap: 8,
                  }}
                >
                  {hasSelection ? (
                    <div style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
                      <span
                        style={{
                          fontSize: 11.5,
                          fontWeight: 600,
                          color: "#18181b",
                          paddingRight: 4,
                          fontVariantNumeric: "tabular-nums",
                        }}
                      >
                        {selectedArray.length} selected
                      </span>

                      {primarySelected && (
                        <button
                          type="button"
                          onClick={() => {
                            const selectedList = filteredFiles.filter((f) =>
                              selectedIds.has(f.id)
                            );
                            const queue =
                              selectedList.length > 0 ? selectedList : filteredFiles;
                            setPreviewPlaylist(queue);
                            setPreviewFile(queue[0] ?? primarySelected);
                          }}
                          style={miniDockBtnStyle}
                        >
                          <Eye size={12} />
                          <span>
                            {selectedIds.size > 1
                              ? `Play / View (${selectedIds.size})`
                              : "Preview"}
                          </span>
                        </button>
                      )}

                      <button
                        type="button"
                        disabled={isExporting}
                        onClick={() => void handleExportFiles(selectedArray)}
                        style={{
                          ...miniDockBtnStyle,
                          opacity: isExporting ? 0.6 : 1,
                        }}
                      >
                        <Download size={12} />
                        <span>{isExporting ? "Exporting..." : "Export"}</span>
                      </button>

                      {isTrashView ? (
                        <>
                          <button
                            type="button"
                            disabled={isUpdatingTrash}
                            onClick={() => void executeRestoreFromTrash(selectedArray)}
                            style={{
                              ...miniDockBtnStyle,
                              color: "#1e6666",
                              backgroundColor: "rgba(42, 134, 134, 0.1)",
                              opacity: isUpdatingTrash ? 0.6 : 1,
                            }}
                          >
                            <RotateCcw size={12} />
                            <span>Restore</span>
                          </button>

                          <button
                            type="button"
                            disabled={isShredding}
                            onClick={() => setConfirmShredIds(selectedArray)}
                            style={{
                              ...miniDockBtnStyle,
                              color: "#c81e28",
                              backgroundColor: "rgba(230, 39, 51, 0.085)",
                            }}
                          >
                            <Flame size={12} />
                            <span>Delete Permanently</span>
                          </button>
                        </>
                      ) : (
                        <button
                          type="button"
                          disabled={isUpdatingTrash}
                          onClick={() => void executeMoveToTrash(selectedArray)}
                          style={{
                            ...miniDockBtnStyle,
                            color: "#c81e28",
                            backgroundColor: "rgba(230, 39, 51, 0.085)",
                            opacity: isUpdatingTrash ? 0.6 : 1,
                          }}
                        >
                          <Trash2 size={12} />
                          <span>Move to Trash</span>
                        </button>
                      )}

                      <button
                        type="button"
                        aria-label="Clear selection"
                        onClick={() => setSelectedIds(new Set())}
                        style={{
                          ...miniDockBtnStyle,
                          padding: "0 5px",
                          color: "#646470",
                          backgroundColor: "transparent",
                        }}
                      >
                        <X size={12} />
                      </button>
                    </div>
                  ) : isTrashView && trashedFiles.length > 0 ? (
                    <button
                      type="button"
                      disabled={isShredding}
                      onClick={() => setConfirmShredIds(trashedFiles.map((f) => f.id))}
                      style={{
                        ...miniDockBtnStyle,
                        color: "#c81e28",
                        backgroundColor: "rgba(230, 39, 51, 0.085)",
                      }}
                    >
                      <Flame size={12} />
                      <span>Empty Trash ({trashedFiles.length})</span>
                    </button>
                  ) : (
                    <span style={{ fontSize: 11.5, color: "#646470" }}>
                      {isTrashView
                        ? "Drag to select · Deleted files stay encrypted here"
                        : activeFiles.length === 0
                          ? "In-Memory Preview · Zero Temp Files"
                          : "Drag to select · Space: Quick Look · Enter: Preview"}
                    </span>
                  )}

                  <button
                    type="button"
                    className="hs-press"
                    disabled={isSealing}
                    onClick={() => void handleOpenFilePicker()}
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      gap: 6,
                      height: 31,
                      padding: "0 14px",
                      borderRadius: 9999,
                      border: "1.5px solid #b88b2a",
                      backgroundColor: "#18181b",
                      color: "#ffffff",
                      fontSize: 12,
                      fontWeight: 600,
                      cursor: isSealing ? "wait" : "pointer",
                      opacity: isSealing ? 0.65 : 1,
                      flexShrink: 0,
                      boxShadow: "0 4px 14px rgba(184, 139, 42, 0.22)",
                    }}
                  >
                    <KeyRound size={13} strokeWidth={2.2} style={{ color: "#f0cc75" }} />
                    <span>{isSealing ? "Encrypting..." : "Lock Files"}</span>
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* Spacebar-Toggled Quick Look Inspector (Live In-Memory Preview) */}
          {files.length > 0 && inspectorOpen && inspectedFile && (
            <aside
              aria-label="File quick inspector"
              data-hs-modal-open="true"
              className="hs-vw-inspector"
              style={{
                width: 294,
                flexShrink: 0,
                borderLeft: "1px solid rgba(184, 139, 42, 0.2)",
                backgroundColor: "#fbfafc",
                padding: "16px 14px",
                display: "flex",
                flexDirection: "column",
                justifyContent: "space-between",
                gap: 14,
                overflowY: "auto",
                position: "relative",
              }}
            >
              <div
                aria-hidden="true"
                style={{
                  position: "absolute",
                  inset: 0,
                  background:
                    "radial-gradient(ellipse 90% 42% at 50% 0%, rgba(184, 139, 42, 0.11) 0%, rgba(230, 39, 51, 0.03) 48%, transparent 100%)",
                  pointerEvents: "none",
                }}
              />

              <div style={{ display: "flex", flexDirection: "column", gap: 14, position: "relative", zIndex: 1 }}>
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                  }}
                >
                  <span
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      gap: 5,
                      fontSize: 11,
                      fontWeight: 600,
                      color: "#646470",
                    }}
                  >
                    <Eye size={12} style={{ color: "#b88b2a" }} />
                    <span>Quick Look (Space)</span>
                  </span>
                  <button
                    type="button"
                    aria-label="Close quick inspector"
                    onClick={() => setInspectorOpen(false)}
                    style={{
                      width: 22,
                      height: 22,
                      borderRadius: 6,
                      border: "1px solid rgba(24, 24, 27, 0.1)",
                      backgroundColor: "#ffffff",
                      color: "#646470",
                      display: "inline-flex",
                      alignItems: "center",
                      justifyContent: "center",
                      cursor: "pointer",
                    }}
                  >
                    <X size={12} />
                  </button>
                </div>

                {/* Double-Hairline Framed Live In-Memory Mini-Preview */}
                <div
                  style={{
                    borderRadius: 12,
                    border: "1px solid rgba(184, 139, 42, 0.34)",
                    backgroundColor: "#f7f5fa",
                    padding: 4,
                    boxShadow: "0 6px 18px rgba(24, 24, 27, 0.05)",
                  }}
                >
                  <div
                    style={{
                      borderRadius: 8.5,
                      border: "1px solid rgba(184, 139, 42, 0.18)",
                      backgroundColor: "#ffffff",
                      padding: 11,
                      minHeight: 132,
                      maxHeight: 184,
                      overflow: "hidden",
                      display: "flex",
                      flexDirection: "column",
                      justifyContent: "center",
                    }}
                  >
                    {quickLookData && quickLookData.fileId === inspectedFile.id && quickLookData.loading ? (
                      <div style={{ textAlign: "center", fontSize: 11.5, color: "#646470" }}>
                        Decrypting in memory...
                      </div>
                    ) : quickLookData && quickLookData.fileId === inspectedFile.id && quickLookData.imageUrl ? (
                      <img
                        src={quickLookData.imageUrl}
                        alt={inspectedFile.original_name}
                        draggable={false}
                        style={{
                          maxWidth: "100%",
                          maxHeight: 156,
                          objectFit: "contain",
                          borderRadius: 6,
                          margin: "0 auto",
                        }}
                      />
                    ) : quickLookData && quickLookData.fileId === inspectedFile.id && quickLookData.textSnippet ? (
                      <pre
                        style={{
                          margin: 0,
                          fontFamily: "var(--font-mono)",
                          fontSize: 10.5,
                          lineHeight: 1.5,
                          color: "#27272a",
                          whiteSpace: "pre-wrap",
                          overflow: "hidden",
                        }}
                      >
                        {quickLookData.textSnippet}
                      </pre>
                    ) : (
                      <div
                        style={{
                          display: "flex",
                          flexDirection: "column",
                          alignItems: "center",
                          gap: 9,
                          padding: "14px 0",
                        }}
                      >
                        <RelicFileBadge entry={inspectedFile} size={38} iconSize={18} />
                        <span style={{ fontSize: 11.5, color: "#646470" }}>
                          Encrypted In-Memory Stream
                        </span>
                      </div>
                    )}
                  </div>
                </div>

                <div>
                  <div
                    style={{
                      fontFamily: SERIF_FONT,
                      fontSize: 15,
                      fontWeight: 700,
                      color: "#18181b",
                      wordBreak: "break-word",
                      marginBottom: 3,
                    }}
                  >
                    {inspectedFile.original_name}
                  </div>
                  <div style={{ fontSize: 11.5, color: "#646470" }}>
                    {inspectedFile.mime_type}
                  </div>
                </div>

                {/* Clean hairline + FILE DETAILS */}
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 8,
                    paddingTop: 2,
                  }}
                >
                  <span
                    style={{
                      flex: 1,
                      height: 1,
                      backgroundColor: "rgba(24, 24, 27, 0.08)",
                    }}
                  />
                  <span
                    style={{
                      fontFamily: "var(--font-mono)",
                      fontSize: 9.5,
                      letterSpacing: "0.14em",
                      color: "#767384",
                      fontWeight: 600,
                      whiteSpace: "nowrap",
                    }}
                  >
                    FILE DETAILS
                  </span>
                  <span
                    style={{
                      flex: 1,
                      height: 1,
                      backgroundColor: "rgba(24, 24, 27, 0.08)",
                    }}
                  />
                </div>

                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: "82px 1fr",
                    rowGap: 9,
                    columnGap: 8,
                    fontSize: 11.5,
                    alignItems: "center",
                  }}
                >
                  <span style={{ color: "#767384" }}>Size</span>
                  <span style={{ color: "#18181b", fontWeight: 550, fontVariantNumeric: "tabular-nums" }}>
                    {formatBytes(inspectedFile.size_bytes)}
                  </span>

                  <span style={{ color: "#767384" }}>Folder</span>
                  <span
                    style={{
                      color: "#18181b",
                      fontFamily: "var(--font-mono)",
                      fontSize: 10.5,
                      wordBreak: "break-all",
                    }}
                  >
                    {getFolderLabel(inspectedFile) ?? "Root Folder"}
                  </span>

                  <span style={{ color: "#767384" }}>Locked</span>
                  <span style={{ color: "#18181b" }}>
                    {formatShortDate(inspectedFile.sealed_at)}
                  </span>

                  <span style={{ color: "#767384" }}>File Hash</span>
                  <span>
                    <span
                      style={{
                        display: "inline-block",
                        padding: "2px 7px",
                        borderRadius: 5,
                        border: "1px solid rgba(184, 139, 42, 0.26)",
                        backgroundColor: "rgba(184, 139, 42, 0.09)",
                        color: "#b88b2a",
                        fontFamily: "var(--font-mono)",
                        fontSize: 10.5,
                        fontWeight: 600,
                      }}
                    >
                      {inspectedFile.sha256_prefix}
                    </span>
                  </span>
                </div>
              </div>

              <button
                type="button"
                className="hs-press"
                onClick={() => setPreviewFile(inspectedFile)}
                style={{
                  position: "relative",
                  zIndex: 1,
                  width: "100%",
                  height: 36,
                  borderRadius: 9999,
                  border: "1.5px solid #b88b2a",
                  backgroundColor: "#ffffff",
                  boxShadow: "0 3px 12px rgba(184, 139, 42, 0.16)",
                  color: "#18181b",
                  fontSize: 12,
                  fontWeight: 650,
                  display: "inline-flex",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: 6,
                  cursor: "pointer",
                }}
              >
                <Maximize2 size={13} style={{ color: "#b88b2a" }} />
                <span>Open Fullscreen</span>
              </button>
            </aside>
          )}

          {/* Drag-and-Drop Overlay with Animated Marching-Ants Border */}
          {isDragActive && (
            <div
              style={{
                position: "absolute",
                inset: 14,
                zIndex: 40,
                borderRadius: 12,
                backgroundColor: "rgba(255, 255, 255, 0.94)",
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                justifyContent: "center",
                textAlign: "center",
                padding: 24,
                pointerEvents: "none",
                overflow: "hidden",
              }}
            >
              <svg
                aria-hidden="true"
                style={{
                  position: "absolute",
                  inset: 0,
                  width: "100%",
                  height: "100%",
                  pointerEvents: "none",
                }}
              >
                <rect
                  x="0"
                  y="0"
                  width="100%"
                  height="100%"
                  rx="12"
                  ry="12"
                  fill="none"
                  stroke="#b88b2a"
                  strokeWidth="4"
                  strokeDasharray="10 8"
                  strokeLinecap="round"
                  className="hs-marching-ants"
                />
              </svg>
              <div
                style={{
                  width: 60,
                  height: 60,
                  borderRadius: 14,
                  backgroundColor: "rgba(184, 139, 42, 0.1)",
                  border: "1px solid rgba(184, 139, 42, 0.36)",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  marginBottom: 14,
                }}
              >
                <Upload size={26} style={{ color: "#b88b2a" }} />
              </div>
              <div
                style={{
                  fontFamily: SERIF_FONT,
                  fontSize: 20,
                  fontWeight: 700,
                  color: "#18181b",
                  marginBottom: 6,
                }}
              >
                Drop files to encrypt &amp; shred originals
              </div>
              <div style={{ fontSize: 13, color: "#52525b", maxWidth: 420 }}>
                Incoming files are encrypted with AES-256-GCM while originals on disk are overwritten across 4 passes.
              </div>
            </div>
          )}
        </main>
      </div>

      {/* Shred Permanently Confirmation Modal */}
      {confirmShredIds && confirmShredIds.length > 0 && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Confirm permanent file shred"
          data-hs-modal-open="true"
          className="hs-vw-shred-backdrop"
          onClick={(e) => {
            if (e.target === e.currentTarget && !isShredding) {
              setConfirmShredIds(null);
            }
          }}
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 70,
            backgroundColor: "rgba(18, 18, 22, 0.48)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: 24,
            userSelect: "none",
          }}
        >
          <div
            className="hs-modal-enter"
            style={{
              position: "relative",
              width: "100%",
              maxWidth: 430,
              borderRadius: 16,
              border: "1px solid rgba(230, 39, 51, 0.32)",
              backgroundColor: "#ffffff",
              boxShadow: "0 24px 64px rgba(24, 24, 27, 0.24)",
              padding: "22px",
              contain: "layout style paint",
              backfaceVisibility: "hidden",
            }}
          >
            <CornerFiligree />
            <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 12 }}>
              <div
                style={{
                  width: 38,
                  height: 38,
                  borderRadius: 10,
                  backgroundColor: "rgba(230, 39, 51, 0.09)",
                  border: "1px solid rgba(230, 39, 51, 0.3)",
                  color: "#e62733",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  flexShrink: 0,
                }}
              >
                <Flame size={19} />
              </div>
              <div>
                <h2
                  style={{
                    margin: 0,
                    fontFamily: SERIF_FONT,
                    fontSize: 16,
                    fontWeight: 700,
                    color: "#18181b",
                  }}
                >
                  Shred {confirmShredIds.length}{" "}
                  {confirmShredIds.length === 1 ? "item" : "items"} permanently?
                </h2>
                <div style={{ fontSize: 12, color: "#646470", marginTop: 2 }}>
                  Irreversible 4-pass forensic overwrite
                </div>
              </div>
            </div>

            <p
              style={{
                margin: "0 0 18px",
                fontSize: 13,
                lineHeight: 1.55,
                color: "#52525b",
              }}
            >
              Sealed blobs will be overwritten with cryptographic random bytes,{" "}
              <code style={{ fontFamily: "var(--font-mono)", fontSize: 12 }}>0x00</code>,{" "}
              <code style={{ fontFamily: "var(--font-mono)", fontSize: 12 }}>0xFF</code>,
              flushed to disk, truncated, renamed, and unlinked. This cannot be undone.
            </p>

            <div style={{ display: "flex", justifyContent: "flex-end", gap: 9 }}>
              <button
                type="button"
                className="hs-press"
                disabled={isShredding}
                onClick={() => setConfirmShredIds(null)}
                style={{
                  height: 35,
                  padding: "0 15px",
                  borderRadius: 9999,
                  border: "1px solid rgba(24, 24, 27, 0.14)",
                  backgroundColor: "#ffffff",
                  color: "#18181b",
                  fontSize: 12.5,
                  fontWeight: 600,
                  cursor: isShredding ? "not-allowed" : "pointer",
                }}
              >
                Cancel
              </button>
              <button
                type="button"
                className="hs-press"
                disabled={isShredding}
                onClick={() => void executeShredFiles(confirmShredIds)}
                style={{
                  height: 35,
                  padding: "0 16px",
                  borderRadius: 9999,
                  border: "1.5px solid #18181b",
                  background: "linear-gradient(180deg, #ee313d 0%, #d4202b 100%)",
                  color: "#ffffff",
                  fontSize: 12.5,
                  fontWeight: 650,
                  cursor: isShredding ? "wait" : "pointer",
                  opacity: isShredding ? 0.7 : 1,
                }}
              >
                {isShredding ? "Shredding..." : "Shred Permanently"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* In-Memory Preview Modal (Multi-file Playlist & Slideshow) */}
      <FilePreviewModal
        file={previewFile}
        playlist={previewPlaylist.length > 0 ? previewPlaylist : filteredFiles}
        onSelectFile={(next) => setPreviewFile(next)}
        isDecoySession={isDecoySession}
        onClose={() => {
          setPreviewFile(null);
          setPreviewPlaylist([]);
        }}
        onExportFile={(f) => void handleExportFiles([f.id])}
      />

      {/* Security Settings Modal */}
      <SecuritySettingsModal
        isOpen={securityOpen}
        isDecoySession={isDecoySession}
        initInfo={initInfo}
        onClose={() => setSecurityOpen(false)}
        onAutoLockTimeoutChange={onAutoLockTimeoutChange}
        onVaultImported={(updatedFiles) => onFilesChanged(updatedFiles)}
      />
    </div>
  );
};

const RelicFileBadge: React.FC<{
  entry: VaultFileEntry;
  size?: number;
  iconSize?: number;
}> = ({ entry, size = 28, iconSize = 14 }) => {
  const tone = RELIC_TONES[entry.category];
  return (
    <span
      style={{
        position: "relative",
        width: size,
        height: size,
        borderRadius: size >= 34 ? 9 : 7,
        border: `1px solid ${tone.outerBorder}`,
        backgroundColor: tone.bg,
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "center",
        flexShrink: 0,
      }}
    >
      <span
        aria-hidden="true"
        style={{
          position: "absolute",
          inset: 2,
          borderRadius: size >= 34 ? 6.5 : 4.5,
          border: `1px solid ${tone.innerBorder}`,
          pointerEvents: "none",
        }}
      />
      {glyphForEntry(entry, tone.icon, iconSize)}
    </span>
  );
};

const GoldHairlineRule: React.FC = () => (
  <div
    aria-hidden="true"
    style={{
      height: 1,
      width: "100%",
      background:
        "linear-gradient(90deg, rgba(184, 139, 42, 0.36) 0%, rgba(184, 139, 42, 0.14) 50%, rgba(184, 139, 42, 0.36) 100%)",
    }}
  />
);

const CornerFiligree: React.FC = () => {
  const cornerBase: React.CSSProperties = {
    position: "absolute",
    width: 18,
    height: 18,
    pointerEvents: "none",
    zIndex: 4,
  };
  const stroke = "1.5px solid rgba(184, 139, 42, 0.56)";
  return (
    <>
      <span
        aria-hidden="true"
        style={{
          ...cornerBase,
          top: 9,
          left: 9,
          borderTop: stroke,
          borderLeft: stroke,
          borderTopLeftRadius: 6,
        }}
      />
      <span
        aria-hidden="true"
        style={{
          ...cornerBase,
          top: 9,
          right: 9,
          borderTop: stroke,
          borderRight: stroke,
          borderTopRightRadius: 6,
        }}
      />
      <span
        aria-hidden="true"
        style={{
          ...cornerBase,
          bottom: 9,
          left: 9,
          borderBottom: stroke,
          borderLeft: stroke,
          borderBottomLeftRadius: 6,
        }}
      />
      <span
        aria-hidden="true"
        style={{
          ...cornerBase,
          bottom: 9,
          right: 9,
          borderBottom: stroke,
          borderRight: stroke,
          borderBottomRightRadius: 6,
        }}
      />
    </>
  );
};

const RightEdgeBar: React.FC<{ color: string; bright?: boolean }> = ({
  color,
  bright = true,
}) => (
  <span
    aria-hidden="true"
    style={{
      position: "absolute",
      right: 0,
      top: "50%",
      transform: "translateY(-50%)",
      width: 3,
      height: 20,
      borderRadius: 9999,
      backgroundColor: color,
      opacity: bright ? 1 : 0.45,
      pointerEvents: "none",
    }}
  />
);

const CheckboxSquare: React.FC<{ checked: boolean }> = ({ checked }) => (
  <span
    aria-hidden="true"
    style={{
      width: 15,
      height: 15,
      borderRadius: 4,
      border: checked
        ? "1.5px solid #18181b"
        : "1.5px solid rgba(24, 24, 27, 0.28)",
      backgroundColor: checked ? "#18181b" : "#ffffff",
      color: "#ffffff",
      display: "inline-flex",
      alignItems: "center",
      justifyContent: "center",
    }}
  >
    {checked && <Check size={10.5} strokeWidth={3} />}
  </span>
);

function editorialNavStyle(active: boolean): React.CSSProperties {
  return {
    position: "relative",
    width: "100%",
    height: 30,
    padding: "0 14px 0 8px",
    borderRadius: "8px 0 0 8px",
    border: "none",
    backgroundColor: active ? "rgba(255, 255, 255, 0.88)" : "transparent",
    color: active ? "#18181b" : "#52525b",
    fontSize: 12.5,
    fontWeight: active ? 600 : 500,
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
    cursor: "pointer",
    textAlign: "left",
  };
}

const topIconBtnStyle: React.CSSProperties = {
  width: 26,
  height: 26,
  borderRadius: 6,
  border: "none",
  backgroundColor: "transparent",
  color: "#646470",
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  cursor: "pointer",
};

const miniDockBtnStyle: React.CSSProperties = {
  display: "inline-flex",
  alignItems: "center",
  gap: 5,
  height: 25,
  padding: "0 9px",
  borderRadius: 7,
  border: "none",
  backgroundColor: "rgba(24, 24, 27, 0.06)",
  color: "#18181b",
  fontSize: 11.5,
  fontWeight: 550,
  cursor: "pointer",
};
