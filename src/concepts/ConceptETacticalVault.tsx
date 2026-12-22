import React, { useEffect, useMemo, useState } from "react";
import {
  Check,
  Download,
  Eye,
  LockKeyhole,
  Maximize2,
  Settings,
  ShieldAlert,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { PrisonRealmEmblem } from "../assets/PrisonRealmEmblem";
import type { VaultFileCategory, VaultFileEntry } from "../types/vault";

export interface ConceptETacticalVaultProps {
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

type ActiveTab = "all" | VaultFileCategory;

const MONO_FONT =
  '"JetBrains Mono", "Cascadia Code", "Consolas", var(--font-mono), monospace';
const SANS_FONT = '"Inter", "Segoe UI", var(--font-sans), sans-serif';

const CARBON_BG = "#0a0a0b";
const PANEL_BG = "#111113";
const HAIRLINE = "rgba(255, 255, 255, 0.09)";
const HAIRLINE_SOFT = "rgba(255, 255, 255, 0.06)";
const BONE_WHITE = "#f5f5f4";
const MUTED_GRAY = "#73737c";
const SECONDARY_GRAY = "#a1a1aa";
const SIGNAL_VERMILION = "#ff2d20";

const CATEGORY_TABS: Array<{ id: ActiveTab; shortLabel: string }> = [
  { id: "all", shortLabel: "ALL" },
  { id: "image", shortLabel: "IMG" },
  { id: "document", shortLabel: "DOC" },
  { id: "media", shortLabel: "MEDIA" },
  { id: "other", shortLabel: "OTHER" },
];

const CATEGORY_TAG_COLOR: Record<VaultFileCategory, string> = {
  image: "#38bdf8",
  document: "#e5a93c",
  media: "#ff2d20",
  other: "#73737c",
};

function padTwo(n: number): string {
  return String(n).padStart(2, "0");
}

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

function formatIsoDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toISOString().slice(0, 10);
}

function extractFolderPath(entry: VaultFileEntry): string | null {
  const rel = entry.relative_path?.trim();
  if (!rel) return null;
  const norm = rel.replace(/\\/g, "/");
  const idx = norm.lastIndexOf("/");
  if (idx > 0) return norm.slice(0, idx);
  return norm !== entry.original_name ? norm : null;
}

function extensionBadge(entry: VaultFileEntry): string {
  const clean = entry.extension.replace(/^\./, "").trim().toUpperCase();
  return clean ? clean.slice(0, 4) : "BIN";
}

/**
 * Concept E (Swiss Industrial / Nothing OS x Prison Realm):
 * Matte carbon #0a0a0b canvas with restrained dot-matrix texture, elevated #111113
 * modular rails, razor-sharp 1px hairlines, bone-white #f5f5f4 typography,
 * tabular monospace ledger alignment, and surgical #ff2d20 Signal Vermilion accents.
 */
export const ConceptETacticalVault: React.FC<ConceptETacticalVaultProps> = ({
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
  const [activeTab, setActiveTab] = useState<ActiveTab>("all");
  const [activeFolder, setActiveFolder] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [inspectorOpen, setInspectorOpen] = useState(initialInspectorOpen);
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

  const rootCount = useMemo(
    () => files.filter((f) => extractFolderPath(f) === null).length,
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
      if (activeTab !== "all" && entry.category !== activeTab) {
        return false;
      }
      if (activeFolder === "__ROOT__") {
        if (extractFolderPath(entry) !== null) return false;
      } else if (activeFolder !== null) {
        if (extractFolderPath(entry) !== activeFolder) return false;
      }
      if (!q) return true;
      return (
        entry.original_name.toLowerCase().includes(q) ||
        (entry.relative_path?.toLowerCase().includes(q) ?? false) ||
        entry.extension.toLowerCase().includes(q) ||
        entry.mime_type.toLowerCase().includes(q)
      );
    });
  }, [files, activeTab, activeFolder, searchQuery]);

  const inspectedFile = useMemo(() => {
    if (files.length === 0) return null;
    return (
      filteredFiles.find((f) => f.id === inspectedId) ??
      files.find((f) => f.id === inspectedId) ??
      filteredFiles[0] ??
      null
    );
  }, [files, filteredFiles, inspectedId]);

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
        backgroundColor: CARBON_BG,
        color: BONE_WHITE,
        fontFamily: SANS_FONT,
        display: "flex",
        flexDirection: "column",
        overflow: "hidden",
      }}
    >
      <style>{`
        .hs-e-dir {
          transition: background-color 120ms ease, color 120ms ease;
        }
        .hs-e-dir:hover {
          background-color: rgba(255, 255, 255, 0.04) !important;
          color: #f5f5f4 !important;
        }
        .hs-e-row {
          transition: background-color 110ms ease;
        }
        .hs-e-row:hover {
          background-color: rgba(255, 255, 255, 0.035) !important;
        }
        .hs-e-row .hs-e-hover-check {
          opacity: 0;
          transition: opacity 110ms ease;
        }
        .hs-e-row:hover .hs-e-hover-check {
          opacity: 1;
        }
        .hs-e-row:hover .hs-e-hover-num {
          opacity: 0;
        }
        .hs-e-tab {
          transition: background-color 120ms ease, color 120ms ease;
        }
        .hs-e-tab:hover {
          color: #f5f5f4 !important;
        }
        .hs-e-lock:hover {
          background-color: #e02418 !important;
        }
        .hs-e-seal:hover {
          background-color: #e5e5e3 !important;
        }
        .hs-e-input::placeholder {
          color: #73737c;
          opacity: 1;
        }
      `}</style>

      {/* Top Command Strip */}
      <header
        style={{
          height: 50,
          padding: "0 16px",
          backgroundColor: PANEL_BG,
          borderBottom: `1px solid ${HAIRLINE}`,
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 16,
          flexShrink: 0,
        }}
      >
        {/* Left: Emblem + Architectural Brand Title */}
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <PrisonRealmEmblem size={24} />
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <span
              style={{
                fontFamily: MONO_FONT,
                fontSize: 12,
                fontWeight: 700,
                letterSpacing: "0.14em",
                color: BONE_WHITE,
              }}
            >
              HEAVENLY SEAL
            </span>
            <span
              aria-hidden="true"
              style={{
                width: 5,
                height: 5,
                borderRadius: 1,
                backgroundColor: SIGNAL_VERMILION,
              }}
            />
          </div>
        </div>

        {/* Center: Hardware Segmented Technical Tabs */}
        <nav
          aria-label="Payload categories"
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: 2,
            padding: 3,
            borderRadius: 7,
            backgroundColor: CARBON_BG,
            border: `1px solid ${HAIRLINE}`,
          }}
        >
          {CATEGORY_TABS.map((tab) => {
            const count =
              tab.id === "all" ? files.length : categoryCounts[tab.id];
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                className="hs-e-tab"
                onClick={() => setActiveTab(tab.id)}
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 6,
                  height: 26,
                  padding: "0 11px",
                  borderRadius: 5,
                  border: "none",
                  backgroundColor: active ? BONE_WHITE : "transparent",
                  color: active ? CARBON_BG : MUTED_GRAY,
                  fontFamily: MONO_FONT,
                  fontSize: 11,
                  fontWeight: active ? 700 : 500,
                  letterSpacing: "0.06em",
                  cursor: "pointer",
                  fontVariantNumeric: "tabular-nums",
                }}
              >
                <span>{tab.shortLabel}</span>
                <span
                  style={{
                    opacity: active ? 0.85 : 0.72,
                    fontWeight: 600,
                  }}
                >
                  {padTwo(count)}
                </span>
              </button>
            );
          })}
        </nav>

        {/* Right: Signal-Vermilion Hardware Lock Trigger */}
        <button
          type="button"
          className="hs-btn-press hs-e-lock"
          onClick={onPanicLock}
          title="Panic Seal (Esc or Ctrl+Shift+L)"
          style={{
            height: 32,
            padding: "0 12px",
            borderRadius: 6,
            border: "1px solid rgba(255, 255, 255, 0.14)",
            backgroundColor: SIGNAL_VERMILION,
            color: "#ffffff",
            fontFamily: MONO_FONT,
            fontSize: 11.5,
            fontWeight: 700,
            letterSpacing: "0.1em",
            display: "inline-flex",
            alignItems: "center",
            gap: 9,
            cursor: "pointer",
            flexShrink: 0,
          }}
        >
          <ShieldAlert size={13.5} strokeWidth={2.2} />
          <span>LOCK</span>
          <kbd
            style={{
              fontFamily: MONO_FONT,
              fontSize: 10,
              fontWeight: 600,
              padding: "2px 6px",
              borderRadius: 4,
              backgroundColor: "rgba(10, 10, 11, 0.34)",
              color: "#ffffff",
              letterSpacing: "0.06em",
            }}
          >
            ESC
          </kbd>
        </button>
      </header>

      {/* Body Grid: Telemetry Column + Swiss Blueprint Ledger + Optional Inspector */}
      <div
        style={{
          flex: 1,
          minHeight: 0,
          display: "flex",
          overflow: "hidden",
        }}
      >
        {/* Left Telemetry Column (228px) */}
        <aside
          style={{
            width: 228,
            flexShrink: 0,
            backgroundColor: PANEL_BG,
            borderRight: `1px solid ${HAIRLINE}`,
            display: "flex",
            flexDirection: "column",
            overflow: "hidden",
          }}
        >
          {/* Module 1: Directories Index */}
          <div
            style={{
              flex: 1,
              minHeight: 0,
              display: "flex",
              flexDirection: "column",
              overflow: "hidden",
            }}
          >
            <div
              style={{
                padding: "12px 14px 8px",
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                fontFamily: MONO_FONT,
                fontSize: 10,
                fontWeight: 600,
                letterSpacing: "0.12em",
                color: MUTED_GRAY,
              }}
            >
              <span>DIRECTORIES</span>
              <span>{padTwo(folderGroups.length + (rootCount > 0 ? 1 : 0))}</span>
            </div>

            <div
              style={{
                flex: 1,
                minHeight: 0,
                overflowY: "auto",
                padding: "0 0 10px",
              }}
            >
              {files.length === 0 ? (
                <div
                  style={{
                    padding: "6px 14px",
                    fontFamily: MONO_FONT,
                    fontSize: 11,
                    color: MUTED_GRAY,
                  }}
                >
                  -- NO CHAMBERS
                </div>
              ) : (
                <>
                  <DirectoryIndexRow
                    label="ALL CHAMBERS"
                    count={files.length}
                    active={activeFolder === null}
                    onClick={() => setActiveFolder(null)}
                  />
                  {rootCount > 0 && (
                    <DirectoryIndexRow
                      label="ROOT"
                      count={rootCount}
                      active={activeFolder === "__ROOT__"}
                      onClick={() => setActiveFolder("__ROOT__")}
                    />
                  )}
                  {folderGroups.map(([folderPath, count]) => (
                    <DirectoryIndexRow
                      key={folderPath}
                      label={folderPath.toUpperCase()}
                      count={count}
                      active={activeFolder === folderPath}
                      onClick={() => setActiveFolder(folderPath)}
                    />
                  ))}
                </>
              )}
            </div>
          </div>

          {/* Module 2: Minimal Archive Stats */}
          <div
            style={{
              borderTop: `1px solid ${HAIRLINE}`,
              padding: "12px 14px",
              display: "flex",
              flexDirection: "column",
              gap: 8,
            }}
          >
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                fontFamily: MONO_FONT,
                fontSize: 10,
                fontWeight: 600,
                letterSpacing: "0.12em",
                color: MUTED_GRAY,
              }}
            >
              <span>ARCHIVE STATS</span>
              <span
                aria-hidden="true"
                style={{
                  width: 5,
                  height: 5,
                  borderRadius: "50%",
                  backgroundColor: SIGNAL_VERMILION,
                }}
              />
            </div>

            <div
              style={{
                display: "grid",
                gridTemplateColumns: "1fr auto",
                rowGap: 6,
                columnGap: 8,
                fontFamily: MONO_FONT,
                fontSize: 10.5,
                fontVariantNumeric: "tabular-nums",
              }}
            >
              <span style={{ color: MUTED_GRAY }}>PAYLOADS</span>
              <span style={{ color: BONE_WHITE, fontWeight: 600 }}>
                {padTwo(files.length)} ITEMS
              </span>

              <span style={{ color: MUTED_GRAY }}>VOLUME</span>
              <span style={{ color: BONE_WHITE, fontWeight: 600 }}>
                {formatBytes(totalVaultSize).toUpperCase()}
              </span>

              <span style={{ color: MUTED_GRAY }}>CIPHER</span>
              <span style={{ color: SECONDARY_GRAY }}>AES-256-GCM</span>

              <span style={{ color: MUTED_GRAY }}>BINDING</span>
              <span style={{ color: SECONDARY_GRAY }}>DPAPI BOUND</span>
            </div>
          </div>

          {/* Module 3: Bottom Seal Action & Settings */}
          <div
            style={{
              borderTop: `1px solid ${HAIRLINE}`,
              padding: "12px",
              display: "flex",
              flexDirection: "column",
              gap: 6,
            }}
          >
            <button
              type="button"
              className="hs-btn-press hs-e-seal"
              onClick={onSealFiles}
              style={{
                width: "100%",
                height: 36,
                borderRadius: 6,
                border: "none",
                backgroundColor: BONE_WHITE,
                color: CARBON_BG,
                fontFamily: MONO_FONT,
                fontSize: 11.5,
                fontWeight: 700,
                letterSpacing: "0.1em",
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
                gap: 8,
                cursor: "pointer",
              }}
            >
              <LockKeyhole size={14} strokeWidth={2.2} />
              <span>SEAL FILES</span>
            </button>

            <button
              type="button"
              className="hs-e-dir"
              onClick={onOpenSecurity}
              style={{
                width: "100%",
                height: 30,
                padding: "0 8px",
                borderRadius: 5,
                border: "none",
                backgroundColor: "transparent",
                color: MUTED_GRAY,
                fontFamily: MONO_FONT,
                fontSize: 11,
                letterSpacing: "0.08em",
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                cursor: "pointer",
              }}
            >
              <span style={{ display: "inline-flex", alignItems: "center", gap: 7 }}>
                <Settings size={13} />
                <span>SETTINGS</span>
              </span>
              <span style={{ fontSize: 10, opacity: 0.7 }}>SYS</span>
            </button>
          </div>
        </aside>

        {/* Main Swiss Ledger / Blueprint Canvas */}
        <main
          style={{
            flex: 1,
            minWidth: 0,
            backgroundColor: CARBON_BG,
            backgroundImage:
              "radial-gradient(rgba(255, 255, 255, 0.045) 1px, transparent 1px)",
            backgroundSize: "18px 18px",
            display: "flex",
            flexDirection: "column",
            position: "relative",
            overflow: "hidden",
          }}
        >
          {files.length === 0 ? (
            /* Empty State: Calm Swiss Dot-Matrix Blueprint Crosshair + Dropzone */
            <div
              style={{
                flex: 1,
                position: "relative",
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                justifyContent: "center",
                padding: "28px",
                overflow: "hidden",
              }}
            >
              {/* Architectural Crosshair Lines */}
              <div
                aria-hidden="true"
                style={{
                  position: "absolute",
                  left: 0,
                  right: 0,
                  top: "50%",
                  height: 1,
                  backgroundColor: HAIRLINE_SOFT,
                  pointerEvents: "none",
                }}
              />
              <div
                aria-hidden="true"
                style={{
                  position: "absolute",
                  top: 0,
                  bottom: 0,
                  left: "50%",
                  width: 1,
                  backgroundColor: HAIRLINE_SOFT,
                  pointerEvents: "none",
                }}
              />

              {/* Centered Industrial Blueprint Dropzone */}
              <div
                style={{
                  position: "relative",
                  zIndex: 1,
                  width: "min(520px, 100%)",
                  padding: "36px 32px",
                  borderRadius: 8,
                  border: "1px dashed rgba(255, 255, 255, 0.16)",
                  backgroundColor: "rgba(17, 17, 19, 0.88)",
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "center",
                  textAlign: "center",
                }}
              >
                <CornerCrosshairs />

                <div style={{ marginBottom: 16 }}>
                  <PrisonRealmEmblem size={64} glow />
                </div>

                <div
                  style={{
                    fontFamily: MONO_FONT,
                    fontSize: 10,
                    letterSpacing: "0.18em",
                    color: MUTED_GRAY,
                    marginBottom: 8,
                  }}
                >
                  CHAMBER STATUS // STANDBY
                </div>

                <h1
                  style={{
                    margin: "0 0 8px",
                    fontFamily: MONO_FONT,
                    fontSize: 17,
                    fontWeight: 700,
                    letterSpacing: "0.1em",
                    color: BONE_WHITE,
                  }}
                >
                  NO SEALED PAYLOADS
                </h1>

                <p
                  style={{
                    margin: "0 0 22px",
                    maxWidth: 380,
                    fontSize: 12.5,
                    lineHeight: 1.55,
                    color: MUTED_GRAY,
                  }}
                >
                  Drop files or directories here to encrypt with AES-256-GCM and
                  securely wipe originals across 4 passes.
                </p>

                <button
                  type="button"
                  className="hs-btn-press hs-e-seal"
                  onClick={onSealFiles}
                  style={{
                    height: 36,
                    padding: "0 20px",
                    borderRadius: 999,
                    border: "none",
                    backgroundColor: BONE_WHITE,
                    color: CARBON_BG,
                    fontFamily: MONO_FONT,
                    fontSize: 11.5,
                    fontWeight: 700,
                    letterSpacing: "0.1em",
                    display: "inline-flex",
                    alignItems: "center",
                    gap: 8,
                    cursor: "pointer",
                  }}
                >
                  <Upload size={13.5} strokeWidth={2.2} />
                  <span>SEAL FILES</span>
                </button>
              </div>
            </div>
          ) : (
            /* Populated State: Razor-Sharp Swiss Tabular Ledger */
            <div
              style={{
                flex: 1,
                minHeight: 0,
                overflowY: "auto",
              }}
            >
              {/* Sticky Ledger Column Header */}
              <div
                style={{
                  position: "sticky",
                  top: 0,
                  zIndex: 2,
                  backgroundColor: PANEL_BG,
                  borderBottom: `1px solid ${HAIRLINE}`,
                  display: "grid",
                  gridTemplateColumns: hasSelection
                    ? "28px 42px 72px minmax(140px, 1fr) 136px 76px 96px"
                    : "42px 72px minmax(140px, 1fr) 144px 80px 98px",
                  alignItems: "center",
                  padding: "10px 18px",
                  fontFamily: MONO_FONT,
                  fontSize: 10,
                  fontWeight: 600,
                  letterSpacing: "0.12em",
                  color: MUTED_GRAY,
                }}
              >
                {hasSelection && <span />}
                <span>NO</span>
                <span>TYPE</span>
                <span>FILENAME</span>
                <span>CHAMBER</span>
                <span style={{ textAlign: "right" }}>SIZE</span>
                <span style={{ textAlign: "right" }}>SEALED</span>
              </div>

              {filteredFiles.length === 0 ? (
                <div
                  style={{
                    padding: "48px 18px",
                    textAlign: "center",
                    fontFamily: MONO_FONT,
                    fontSize: 12,
                    color: MUTED_GRAY,
                    letterSpacing: "0.08em",
                  }}
                >
                  NO MATCHING PAYLOADS IN CURRENT FILTER
                </div>
              ) : (
                filteredFiles.map((entry, idx) => {
                  const isFocused = inspectedFile?.id === entry.id;
                  const isChecked = selectedIds.has(entry.id);
                  const folder = extractFolderPath(entry);
                  const tagColor = CATEGORY_TAG_COLOR[entry.category];
                  return (
                    <div
                      key={entry.id}
                      className="hs-e-row"
                      onClick={() => setInspectedId(entry.id)}
                      onDoubleClick={() => onPreviewFullscreen?.(entry)}
                      style={{
                        position: "relative",
                        display: "grid",
                        gridTemplateColumns: hasSelection
                          ? "28px 42px 72px minmax(140px, 1fr) 136px 76px 96px"
                          : "42px 72px minmax(140px, 1fr) 144px 80px 98px",
                        alignItems: "center",
                        padding: "11px 18px",
                        borderBottom: `1px solid ${HAIRLINE_SOFT}`,
                        backgroundColor: isChecked
                          ? "rgba(255, 45, 32, 0.08)"
                          : isFocused
                            ? "rgba(255, 255, 255, 0.045)"
                            : "transparent",
                        cursor: "pointer",
                      }}
                    >
                      {/* Surgical Left Edge Indicator on Focused Row */}
                      {isFocused && (
                        <span
                          aria-hidden="true"
                          style={{
                            position: "absolute",
                            left: 0,
                            top: 0,
                            bottom: 0,
                            width: 2,
                            backgroundColor: SIGNAL_VERMILION,
                          }}
                        />
                      )}

                      {hasSelection ? (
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
                            alignItems: "center",
                          }}
                        >
                          <TechCheckbox checked={isChecked} />
                        </button>
                      ) : null}

                      {/* Index Column (cross-fades cleanly into checkbox on hover when 0 selected) */}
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
                            width: 24,
                            height: 18,
                            border: "none",
                            padding: 0,
                            background: "transparent",
                            cursor: "pointer",
                            display: "inline-flex",
                            alignItems: "center",
                            justifyContent: "flex-start",
                          }}
                        >
                          <span
                            className="hs-e-hover-num"
                            style={{
                              fontFamily: MONO_FONT,
                              fontSize: 11.5,
                              color: isFocused ? BONE_WHITE : MUTED_GRAY,
                              fontVariantNumeric: "tabular-nums",
                              transition: "opacity 110ms ease",
                            }}
                          >
                            {padTwo(idx + 1)}
                          </span>
                          <span
                            className="hs-e-hover-check"
                            style={{
                              position: "absolute",
                              inset: 0,
                              display: "inline-flex",
                              alignItems: "center",
                              justifyContent: "flex-start",
                            }}
                          >
                            <TechCheckbox checked={false} />
                          </span>
                        </button>
                      ) : (
                        <span
                          style={{
                            fontFamily: MONO_FONT,
                            fontSize: 11.5,
                            color: isFocused ? BONE_WHITE : MUTED_GRAY,
                            fontVariantNumeric: "tabular-nums",
                          }}
                        >
                          {padTwo(idx + 1)}
                        </span>
                      )}

                      {/* TYPE Hardware Tag */}
                      <span
                        style={{
                          display: "inline-flex",
                          alignItems: "center",
                          gap: 7,
                          fontFamily: MONO_FONT,
                          fontSize: 10.5,
                          fontWeight: 600,
                          color: SECONDARY_GRAY,
                          letterSpacing: "0.06em",
                        }}
                      >
                        <span
                          aria-hidden="true"
                          style={{
                            width: 2,
                            height: 14,
                            borderRadius: 1,
                            backgroundColor: tagColor,
                          }}
                        />
                        <span>{extensionBadge(entry)}</span>
                      </span>

                      {/* FILENAME */}
                      <span
                        style={{
                          minWidth: 0,
                          paddingRight: 10,
                          fontSize: 13,
                          fontWeight: isFocused ? 600 : 450,
                          color: BONE_WHITE,
                          whiteSpace: "nowrap",
                          overflow: "hidden",
                          textOverflow: "ellipsis",
                        }}
                      >
                        {entry.original_name}
                      </span>

                      {/* CHAMBER */}
                      <span
                        title={folder ?? "ROOT"}
                        style={{
                          minWidth: 0,
                          paddingRight: 10,
                          fontFamily: MONO_FONT,
                          fontSize: 10.5,
                          color: folder ? SECONDARY_GRAY : MUTED_GRAY,
                          whiteSpace: "nowrap",
                          overflow: "hidden",
                          textOverflow: "ellipsis",
                        }}
                      >
                        {folder ? folder.toUpperCase() : "ROOT"}
                      </span>

                      {/* SIZE */}
                      <span
                        style={{
                          textAlign: "right",
                          fontFamily: MONO_FONT,
                          fontSize: 11.5,
                          color: SECONDARY_GRAY,
                          fontVariantNumeric: "tabular-nums",
                        }}
                      >
                        {formatBytes(entry.size_bytes).toUpperCase()}
                      </span>

                      {/* SEALED */}
                      <span
                        style={{
                          textAlign: "right",
                          fontFamily: MONO_FONT,
                          fontSize: 11,
                          color: MUTED_GRAY,
                          fontVariantNumeric: "tabular-nums",
                        }}
                      >
                        {formatIsoDate(entry.sealed_at)}
                      </span>
                    </div>
                  );
                })
              )}
            </div>
          )}

          {/* Slim Fixed Bottom Status / Action Rail */}
          <div
            style={{
              height: 44,
              padding: "0 16px",
              backgroundColor: PANEL_BG,
              borderTop: `1px solid ${HAIRLINE}`,
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              gap: 12,
              flexShrink: 0,
            }}
          >
            {/* Left: Inline FILTER Input + Quick Hint */}
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: 10,
                flex: 1,
                minWidth: 0,
              }}
            >
              <span
                style={{
                  fontFamily: MONO_FONT,
                  fontSize: 10,
                  fontWeight: 600,
                  letterSpacing: "0.12em",
                  color: MUTED_GRAY,
                  flexShrink: 0,
                }}
              >
                FILTER
              </span>
              <input
                type="text"
                className="hs-e-input"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="filename, chamber, or extension..."
                aria-label="Filter sealed payloads"
                style={{
                  flex: 1,
                  minWidth: 80,
                  height: 26,
                  border: "none",
                  background: "transparent",
                  color: BONE_WHITE,
                  fontFamily: MONO_FONT,
                  fontSize: 11.5,
                  outline: "none",
                }}
              />
              {!hasSelection && files.length > 0 && (
                <span
                  style={{
                    fontFamily: MONO_FONT,
                    fontSize: 10,
                    letterSpacing: "0.08em",
                    color: MUTED_GRAY,
                    flexShrink: 0,
                  }}
                >
                  SPACE: QUICK LOOK
                </span>
              )}
            </div>

            {/* Right: Contextual Selection Batch Bar or Calm Offline Indicator */}
            {hasSelection ? (
              <div
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 6,
                  flexShrink: 0,
                }}
              >
                <span
                  style={{
                    fontFamily: MONO_FONT,
                    fontSize: 11,
                    fontWeight: 700,
                    letterSpacing: "0.08em",
                    color: BONE_WHITE,
                    paddingRight: 4,
                    fontVariantNumeric: "tabular-nums",
                  }}
                >
                  {padTwo(selectedArray.length)} SELECTED
                </span>

                {primarySelected && (
                  <button
                    type="button"
                    onClick={() => onPreviewFullscreen?.(primarySelected)}
                    style={railBtnStyle}
                  >
                    <Eye size={11.5} />
                    <span>PREVIEW</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => onExportFiles?.(selectedArray)}
                  style={railBtnStyle}
                >
                  <Download size={11.5} />
                  <span>EXPORT</span>
                </button>

                <button
                  type="button"
                  onClick={() => onShredFiles?.(selectedArray)}
                  style={{
                    ...railBtnStyle,
                    border: "1px solid rgba(255, 45, 32, 0.45)",
                    backgroundColor: "rgba(255, 45, 32, 0.14)",
                    color: "#ff6b62",
                  }}
                >
                  <Trash2 size={11.5} />
                  <span>SHRED</span>
                </button>

                <button
                  type="button"
                  aria-label="Clear selection"
                  onClick={() => setSelectedIds(new Set())}
                  style={{
                    ...railBtnStyle,
                    padding: "0 6px",
                    borderColor: "transparent",
                    backgroundColor: "transparent",
                    color: MUTED_GRAY,
                  }}
                >
                  <X size={12} />
                </button>
              </div>
            ) : (
              <div
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 7,
                  fontFamily: MONO_FONT,
                  fontSize: 10,
                  letterSpacing: "0.1em",
                  color: MUTED_GRAY,
                  flexShrink: 0,
                }}
              >
                <span
                  aria-hidden="true"
                  style={{
                    width: 5,
                    height: 5,
                    borderRadius: "50%",
                    backgroundColor: SIGNAL_VERMILION,
                  }}
                />
                <span>AES-256-GCM · OFFLINE</span>
              </div>
            )}
          </div>
        </main>

        {/* Spacebar-Toggled Swiss Technical Inspector Drawer */}
        {files.length > 0 && inspectorOpen && inspectedFile && (
          <aside
            aria-label="Technical payload inspector"
            style={{
              width: 288,
              flexShrink: 0,
              backgroundColor: PANEL_BG,
              borderLeft: `1px solid ${HAIRLINE}`,
              padding: "14px",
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
                  paddingBottom: 10,
                  borderBottom: `1px solid ${HAIRLINE_SOFT}`,
                }}
              >
                <span
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: 6,
                    fontFamily: MONO_FONT,
                    fontSize: 10,
                    fontWeight: 600,
                    letterSpacing: "0.12em",
                    color: MUTED_GRAY,
                  }}
                >
                  <span
                    aria-hidden="true"
                    style={{
                      width: 6,
                      height: 6,
                      borderRadius: 1,
                      backgroundColor: SIGNAL_VERMILION,
                    }}
                  />
                  <span>INSPECTOR // SPACE</span>
                </span>
                <button
                  type="button"
                  aria-label="Close inspector"
                  onClick={() => setInspectorOpen(false)}
                  style={{
                    width: 22,
                    height: 22,
                    borderRadius: 4,
                    border: `1px solid ${HAIRLINE}`,
                    backgroundColor: CARBON_BG,
                    color: MUTED_GRAY,
                    display: "inline-flex",
                    alignItems: "center",
                    justifyContent: "center",
                    cursor: "pointer",
                  }}
                >
                  <X size={11.5} />
                </button>
              </div>

              {/* Monospace Technical Readout Box */}
              <div
                style={{
                  borderRadius: 6,
                  border: `1px solid ${HAIRLINE}`,
                  backgroundColor: CARBON_BG,
                  padding: "12px",
                  minHeight: 132,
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
                      fontFamily: MONO_FONT,
                      fontSize: 10.5,
                      lineHeight: 1.6,
                      color: "#e4e4e7",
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
                      gap: 6,
                      fontFamily: MONO_FONT,
                      fontSize: 10.5,
                      color: SECONDARY_GRAY,
                    }}
                  >
                    <span>STREAM // IN-MEMORY</span>
                    <span style={{ color: MUTED_GRAY }}>
                      TYPE: {inspectedFile.mime_type}
                    </span>
                    <span style={{ color: MUTED_GRAY }}>
                      ZERO TEMP DISK ARTIFACTS
                    </span>
                  </div>
                )}
              </div>

              <div>
                <div
                  style={{
                    fontSize: 14,
                    fontWeight: 600,
                    color: BONE_WHITE,
                    wordBreak: "break-word",
                    marginBottom: 4,
                  }}
                >
                  {inspectedFile.original_name}
                </div>
                <div
                  style={{
                    fontFamily: MONO_FONT,
                    fontSize: 11,
                    color: MUTED_GRAY,
                  }}
                >
                  {inspectedFile.mime_type}
                </div>
              </div>

              {/* Tabular Key/Value Grid */}
              <div
                style={{
                  borderTop: `1px solid ${HAIRLINE}`,
                  paddingTop: 12,
                  display: "grid",
                  gridTemplateColumns: "80px 1fr",
                  rowGap: 8,
                  columnGap: 8,
                  fontFamily: MONO_FONT,
                  fontSize: 11,
                }}
              >
                <span style={{ color: MUTED_GRAY }}>SIZE</span>
                <span
                  style={{
                    color: BONE_WHITE,
                    fontWeight: 600,
                    fontVariantNumeric: "tabular-nums",
                  }}
                >
                  {formatBytes(inspectedFile.size_bytes).toUpperCase()}
                </span>

                <span style={{ color: MUTED_GRAY }}>CHAMBER</span>
                <span
                  style={{
                    color: BONE_WHITE,
                    wordBreak: "break-all",
                  }}
                >
                  {extractFolderPath(inspectedFile)?.toUpperCase() ?? "ROOT"}
                </span>

                <span style={{ color: MUTED_GRAY }}>HASH</span>
                <span style={{ color: BONE_WHITE }}>
                  {inspectedFile.sha256_prefix}
                </span>

                <span style={{ color: MUTED_GRAY }}>CIPHER</span>
                <span style={{ color: SECONDARY_GRAY }}>AES-256-GCM</span>

                <span style={{ color: MUTED_GRAY }}>PADDING</span>
                <span style={{ color: SECONDARY_GRAY }}>64 KiB</span>
              </div>
            </div>

            <button
              type="button"
              className="hs-btn-press"
              onClick={() => onPreviewFullscreen?.(inspectedFile)}
              style={{
                width: "100%",
                height: 36,
                borderRadius: 6,
                border: "1px solid rgba(255, 255, 255, 0.2)",
                backgroundColor: "#17171a",
                color: BONE_WHITE,
                fontFamily: MONO_FONT,
                fontSize: 11.5,
                fontWeight: 600,
                letterSpacing: "0.08em",
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
                gap: 7,
                cursor: "pointer",
              }}
            >
              <Maximize2 size={13} />
              <span>FULLSCREEN</span>
            </button>
          </aside>
        )}
      </div>
    </div>
  );
};

