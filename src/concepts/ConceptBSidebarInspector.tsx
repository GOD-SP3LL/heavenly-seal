import React, { useEffect, useMemo, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  ChevronDown,
  ChevronRight,
  Download,
  Eye,
  File,
  FileCode,
  FileImage,
  FileText,
  Film,
  Folder,
  Lock,
  LockKeyhole,
  Maximize2,
  Music,
  PanelLeft,
  Settings,
  ShieldAlert,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { PrisonRealmEmblem } from "../assets/PrisonRealmEmblem";
import type { VaultFileCategory, VaultFileEntry } from "../types/vault";

export interface ConceptBSidebarInspectorProps {
  files: VaultFileEntry[];
  initialInspectedId?: string | null;
  initialInspectorOpen?: boolean;
  initialSelectedIds?: string[];
  onSealFiles?: () => void;
  onOpenSecurity?: () => void;
  onPanicLock?: () => void;
  onPreviewFullscreen?: (file: VaultFileEntry) => void;
  onExportFiles?: (ids: string[]) => void;
  onShredFiles?: (ids: string[]) => void;
}

type NavFilter =
  | { kind: "all" }
  | { kind: "category"; category: VaultFileCategory }
  | { kind: "folder"; folderPath: string };

const CATEGORY_NAV: Array<{
  id: VaultFileCategory;
  label: string;
  barColor: string;
  icon: React.ReactNode;
}> = [
  { id: "image", label: "Images", barColor: "#34d399", icon: <FileImage size={14} /> },
  { id: "document", label: "Documents", barColor: "#818cf8", icon: <FileText size={14} /> },
  { id: "media", label: "Media", barColor: "#f472b6", icon: <Film size={14} /> },
  { id: "other", label: "Other", barColor: "#fbbf24", icon: <File size={14} /> },
];

const ALL_BAR_COLOR = "#38bdf8";

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  const units = ["KB", "MB", "GB", "TB"];
  let value = bytes / 1024;
  let idx = 0;
  while (value >= 1024 && idx < units.length - 1) {
    value /= 1024;
    idx += 1;
  }
  return `${value.toFixed(value >= 100 ? 0 : value >= 10 ? 1 : 2)} ${units[idx]}`;
}

function formatDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function extractFolderPath(entry: VaultFileEntry): string | null {
  const rel = entry.relative_path?.trim();
  if (!rel) return null;
  const norm = rel.replace(/\\/g, "/");
  const idx = norm.lastIndexOf("/");
  if (idx > 0) return norm.slice(0, idx);
  return norm !== entry.original_name ? norm : null;
}

function fileIcon(entry: VaultFileEntry, size = 15): React.ReactNode {
  const mime = entry.mime_type.toLowerCase();
  const ext = entry.extension.replace(/^\./, "").toLowerCase();
  switch (entry.category) {
    case "image":
      return <FileImage size={size} style={{ color: "#e5e7eb" }} />;
    case "media":
      return mime.startsWith("audio/") ? (
        <Music size={size} style={{ color: "#e5e7eb" }} />
      ) : (
        <Film size={size} style={{ color: "#e5e7eb" }} />
      );
    case "document":
      if (mime.includes("json") || ["json", "md", "ts", "tsx", "rs", "py"].includes(ext)) {
        return <FileCode size={size} style={{ color: "#e5e7eb" }} />;
      }
      return <FileText size={size} style={{ color: "#e5e7eb" }} />;
    default:
      return <File size={size} style={{ color: "#9ca3af" }} />;
  }
}

/**
 * Concept B (Seamless Zen Frame):
 * - Continuous #161618 outer frame with borderless sidebar and minimal top bar
 * - Zen Browser color-coded 3x20px right-edge vertical bars
 * - Solid #dc2626 Panic Seal (Esc) pinned at bottom-left
 * - Contextual checkboxes (hidden at 0 selected, revealed on hover or 1+ selected)
 * - Spacebar-toggled Quick Look Inspector pane & Enter/double-click fullscreen preview
 */
