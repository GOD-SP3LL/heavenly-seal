import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  Download,
  File,
  FileCode,
  FileImage,
  FileText,
  Film,
  ListVideo,
  Music,
  Repeat,
  RotateCcw,
  ShieldCheck,
  SkipForward,
  WrapText,
  X,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import {
  createPreviewObjectUrl,
  decodePreviewBytes,
  formatVaultError,
  vaultApi,
  type DecryptedPreviewPayload,
  type VaultFileEntry,
} from "../types/vault";

export interface FilePreviewModalProps {
  file: VaultFileEntry | null;
  playlist?: VaultFileEntry[];
  onSelectFile?: (file: VaultFileEntry) => void;
  isDecoySession: boolean;
  onClose: () => void;
  onExportFile: (file: VaultFileEntry) => void;
}

type PreviewKind = "image" | "text" | "pdf" | "video" | "audio" | "binary";

const SERIF_FONT = '"Georgia", "Palatino Linotype", "Book Antiqua", serif';
const MAX_INLINE_TEXT_CHARS = 1_500_000;

const KIND_TONES: Record<
  PreviewKind,
  { bg: string; outerBorder: string; innerBorder: string; icon: string }
> = {
  image: {
    bg: "rgba(42, 134, 134, 0.09)",
    outerBorder: "rgba(42, 134, 134, 0.34)",
    innerBorder: "rgba(42, 134, 134, 0.16)",
    icon: "#237373",
  },
  pdf: {
    bg: "rgba(184, 139, 42, 0.10)",
    outerBorder: "rgba(184, 139, 42, 0.38)",
    innerBorder: "rgba(184, 139, 42, 0.18)",
    icon: "#9f761d",
  },
  text: {
    bg: "rgba(184, 139, 42, 0.10)",
    outerBorder: "rgba(184, 139, 42, 0.38)",
    innerBorder: "rgba(184, 139, 42, 0.18)",
    icon: "#9f761d",
  },
  video: {
    bg: "rgba(139, 126, 200, 0.11)",
    outerBorder: "rgba(139, 126, 200, 0.38)",
    innerBorder: "rgba(139, 126, 200, 0.18)",
    icon: "#6f61b4",
  },
  audio: {
    bg: "rgba(139, 126, 200, 0.11)",
    outerBorder: "rgba(139, 126, 200, 0.38)",
    innerBorder: "rgba(139, 126, 200, 0.18)",
    icon: "#6f61b4",
  },
  binary: {
    bg: "rgba(82, 82, 91, 0.07)",
    outerBorder: "rgba(82, 82, 91, 0.25)",
    innerBorder: "rgba(82, 82, 91, 0.12)",
    icon: "#52525b",
  },
};

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  const units = ["KB", "MB", "GB", "TB"];
  let value = bytes / 1024;
  let unitIndex = 0;
  while (value >= 1024 && unitIndex < units.length - 1) {
    value /= 1024;
    unitIndex += 1;
  }
  return `${value.toFixed(value >= 100 ? 0 : value >= 10 ? 1 : 2)} ${units[unitIndex]}`;
}

function formatDateTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function detectPreviewKind(
  entry: VaultFileEntry,
  payload: DecryptedPreviewPayload
): PreviewKind {
  const mime = (payload.mime_type || entry.mime_type || "").toLowerCase();
  const ext = entry.extension.replace(/^\./, "").toLowerCase();

  if (
    mime.startsWith("image/") ||
    ["png", "jpg", "jpeg", "gif", "webp", "bmp", "svg", "ico", "avif"].includes(ext)
  ) {
    return "image";
  }

  if (mime === "application/pdf" || ext === "pdf") {
    return "pdf";
  }

  if (
    mime.startsWith("video/") ||
    ["mp4", "webm", "mov", "mkv", "m4v", "ogv"].includes(ext)
  ) {
    return "video";
  }

  if (
    mime.startsWith("audio/") ||
    ["mp3", "wav", "ogg", "flac", "m4a", "aac", "opus"].includes(ext)
  ) {
    return "audio";
  }

  if (
    payload.is_text ||
    mime.startsWith("text/") ||
    mime === "application/json" ||
    mime === "application/xml" ||
    mime === "application/javascript" ||
    [
      "txt",
      "md",
      "markdown",
      "json",
      "yaml",
      "yml",
      "toml",
      "csv",
      "log",
      "rs",
      "ts",
      "tsx",
      "js",
      "jsx",
      "py",
      "html",
      "css",
      "xml",
      "ini",
      "conf",
      "sh",
      "ps1",
      "sql",
      "env",
    ].includes(ext)
  ) {
    return "text";
  }

  return "binary";
}

function isJsonFile(entry: VaultFileEntry, payload: DecryptedPreviewPayload): boolean {
  const mime = (payload.mime_type || entry.mime_type || "").toLowerCase();
  const ext = entry.extension.replace(/^\./, "").toLowerCase();
  return mime === "application/json" || ext === "json";
}

function renderKindIcon(kind: PreviewKind, size = 17): React.ReactNode {
  const color = KIND_TONES[kind].icon;
  switch (kind) {
    case "image":
      return <FileImage size={size} strokeWidth={1.9} style={{ color }} />;
    case "pdf":
      return <FileText size={size} strokeWidth={1.9} style={{ color }} />;
    case "video":
      return <Film size={size} strokeWidth={1.9} style={{ color }} />;
    case "audio":
      return <Music size={size} strokeWidth={1.9} style={{ color }} />;
    case "text":
      return <FileCode size={size} strokeWidth={1.9} style={{ color }} />;
    default:
      return <File size={size} strokeWidth={1.9} style={{ color }} />;
  }
}