const DirectoryIndexRow: React.FC<{
  label: string;
  count: number;
  active: boolean;
  onClick: () => void;
}> = ({ label, count, active, onClick }) => (
  <button
    type="button"
    className="hs-e-dir"
    onClick={onClick}
    style={{
      position: "relative",
      width: "100%",
      height: 29,
      padding: "0 14px",
      border: "none",
      backgroundColor: active ? "rgba(255, 255, 255, 0.06)" : "transparent",
      color: active ? BONE_WHITE : SECONDARY_GRAY,
      fontFamily: MONO_FONT,
      fontSize: 10.5,
      fontWeight: active ? 600 : 450,
      letterSpacing: "0.05em",
      display: "flex",
      alignItems: "center",
      justifyContent: "space-between",
      gap: 8,
      cursor: "pointer",
      textAlign: "left",
    }}
  >
    {active && (
      <span
        aria-hidden="true"
        style={{
          position: "absolute",
          left: 0,
          top: 5,
          bottom: 5,
          width: 2,
          backgroundColor: SIGNAL_VERMILION,
        }}
      />
    )}
    <span
      title={label}
      style={{
        overflow: "hidden",
        textOverflow: "ellipsis",
        whiteSpace: "nowrap",
      }}
    >
      {label}
    </span>
    <span
      style={{
        color: active ? BONE_WHITE : MUTED_GRAY,
        fontVariantNumeric: "tabular-nums",
        flexShrink: 0,
      }}
    >
      {padTwo(count)}
    </span>
  </button>
);