export const ConceptBSidebarInspector: React.FC<ConceptBSidebarInspectorProps> = ({
  files,
  initialInspectedId = null,
  initialInspectorOpen = false,
  initialSelectedIds = [],
  onSealFiles,
  onOpenSecurity,
  onPanicLock,
  onPreviewFullscreen,
  onExportFiles,
  onShredFiles,
}) => {
  const [navFilter, setNavFilter] = useState<NavFilter>({ kind: "all" });
  const [foldersExpanded, setFoldersExpanded] = useState(true);
  const [inspectorOpen, setInspectorOpen] = useState(initialInspectorOpen);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedIds, setSelectedIds] = useState<Set<string>>(
    () => new Set(initialSelectedIds)
  );
  const [inspectedId, setInspectedId] = useState<string | null>(
    () => initialInspectedId ?? files[0]?.id ?? null
  );

  const categoryCounts = useMemo(() => {
    const counts: Record<VaultFileCategory, number> = {
      image: 0,
      document: 0,
      media: 0,
      other: 0,
    };
    files.forEach((f) => {
      counts[f.category] += 1;
    });
    return counts;
  }, [files]);

  const totalVaultSize = useMemo(
    () => files.reduce((acc, f) => acc + f.size_bytes, 0),
    [files]
  );

  const folderGroups = useMemo(() => {
    const map = new Map<string, number>();
    files.forEach((f) => {
      const folder = extractFolderPath(f);
      if (folder) {
        map.set(folder, (map.get(folder) ?? 0) + 1);
      }
    });
    return Array.from(map.entries()).sort((a, b) => a[0].localeCompare(b[0]));
  }, [files]);

  const filteredFiles = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return files.filter((entry) => {
      if (navFilter.kind === "category" && entry.category !== navFilter.category) {
        return false;
      }
      if (navFilter.kind === "folder") {
        if (extractFolderPath(entry) !== navFilter.folderPath) return false;
      }
      if (!q) return true;
      return (
        entry.original_name.toLowerCase().includes(q) ||
        (entry.relative_path?.toLowerCase().includes(q) ?? false) ||
        entry.mime_type.toLowerCase().includes(q)
      );
    });
  }, [files, navFilter, searchQuery]);

  const inspectedFile = useMemo(() => {
    if (files.length === 0) return null;
    return (
      filteredFiles.find((f) => f.id === inspectedId) ??
      files.find((f) => f.id === inspectedId) ??
      filteredFiles[0] ??
      null
    );
  }, [files, filteredFiles, inspectedId]);

  // Spacebar toggles Quick Inspector (like macOS Finder Quick Look); Enter opens Fullscreen Preview
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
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
        onPreviewFullscreen?.(inspectedFile);
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [files.length, inspectedFile, onPreviewFullscreen]);

  const toggleChecked = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const hasSelection = selectedIds.size > 0;
  const selectedArray = useMemo(() => Array.from(selectedIds), [selectedIds]);
  const primarySelected = useMemo(
    () => files.find((f) => selectedIds.has(f.id)) ?? inspectedFile,
    [files, selectedIds, inspectedFile]
  );

  return (
    <div
      style={{
        width: "100%",
        height: "100%",
        backgroundColor: "#161618",
        display: "flex",
        flexDirection: "column",
        overflow: "hidden",
      }}
    >
      <style>{`
        .hs-z2-nav {
          transition: background-color 140ms ease, color 140ms ease;
        }
        .hs-z2-nav:hover {
          background-color: rgba(255, 255, 255, 0.045) !important;
          color: #f4f4f5 !important;
        }
        .hs-z2-row {
          transition: background-color 130ms ease;
        }
        .hs-z2-row:hover {
          background-color: rgba(255, 255, 255, 0.035) !important;
        }
        .hs-z2-row .hs-z2-hover-check {
          opacity: 0;
          transition: opacity 120ms ease;
        }
        .hs-z2-row:hover .hs-z2-hover-check {
          opacity: 1;
        }
        .hs-z2-row:hover .hs-z2-hover-icon {
          opacity: 0;
        }
        .hs-z2-icon-btn {
          transition: background-color 130ms ease, color 130ms ease;
        }
        .hs-z2-icon-btn:hover {
          background-color: rgba(255, 255, 255, 0.07) !important;
          color: #f4f4f5 !important;
        }
        .hs-z2-panic-solid {
          transition: background-color 140ms ease, transform 140ms ease;
        }
        .hs-z2-panic-solid:hover {
          background-color: #b91c1c !important;
        }
        .hs-z2-seal-btn {
          transition: background-color 140ms ease;
        }
        .hs-z2-seal-btn:hover {
          background-color: #f4f4f5 !important;
        }
      `}</style>

      {/* Seamless Minimal Top Chrome Directly on #161618 */}
      <header
        style={{
          height: 40,
          padding: "0 14px",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          flexShrink: 0,
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 4 }}>
          <div
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 6,
              paddingRight: 8,
            }}
          >
            <PrisonRealmEmblem size={17} />
            <span
              style={{
                fontSize: 12.5,
                fontWeight: 600,
                color: "#d4d7df",
                letterSpacing: "-0.01em",
              }}
            >
              Heavenly Seal
            </span>
          </div>

          <button
            type="button"
            className="hs-z2-icon-btn"
            aria-label="Sidebar"
            style={topIconBtnStyle}
          >
            <PanelLeft size={14} />
          </button>
          <button
            type="button"
            className="hs-z2-icon-btn"
            aria-label="Back"
            onClick={() => setNavFilter({ kind: "all" })}
            style={topIconBtnStyle}
          >
            <ArrowLeft size={14} />
          </button>
          <button
            type="button"
            className="hs-z2-icon-btn"
            aria-label="Forward"
            style={{ ...topIconBtnStyle, opacity: 0.4 }}
          >
            <ArrowRight size={14} />
          </button>
        </div>

        <div />
      </header>

      {/* Main Seamless Row: Borderless Sidebar (#161618) + Recessed Pure-Dark Canvas (#070709) */}
      <div
        style={{
          flex: 1,
          minHeight: 0,
          display: "flex",
          overflow: "hidden",
        }}
      >
        {/* Seamless Borderless Left Sidebar Directly on #161618 (flush right edge for Zen bars) */}
        <aside
          style={{
            width: 226,
            flexShrink: 0,
            padding: "4px 0 10px 10px",
            display: "flex",
            flexDirection: "column",
            justifyContent: "space-between",
            overflow: "hidden",
          }}
        >
          <div style={{ display: "flex", flexDirection: "column", gap: 12, minHeight: 0, overflowY: "auto" }}>
            {/* Primary Seal Action Pill */}
            <div style={{ paddingRight: 10 }}>
              <button
                type="button"
                className="hs-btn-press hs-z2-seal-btn"
                onClick={onSealFiles}
                style={{
                  width: "100%",
                  height: 34,
                  padding: "0 11px",
                  borderRadius: 8,
                  border: "none",
                  backgroundColor: "#ffffff",
                  color: "#09090b",
                  fontSize: 12.5,
                  fontWeight: 650,
                  display: "flex",
                  alignItems: "center",
                  gap: 8,
                  cursor: "pointer",
                }}
              >
                <LockKeyhole size={14} strokeWidth={2.25} />
                <span>Seal Files</span>
              </button>
            </div>

            {/* Borderless Nav Links with Flush Right-Edge Colored Vertical Bars */}
            <nav aria-label="Vault sections" style={{ display: "flex", flexDirection: "column", gap: 2 }}>
              <button
                type="button"
                className="hs-z2-nav"
                onClick={() => setNavFilter({ kind: "all" })}
                style={seamlessNavStyle(navFilter.kind === "all")}
              >
                <span style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
                  <Lock
                    size={13.5}
                    style={{ color: navFilter.kind === "all" ? "#f4f4f5" : "#9ca3af" }}
                  />
                  <span>All Sealed</span>
                </span>
                <span
                  style={{
                    fontSize: 11,
                    color: navFilter.kind === "all" ? "#d4d7df" : "#6b7280",
                    fontVariantNumeric: "tabular-nums",
                  }}
                >
                  {files.length}
                </span>
                <RightEdgeBar
                  color={ALL_BAR_COLOR}
                  bright={navFilter.kind === "all" || files.length > 0}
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
                    className="hs-z2-nav"
                    onClick={() => setNavFilter({ kind: "category", category: cat.id })}
                    style={seamlessNavStyle(active)}
                  >
                    <span style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
                      <span style={{ color: active ? "#f4f4f5" : "#9ca3af", display: "inline-flex" }}>
                        {cat.icon}
                      </span>
                      <span>{cat.label}</span>
                    </span>
                    <span
                      style={{
                        fontSize: 11,
                        color: active ? "#d4d7df" : "#6b7280",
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

            {/* Borderless Folders Section */}
            <div style={{ paddingTop: 4 }}>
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
                  color: "#6b7280",
                  fontSize: 11.5,
                  fontWeight: 500,
                  cursor: "pointer",
                  marginBottom: 2,
                }}
              >
                <span>Folders</span>
                {foldersExpanded ? <ChevronDown size={12.5} /> : <ChevronRight size={12.5} />}
              </button>

              {foldersExpanded && (
                <div style={{ display: "flex", flexDirection: "column", gap: 1 }}>
                  {folderGroups.length === 0 ? (
                    <div
                      style={{
                        padding: "5px 12px 5px 8px",
                        fontSize: 11.5,
                        color: "#525660",
                      }}
                    >
                      No dropped folders
                    </div>
                  ) : (
                    folderGroups.map(([folderPath, count]) => {
                      const active =
                        navFilter.kind === "folder" && navFilter.folderPath === folderPath;
                      return (
                        <button
                          key={folderPath}
                          type="button"
                          className="hs-z2-nav"
                          onClick={() => setNavFilter({ kind: "folder", folderPath })}
                          style={seamlessNavStyle(active)}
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
                                color: active ? "#f4f4f5" : "#9ca3af",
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
                          <span style={{ fontSize: 11, color: "#6b7280", fontVariantNumeric: "tabular-nums" }}>
                            {count}
                          </span>
                          {active && <RightEdgeBar color={ALL_BAR_COLOR} bright />}
                        </button>
                      );
                    })
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Seamless Bottom-Left Footer: Security + Solid Crimson Panic Seal */}
          <div style={{ display: "flex", flexDirection: "column", gap: 6, paddingTop: 8, paddingRight: 10 }}>
            <button
              type="button"
              className="hs-z2-nav"
              onClick={onOpenSecurity}
              style={{
                ...seamlessNavStyle(false),
                padding: "0 8px",
                marginRight: 0,
                color: "#9ca3af",
              }}
            >
              <span style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
                <Settings size={14} style={{ color: "#9ca3af" }} />
                <span>Security</span>
              </span>
              <span style={{ fontSize: 10.5, color: "#6b7280", fontFamily: "var(--font-mono)" }}>
                DPAPI
              </span>
            </button>

            <button
              type="button"
              className="hs-btn-press hs-z2-panic-solid"
              onClick={onPanicLock}
              title="Panic Seal (Esc or Ctrl+Shift+L)"
              style={{
                width: "100%",
                height: 34,
                padding: "0 10px",
                borderRadius: 8,
                border: "none",
                backgroundColor: "#dc2626",
                color: "#ffffff",
                fontSize: 12.5,
                fontWeight: 600,
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                cursor: "pointer",
                boxShadow: "0 6px 18px rgba(220, 38, 38, 0.25)",
              }}
            >
              <span style={{ display: "inline-flex", alignItems: "center", gap: 7 }}>
                <ShieldAlert size={14} color="#ffffff" />
                <span>Panic Seal</span>
              </span>
              <kbd
                style={{
                  fontFamily: "var(--font-mono)",
                  fontSize: 10,
                  padding: "2px 6px",
                  borderRadius: 5,
                  backgroundColor: "rgba(0, 0, 0, 0.24)",
                  color: "#ffffff",
                }}
              >
                Esc
              </kbd>
            </button>
          </div>
        </aside>

        {/* ONE Recessed Pure-Dark Curved Canvas Carved Into the #161618 Frame */}
        <main
          style={{
            flex: 1,
            minWidth: 0,
            margin: "0 8px 8px 0",
            borderRadius: 14,
            border: "1px solid rgba(255, 255, 255, 0.05)",
            backgroundColor: "#070709",
            display: "flex",
            overflow: "hidden",
            position: "relative",
          }}
        >
          {/* Main Column Inside Recessed Canvas */}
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
            {files.length === 0 ? (
              <div
                style={{
                  flex: 1,
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "center",
                  justifyContent: "center",
                  padding: "24px 24px 128px",
                  textAlign: "center",
                }}
              >
                <div style={{ opacity: 0.28, marginBottom: 14 }}>
                  <PrisonRealmEmblem size={58} />
                </div>
                <h1
                  style={{
                    margin: 0,
                    fontSize: 22,
                    fontWeight: 500,
                    letterSpacing: "-0.02em",
                    color: "#f4f4f5",
                  }}
                >
                  Your vault is sealed and ready
                </h1>
              </div>
            ) : (
              <div
                style={{
                  flex: 1,
                  minHeight: 0,
                  overflowY: "auto",
                  padding: "14px 20px 118px",
                }}
              >
                {/* Ultra-Clean Borderless Table Header */}
                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: hasSelection
                      ? "28px minmax(160px, 1fr) 82px 96px"
                      : "minmax(160px, 1fr) 82px 96px",
                    alignItems: "center",
                    padding: "6px 10px 10px",
                    borderBottom: "1px solid rgba(255, 255, 255, 0.05)",
                    fontSize: 11,
                    fontWeight: 550,
                    color: "#6b7280",
                  }}
                >
                  {hasSelection && <span />}
                  <span>Name</span>
                  <span style={{ textAlign: "right" }}>Size</span>
                  <span style={{ textAlign: "right" }}>Sealed</span>
                </div>

                {filteredFiles.map((entry) => {
                  const isFocused = inspectedFile?.id === entry.id;
                  const isChecked = selectedIds.has(entry.id);
                  const folder = extractFolderPath(entry);
                  return (
                    <div
                      key={entry.id}
                      className="hs-z2-row"
                      onClick={() => setInspectedId(entry.id)}
                      onDoubleClick={() => onPreviewFullscreen?.(entry)}
                      style={{
                        display: "grid",
                        gridTemplateColumns: hasSelection
                          ? "28px minmax(160px, 1fr) 82px 96px"
                          : "minmax(160px, 1fr) 82px 96px",
                        alignItems: "center",
                        padding: "10px 10px",
                        borderRadius: 9,
                        backgroundColor: isChecked
                          ? "rgba(56, 189, 248, 0.07)"
                          : isFocused
                            ? "rgba(255, 255, 255, 0.045)"
                            : "transparent",
                        cursor: "pointer",
                        marginTop: 2,
                      }}
                    >
                      {hasSelection && (
                        <button
                          type="button"
                          aria-label={`Select ${entry.original_name}`}
                          onClick={(e) => {
                            e.stopPropagation();
                            toggleChecked(entry.id);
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

                      <div style={{ display: "flex", alignItems: "center", gap: 10, minWidth: 0 }}>
                        {!hasSelection ? (
                          <button
                            type="button"
                            aria-label={`Select ${entry.original_name}`}
                            onClick={(e) => {
                              e.stopPropagation();
                              toggleChecked(entry.id);
                            }}
                            style={{
                              position: "relative",
                              width: 18,
                              height: 18,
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
                              className="hs-z2-hover-icon"
                              style={{
                                display: "inline-flex",
                                transition: "opacity 120ms ease",
                              }}
                            >
                              {fileIcon(entry, 15)}
                            </span>
                            <span
                              className="hs-z2-hover-check"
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
                          <span style={{ flexShrink: 0, display: "inline-flex" }}>
                            {fileIcon(entry, 15)}
                          </span>
                        )}

                        <div style={{ minWidth: 0 }}>
                          <div
                            style={{
                              fontSize: 13,
                              fontWeight: isFocused ? 550 : 450,
                              color: isFocused ? "#f4f4f5" : "#d4d7df",
                              whiteSpace: "nowrap",
                              overflow: "hidden",
                              textOverflow: "ellipsis",
                            }}
                          >
                            {entry.original_name}
                          </div>
                          {folder && (
                            <div
                              style={{
                                fontSize: 10.5,
                                fontFamily: "var(--font-mono)",
                                color: "#6b7280",
                                marginTop: 1,
                                whiteSpace: "nowrap",
                                overflow: "hidden",
                                textOverflow: "ellipsis",
                              }}
                            >
                              {folder}
                            </div>
                          )}
                        </div>
                      </div>

                      <span
                        style={{
                          textAlign: "right",
                          fontSize: 12,
                          color: "#9ca3af",
                          fontVariantNumeric: "tabular-nums",
                        }}
                      >
                        {formatBytes(entry.size_bytes)}
                      </span>

                      <span
                        style={{
                          textAlign: "right",
                          fontSize: 11.5,
                          color: "#6b7280",
                          fontVariantNumeric: "tabular-nums",
                        }}
                      >
                        {formatDate(entry.sealed_at)}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Floating Bottom Command / Drop Card */}
            <div
              style={{
                position: "absolute",
                bottom: 18,
                left: "50%",
                transform: "translateX(-50%)",
                width: "min(620px, calc(100% - 36px))",
                borderRadius: 14,
                border: "1px solid rgba(255, 255, 255, 0.08)",
                backgroundColor: "#161618",
                boxShadow: "0 20px 50px rgba(0, 0, 0, 0.72)",
                overflow: "hidden",
                zIndex: 10,
              }}
            >
              {/* Top Metadata Strip */}
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  padding: "7px 14px",
                  borderBottom: "1px solid rgba(255, 255, 255, 0.06)",
                  backgroundColor: "#1b1b1e",
                  fontSize: 11.5,
                  color: "#6b7280",
                }}
              >
                <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                  <span style={{ display: "inline-flex", alignItems: "center", gap: 5 }}>
                    <Lock size={11.5} />
                    <span>AES-256-GCM</span>
                  </span>
                  <span style={{ display: "inline-flex", alignItems: "center", gap: 5 }}>
                    <Upload size={11.5} />
                    <span>Drop files or folders</span>
                  </span>
                </div>
                <span style={{ fontVariantNumeric: "tabular-nums" }}>
                  {files.length === 0
                    ? "4-Pass Wipe"
                    : `${files.length} items · ${formatBytes(totalVaultSize)}`}
                </span>
              </div>

              {/* Input & Practical Contextual Action Row */}
              <div style={{ padding: "10px 12px 10px 14px" }}>
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={
                    files.length === 0
                      ? "Drop files anywhere, or filter sealed items..."
                      : "Search sealed files, folders, or extensions..."
                  }
                  aria-label="Filter sealed files"
                  style={{
                    width: "100%",
                    height: 28,
                    border: "none",
                    background: "transparent",
                    color: "#f4f4f5",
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
                  {/* Left: Contextual Selection Actions ONLY when 1+ items selected */}
                  {hasSelection ? (
                    <div style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
                      <span
                        style={{
                          fontSize: 11.5,
                          fontWeight: 600,
                          color: "#f4f4f5",
                          paddingRight: 4,
                          fontVariantNumeric: "tabular-nums",
                        }}
                      >
                        {selectedArray.length} selected
                      </span>

                      {primarySelected && (
                        <button
                          type="button"
                          onClick={() => onPreviewFullscreen?.(primarySelected)}
                          style={miniBarBtnStyle}
                        >
                          <Eye size={12} />
                          <span>Preview</span>
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => onExportFiles?.(selectedArray)}
                        style={miniBarBtnStyle}
                      >
                        <Download size={12} />
                        <span>Export</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => onShredFiles?.(selectedArray)}
                        style={{
                          ...miniBarBtnStyle,
                          color: "#fca5a5",
                        }}
                      >
                        <Trash2 size={12} />
                        <span>Shred</span>
                      </button>

                      <button
                        type="button"
                        aria-label="Clear selection"
                        onClick={() => setSelectedIds(new Set())}
                        style={{
                          ...miniBarBtnStyle,
                          padding: "0 5px",
                          color: "#6b7280",
                        }}
                      >
                        <X size={12} />
                      </button>
                    </div>
                  ) : (
                    <span style={{ fontSize: 11.5, color: "#6b7280" }}>
                      {files.length === 0
                        ? "In-Memory Preview · Zero Temp Files"
                        : "Space: Quick Look · Enter: Preview"}
                    </span>
                  )}

                  {/* Right: Crisp White Pill CTA with Seal Icon */}
                  <button
                    type="button"
                    className="hs-btn-press"
                    onClick={onSealFiles}
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      gap: 6,
                      height: 30,
                      padding: "0 13px",
                      borderRadius: 9999,
                      border: "none",
                      backgroundColor: "#ffffff",
                      color: "#09090b",
                      fontSize: 12,
                      fontWeight: 650,
                      cursor: "pointer",
                      flexShrink: 0,
                    }}
                  >
                    <LockKeyhole size={13} strokeWidth={2.3} />
                    <span>Seal Files</span>
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* Spacebar-Toggled Quick Inspector Inside #070709 Canvas */}
          {files.length > 0 && inspectorOpen && inspectedFile && (
            <aside
              aria-label="File quick inspector"
              style={{
                width: 286,
                flexShrink: 0,
                borderLeft: "1px solid rgba(255, 255, 255, 0.06)",
                padding: "16px 14px",
                display: "flex",
                flexDirection: "column",
                justifyContent: "space-between",
                gap: 14,
                overflowY: "auto",
              }}
            >
              <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                  }}
                >
                  <span style={{ fontSize: 11, fontWeight: 550, color: "#6b7280" }}>
                    Quick Look (Space)
                  </span>
                  <button
                    type="button"
                    aria-label="Close quick inspector"
                    onClick={() => setInspectorOpen(false)}
                    style={{
                      width: 22,
                      height: 22,
                      borderRadius: 6,
                      border: "none",
                      backgroundColor: "rgba(255, 255, 255, 0.05)",
                      color: "#9ca3af",
                      display: "inline-flex",
                      alignItems: "center",
                      justifyContent: "center",
                      cursor: "pointer",
                    }}
                  >
                    <X size={12} />
                  </button>
                </div>

                {/* Instant Mini-Preview */}
                <div
                  style={{
                    borderRadius: 12,
                    border: "1px solid rgba(255, 255, 255, 0.065)",
                    backgroundColor: "rgba(255, 255, 255, 0.02)",
                    padding: 12,
                    minHeight: 136,
                    display: "flex",
                    flexDirection: "column",
                    justifyContent: "center",
                  }}
                >
                  {inspectedFile.mime_type === "application/json" ||
                  inspectedFile.extension === "json" ||
                  inspectedFile.extension === "md" ? (
                    <pre
                      style={{
                        margin: 0,
                        fontFamily: "var(--font-mono)",
                        fontSize: 11,
                        lineHeight: 1.55,
                        color: "#d4d7df",
                        whiteSpace: "pre-wrap",
                      }}
                    >
                      {`{\n  "vault": "Heavenly Seal",\n  "cipher": "AES-256-GCM",\n  "padding": "64 KiB blocks",\n  "in_memory_only": true\n}`}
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
                      {fileIcon(inspectedFile, 24)}
                      <span style={{ fontSize: 11.5, color: "#9ca3af" }}>
                        Encrypted In-Memory Stream
                      </span>
                    </div>
                  )}
                </div>

                <div>
                  <div
                    style={{
                      fontSize: 13.5,
                      fontWeight: 600,
                      color: "#f4f4f5",
                      wordBreak: "break-word",
                      marginBottom: 3,
                    }}
                  >
                    {inspectedFile.original_name}
                  </div>
                  <div style={{ fontSize: 11.5, color: "#6b7280" }}>
                    {inspectedFile.mime_type}
                  </div>
                </div>

                <div
                  style={{
                    borderTop: "1px solid rgba(255, 255, 255, 0.055)",
                    paddingTop: 12,
                    display: "grid",
                    gridTemplateColumns: "80px 1fr",
                    rowGap: 8,
                    columnGap: 8,
                    fontSize: 11.5,
                  }}
                >
                  <span style={{ color: "#6b7280" }}>Size</span>
                  <span style={{ color: "#d4d7df", fontVariantNumeric: "tabular-nums" }}>
                    {formatBytes(inspectedFile.size_bytes)}
                  </span>

                  <span style={{ color: "#6b7280" }}>Folder</span>
                  <span
                    style={{
                      color: "#d4d7df",
                      fontFamily: "var(--font-mono)",
                      fontSize: 10.5,
                      wordBreak: "break-all",
                    }}
                  >
                    {extractFolderPath(inspectedFile) ?? "Vault Root"}
                  </span>

                  <span style={{ color: "#6b7280" }}>Sealed</span>
                  <span style={{ color: "#d4d7df" }}>
                    {formatDate(inspectedFile.sealed_at)}
                  </span>

                  <span style={{ color: "#6b7280" }}>SHA-256</span>
                  <span style={{ color: "#d4d7df", fontFamily: "var(--font-mono)", fontSize: 10.5 }}>
                    {inspectedFile.sha256_prefix}
                  </span>
                </div>
              </div>

              <button
                type="button"
                className="hs-btn-press"
                onClick={() => onPreviewFullscreen?.(inspectedFile)}
                style={{
                  width: "100%",
                  height: 34,
                  borderRadius: 9999,
                  border: "1px solid rgba(255, 255, 255, 0.1)",
                  backgroundColor: "rgba(255, 255, 255, 0.05)",
                  color: "#f4f4f5",
                  fontSize: 12,
                  fontWeight: 600,
                  display: "inline-flex",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: 6,
                  cursor: "pointer",
                }}
              >
                <Maximize2 size={13} />
                <span>Open Fullscreen</span>
              </button>
            </aside>
          )}
        </main>
      </div>
    </div>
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
      boxShadow: bright ? `0 0 8px ${color}66` : "none",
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
        ? "1px solid #ffffff"
        : "1px solid rgba(255, 255, 255, 0.24)",
      backgroundColor: checked ? "#ffffff" : "rgba(22, 22, 24, 0.9)",
      color: "#070709",
      display: "inline-flex",
      alignItems: "center",
      justifyContent: "center",
    }}
  >
    {checked && <Check size={10.5} strokeWidth={3} />}
  </span>
);

function seamlessNavStyle(active: boolean): React.CSSProperties {
  return {
    position: "relative",
    width: "100%",
    height: 30,
    padding: "0 14px 0 8px",
    borderRadius: "8px 0 0 8px",
    border: "none",
    backgroundColor: active ? "rgba(255, 255, 255, 0.065)" : "transparent",
    color: active ? "#f4f4f5" : "#9ca3af",
    fontSize: 12.5,
    fontWeight: active ? 550 : 450,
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
  color: "#9ca3af",
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  cursor: "pointer",
};

const miniBarBtnStyle: React.CSSProperties = {
  display: "inline-flex",
  alignItems: "center",
  gap: 5,
  height: 24,
  padding: "0 8px",
  borderRadius: 6,
  border: "none",
  backgroundColor: "rgba(255, 255, 255, 0.055)",
  color: "#d4d7df",
  fontSize: 11.5,
  fontWeight: 500,
  cursor: "pointer",
};
