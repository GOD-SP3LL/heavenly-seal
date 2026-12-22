import React, { useMemo, useState } from "react";
import {
  Check,
  Download,
  Eye,
  File,
  FileCode,
  FileImage,
  FileText,
  Film,
  Folder,
  Music,
  Plus,
  Search,
  Settings,
  ShieldAlert,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import loginSceneBg from "../assets/login_scene_bg.jpg";
import { PrisonRealmEmblem } from "../assets/PrisonRealmEmblem";
import type { VaultFileCategory, VaultFileEntry } from "../types/vault";

export interface ConceptCWarmGalleryProps {
  files: VaultFileEntry[];
  initialSelectedIds?: string[];
  onSealFiles?: () => void;
  onOpenSecurity?: () => void;
  onPanicLock?: () => void;
  onPreviewFile?: (file: VaultFileEntry) => void;
  onExportFiles?: (ids: string[]) => void;
  onShredFiles?: (ids: string[]) => void;
}

type SegmentedTab = "all" | VaultFileCategory;

const SEGMENT_TABS: Array<{ id: SegmentedTab; label: string }> = [
  { id: "all", label: "All" },
  { id: "image", label: "Images" },
  { id: "document", label: "Docs" },
  { id: "media", label: "Media" },
  { id: "other", label: "Other" },
];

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

function extractFolderPath(entry: VaultFileEntry): string | null {
  const rel = entry.relative_path?.trim();
  if (!rel) return null;
  const norm = rel.replace(/\\/g, "/");
  const idx = norm.lastIndexOf("/");
  if (idx > 0) return norm.slice(0, idx);
  return norm !== entry.original_name ? norm : null;
}

function renderGalleryHero(entry: VaultFileEntry): React.ReactNode {
  const mime = entry.mime_type.toLowerCase();
  const ext = entry.extension.replace(/^\./, "").toLowerCase();

  if (entry.category === "image") {
    return (
      <div
        style={{
          width: "100%",
          height: 82,
          borderRadius: 12,
          background:
            "linear-gradient(135deg, rgba(255, 138, 92, 0.14), rgba(255, 255, 255, 0.03))",
          border: "1px solid rgba(255, 255, 255, 0.08)",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <FileImage size={24} style={{ color: "#f3c7a8" }} />
      </div>
    );
  }

  if (entry.category === "media") {
    return (
      <div
        style={{
          width: "100%",
          height: 82,
          borderRadius: 12,
          background:
            "linear-gradient(135deg, rgba(255, 255, 255, 0.05), rgba(224, 82, 56, 0.08))",
          border: "1px solid rgba(255, 255, 255, 0.08)",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          gap: 10,
        }}
      >
        {mime.startsWith("audio/") ? (
          <Music size={22} style={{ color: "#f5f2ed" }} />
        ) : (
          <Film size={22} style={{ color: "#f5f2ed" }} />
        )}
        <div style={{ display: "flex", alignItems: "center", gap: 3 }}>
          {[14, 24, 18, 28, 12, 22, 16].map((h, i) => (
            <span
              key={i}
              style={{
                width: 2.5,
                height: h,
                borderRadius: 99,
                backgroundColor: "rgba(255, 255, 255, 0.34)",
              }}
            />
          ))}
        </div>
      </div>
    );
  }

  if (entry.category === "document") {
    const isCode =
      mime.includes("json") || ["json", "md", "ts", "tsx", "rs", "py"].includes(ext);
    return (
      <div
        style={{
          width: "100%",
          height: 82,
          borderRadius: 12,
          background: "rgba(255, 255, 255, 0.03)",
          border: "1px solid rgba(255, 255, 255, 0.07)",
          padding: "12px 14px",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 7 }}>
          {isCode ? (
            <FileCode size={16} style={{ color: "#f3c7a8" }} />
          ) : (
            <FileText size={16} style={{ color: "#f3c7a8" }} />
          )}
          <span
            style={{
              fontFamily: "var(--font-mono)",
              fontSize: 9.5,
              color: "rgba(255, 255, 255, 0.52)",
              textTransform: "uppercase",
              letterSpacing: "0.04em",
            }}
          >
            {ext || "DOC"}
          </span>
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 5 }}>
          <span style={{ width: "86%", height: 3, borderRadius: 99, backgroundColor: "rgba(255, 255, 255, 0.14)" }} />
          <span style={{ width: "64%", height: 3, borderRadius: 99, backgroundColor: "rgba(255, 255, 255, 0.09)" }} />
          <span style={{ width: "74%", height: 3, borderRadius: 99, backgroundColor: "rgba(255, 255, 255, 0.07)" }} />
        </div>
      </div>
    );
  }

  return (
    <div
      style={{
        width: "100%",
        height: 82,
        borderRadius: 12,
        background: "rgba(255, 255, 255, 0.025)",
        border: "1px solid rgba(255, 255, 255, 0.07)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <File size={22} style={{ color: "#b4b7bf" }} />
    </div>
  );
}

/**
 * Concept C: Apple / Raycast style Floating Pill Dock & Warm Glass Gallery.
 * Features Image 3's subtle warm sunset ambient horizon glow behind dark frosted glass.
 */
export const ConceptCWarmGallery: React.FC<ConceptCWarmGalleryProps> = ({
  files,
  initialSelectedIds = [],
  onSealFiles,
  onOpenSecurity,
  onPanicLock,
  onPreviewFile,
  onExportFiles,
  onShredFiles,
}) => {
  const [activeTab, setActiveTab] = useState<SegmentedTab>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedIds, setSelectedIds] = useState<Set<string>>(
    () => new Set(initialSelectedIds)
  );

  const filteredFiles = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return files.filter((entry) => {
      if (activeTab !== "all" && entry.category !== activeTab) return false;
      if (!q) return true;
      return (
        entry.original_name.toLowerCase().includes(q) ||
        (entry.relative_path?.toLowerCase().includes(q) ?? false) ||
        entry.mime_type.toLowerCase().includes(q)
      );
    });
  }, [files, activeTab, searchQuery]);

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const selectedArray = useMemo(() => Array.from(selectedIds), [selectedIds]);
  const firstSelected = useMemo(
    () => files.find((f) => selectedIds.has(f.id)) ?? null,
    [files, selectedIds]
  );

  return (
    <div
      style={{
        position: "relative",
        width: "100%",
        height: "100%",
        backgroundColor: "#0b0a0a",
        padding: 14,
        display: "flex",
        overflow: "hidden",
      }}
    >
      <style>{`
        .hs-cc-card {
          transition: transform 180ms var(--ease-out), border-color 180ms var(--ease-out), background-color 180ms var(--ease-out);
        }
        .hs-cc-card:hover {
          transform: translateY(-2px);
          border-color: rgba(255, 225, 200, 0.24) !important;
          background-color: rgba(255, 255, 255, 0.068) !important;
        }
      `}</style>

      {/* Image 3 Warm Sunset Ambient Glow Backdrop */}
      <img
        src={loginSceneBg}
        alt=""
        draggable={false}
        style={{
          position: "absolute",
          inset: 0,
          width: "100%",
          height: "100%",
          objectFit: "cover",
          objectPosition: "center",
          filter: "brightness(0.62) saturate(1.06) blur(14px)",
          transform: "scale(1.06)",
          pointerEvents: "none",
        }}
      />
      <div
        aria-hidden="true"
        style={{
          position: "absolute",
          inset: 0,
          background:
            "radial-gradient(circle at 75% 32%, rgba(224, 82, 56, 0.14) 0%, rgba(12, 11, 12, 0.72) 64%, rgba(9, 9, 10, 0.9) 100%)",
          pointerEvents: "none",
        }}
      />

      {/* Main Frosted Obsidian + Warm Rim Container */}
      <div
        style={{
          position: "relative",
          zIndex: 1,
          width: "100%",
          height: "100%",
          borderRadius: 22,
          border: "1px solid rgba(255, 255, 255, 0.14)",
          background:
            "linear-gradient(155deg, rgba(19, 17, 17, 0.80) 0%, rgba(14, 13, 14, 0.84) 65%, rgba(26, 17, 15, 0.78) 100%)",
          backdropFilter: "blur(26px)",
          boxShadow:
            "0 32px 86px rgba(0, 0, 0, 0.72), inset 0 1px 0 rgba(255, 224, 200, 0.1)",
          display: "flex",
          flexDirection: "column",
          overflow: "hidden",
        }}
      >
        {/* Ultra-Minimal Floating Top Bar */}
        <header
          style={{
            padding: "16px 22px",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 14,
            flexShrink: 0,
          }}
        >
          {/* Left: Minimal Brand Mark */}
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <PrisonRealmEmblem size={23} />
            <span
              style={{
                fontSize: 14.5,
                fontWeight: 650,
                letterSpacing: "-0.02em",
                color: "#f7f4ef",
              }}
            >
              Heavenly Seal
            </span>
          </div>

          {/* Center: Floating Frosted Segmented Pill */}
          <div
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 3,
              padding: 4,
              borderRadius: 9999,
              border: "1px solid rgba(255, 255, 255, 0.11)",
              backgroundColor: "rgba(255, 255, 255, 0.045)",
              backdropFilter: "blur(16px)",
            }}
          >
            {SEGMENT_TABS.map((tab) => {
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  className="hs-btn-press"
                  onClick={() => setActiveTab(tab.id)}
                  style={{
                    height: 29,
                    padding: "0 13px",
                    borderRadius: 9999,
                    border: "none",
                    backgroundColor: active ? "rgba(255, 255, 255, 0.15)" : "transparent",
                    color: active ? "#ffffff" : "#b4b7bf",
                    fontSize: 12,
                    fontWeight: active ? 600 : 500,
                    cursor: "pointer",
                  }}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          {/* Right: Compact Search + Seal + Security + Panic */}
          <div style={{ display: "flex", alignItems: "center", justifyContent: "flex-end", gap: 8 }}>
            {files.length > 0 && (
              <div style={{ position: "relative", width: 145 }}>
                <Search
                  size={13}
                  style={{
                    position: "absolute",
                    left: 10,
                    top: "50%",
                    transform: "translateY(-50%)",
                    color: "#9aa0aa",
                    pointerEvents: "none",
                  }}
                />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search..."
                  aria-label="Search gallery"
                  style={{
                    width: "100%",
                    height: 32,
                    padding: "0 10px 0 28px",
                    borderRadius: 9999,
                    border: "1px solid rgba(255, 255, 255, 0.1)",
                    backgroundColor: "rgba(255, 255, 255, 0.045)",
                    color: "#f7f4ef",
                    fontSize: 12,
                    outline: "none",
                  }}
                />
              </div>
            )}

            <button
              type="button"
              className="hs-btn-press"
              onClick={onSealFiles}
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 6,
                height: 32,
                padding: "0 13px",
                borderRadius: 9999,
                border: "none",
                backgroundColor: "#ffffff",
                color: "#111113",
                fontSize: 12,
                fontWeight: 650,
                cursor: "pointer",
                whiteSpace: "nowrap",
              }}
            >
              <Plus size={14} strokeWidth={2.4} />
              <span>Seal</span>
            </button>

            <button
              type="button"
              className="hs-btn-press"
              onClick={onOpenSecurity}
              title="Security Settings"
              aria-label="Security Settings"
              style={{
                width: 32,
                height: 32,
                borderRadius: 9999,
                border: "1px solid rgba(255, 255, 255, 0.1)",
                backgroundColor: "rgba(255, 255, 255, 0.05)",
                color: "#e5e7eb",
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
                cursor: "pointer",
              }}
            >
              <Settings size={14} />
            </button>

            <button
              type="button"
              className="hs-btn-press"
              onClick={onPanicLock}
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 6,
                height: 32,
                padding: "0 12px",
                borderRadius: 9999,
                border: "1px solid rgba(224, 82, 56, 0.36)",
                backgroundColor: "rgba(224, 82, 56, 0.14)",
                color: "#fca599",
                fontSize: 12,
                fontWeight: 600,
                cursor: "pointer",
                whiteSpace: "nowrap",
              }}
            >
              <ShieldAlert size={13.5} style={{ color: "#e05238" }} />
              <span>Panic Seal</span>
            </button>
          </div>
        </header>

        {/* Main Gallery / Airy Empty Viewport */}
        <main
          style={{
            flex: 1,
            minHeight: 0,
            overflowY: "auto",
            padding: files.length === 0 ? "24px" : "8px 24px 96px",
            display: "flex",
            flexDirection: "column",
            justifyContent: files.length === 0 ? "center" : "flex-start",
          }}
        >
          {files.length === 0 ? (
            <div
              style={{
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                justifyContent: "center",
                textAlign: "center",
                maxWidth: 460,
                margin: "0 auto",
              }}
            >
              <div
                style={{
                  width: 80,
                  height: 80,
                  borderRadius: 24,
                  background:
                    "linear-gradient(145deg, rgba(255, 255, 255, 0.08), rgba(224, 82, 56, 0.08))",
                  border: "1px solid rgba(255, 255, 255, 0.16)",
                  boxShadow:
                    "0 20px 50px rgba(0, 0, 0, 0.55), 0 0 40px rgba(224, 82, 56, 0.12)",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  marginBottom: 22,
                }}
              >
                <PrisonRealmEmblem size={46} />
              </div>

              <h1
                style={{
                  margin: "0 0 8px",
                  fontSize: 24,
                  fontWeight: 600,
                  letterSpacing: "-0.025em",
                  color: "#f7f4ef",
                }}
              >
                Your sanctuary is clear
              </h1>
              <p
                style={{
                  margin: "0 0 24px",
                  fontSize: 13.5,
                  lineHeight: 1.55,
                  color: "rgba(247, 244, 239, 0.66)",
                }}
              >
                Drop files or folders anywhere into the window to encrypt with AES-256-GCM
                and multi-pass shred the originals.
              </p>

              <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                <button
                  type="button"
                  className="hs-btn-press"
                  onClick={onSealFiles}
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: 8,
                    height: 40,
                    padding: "0 22px",
                    borderRadius: 9999,
                    border: "none",
                    backgroundColor: "#ffffff",
                    color: "#111113",
                    fontSize: 13.5,
                    fontWeight: 650,
                    cursor: "pointer",
                    boxShadow: "0 10px 28px rgba(0, 0, 0, 0.45)",
                  }}
                >
                  <Plus size={15} strokeWidth={2.4} />
                  <span>Seal Files</span>
                </button>

                <div
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: 7,
                    height: 40,
                    padding: "0 16px",
                    borderRadius: 9999,
                    border: "1px dashed rgba(255, 255, 255, 0.2)",
                    backgroundColor: "rgba(255, 255, 255, 0.035)",
                    color: "rgba(247, 244, 239, 0.72)",
                    fontSize: 12.5,
                  }}
                >
                  <Upload size={13.5} />
                  <span>Drop anywhere</span>
                </div>
              </div>
            </div>
          ) : (
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fill, minmax(228px, 1fr))",
                gap: 14,
              }}
            >
              {filteredFiles.map((entry) => {
                const isSelected = selectedIds.has(entry.id);
                const folder = extractFolderPath(entry);
                return (
                  <div
                    key={entry.id}
                    className="hs-cc-card"
                    onClick={() => toggleSelect(entry.id)}
                    style={{
                      position: "relative",
                      borderRadius: 20,
                      border: isSelected
                        ? "1px solid rgba(255, 224, 198, 0.5)"
                        : "1px solid rgba(255, 255, 255, 0.1)",
                      backgroundColor: isSelected
                        ? "rgba(255, 255, 255, 0.095)"
                        : "rgba(255, 255, 255, 0.045)",
                      backdropFilter: "blur(20px)",
                      padding: 13,
                      cursor: "pointer",
                      display: "flex",
                      flexDirection: "column",
                      gap: 11,
                      boxShadow: "inset 0 1px 0 rgba(255, 255, 255, 0.06)",
                    }}
                  >
                    {/* Selection badge corner */}
                    <div style={{ position: "relative" }}>
                      {renderGalleryHero(entry)}
                      <span
                        aria-hidden="true"
                        style={{
                          position: "absolute",
                          top: 8,
                          right: 8,
                          width: 19,
                          height: 19,
                          borderRadius: 9999,
                          border: isSelected
                            ? "1px solid #ffffff"
                            : "1px solid rgba(255, 255, 255, 0.25)",
                          backgroundColor: isSelected
                            ? "#ffffff"
                            : "rgba(15, 14, 14, 0.55)",
                          color: "#111113",
                          display: "inline-flex",
                          alignItems: "center",
                          justifyContent: "center",
                        }}
                      >
                        {isSelected && <Check size={11.5} strokeWidth={3} />}
                      </span>
                    </div>

                    <div style={{ minWidth: 0 }}>
                      <div
                        title={entry.original_name}
                        style={{
                          fontSize: 13.5,
                          fontWeight: 600,
                          color: "#f7f4ef",
                          whiteSpace: "nowrap",
                          overflow: "hidden",
                          textOverflow: "ellipsis",
                        }}
                      >
                        {entry.original_name}
                      </div>
                      <div
                        style={{
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "space-between",
                          gap: 8,
                          marginTop: 4,
                          fontSize: 11.5,
                          color: "rgba(247, 244, 239, 0.58)",
                          fontVariantNumeric: "tabular-nums",
                        }}
                      >
                        <span>{formatBytes(entry.size_bytes)}</span>
                        {folder ? (
                          <span
                            style={{
                              display: "inline-flex",
                              alignItems: "center",
                              gap: 4,
                              padding: "1px 7px",
                              borderRadius: 9999,
                              backgroundColor: "rgba(255, 255, 255, 0.06)",
                              color: "rgba(247, 244, 239, 0.78)",
                              fontSize: 10,
                              fontFamily: "var(--font-mono)",
                              maxWidth: 128,
                              overflow: "hidden",
                              textOverflow: "ellipsis",
                              whiteSpace: "nowrap",
                            }}
                          >
                            <Folder size={9.5} style={{ flexShrink: 0 }} />
                            <span style={{ overflow: "hidden", textOverflow: "ellipsis" }}>
                              {folder}
                            </span>
                          </span>
                        ) : (
                          <span>{entry.extension.toUpperCase() || "FILE"}</span>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </main>

        {/* Crisp Floating Bottom Action Dock when items selected */}
        {selectedArray.length > 0 && (
          <div
            role="toolbar"
            aria-label="Selected files action dock"
            style={{
              position: "absolute",
              bottom: 20,
              left: "50%",
              transform: "translateX(-50%)",
              zIndex: 20,
              display: "inline-flex",
              alignItems: "center",
              gap: 6,
              padding: "6px 8px 6px 15px",
              borderRadius: 9999,
              border: "1px solid rgba(255, 255, 255, 0.16)",
              backgroundColor: "rgba(20, 18, 18, 0.88)",
              backdropFilter: "blur(24px)",
              boxShadow: "0 20px 50px rgba(0, 0, 0, 0.7)",
            }}
          >
            <span
              style={{
                fontSize: 12.5,
                fontWeight: 600,
                color: "#f7f4ef",
                marginRight: 6,
                fontVariantNumeric: "tabular-nums",
                whiteSpace: "nowrap",
              }}
            >
              {selectedArray.length} selected
            </span>

            <span
              aria-hidden="true"
              style={{ width: 1, height: 18, backgroundColor: "rgba(255, 255, 255, 0.12)" }}
            />

            {firstSelected && (
              <button
                type="button"
                className="hs-btn-press"
                onClick={() => onPreviewFile?.(firstSelected)}
                style={dockBtnStyle}
              >
                <Eye size={13.5} />
                <span>Preview</span>
              </button>
            )}

            <button
              type="button"
              className="hs-btn-press"
              onClick={() => onExportFiles?.(selectedArray)}
              style={{
                ...dockBtnStyle,
                backgroundColor: "#ffffff",
                color: "#111113",
                fontWeight: 650,
              }}
            >
              <Download size={13.5} />
              <span>Export</span>
            </button>

            <button
              type="button"
              className="hs-btn-press"
              onClick={() => onShredFiles?.(selectedArray)}
              style={{
                ...dockBtnStyle,
                backgroundColor: "rgba(224, 82, 56, 0.16)",
                border: "1px solid rgba(224, 82, 56, 0.35)",
                color: "#fca599",
              }}
            >
              <Trash2 size={13.5} />
              <span>Shred</span>
            </button>

            <button
              type="button"
              aria-label="Clear selection"
              onClick={() => setSelectedIds(new Set())}
              style={{
                width: 28,
                height: 28,
                borderRadius: 9999,
                border: "none",
                backgroundColor: "transparent",
                color: "#9aa0aa",
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
                cursor: "pointer",
              }}
            >
              <X size={14} />
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

const dockBtnStyle: React.CSSProperties = {
  display: "inline-flex",
  alignItems: "center",
  gap: 6,
  height: 30,
  padding: "0 12px",
  borderRadius: 9999,
  border: "none",
  backgroundColor: "rgba(255, 255, 255, 0.08)",
  color: "#f7f4ef",
  fontSize: 12,
  fontWeight: 550,
  cursor: "pointer",
  whiteSpace: "nowrap",
};