const TechCheckbox: React.FC<{ checked: boolean }> = ({ checked }) => (
  <span
    aria-hidden="true"
    style={{
      width: 14,
      height: 14,
      borderRadius: 3,
      border: checked
        ? `1.5px solid ${BONE_WHITE}`
        : "1.5px solid rgba(255, 255, 255, 0.28)",
      backgroundColor: checked ? BONE_WHITE : "transparent",
      color: CARBON_BG,
      display: "inline-flex",
      alignItems: "center",
      justifyContent: "center",
    }}
  >
    {checked && <Check size={10} strokeWidth={3} />}
  </span>
);

const CornerCrosshairs: React.FC = () => {
  const tickStyle: React.CSSProperties = {
    position: "absolute",
    width: 10,
    height: 10,
    pointerEvents: "none",
  };
  return (
    <>
      <span
        aria-hidden="true"
        style={{
          ...tickStyle,
          top: -1,
          left: -1,
          borderTop: "1.5px solid rgba(255, 255, 255, 0.45)",
          borderLeft: "1.5px solid rgba(255, 255, 255, 0.45)",
        }}
      />
      <span
        aria-hidden="true"
        style={{
          ...tickStyle,
          top: -1,
          right: -1,
          borderTop: "1.5px solid rgba(255, 255, 255, 0.45)",
          borderRight: "1.5px solid rgba(255, 255, 255, 0.45)",
        }}
      />
      <span
        aria-hidden="true"
        style={{
          ...tickStyle,
          bottom: -1,
          left: -1,
          borderBottom: "1.5px solid rgba(255, 255, 255, 0.45)",
          borderLeft: "1.5px solid rgba(255, 255, 255, 0.45)",
        }}
      />
      <span
        aria-hidden="true"
        style={{
          ...tickStyle,
          bottom: -1,
          right: -1,
          borderBottom: "1.5px solid rgba(255, 255, 255, 0.45)",
          borderRight: "1.5px solid rgba(255, 255, 255, 0.45)",
        }}
      />
    </>
  );
};

const railBtnStyle: React.CSSProperties = {
  display: "inline-flex",
  alignItems: "center",
  gap: 5,
  height: 26,
  padding: "0 9px",
  borderRadius: 5,
  border: "1px solid rgba(255, 255, 255, 0.12)",
  backgroundColor: "#18181b",
  color: BONE_WHITE,
  fontFamily: MONO_FONT,
  fontSize: 10.5,
  fontWeight: 600,
  letterSpacing: "0.06em",
  cursor: "pointer",
};