/**
 * Strictly in-memory vault File Preview modal.
 * Decodes decrypted bytes into Blob URLs in RAM and immediately revokes them on close/unmount.
 */
export const FilePreviewModal: React.FC<FilePreviewModalProps> = ({
  file,
  playlist,
  onSelectFile,
  isDecoySession,
  onClose,
  onExportFile,
}) => {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [payload, setPayload] = useState<DecryptedPreviewPayload | null>(null);
  const [objectUrl, setObjectUrl] = useState<string | null>(null);
  const [textContent, setTextContent] = useState<string | null>(null);
  const [textTruncated, setTextTruncated] = useState(false);

  const [zoomMode, setZoomMode] = useState<"fit" | number>("fit");
  const [wordWrap, setWordWrap] = useState(true);
  const [formatJson, setFormatJson] = useState(true);
  const [autoAdvance, setAutoAdvance] = useState(true);
  const [loopPlaylist, setLoopPlaylist] = useState(false);
  const [shouldAutoPlay, setShouldAutoPlay] = useState(false);
  const [showQueueStrip, setShowQueueStrip] = useState(true);

  const revokeRef = useRef<(() => void) | null>(null);

  const effectivePlaylist = useMemo(() => {
    if (playlist && playlist.length > 0) return playlist;
    return file ? [file] : [];
  }, [playlist, file]);

  const currentIndex = useMemo(() => {
    if (!file) return -1;
    return effectivePlaylist.findIndex((item) => item.id === file.id);
  }, [effectivePlaylist, file]);

  const hasPlaylist = Boolean(onSelectFile && effectivePlaylist.length > 1 && currentIndex >= 0);
  const canPrev = hasPlaylist && (currentIndex > 0 || loopPlaylist);
  const canNext =
    hasPlaylist && (currentIndex < effectivePlaylist.length - 1 || loopPlaylist);

  const goToIndex = (targetIdx: number, triggeredByMediaEnd = false) => {
    if (!hasPlaylist || !onSelectFile) return;
    const len = effectivePlaylist.length;
    let nextIdx = targetIdx;
    if (loopPlaylist) {
      nextIdx = ((targetIdx % len) + len) % len;
    } else if (targetIdx < 0 || targetIdx >= len) {
      return;
    }
    const nextFile = effectivePlaylist[nextIdx];
    if (!nextFile || (file && nextFile.id === file.id)) return;
    setShouldAutoPlay(triggeredByMediaEnd || shouldAutoPlay);
    onSelectFile(nextFile);
  };

  const handleMediaEnded = () => {
    if (!autoAdvance || !hasPlaylist) return;
    if (currentIndex < effectivePlaylist.length - 1) {
      goToIndex(currentIndex + 1, true);
    } else if (loopPlaylist) {
      goToIndex(0, true);
    }
  };

  // Keyboard arrow navigation (Left / Right) across playlist images, videos & files
  useEffect(() => {
    if (!file || !hasPlaylist) return undefined;
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable)
      ) {
        return;
      }
      if (e.key === "ArrowLeft") {
        e.preventDefault();
        goToIndex(currentIndex - 1);
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        goToIndex(currentIndex + 1);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  });

  const revokeActiveResources = () => {
    if (revokeRef.current) {
      revokeRef.current();
      revokeRef.current = null;
    }
    setObjectUrl(null);
    setTextContent(null);
    setTextTruncated(false);
    setPayload(null);
  };

  useEffect(() => {
    if (!file) {
      revokeActiveResources();
      setError(null);
      setLoading(false);
      return;
    }

    const targetFile = file;
    let cancelled = false;
    revokeActiveResources();
    setLoading(true);
    setError(null);
    setZoomMode("fit");
    setFormatJson(true);

    vaultApi
      .previewVaultFile(targetFile.id, isDecoySession)
      .then((res) => {
        if (cancelled) {
          return;
        }

        const kind = detectPreviewKind(targetFile, res);
        setPayload(res);

        if (kind === "text") {
          const bytes = decodePreviewBytes(res);
          const decoder = new TextDecoder("utf-8", { fatal: false });
          const fullText = decoder.decode(bytes);
          bytes.fill(0);

          if (fullText.length > MAX_INLINE_TEXT_CHARS) {
            setTextContent(fullText.slice(0, MAX_INLINE_TEXT_CHARS));
            setTextTruncated(true);
          } else {
            setTextContent(fullText);
            setTextTruncated(false);
          }
        } else if (kind !== "binary") {
          const created = createPreviewObjectUrl(res);
          if (cancelled) {
            created.revoke();
            return;
          }
          revokeRef.current = created.revoke;
          setObjectUrl(created.url);
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setError(formatVaultError(err));
        }
      })
      .finally(() => {
        if (!cancelled) {
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
      if (revokeRef.current) {
        revokeRef.current();
        revokeRef.current = null;
      }
    };
  }, [file?.id, isDecoySession]);

  const kind: PreviewKind = useMemo(() => {
    if (!file || !payload) return "binary";
    return detectPreviewKind(file, payload);
  }, [file, payload]);

  const renderedText = useMemo(() => {
    if (textContent === null) return "";
    if (file && payload && formatJson && isJsonFile(file, payload) && !textTruncated) {
      try {
        return JSON.stringify(JSON.parse(textContent), null, 2);
      } catch {
        return textContent;
      }
    }
    return textContent;
  }, [textContent, file, payload, formatJson, textTruncated]);

  const textLines = useMemo(() => {
    if (!renderedText) return [];
    return renderedText.split(/\r?\n/);
  }, [renderedText]);

  if (!file) return null;

  const handleClose = () => {
    revokeActiveResources();
    onClose();
  };

  const handleZoomOut = () => {
    setZoomMode((prev) => {
      const current = prev === "fit" ? 100 : prev;
      return Math.max(25, current - 25);
    });
  };

  const handleZoomIn = () => {
    setZoomMode((prev) => {
      const current = prev === "fit" ? 100 : prev;
      return Math.min(300, current + 25);
    });
  };

  const badgeTone = KIND_TONES[kind];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Preview ${file.original_name}`}
      data-hs-modal-open="true"
      onClick={(e) => {
        if (e.target === e.currentTarget) handleClose();
      }}
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 60,
        backgroundColor: "rgba(18, 18, 22, 0.48)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: 24,
        willChange: "opacity",
        animation: "hs-pm-backdrop 180ms cubic-bezier(0.22, 1, 0.36, 1) both",
        userSelect: "none",
      }}
    >
      <style>{`
        @keyframes hs-pm-backdrop {
          from { opacity: 0; }
          to { opacity: 1; }
        }
        @keyframes hs-pm-sheet {
          from {
            opacity: 0;
            transform: translate3d(0, 10px, 0) scale(0.985);
          }
          to {
            opacity: 1;
            transform: translate3d(0, 0, 0) scale(1);
          }
        }
        @keyframes hs-pm-spin {
          to { transform: rotate(360deg); }
        }
        .hs-pm-sheet {
          animation: hs-pm-sheet 220ms cubic-bezier(0.22, 1, 0.36, 1) both;
          will-change: transform, opacity;
          contain: layout style paint;
          backface-visibility: hidden;
        }
        .hs-pm-press {
          transition: transform 150ms cubic-bezier(0.22, 1, 0.36, 1), background-color 150ms ease, border-color 150ms ease, box-shadow 180ms ease, color 150ms ease;
        }
        .hs-pm-press:active:not(:disabled) {
          transform: scale(0.96);
        }
        .hs-pm-tool:hover:not(:disabled) {
          background-color: rgba(184, 139, 42, 0.14) !important;
          color: #18181b !important;
          transform: translateY(-1px) scale(1.06);
        }
        .hs-pm-export:hover:not(:disabled) {
          transform: translateY(-1px) scale(1.02);
          box-shadow: 0 8px 22px rgba(184, 139, 42, 0.34) !important;
        }
        .hs-pm-stage:hover .hs-pm-chevron:not(:disabled) {
          opacity: 1 !important;
          transform: translateY(-50%) scale(1);
        }
        .hs-pm-chevron {
          transition: transform 180ms cubic-bezier(0.22, 1, 0.36, 1), opacity 180ms ease, border-color 180ms ease, box-shadow 180ms ease, background-color 180ms ease;
        }
        .hs-pm-chevron:hover:not(:disabled) {
          transform: translateY(-50%) scale(1.12) !important;
          border-color: #b88b2a !important;
          background-color: #ffffff !important;
          box-shadow: 0 12px 28px rgba(184, 139, 42, 0.28) !important;
        }
        .hs-pm-chevron:active:not(:disabled) {
          transform: translateY(-50%) scale(0.94) !important;
        }
        .hs-pm-media-frame {
          transition: transform 260ms cubic-bezier(0.22, 1, 0.36, 1), box-shadow 260ms ease, border-color 220ms ease;
        }
        .hs-pm-media-frame:hover {
          transform: scale(1.012);
          border-color: rgba(184, 139, 42, 0.56) !important;
          box-shadow: 0 24px 56px rgba(24, 24, 27, 0.28) !important;
        }
        .hs-pm-queue-item {
          transition: transform 170ms cubic-bezier(0.22, 1, 0.36, 1), border-color 170ms ease, box-shadow 170ms ease, background-color 170ms ease;
        }
        .hs-pm-queue-item:hover {
          transform: translateY(-2px);
          border-color: rgba(184, 139, 42, 0.6) !important;
          box-shadow: 0 6px 14px rgba(184, 139, 42, 0.16);
        }
        @media (prefers-reduced-motion: reduce) {
          .hs-pm-sheet,
          .hs-pm-press,
          .hs-pm-tool,
          .hs-pm-export,
          .hs-pm-chevron,
          .hs-pm-media-frame,
          .hs-pm-queue-item {
            animation: none !important;
            transition: none !important;
          }
        }
      `}</style>

      <div
        className="hs-pm-sheet"
        style={{
          position: "relative",
          width: "100%",
          maxWidth: 1020,
          height: "min(86vh, 760px)",
          borderRadius: 16,
          border: "1px solid rgba(184, 139, 42, 0.28)",
          backgroundColor: "#ffffff",
          boxShadow: "0 28px 72px rgba(24, 24, 27, 0.24)",
          display: "flex",
          flexDirection: "column",
          overflow: "hidden",
        }}
      >
        <ModalCornerFiligree />

        {/* Modal Header */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 16,
            padding: "14px 20px",
            backgroundColor: "#f8f7fb",
            flexShrink: 0,
            position: "relative",
            zIndex: 1,
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 12, minWidth: 0 }}>
            <div
              style={{
                position: "relative",
                width: 36,
                height: 36,
                borderRadius: 9,
                backgroundColor: badgeTone.bg,
                border: `1px solid ${badgeTone.outerBorder}`,
                display: "flex",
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
                  borderRadius: 6.5,
                  border: `1px solid ${badgeTone.innerBorder}`,
                  pointerEvents: "none",
                }}
              />
              {renderKindIcon(kind)}
            </div>

            <div style={{ minWidth: 0 }}>
              <div
                title={file.original_name}
                style={{
                  fontFamily: SERIF_FONT,
                  fontSize: 15,
                  fontWeight: 700,
                  color: "#18181b",
                  whiteSpace: "nowrap",
                  overflow: "hidden",
                  textOverflow: "ellipsis",
                }}
              >
                {file.original_name}
              </div>
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  flexWrap: "wrap",
                  gap: 8,
                  fontSize: 11.5,
                  color: "#646470",
                  marginTop: 2,
                  fontVariantNumeric: "tabular-nums",
                }}
              >
                <span>{formatFileSize(file.size_bytes)}</span>
                <span aria-hidden="true" style={{ color: "#9c98a8" }}>&middot;</span>
                <span>{payload?.mime_type || file.mime_type || "application/octet-stream"}</span>
                <span aria-hidden="true" style={{ color: "#9c98a8" }}>&middot;</span>
                <span
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: 4,
                    color: "#237373",
                    fontWeight: 600,
                  }}
                >
                  <ShieldCheck size={12} />
                  In-Memory Only
                </span>
                {hasPlaylist && (
                  <>
                    <span aria-hidden="true" style={{ color: "#9c98a8" }}>&middot;</span>
                    <span
                      style={{
                        padding: "1px 7px",
                        borderRadius: 9999,
                        backgroundColor: "rgba(184, 139, 42, 0.14)",
                        color: "#7a5b14",
                        fontWeight: 700,
                        fontSize: 10.5,
                      }}
                    >
                      {currentIndex + 1} / {effectivePlaylist.length}
                    </span>
                  </>
                )}
              </div>
            </div>
          </div>

          {/* Contextual Controls + Actions */}
          <div style={{ display: "flex", alignItems: "center", gap: 8, flexShrink: 0 }}>
            {hasPlaylist && (
              <div
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 2,
                  padding: 3,
                  borderRadius: 9,
                  border: "1px solid rgba(24, 24, 27, 0.12)",
                  backgroundColor: "#ffffff",
                }}
              >
                <button
                  type="button"
                  className="hs-pm-press hs-pm-tool"
                  disabled={!canPrev}
                  onClick={() => goToIndex(currentIndex - 1)}
                  title="Previous (Left Arrow)"
                  aria-label="Previous file"
                  style={{ ...iconToolbarBtnStyle, opacity: canPrev ? 1 : 0.35 }}
                >
                  <ChevronLeft size={15} />
                </button>
                <button
                  type="button"
                  className="hs-pm-press hs-pm-tool"
                  disabled={!canNext}
                  onClick={() => goToIndex(currentIndex + 1)}
                  title="Next (Right Arrow)"
                  aria-label="Next file"
                  style={{ ...iconToolbarBtnStyle, opacity: canNext ? 1 : 0.35 }}
                >
                  <ChevronRight size={15} />
                </button>
                <button
                  type="button"
                  className="hs-pm-press hs-pm-tool"
                  onClick={() => setAutoAdvance((v) => !v)}
                  title={autoAdvance ? "Auto-play next: ON" : "Auto-play next: OFF"}
                  aria-label="Toggle auto-play next"
                  style={{
                    ...iconToolbarBtnStyle,
                    color: autoAdvance ? "#18181b" : "#8c8999",
                    backgroundColor: autoAdvance ? "rgba(184, 139, 42, 0.16)" : "transparent",
                  }}
                >
                  <SkipForward size={13} />
                </button>
                <button
                  type="button"
                  className="hs-pm-press hs-pm-tool"
                  onClick={() => setLoopPlaylist((v) => !v)}
                  title={loopPlaylist ? "Loop playlist: ON" : "Loop playlist: OFF"}
                  aria-label="Toggle loop playlist"
                  style={{
                    ...iconToolbarBtnStyle,
                    color: loopPlaylist ? "#18181b" : "#8c8999",
                    backgroundColor: loopPlaylist ? "rgba(184, 139, 42, 0.16)" : "transparent",
                  }}
                >
                  <Repeat size={13} />
                </button>
                <button
                  type="button"
                  className="hs-pm-press hs-pm-tool"
                  onClick={() => setShowQueueStrip((v) => !v)}
                  title="Toggle playlist bar"
                  aria-label="Toggle playlist bar"
                  style={{
                    ...iconToolbarBtnStyle,
                    color: showQueueStrip ? "#18181b" : "#8c8999",
                    backgroundColor: showQueueStrip ? "#f3f1f6" : "transparent",
                  }}
                >
                  <ListVideo size={13} />
                </button>
              </div>
            )}
            {!loading && !error && kind === "image" && (
              <div
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 2,
                  padding: 3,
                  borderRadius: 9,
                  border: "1px solid rgba(24, 24, 27, 0.12)",
                  backgroundColor: "#ffffff",
                }}
              >
                <button
                  type="button"
                  className="hs-pm-press"
                  onClick={handleZoomOut}
                  title="Zoom out"
                  aria-label="Zoom out"
                  style={iconToolbarBtnStyle}
                >
                  <ZoomOut size={14} />
                </button>
                <button
                  type="button"
                  className="hs-pm-press"
                  onClick={() => setZoomMode("fit")}
                  style={{
                    ...iconToolbarBtnStyle,
                    width: "auto",
                    padding: "0 9px",
                    fontSize: 11.5,
                    fontWeight: 600,
                    fontVariantNumeric: "tabular-nums",
                    color: zoomMode === "fit" ? "#18181b" : "#646470",
                    backgroundColor: zoomMode === "fit" ? "#f3f1f6" : "transparent",
                  }}
                >
                  {zoomMode === "fit" ? "Fit" : `${zoomMode}%`}
                </button>
                <button
                  type="button"
                  className="hs-pm-press"
                  onClick={handleZoomIn}
                  title="Zoom in"
                  aria-label="Zoom in"
                  style={iconToolbarBtnStyle}
                >
                  <ZoomIn size={14} />
                </button>
                <button
                  type="button"
                  className="hs-pm-press"
                  onClick={() => setZoomMode("fit")}
                  title="Reset zoom"
                  aria-label="Reset zoom"
                  style={iconToolbarBtnStyle}
                >
                  <RotateCcw size={13} />
                </button>
              </div>
            )}

            {!loading && !error && kind === "text" && (
              <>
                {payload && isJsonFile(file, payload) && !textTruncated && (
                  <button
                    type="button"
                    className="hs-pm-press"
                    onClick={() => setFormatJson((v) => !v)}
                    style={{
                      height: 32,
                      padding: "0 11px",
                      borderRadius: 9,
                      border: formatJson
                        ? "1px solid rgba(184, 139, 42, 0.45)"
                        : "1px solid rgba(24, 24, 27, 0.12)",
                      backgroundColor: formatJson ? "rgba(184, 139, 42, 0.1)" : "#ffffff",
                      color: formatJson ? "#18181b" : "#52525b",
                      fontSize: 12,
                      fontWeight: 600,
                      cursor: "pointer",
                    }}
                  >
                    {formatJson ? "Pretty JSON" : "Raw JSON"}
                  </button>
                )}
                <button
                  type="button"
                  className="hs-pm-press"
                  onClick={() => setWordWrap((v) => !v)}
                  title="Toggle word wrap"
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: 6,
                    height: 32,
                    padding: "0 11px",
                    borderRadius: 9,
                    border: wordWrap
                      ? "1px solid rgba(24, 24, 27, 0.22)"
                      : "1px solid rgba(24, 24, 27, 0.12)",
                    backgroundColor: wordWrap ? "#f3f1f6" : "#ffffff",
                    color: wordWrap ? "#18181b" : "#646470",
                    fontSize: 12,
                    fontWeight: 550,
                    cursor: "pointer",
                  }}
                >
                  <WrapText size={13.5} />
                  <span>Wrap</span>
                </button>
              </>
            )}

            <button
              type="button"
              className="hs-pm-press hs-pm-export"
              onClick={() => onExportFile(file)}
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 7,
                height: 33,
                padding: "0 14px",
                borderRadius: 9999,
                border: "1.5px solid #b88b2a",
                backgroundColor: "#18181b",
                color: "#ffffff",
                fontSize: 12.5,
                fontWeight: 600,
                cursor: "pointer",
                boxShadow: "0 4px 12px rgba(184, 139, 42, 0.2)",
              }}
            >
              <Download size={13.5} strokeWidth={2.1} style={{ color: "#f0cc75" }} />
              <span>Export Decrypted Copy</span>
            </button>

            <button
              type="button"
              className="hs-pm-press hs-pm-tool"
              onClick={handleClose}
              aria-label="Close preview"
              title="Close preview (revokes memory URL)"
              style={{
                width: 32,
                height: 32,
                borderRadius: 8,
                border: "1px solid rgba(24, 24, 27, 0.12)",
                backgroundColor: "#ffffff",
                color: "#52525b",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                cursor: "pointer",
              }}
            >
              <X size={16} />
            </button>
          </div>
        </div>

        {/* Gold diamond divider under header */}
        <GoldDividerRule />

        {/* Modal Body */}
        <div
          className="hs-pm-stage"
          style={{
            flex: 1,
            minHeight: 0,
            position: "relative",
            overflow: "auto",
            backgroundColor: "#fbfafc",
            display: "flex",
            alignItems: kind === "text" ? "stretch" : "center",
            justifyContent: kind === "text" ? "stretch" : "center",
          }}
        >
          {loading && (
            <div
              style={{
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                gap: 12,
                color: "#52525b",
                fontSize: 13.5,
              }}
            >
              <div
                style={{
                  width: 34,
                  height: 34,
                  borderRadius: "50%",
                  border: "2.5px solid rgba(184, 139, 42, 0.2)",
                  borderTopColor: "#b88b2a",
                  animation: "hs-pm-spin 720ms linear infinite",
                }}
              />
              <span>Decrypting into memory buffer...</span>
            </div>
          )}

          {!loading && error && (
            <div
              style={{
                maxWidth: 440,
                padding: "24px 26px",
                borderRadius: 14,
                border: "1px solid rgba(230, 39, 51, 0.28)",
                backgroundColor: "rgba(230, 39, 51, 0.06)",
                textAlign: "center",
              }}
            >
              <AlertCircle
                size={28}
                style={{ color: "#c81e28", marginBottom: 10 }}
              />
              <div
                style={{
                  fontFamily: SERIF_FONT,
                  fontSize: 16,
                  fontWeight: 700,
                  color: "#18181b",
                  marginBottom: 6,
                }}
              >
                Unable to preview file
              </div>
              <div
                style={{
                  fontSize: 13,
                  lineHeight: 1.5,
                  color: "#52525b",
                }}
              >
                {error}
              </div>
            </div>
          )}

          {!loading && !error && kind === "image" && objectUrl && (
            <div
              style={{
                width: "100%",
                height: "100%",
                overflow: "auto",
                display: "flex",
                alignItems: zoomMode === "fit" ? "center" : "flex-start",
                justifyContent: zoomMode === "fit" ? "center" : "flex-start",
                padding: 24,
                backgroundColor: "#f3f1f6",
                backgroundImage:
                  "radial-gradient(rgba(24, 24, 27, 0.085) 1px, transparent 1px)",
                backgroundSize: "18px 18px",
              }}
            >
              <img
                src={objectUrl}
                alt={file.original_name}
                draggable={false}
                style={
                  zoomMode === "fit"
                    ? {
                        maxWidth: "100%",
                        maxHeight: "100%",
                        objectFit: "contain",
                        borderRadius: 10,
                        border: "1px solid rgba(184, 139, 42, 0.25)",
                        boxShadow: "0 18px 44px rgba(24, 24, 27, 0.16)",
                      }
                    : {
                        width: `${zoomMode}%`,
                        height: "auto",
                        maxWidth: "none",
                        borderRadius: 10,
                        margin: "auto",
                        border: "1px solid rgba(184, 139, 42, 0.25)",
                        boxShadow: "0 18px 44px rgba(24, 24, 27, 0.16)",
                      }
                }
              />
            </div>
          )}

          {!loading && !error && kind === "text" && textContent !== null && (
            <div
              style={{
                width: "100%",
                height: "100%",
                display: "flex",
                flexDirection: "column",
                overflow: "hidden",
                backgroundColor: "#ffffff",
              }}
            >
              {textTruncated && (
                <div
                  style={{
                    padding: "8px 16px",
                    borderBottom: "1px solid rgba(184, 139, 42, 0.22)",
                    backgroundColor: "#f8f7fb",
                    color: "#52525b",
                    fontSize: 12,
                  }}
                >
                  Showing the first 1.5M characters in memory. Use &ldquo;Export Decrypted Copy&rdquo; to inspect the full file.
                </div>
              )}
              <div
                className="selectable"
                style={{
                  flex: 1,
                  overflow: "auto",
                  padding: "16px 0",
                  fontFamily: "var(--font-mono)",
                  fontSize: 12.5,
                  lineHeight: 1.65,
                  color: "#18181b",
                }}
              >
                {textLines.map((line, index) => (
                  <div
                    key={index}
                    style={{
                      display: "flex",
                      padding: "0 20px 0 12px",
                    }}
                  >
                    <span
                      aria-hidden="true"
                      style={{
                        width: 48,
                        paddingRight: 14,
                        textAlign: "right",
                        color: "#8c8999",
                        userSelect: "none",
                        flexShrink: 0,
                        fontVariantNumeric: "tabular-nums",
                      }}
                    >
                      {index + 1}
                    </span>
                    <pre
                      style={{
                        margin: 0,
                        flex: 1,
                        minWidth: 0,
                        fontFamily: "inherit",
                        whiteSpace: wordWrap ? "pre-wrap" : "pre",
                        overflowWrap: wordWrap ? "anywhere" : "normal",
                      }}
                    >
                      {line.length > 0 ? line : " "}
                    </pre>
                  </div>
                ))}
              </div>
            </div>
          )}

          {!loading && !error && kind === "pdf" && objectUrl && (
            <div style={{ width: "100%", height: "100%", padding: 14, backgroundColor: "#f3f1f6" }}>
              <iframe
                src={objectUrl}
                title={file.original_name}
                style={{
                  width: "100%",
                  height: "100%",
                  border: "1px solid rgba(184, 139, 42, 0.28)",
                  borderRadius: 12,
                  backgroundColor: "#ffffff",
                }}
              />
            </div>
          )}

          {!loading && !error && kind === "video" && objectUrl && (
            <div
              style={{
                width: "100%",
                height: "100%",
                padding: 20,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                backgroundColor: "#f3f1f6",
              }}
            >
              <video
                key={file.id}
                src={objectUrl}
                controls
                autoPlay={shouldAutoPlay}
                playsInline
                onEnded={handleMediaEnded}
                className="hs-pm-media-frame"
                style={{
                  maxWidth: "100%",
                  maxHeight: "100%",
                  borderRadius: 12,
                  backgroundColor: "#18181b",
                  border: "1px solid rgba(184, 139, 42, 0.3)",
                  boxShadow: "0 18px 46px rgba(24, 24, 27, 0.22)",
                }}
              />
            </div>
          )}

          {!loading && !error && kind === "audio" && objectUrl && (
            <div
              className="hs-pm-media-frame"
              style={{
                width: "100%",
                maxWidth: 480,
                margin: 24,
                padding: "28px 26px",
                borderRadius: 16,
                border: "1px solid rgba(184, 139, 42, 0.3)",
                backgroundColor: "#ffffff",
                boxShadow: "0 12px 32px rgba(24, 24, 27, 0.08)",
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                gap: 16,
                textAlign: "center",
              }}
            >
              <div
                style={{
                  width: 58,
                  height: 58,
                  borderRadius: 15,
                  backgroundColor: KIND_TONES.audio.bg,
                  border: `1px solid ${KIND_TONES.audio.outerBorder}`,
                  color: KIND_TONES.audio.icon,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <Music size={26} />
              </div>
              <div>
                <div
                  style={{
                    fontFamily: SERIF_FONT,
                    fontSize: 16,
                    fontWeight: 700,
                    color: "#18181b",
                    marginBottom: 4,
                  }}
                >
                  {file.original_name}
                </div>
                <div style={{ fontSize: 12.5, color: "#646470" }}>
                  {formatFileSize(file.size_bytes)} &middot; {payload?.mime_type || file.mime_type}
                </div>
              </div>
              <audio
                key={file.id}
                src={objectUrl}
                controls
                autoPlay={shouldAutoPlay}
                onEnded={handleMediaEnded}
                style={{ width: "100%", borderRadius: 10 }}
              />
            </div>
          )}

          {!loading && !error && kind === "binary" && (
            <div
              style={{
                width: "100%",
                maxWidth: 490,
                margin: 24,
                padding: "28px 26px",
                borderRadius: 16,
                border: "1px solid rgba(184, 139, 42, 0.3)",
                backgroundColor: "#ffffff",
                boxShadow: "0 12px 32px rgba(24, 24, 27, 0.08)",
                textAlign: "center",
              }}
            >
              <div
                style={{
                  width: 56,
                  height: 56,
                  borderRadius: 15,
                  backgroundColor: KIND_TONES.binary.bg,
                  border: `1px solid ${KIND_TONES.binary.outerBorder}`,
                  color: KIND_TONES.binary.icon,
                  display: "inline-flex",
                  alignItems: "center",
                  justifyContent: "center",
                  marginBottom: 14,
                }}
              >
                <File size={25} />
              </div>
              <h3
                style={{
                  margin: "0 0 6px",
                  fontFamily: SERIF_FONT,
                  fontSize: 17,
                  fontWeight: 700,
                  color: "#18181b",
                  wordBreak: "break-word",
                }}
              >
                {file.original_name}
              </h3>
              <p
                style={{
                  margin: "0 0 18px",
                  fontSize: 13,
                  lineHeight: 1.55,
                  color: "#52525b",
                }}
              >
                No inline viewer is available for this binary format, and Heavenly Seal
                never writes temporary files to disk. Export a decrypted copy to open it
                locally.
              </p>

              {/* Clean hairline FILE DETAILS rule */}
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 8,
                  marginBottom: 12,
                }}
              >
                <span style={{ flex: 1, height: 1, backgroundColor: "rgba(24, 24, 27, 0.09)" }} />
                <span
                  style={{
                    fontFamily: "var(--font-mono)",
                    fontSize: 9.5,
                    letterSpacing: "0.12em",
                    color: "#767384",
                    fontWeight: 600,
                  }}
                >
                  FILE DETAILS
                </span>
                <span style={{ flex: 1, height: 1, backgroundColor: "rgba(24, 24, 27, 0.09)" }} />
              </div>

              <div
                style={{
                  borderRadius: 12,
                  border: "1px solid rgba(184, 139, 42, 0.24)",
                  backgroundColor: "#f8f7fb",
                  padding: "12px 14px",
                  textAlign: "left",
                  fontSize: 12,
                  display: "grid",
                  gridTemplateColumns: "110px 1fr",
                  rowGap: 8,
                  columnGap: 10,
                  marginBottom: 18,
                }}
              >
                <span style={{ color: "#767384" }}>Format</span>
                <span style={{ color: "#18181b", fontFamily: "var(--font-mono)" }}>
                  {file.extension ? `.${file.extension.replace(/^\./, "")}` : "binary"} ({file.mime_type})
                </span>
                <span style={{ color: "#767384" }}>Size</span>
                <span style={{ color: "#18181b", fontVariantNumeric: "tabular-nums" }}>
                  {formatFileSize(file.size_bytes)} ({file.size_bytes.toLocaleString()} bytes)
                </span>
                <span style={{ color: "#767384" }}>Locked</span>
                <span style={{ color: "#18181b" }}>
                  {formatDateTime(file.sealed_at)}
                </span>
                <span style={{ color: "#767384" }}>SHA-256 Prefix</span>
                <span style={{ color: "#b88b2a", fontFamily: "var(--font-mono)", fontWeight: 600 }}>
                  {file.sha256_prefix}
                </span>
              </div>

              <button
                type="button"
                className="hs-pm-press"
                onClick={() => onExportFile(file)}
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 8,
                  height: 37,
                  padding: "0 18px",
                  borderRadius: 9999,
                  border: "1.5px solid #b88b2a",
                  backgroundColor: "#18181b",
                  color: "#ffffff",
                  fontSize: 13,
                  fontWeight: 600,
                  cursor: "pointer",
                  boxShadow: "0 4px 14px rgba(184, 139, 42, 0.22)",
                }}
              >
                <Download size={14} strokeWidth={2.2} style={{ color: "#f0cc75" }} />
                <span>Export Decrypted Copy</span>
              </button>
            </div>
          )}

          {/* Floating Side Prev/Next Navigation Chevrons for Playlist / Slideshow */}
          {hasPlaylist && (
            <>
              <button
                type="button"
                className="hs-pm-chevron"
                disabled={!canPrev}
                onClick={() => goToIndex(currentIndex - 1)}
                aria-label="Previous file"
                title="Previous (←)"
                style={{
                  position: "absolute",
                  left: 16,
                  top: "50%",
                  transform: "translateY(-50%) scale(0.92)",
                  zIndex: 8,
                  width: 38,
                  height: 38,
                  borderRadius: "50%",
                  border: "1px solid rgba(24, 24, 27, 0.14)",
                  backgroundColor: "rgba(255, 255, 255, 0.90)",
                  color: "#18181b",
                  boxShadow: "0 8px 22px rgba(24, 24, 27, 0.14)",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  cursor: canPrev ? "pointer" : "default",
                  opacity: canPrev ? 0.72 : 0.22,
                }}
              >
                <ChevronLeft size={18} />
              </button>
              <button
                type="button"
                className="hs-pm-chevron"
                disabled={!canNext}
                onClick={() => goToIndex(currentIndex + 1)}
                aria-label="Next file"
                title="Next (→)"
                style={{
                  position: "absolute",
                  right: 16,
                  top: "50%",
                  transform: "translateY(-50%) scale(0.92)",
                  zIndex: 8,
                  width: 38,
                  height: 38,
                  borderRadius: "50%",
                  border: "1px solid rgba(24, 24, 27, 0.14)",
                  backgroundColor: "rgba(255, 255, 255, 0.90)",
                  color: "#18181b",
                  boxShadow: "0 8px 22px rgba(24, 24, 27, 0.14)",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  cursor: canNext ? "pointer" : "default",
                  opacity: canNext ? 0.72 : 0.22,
                }}
              >
                <ChevronRight size={18} />
              </button>
            </>
          )}
        </div>

        {/* Compact Bottom Horizontal Playlist / Slideshow Queue Strip */}
        {hasPlaylist && showQueueStrip && (
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 6,
              padding: "9px 16px",
              borderTop: "1px solid rgba(184, 139, 42, 0.22)",
              backgroundColor: "#f8f7fb",
              overflowX: "auto",
              flexShrink: 0,
            }}
          >
            {effectivePlaylist.map((item, idx) => {
              const isCurrent = item.id === file.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => goToIndex(idx)}
                  title={item.original_name}
                  className="hs-pm-press hs-pm-queue-item"
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: 6,
                    maxWidth: 185,
                    height: 30,
                    padding: "0 10px",
                    borderRadius: 8,
                    border: isCurrent
                      ? "1px solid #b88b2a"
                      : "1px solid rgba(24, 24, 27, 0.10)",
                    backgroundColor: isCurrent ? "#18181b" : "#ffffff",
                    color: isCurrent ? "#ffffff" : "#3f3f46",
                    fontSize: 11.5,
                    fontWeight: isCurrent ? 600 : 500,
                    flexShrink: 0,
                    cursor: "pointer",
                  }}
                >
                  <span style={{ opacity: 0.65, fontVariantNumeric: "tabular-nums" }}>
                    {idx + 1}.
                  </span>
                  <span
                    style={{
                      overflow: "hidden",
                      textOverflow: "ellipsis",
                      whiteSpace: "nowrap",
                    }}
                  >
                    {item.original_name}
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};

const ModalCornerFiligree: React.FC = () => {
  const base: React.CSSProperties = {
    position: "absolute",
    width: 16,
    height: 16,
    pointerEvents: "none",
    zIndex: 4,
  };
  const stroke = "1.5px solid rgba(184, 139, 42, 0.54)";
  return (
    <>
      <span aria-hidden="true" style={{ ...base, top: 8, left: 8, borderTop: stroke, borderLeft: stroke, borderTopLeftRadius: 5 }} />
      <span aria-hidden="true" style={{ ...base, top: 8, right: 8, borderTop: stroke, borderRight: stroke, borderTopRightRadius: 5 }} />
      <span aria-hidden="true" style={{ ...base, bottom: 8, left: 8, borderBottom: stroke, borderLeft: stroke, borderBottomLeftRadius: 5 }} />
      <span aria-hidden="true" style={{ ...base, bottom: 8, right: 8, borderBottom: stroke, borderRight: stroke, borderBottomRightRadius: 5 }} />
    </>
  );
};

const GoldDividerRule: React.FC = () => (
  <div
    aria-hidden="true"
    style={{
      display: "flex",
      alignItems: "center",
      height: 1,
      background:
        "linear-gradient(90deg, rgba(184, 139, 42, 0.36) 0%, rgba(184, 139, 42, 0.14) 50%, rgba(184, 139, 42, 0.36) 100%)",
      flexShrink: 0,
    }}
  />
);

const iconToolbarBtnStyle: React.CSSProperties = {
  width: 28,
  height: 26,
  borderRadius: 6,
  border: "none",
  backgroundColor: "transparent",
  color: "#52525b",
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  cursor: "pointer",
};
