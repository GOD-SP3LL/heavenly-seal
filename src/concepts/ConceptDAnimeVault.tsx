import React, { useEffect, useId, useMemo, useState } from "react";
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
  KeyRound,
  Lock,
  Maximize2,
  Moon,
  Music,
  PanelLeft,
  Settings,
  ShieldAlert,
  Sun,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import conceptDBackdrop from "../assets/concept_d_backdrop.jpg";
import conceptDBackdropDark from "../assets/concept_d_backdrop_dark.jpg";
import conceptDLogo from "../assets/concept_d_logo.png";
import type { VaultFileCategory, VaultFileEntry } from "../types/vault";

export type ConceptDMode = "light" | "dark";

export interface ConceptDAnimeVaultProps {
  files: VaultFileEntry[];
  mode?: ConceptDMode;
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

interface RelicTone {
  bg: string;
  outerBorder: string;
  innerBorder: string;
  icon: string;
}

interface GrimoireTheme {
  outerBg: string;
  canvasBg: string;
  canvasBorder: string;
  canvasShadow: string;
  filigreeStroke: string;
  inkPrimary: string;
  inkSecondary: string;
  inkMuted: string;
  inkSubtle: string;
  inkFaint: string;
  gold: string;
  goldSoft: string;
  goldBorder: string;
  goldLineGradient: string;
  goldSheenGradient: string;
  allBarColor: string;
  crimsonHover: string;
  catColors: Record<VaultFileCategory, string>;
  relicTones: Record<VaultFileCategory, RelicTone>;
  navHoverBg: string;
  navActiveBg: string;
  iconHoverBg: string;
  rowHoverBg: string;
  rowFocusedBg: string;
  rowFocusedBorder: string;
  rowCheckedBg: string;
  rowCheckedBorder: string;
  sidebarSealBg: string;
  sidebarSealHoverBg: string;
  sidebarSealBorder: string;
  sidebarSealShadow: string;
  panicBg: string;
  panicHoverBg: string;
  panicBorder: string;
  panicShadow: string;
  panicKbdBg: string;
  panicKbdBorder: string;
  panicKbdColor: string;
  dockBg: string;
  dockBorder: string;
  dockShadow: string;
  dockHeaderBg: string;
  dockHeaderBorder: string;
  dockCtaBg: string;
  dockCtaColor: string;
  dockCtaBorder: string;
  dockCtaKeyColor: string;
  dockCtaShadow: string;
  miniBtnBg: string;
  shredBtnColor: string;
  shredBtnBg: string;
  inspectorBg: string;
  inspectorBorder: string;
  inspectorTopGlow: string;
  inspectorCardOuterBg: string;
  inspectorCardOuterBorder: string;
  inspectorCardBg: string;
  inspectorCardInnerBorder: string;
  inspectorCodeColor: string;
  inspectorCloseBg: string;
  inspectorCloseBorder: string;
  hashChipBg: string;
  hashChipBorder: string;
  fullscreenBtnBg: string;
  fullscreenBtnBorder: string;
  fullscreenBtnShadow: string;
  checkboxCheckedBg: string;
  checkboxCheckedColor: string;
  checkboxUncheckedBg: string;
  checkboxUncheckedBorder: string;
  backdropImage: string;
  emptyBackdropOpacity: number;
  emptyBackdropOverlay: string;
  populatedCornerOpacity: number;
  populatedSecondaryOpacity: number;
  sparkleOpacity: number;
  logoRingColor: string;
  logoOuterPlateBg: string;
  logoGlow: string;
  heroBacklightGlow: string;
  magicGoldStroke: string;
  magicGoldOpacityOuter: number;
  magicGoldOpacityInner: number;
  magicGoldSparkleOpacity: number;
  magicInkStroke: string;
  magicInkOpacityOuter: number;
  magicInkOpacityInner: number;
  togglePillBg: string;
  togglePillBorder: string;
  toggleActiveBg: string;
  toggleActiveColor: string;
  toggleActiveShadow: string;
}

const GRIMOIRE_THEMES: Record<ConceptDMode, GrimoireTheme> = {
  light: {
    outerBg: "#f3f1f6",
    canvasBg: "#ffffff",
    canvasBorder: "1px solid rgba(184, 139, 42, 0.22)",
    canvasShadow: "0 10px 32px rgba(24, 24, 27, 0.05)",
    filigreeStroke: "rgba(184, 139, 42, 0.56)",
    inkPrimary: "#18181b",
    inkSecondary: "#52525b",
    inkMuted: "#646470",
    inkSubtle: "#767384",
    inkFaint: "#8c8999",
    gold: "#b88b2a",
    goldSoft: "rgba(184, 139, 42, 0.14)",
    goldBorder: "rgba(184, 139, 42, 0.28)",
    goldLineGradient:
      "linear-gradient(90deg, rgba(184, 139, 42, 0.42) 0%, rgba(184, 139, 42, 0.16) 50%, rgba(184, 139, 42, 0.42) 100%)",
    goldSheenGradient:
      "linear-gradient(90deg, transparent 4%, rgba(184, 139, 42, 0.52) 50%, transparent 96%)",
    allBarColor: "#e62733",
    crimsonHover: "#c81e28",
    catColors: {
      image: "#2a8686",
      document: "#c89b3c",
      media: "#8b7ec8",
      other: "#52525b",
    },
    relicTones: {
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
    },
    navHoverBg: "rgba(255, 255, 255, 0.72)",
    navActiveBg: "rgba(255, 255, 255, 0.88)",
    iconHoverBg: "rgba(24, 24, 27, 0.06)",
    rowHoverBg: "rgba(184, 139, 42, 0.055)",
    rowFocusedBg:
      "linear-gradient(90deg, rgba(184, 139, 42, 0.09) 0%, rgba(243, 241, 246, 0.7) 100%)",
    rowFocusedBorder: "rgba(184, 139, 42, 0.24)",
    rowCheckedBg:
      "linear-gradient(90deg, rgba(230, 39, 51, 0.085) 0%, rgba(230, 39, 51, 0.03) 100%)",
    rowCheckedBorder: "rgba(230, 39, 51, 0.22)",
    sidebarSealBg: "#ffffff",
    sidebarSealHoverBg: "#faf8fc",
    sidebarSealBorder: "1.5px solid #18181b",
    sidebarSealShadow: "2px 2px 0 rgba(184, 139, 42, 0.22)",
    panicBg: "linear-gradient(180deg, #ee313d 0%, #d4202b 100%)",
    panicHoverBg: "linear-gradient(180deg, #d8222d 0%, #b91822 100%)",
    panicBorder: "1.5px solid #18181b",
    panicShadow:
      "inset 0 0 0 1px rgba(255, 232, 184, 0.34), 2px 2px 0 rgba(24, 24, 27, 0.16)",
    panicKbdBg: "rgba(24, 24, 27, 0.3)",
    panicKbdBorder: "1px solid rgba(255, 224, 166, 0.45)",
    panicKbdColor: "#fce7b2",
    dockBg: "#f9f8fb",
    dockBorder: "1px solid rgba(184, 139, 42, 0.28)",
    dockShadow: "0 18px 44px rgba(24, 24, 27, 0.11)",
    dockHeaderBg: "#f3f1f6",
    dockHeaderBorder: "1px solid rgba(184, 139, 42, 0.22)",
    dockCtaBg: "#18181b",
    dockCtaColor: "#ffffff",
    dockCtaBorder: "1.5px solid #b88b2a",
    dockCtaKeyColor: "#f0cc75",
    dockCtaShadow: "0 4px 14px rgba(184, 139, 42, 0.22)",
    miniBtnBg: "rgba(24, 24, 27, 0.06)",
    shredBtnColor: "#c81e28",
    shredBtnBg: "rgba(230, 39, 51, 0.085)",
    inspectorBg: "#fbfafc",
    inspectorBorder: "1px solid rgba(184, 139, 42, 0.2)",
    inspectorTopGlow:
      "radial-gradient(ellipse 90% 42% at 50% 0%, rgba(184, 139, 42, 0.11) 0%, rgba(230, 39, 51, 0.03) 48%, transparent 100%)",
    inspectorCardOuterBg: "#f7f5fa",
    inspectorCardOuterBorder: "1px solid rgba(184, 139, 42, 0.34)",
    inspectorCardBg: "#ffffff",
    inspectorCardInnerBorder: "1px solid rgba(184, 139, 42, 0.18)",
    inspectorCodeColor: "#27272a",
    inspectorCloseBg: "#ffffff",
    inspectorCloseBorder: "1px solid rgba(24, 24, 27, 0.1)",
    hashChipBg: "rgba(184, 139, 42, 0.09)",
    hashChipBorder: "1px solid rgba(184, 139, 42, 0.26)",
    fullscreenBtnBg: "#ffffff",
    fullscreenBtnBorder: "1.5px solid #b88b2a",
    fullscreenBtnShadow: "0 3px 12px rgba(184, 139, 42, 0.16)",
    checkboxCheckedBg: "#18181b",
    checkboxCheckedColor: "#ffffff",
    checkboxUncheckedBg: "#ffffff",
    checkboxUncheckedBorder: "1.5px solid rgba(24, 24, 27, 0.28)",
    backdropImage: conceptDBackdrop,
    emptyBackdropOpacity: 0.38,
    emptyBackdropOverlay:
      "radial-gradient(circle at 50% 44%, rgba(255, 255, 255, 0.52) 0%, rgba(255, 255, 255, 0.22) 64%, rgba(255, 255, 255, 0.44) 100%)",
    populatedCornerOpacity: 0.14,
    populatedSecondaryOpacity: 0.09,
    sparkleOpacity: 0.42,
    logoRingColor: "#b88b2a",
    logoOuterPlateBg: "#ffffff",
    logoGlow: "0 10px 28px rgba(184, 139, 42, 0.22), 0 8px 22px rgba(230, 39, 51, 0.16)",
    heroBacklightGlow:
      "radial-gradient(circle, rgba(212, 175, 95, 0.28) 0%, rgba(255, 255, 255, 0.55) 48%, transparent 72%)",
    magicGoldStroke: "#b88b2a",
    magicGoldOpacityOuter: 0.28,
    magicGoldOpacityInner: 0.22,
    magicGoldSparkleOpacity: 0.48,
    magicInkStroke: "#18181b",
    magicInkOpacityOuter: 0.11,
    magicInkOpacityInner: 0.08,
    togglePillBg: "rgba(255, 255, 255, 0.72)",
    togglePillBorder: "1px solid rgba(184, 139, 42, 0.24)",
    toggleActiveBg: "#ffffff",
    toggleActiveColor: "#18181b",
    toggleActiveShadow: "0 1px 3px rgba(24, 24, 27, 0.12)",
  },
  dark: {
    outerBg: "#121116",
    canvasBg: "#09080c",
    canvasBorder: "1px solid rgba(212, 175, 95, 0.18)",
    canvasShadow: "0 16px 46px rgba(0, 0, 0, 0.58)",
    filigreeStroke: "rgba(212, 175, 95, 0.48)",
    inkPrimary: "#f4f2f8",
    inkSecondary: "#cbc7dc",
    inkMuted: "#9490a8",
    inkSubtle: "#9490a8",
    inkFaint: "#7a768e",
    gold: "#d4af5f",
    goldSoft: "rgba(212, 175, 95, 0.13)",
    goldBorder: "rgba(212, 175, 95, 0.26)",
    goldLineGradient:
      "linear-gradient(90deg, rgba(212, 175, 95, 0.46) 0%, rgba(212, 175, 95, 0.16) 50%, rgba(212, 175, 95, 0.46) 100%)",
    goldSheenGradient:
      "linear-gradient(90deg, transparent 4%, rgba(212, 175, 95, 0.58) 50%, transparent 96%)",
    allBarColor: "#ef2b34",
    crimsonHover: "#dc2626",
    catColors: {
      image: "#38b2ac",
      document: "#d4af5f",
      media: "#a78bfa",
      other: "#64748b",
    },
    relicTones: {
      image: {
        bg: "rgba(56, 178, 172, 0.11)",
        outerBorder: "rgba(56, 178, 172, 0.36)",
        innerBorder: "rgba(56, 178, 172, 0.16)",
        icon: "#38b2ac",
      },
      document: {
        bg: "rgba(212, 175, 95, 0.11)",
        outerBorder: "rgba(212, 175, 95, 0.38)",
        innerBorder: "rgba(212, 175, 95, 0.17)",
        icon: "#d4af5f",
      },
      media: {
        bg: "rgba(167, 139, 250, 0.11)",
        outerBorder: "rgba(167, 139, 250, 0.36)",
        innerBorder: "rgba(167, 139, 250, 0.16)",
        icon: "#a78bfa",
      },
      other: {
        bg: "rgba(100, 116, 139, 0.12)",
        outerBorder: "rgba(100, 116, 139, 0.32)",
        innerBorder: "rgba(100, 116, 139, 0.15)",
        icon: "#94a3b8",
      },
    },
    navHoverBg: "rgba(255, 255, 255, 0.06)",
    navActiveBg: "rgba(255, 255, 255, 0.095)",
    iconHoverBg: "rgba(255, 255, 255, 0.08)",
    rowHoverBg: "rgba(212, 175, 95, 0.055)",
    rowFocusedBg:
      "linear-gradient(90deg, rgba(212, 175, 95, 0.11) 0%, rgba(255, 255, 255, 0.03) 100%)",
    rowFocusedBorder: "rgba(212, 175, 95, 0.24)",
    rowCheckedBg:
      "linear-gradient(90deg, rgba(239, 43, 52, 0.15) 0%, rgba(239, 43, 52, 0.05) 100%)",
    rowCheckedBorder: "rgba(239, 43, 52, 0.28)",
    sidebarSealBg: "#15141c",
    sidebarSealHoverBg: "#1d1b27",
    sidebarSealBorder: "1.5px solid rgba(212, 175, 95, 0.5)",
    sidebarSealShadow: "0 4px 16px rgba(0, 0, 0, 0.4)",
    panicBg: "linear-gradient(180deg, #f1323b 0%, #c81e28 100%)",
    panicHoverBg: "linear-gradient(180deg, #dc2626 0%, #b31922 100%)",
    panicBorder: "1.5px solid rgba(0, 0, 0, 0.72)",
    panicShadow:
      "inset 0 0 0 1px rgba(255, 224, 166, 0.3), 0 6px 22px rgba(239, 43, 52, 0.26)",
    panicKbdBg: "rgba(9, 8, 12, 0.46)",
    panicKbdBorder: "1px solid rgba(212, 175, 95, 0.5)",
    panicKbdColor: "#f3d68a",
    dockBg: "#15141c",
    dockBorder: "1px solid rgba(212, 175, 95, 0.24)",
    dockShadow: "0 20px 50px rgba(0, 0, 0, 0.68)",
    dockHeaderBg: "#1a1824",
    dockHeaderBorder: "1px solid rgba(212, 175, 95, 0.2)",
    dockCtaBg: "#f4f2f8",
    dockCtaColor: "#121116",
    dockCtaBorder: "1.5px solid #d4af5f",
    dockCtaKeyColor: "#b88b2a",
    dockCtaShadow: "0 4px 20px rgba(212, 175, 95, 0.24)",
    miniBtnBg: "rgba(255, 255, 255, 0.08)",
    shredBtnColor: "#f87171",
    shredBtnBg: "rgba(239, 43, 52, 0.16)",
    inspectorBg: "#15141c",
    inspectorBorder: "1px solid rgba(212, 175, 95, 0.18)",
    inspectorTopGlow:
      "radial-gradient(ellipse 90% 44% at 50% 0%, rgba(212, 175, 95, 0.12) 0%, rgba(239, 43, 52, 0.045) 48%, transparent 100%)",
    inspectorCardOuterBg: "#121119",
    inspectorCardOuterBorder: "1px solid rgba(212, 175, 95, 0.34)",
    inspectorCardBg: "#0b0a10",
    inspectorCardInnerBorder: "1px solid rgba(212, 175, 95, 0.18)",
    inspectorCodeColor: "#e4e1ee",
    inspectorCloseBg: "#1b1a24",
    inspectorCloseBorder: "1px solid rgba(255, 255, 255, 0.1)",
    hashChipBg: "rgba(212, 175, 95, 0.11)",
    hashChipBorder: "1px solid rgba(212, 175, 95, 0.28)",
    fullscreenBtnBg: "#1a1824",
    fullscreenBtnBorder: "1.5px solid rgba(212, 175, 95, 0.56)",
    fullscreenBtnShadow: "0 4px 18px rgba(212, 175, 95, 0.14)",
    checkboxCheckedBg: "#f4f2f8",
    checkboxCheckedColor: "#121116",
    checkboxUncheckedBg: "#15141c",
    checkboxUncheckedBorder: "1.5px solid rgba(244, 242, 248, 0.34)",
    backdropImage: conceptDBackdropDark,
    emptyBackdropOpacity: 0.28,
    emptyBackdropOverlay:
      "radial-gradient(circle at 50% 44%, rgba(9, 8, 12, 0.34) 0%, rgba(9, 8, 12, 0.18) 58%, rgba(9, 8, 12, 0.72) 100%)",
    populatedCornerOpacity: 0.14,
    populatedSecondaryOpacity: 0.09,
    sparkleOpacity: 0.48,
    logoRingColor: "#d4af5f",
    logoOuterPlateBg: "#15141c",
    logoGlow: "0 0 36px rgba(212, 175, 95, 0.22), 0 12px 32px rgba(239, 43, 52, 0.26)",
    heroBacklightGlow:
      "radial-gradient(circle, rgba(239, 43, 52, 0.24) 0%, rgba(212, 175, 95, 0.14) 44%, transparent 72%)",
    magicGoldStroke: "#d4af5f",
    magicGoldOpacityOuter: 0.36,
    magicGoldOpacityInner: 0.28,
    magicGoldSparkleOpacity: 0.62,
    magicInkStroke: "#f4f2f8",
    magicInkOpacityOuter: 0.16,
    magicInkOpacityInner: 0.11,
    togglePillBg: "#191822",
    togglePillBorder: "1px solid rgba(212, 175, 95, 0.25)",
    toggleActiveBg: "#262434",
    toggleActiveColor: "#f4f2f8",
    toggleActiveShadow: "0 1px 4px rgba(0, 0, 0, 0.35)",
  },
};

const CATEGORY_NAV: Array<{
  id: VaultFileCategory;
  label: string;
  grimoireAlias: string;
  icon: React.ReactNode;
}> = [
  { id: "image", label: "Images", grimoireAlias: "Visions", icon: <FileImage size={14} /> },
  { id: "document", label: "Documents", grimoireAlias: "Tomes", icon: <FileText size={14} /> },
  { id: "media", label: "Media", grimoireAlias: "Echoes", icon: <Film size={14} /> },
  { id: "other", label: "Other", grimoireAlias: "Curios", icon: <File size={14} /> },
];

const SERIF_FONT = '"Georgia", "Palatino Linotype", "Book Antiqua", serif';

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
      if (mime.includes("json") || ["json", "md", "ts", "tsx", "rs", "py"].includes(ext)) {
        return <FileCode size={size} style={{ color }} />;
      }
      return <FileText size={size} style={{ color }} />;
    default:
      return <File size={size} style={{ color }} />;
  }
}

/**
 * Concept D (Anime Grimoire Collector's-Edition Flagship Vault — Light & Midnight Dark):
 * Frieren x Genshin UI restraint: full-bleed antique-gold circular chibi medallion,
 * softly masked anime backdrop washes across all states, antique-gold rules & diamond ticks,
 * framed relic file badges, wax-seal Panic button, and collector's Quick Look Inspector.
 */
export const ConceptDAnimeVault: React.FC<ConceptDAnimeVaultProps> = ({
  files,
  mode = "light",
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
  const [themeMode, setThemeMode] = useState<ConceptDMode>(mode);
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

  useEffect(() => {
    setThemeMode(mode);
  }, [mode]);

  const t = GRIMOIRE_THEMES[themeMode];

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

  const topIconBtnStyle: React.CSSProperties = {
    width: 26,
    height: 26,
    borderRadius: 6,
    border: "none",
    backgroundColor: "transparent",
    color: t.inkMuted,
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
    backgroundColor: t.miniBtnBg,
    color: t.inkPrimary,
    fontSize: 11.5,
    fontWeight: 550,
    cursor: "pointer",
  };

  return (
    <div
      style={{
        width: "100%",
        height: "100%",
        backgroundColor: t.outerBg,
        color: t.inkPrimary,
        display: "flex",
        flexDirection: "column",
        overflow: "hidden",
      }}
    >
      <style>{`
        .hs-d-nav {
          transition: background-color 140ms ease, color 140ms ease;
        }
        .hs-d-nav:hover {
          background-color: ${t.navHoverBg} !important;
          color: ${t.inkPrimary} !important;
        }
        .hs-d-row {
          transition: background 130ms ease, border-color 130ms ease;
        }
        .hs-d-row:hover {
          background: ${t.rowHoverBg} !important;
        }
        .hs-d-row .hs-d-hover-check {
          opacity: 0;
          transition: opacity 120ms ease;
        }
        .hs-d-row:hover .hs-d-hover-check {
          opacity: 1;
        }
        .hs-d-row:hover .hs-d-hover-relic {
          opacity: 0.14;
        }
        .hs-d-icon-btn {
          transition: background-color 130ms ease, color 130ms ease;
        }
        .hs-d-icon-btn:hover {
          background-color: ${t.iconHoverBg} !important;
          color: ${t.inkPrimary} !important;
        }
        .hs-d-panic:hover {
          background: ${t.panicHoverBg} !important;
        }
        .hs-d-seal-btn:hover {
          background-color: ${t.sidebarSealHoverBg} !important;
        }
        .hs-d-search::placeholder {
          color: ${t.inkMuted};
          opacity: 0.78;
        }
      `}</style>

      {/* Seamless Top Chrome with 32px Full-Bleed Chibi Medallion */}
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
            <CircularLogoBadge size={32} borderWidth={1.5} theme={t} />
            <div style={{ display: "flex", alignItems: "baseline", gap: 7 }}>
              <span
                style={{
                  fontFamily: SERIF_FONT,
                  fontSize: 14,
                  fontWeight: 700,
                  color: t.inkPrimary,
                  letterSpacing: "-0.015em",
                }}
              >
                Heavenly Seal
              </span>
              <span
                style={{
                  fontSize: 10,
                  color: t.inkSubtle,
                  letterSpacing: "0.08em",
                }}
              >
                封印保管庫
              </span>
            </div>
          </div>

          <button
            type="button"
            className="hs-d-icon-btn"
            aria-label="Sidebar"
            style={topIconBtnStyle}
          >
            <PanelLeft size={14} />
          </button>
          <button
            type="button"
            className="hs-d-icon-btn"
            aria-label="Back"
            onClick={() => setNavFilter({ kind: "all" })}
            style={topIconBtnStyle}
          >
            <ArrowLeft size={14} />
          </button>
          <button
            type="button"
            className="hs-d-icon-btn"
            aria-label="Forward"
            style={{ ...topIconBtnStyle, opacity: 0.35 }}
          >
            <ArrowRight size={14} />
          </button>
        </div>

        <div style={{ display: "inline-flex", alignItems: "center", gap: 10 }}>
          <div
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 6,
              fontSize: 10.5,
              fontFamily: "var(--font-mono)",
              color: t.inkSubtle,
              letterSpacing: "0.06em",
            }}
          >
            <span style={{ color: t.gold }}>&#9670;</span>
            <span>GRIMOIRE EDITION</span>
          </div>

          {/* Tasteful Light / Dark Grimoire Mode Toggle Pill */}
          <div
            role="group"
            aria-label="Grimoire appearance mode"
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 2,
              padding: 2,
              borderRadius: 9999,
              border: t.togglePillBorder,
              backgroundColor: t.togglePillBg,
            }}
          >
            <button
              type="button"
              onClick={() => setThemeMode("light")}
              aria-pressed={themeMode === "light"}
              title="Light Grimoire"
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 4,
                height: 20,
                padding: "0 7px",
                borderRadius: 9999,
                border: "none",
                backgroundColor: themeMode === "light" ? t.toggleActiveBg : "transparent",
                color: themeMode === "light" ? t.toggleActiveColor : t.inkMuted,
                boxShadow: themeMode === "light" ? t.toggleActiveShadow : "none",
                fontSize: 10,
                fontWeight: 600,
                cursor: "pointer",
              }}
            >
              <Sun size={10.5} style={{ color: themeMode === "light" ? t.gold : "currentColor" }} />
              <span>Light</span>
            </button>
            <button
              type="button"
              onClick={() => setThemeMode("dark")}
              aria-pressed={themeMode === "dark"}
              title="Dark Grimoire"
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 4,
                height: 20,
                padding: "0 7px",
                borderRadius: 9999,
                border: "none",
                backgroundColor: themeMode === "dark" ? t.toggleActiveBg : "transparent",
                color: themeMode === "dark" ? t.toggleActiveColor : t.inkMuted,
                boxShadow: themeMode === "dark" ? t.toggleActiveShadow : "none",
                fontSize: 10,
                fontWeight: 600,
                cursor: "pointer",
              }}
            >
              <Moon size={10.5} style={{ color: themeMode === "dark" ? t.gold : "currentColor" }} />
              <span>Dark</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Seamless Row: Borderless Left Sidebar + Recessed Grimoire Canvas */}
      <div
        style={{
          flex: 1,
          minHeight: 0,
          display: "flex",
          overflow: "hidden",
        }}
      >
        {/* Seamless Left Sidebar */}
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
                className="hs-btn-press hs-d-seal-btn"
                onClick={onSealFiles}
                style={{
                  width: "100%",
                  height: 36,
                  padding: "0 12px",
                  borderRadius: 9,
                  border: t.sidebarSealBorder,
                  backgroundColor: t.sidebarSealBg,
                  boxShadow: t.sidebarSealShadow,
                  color: t.inkPrimary,
                  fontSize: 12.5,
                  fontWeight: 650,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  cursor: "pointer",
                }}
              >
                <span style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
                  <KeyRound size={14} strokeWidth={2.2} style={{ color: t.gold }} />
                  <span>Seal Files</span>
                </span>
                <span style={{ fontSize: 10, color: t.inkSubtle, fontWeight: 500 }}>
                  封印
                </span>
              </button>
            </div>

            {/* Borderless Nav Links with Flush Right-Edge Colored Zen Vertical Bars */}
            <nav aria-label="Vault sections" style={{ display: "flex", flexDirection: "column", gap: 2 }}>
              <button
                type="button"
                className="hs-d-nav"
                onClick={() => setNavFilter({ kind: "all" })}
                style={editorialNavStyle(navFilter.kind === "all", t)}
              >
                <span style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
                  <Lock
                    size={13.5}
                    style={{
                      color: navFilter.kind === "all" ? t.allBarColor : t.inkMuted,
                    }}
                  />
                  <span>All Sealed</span>
                </span>
                <span
                  style={{
                    fontSize: 11,
                    color: navFilter.kind === "all" ? t.inkPrimary : t.inkSubtle,
                    fontVariantNumeric: "tabular-nums",
                  }}
                >
                  {files.length}
                </span>
                <RightEdgeBar
                  color={t.allBarColor}
                  bright={navFilter.kind === "all" || files.length > 0}
                />
              </button>

              {CATEGORY_NAV.map((cat) => {
                const active =
                  navFilter.kind === "category" && navFilter.category === cat.id;
                const count = categoryCounts[cat.id];
                const barColor = t.catColors[cat.id];
                return (
                  <button
                    key={cat.id}
                    type="button"
                    className="hs-d-nav"
                    onClick={() => setNavFilter({ kind: "category", category: cat.id })}
                    style={editorialNavStyle(active, t)}
                  >
                    <span style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
                      <span style={{ color: active ? barColor : t.inkMuted, display: "inline-flex" }}>
                        {cat.icon}
                      </span>
                      <span>{cat.label}</span>
                      <span style={{ fontSize: 10.5, color: t.inkFaint, fontWeight: 450 }}>
                        {cat.grimoireAlias}
                      </span>
                    </span>
                    <span
                      style={{
                        fontSize: 11,
                        color: active ? t.inkPrimary : t.inkSubtle,
                        fontVariantNumeric: "tabular-nums",
                      }}
                    >
                      {count}
                    </span>
                    <RightEdgeBar color={barColor} bright={active || count > 0} />
                  </button>
                );
              })}
            </nav>

            {/* Borderless Folders Section with Antique Gold Diamond Rule */}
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
                  color: t.inkMuted,
                  fontSize: 11.5,
                  fontWeight: 600,
                  cursor: "pointer",
                  marginBottom: 2,
                }}
              >
                <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
                  <span style={{ color: t.gold, fontSize: 9 }}>&#9670;</span>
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
                        color: t.inkFaint,
                      }}
                    >
                      No dropped chambers
                    </div>
                  ) : (
                    folderGroups.map(([folderPath, count]) => {
                      const active =
                        navFilter.kind === "folder" && navFilter.folderPath === folderPath;
                      return (
                        <button
                          key={folderPath}
                          type="button"
                          className="hs-d-nav"
                          onClick={() => setNavFilter({ kind: "folder", folderPath })}
                          style={editorialNavStyle(active, t)}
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
                                color: active ? t.allBarColor : t.inkMuted,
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
                              color: t.inkSubtle,
                              fontVariantNumeric: "tabular-nums",
                            }}
                          >
                            {count}
                          </span>
                          {active && <RightEdgeBar color={t.allBarColor} bright />}
                        </button>
                      );
                    })
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Seamless Bottom-Left Footer: Security + Wax-Seal Crimson Panic Seal */}
          <div style={{ display: "flex", flexDirection: "column", gap: 7, paddingTop: 8, paddingRight: 10 }}>
            <button
              type="button"
              className="hs-d-nav"
              onClick={onOpenSecurity}
              style={{
                ...editorialNavStyle(false, t),
                padding: "0 8px",
                color: t.inkSecondary,
              }}
            >
              <span style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
                <Settings size={14} style={{ color: t.inkMuted }} />
                <span>Security</span>
              </span>
              <span style={{ fontSize: 10.5, color: t.inkFaint, fontFamily: "var(--font-mono)" }}>
                DPAPI
              </span>
            </button>

            <button
              type="button"
              className="hs-btn-press hs-d-panic"
              onClick={onPanicLock}
              title="Panic Seal (Esc or Ctrl+Shift+L)"
              style={{
                width: "100%",
                height: 38,
                padding: "0 10px",
                borderRadius: 9,
                border: t.panicBorder,
                background: t.panicBg,
                boxShadow: t.panicShadow,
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
                <span>Panic Seal</span>
                <span style={{ fontSize: 9.5, opacity: 0.88, fontWeight: 500 }}>
                  緊急封印
                </span>
              </span>
              <kbd
                style={{
                  fontFamily: "var(--font-mono)",
                  fontSize: 10,
                  fontWeight: 600,
                  padding: "2px 6px",
                  borderRadius: 5,
                  border: t.panicKbdBorder,
                  backgroundColor: t.panicKbdBg,
                  color: t.panicKbdColor,
                }}
              >
                Esc
              </kbd>
            </button>
          </div>
        </aside>

        {/* ONE Recessed Grimoire Canvas Carved Into Outer Shell */}
        <main
          style={{
            flex: 1,
            minWidth: 0,
            margin: "0 10px 10px 0",
            borderRadius: 14,
            border: t.canvasBorder,
            backgroundColor: t.canvasBg,
            boxShadow: t.canvasShadow,
            display: "flex",
            overflow: "hidden",
            position: "relative",
          }}
        >
          {/* Delicate Antique-Gold Filigree Corner Brackets */}
          <CornerFiligree strokeColor={t.filigreeStroke} />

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
                  padding: "24px 24px 132px",
                  textAlign: "center",
                  position: "relative",
                  overflow: "hidden",
                }}
              >
                {/* Harmonized Anime Backdrop in Empty Sanctuary */}
                <img
                  src={t.backdropImage}
                  alt=""
                  draggable={false}
                  style={{
                    position: "absolute",
                    inset: 0,
                    width: "100%",
                    height: "100%",
                    objectFit: "cover",
                    objectPosition: "center 30%",
                    opacity: t.emptyBackdropOpacity,
                    pointerEvents: "none",
                  }}
                />
                <div
                  aria-hidden="true"
                  style={{
                    position: "absolute",
                    inset: 0,
                    background: t.emptyBackdropOverlay,
                    pointerEvents: "none",
                  }}
                />

                {/* Double-Ring Astrolabe & Cardinal Stars Framing the Bespoke Grimoire Key & Wax-Seal Crest */}
                <div
                  style={{
                    position: "relative",
                    zIndex: 1,
                    width: 192,
                    height: 192,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    marginBottom: 14,
                  }}
                >
                  <div
                    aria-hidden="true"
                    style={{
                      position: "absolute",
                      inset: 22,
                      borderRadius: "50%",
                      background: t.heroBacklightGlow,
                      pointerEvents: "none",
                    }}
                  />
                  <MagicCircleWatermark size={192} theme={t} />
                  <GrimoireKeyCrest size={118} mode={themeMode} theme={t} />
                </div>

                <h1
                  style={{
                    position: "relative",
                    zIndex: 1,
                    margin: "0 0 8px",
                    fontFamily: SERIF_FONT,
                    fontSize: 23.5,
                    fontWeight: 700,
                    letterSpacing: "-0.02em",
                    color: t.inkPrimary,
                  }}
                >
                  Your Grimoire is Sealed
                </h1>
                <p
                  style={{
                    position: "relative",
                    zIndex: 1,
                    margin: 0,
                    maxWidth: 440,
                    fontSize: 13,
                    lineHeight: 1.55,
                    color: t.inkSecondary,
                  }}
                >
                  Drop scrolls, images, or files here to lock them behind AES-256-GCM
                  and shred the originals.
                </p>
              </div>
            ) : (
              /* Populated Grimoire Sheet: Subtle Corner Anime Wash + Sparkles + Relic Ledger */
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
                {/* Ultra-Subtle Masked Corner Backdrop Washes Across Populated & Inspector States */}
                <img
                  src={t.backdropImage}
                  alt=""
                  draggable={false}
                  style={{
                    position: "absolute",
                    top: 0,
                    right: 0,
                    width: "62%",
                    height: "58%",
                    objectFit: "cover",
                    objectPosition: "right top",
                    opacity: t.populatedCornerOpacity,
                    maskImage:
                      "radial-gradient(ellipse 84% 78% at 90% 8%, rgba(0,0,0,0.96) 0%, rgba(0,0,0,0.42) 48%, transparent 80%)",
                    WebkitMaskImage:
                      "radial-gradient(ellipse 84% 78% at 90% 8%, rgba(0,0,0,0.96) 0%, rgba(0,0,0,0.42) 48%, transparent 80%)",
                    pointerEvents: "none",
                  }}
                />
                <img
                  src={t.backdropImage}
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
                    opacity: t.populatedSecondaryOpacity,
                    maskImage:
                      "radial-gradient(ellipse 80% 76% at 8% 92%, rgba(0,0,0,0.9) 0%, rgba(0,0,0,0.35) 44%, transparent 78%)",
                    WebkitMaskImage:
                      "radial-gradient(ellipse 80% 76% at 8% 92%, rgba(0,0,0,0.9) 0%, rgba(0,0,0,0.35) 44%, transparent 78%)",
                    pointerEvents: "none",
                  }}
                />

                {/* Whisper-Faint Gold Margin Sparkles */}
                <MarginSparkles gold={t.gold} opacity={t.sparkleOpacity} />

                <div
                  style={{
                    flex: 1,
                    minHeight: 0,
                    overflowY: "auto",
                    padding: "16px 22px 124px",
                    position: "relative",
                    zIndex: 1,
                  }}
                >
                  {/* Editorial Table Header + Antique-Gold Hairline Gradient Rule */}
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
                      color: t.inkSubtle,
                    }}
                  >
                    {hasSelection && <span />}
                    <span>Title</span>
                    <span style={{ textAlign: "right" }}>Size</span>
                    <span style={{ textAlign: "right" }}>Sealed</span>
                  </div>

                  <GoldHairlineRule gradient={t.goldLineGradient} gold={t.gold} />

                  <div style={{ paddingTop: 4 }}>
                    {filteredFiles.map((entry) => {
                      const isFocused = inspectedFile?.id === entry.id;
                      const isChecked = selectedIds.has(entry.id);
                      const folder = extractFolderPath(entry);
                      const leadingEdgeColor = isChecked
                        ? t.allBarColor
                        : isFocused
                          ? t.gold
                          : null;

                      return (
                        <div
                          key={entry.id}
                          className="hs-d-row"
                          onClick={() => setInspectedId(entry.id)}
                          onDoubleClick={() => onPreviewFullscreen?.(entry)}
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
                              ? `1px solid ${t.rowCheckedBorder}`
                              : isFocused
                                ? `1px solid ${t.rowFocusedBorder}`
                                : "1px solid transparent",
                            background: isChecked
                              ? t.rowCheckedBg
                              : isFocused
                                ? t.rowFocusedBg
                                : "transparent",
                            cursor: "pointer",
                            marginTop: 3,
                            overflow: "hidden",
                          }}
                        >
                          {/* Leading 2px Antique-Gold / Crimson Relic Seal Edge */}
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
                              <CheckboxSquare checked={isChecked} theme={t} />
                            </button>
                          )}

                          <div style={{ display: "flex", alignItems: "center", gap: 11, minWidth: 0 }}>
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
                                  className="hs-d-hover-relic"
                                  style={{
                                    display: "inline-flex",
                                    transition: "opacity 120ms ease",
                                  }}
                                >
                                  <RelicFileBadge entry={entry} theme={t} />
                                </span>
                                <span
                                  className="hs-d-hover-check"
                                  style={{
                                    position: "absolute",
                                    inset: 0,
                                    display: "inline-flex",
                                    alignItems: "center",
                                    justifyContent: "center",
                                  }}
                                >
                                  <CheckboxSquare checked={false} theme={t} />
                                </span>
                              </button>
                            ) : (
                              <RelicFileBadge entry={entry} theme={t} />
                            )}

                            <div style={{ minWidth: 0 }}>
                              <div
                                style={{
                                  fontSize: 13,
                                  fontWeight: isFocused ? 600 : 500,
                                  color: t.inkPrimary,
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
                                    display: "inline-flex",
                                    alignItems: "center",
                                    gap: 4,
                                    fontSize: 10.5,
                                    fontFamily: "var(--font-mono)",
                                    color: t.inkMuted,
                                    marginTop: 1,
                                    whiteSpace: "nowrap",
                                    overflow: "hidden",
                                    textOverflow: "ellipsis",
                                  }}
                                >
                                  <span style={{ color: t.gold, fontSize: 8 }}>&#9670;</span>
                                  <span>{folder}</span>
                                </div>
                              )}
                            </div>
                          </div>

                          <span
                            style={{
                              textAlign: "right",
                              fontSize: 12,
                              color: t.inkSecondary,
                              fontVariantNumeric: "tabular-nums",
                            }}
                          >
                            {formatBytes(entry.size_bytes)}
                          </span>

                          <span
                            style={{
                              textAlign: "right",
                              fontSize: 11.5,
                              color: t.inkSubtle,
                              fontVariantNumeric: "tabular-nums",
                            }}
                          >
                            {formatDate(entry.sealed_at)}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>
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
                border: t.dockBorder,
                backgroundColor: t.dockBg,
                boxShadow: t.dockShadow,
                overflow: "hidden",
                zIndex: 10,
              }}
            >
              {/* Top Antique-Gold Hairline Sheen */}
              <div
                aria-hidden="true"
                style={{
                  height: 1.5,
                  width: "100%",
                  background: t.goldSheenGradient,
                }}
              />

              {/* Top Metadata Strip with Corner Diamond Pips */}
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  padding: "7px 14px",
                  borderBottom: t.dockHeaderBorder,
                  backgroundColor: t.dockHeaderBg,
                  fontSize: 11.5,
                  color: t.inkMuted,
                }}
              >
                <div style={{ display: "flex", alignItems: "center", gap: 9 }}>
                  <span style={{ color: t.gold, fontSize: 7.5, opacity: 0.85 }}>&#9670;</span>
                  <span style={{ display: "inline-flex", alignItems: "center", gap: 5 }}>
                    <Lock size={11.5} style={{ color: t.gold }} />
                    <span>暗号化 · AES-256-GCM</span>
                  </span>
                  <span style={{ color: t.gold, fontSize: 8 }}>&#9670;</span>
                  <span style={{ display: "inline-flex", alignItems: "center", gap: 5 }}>
                    <Upload size={11.5} />
                    <span>Drop files or folders</span>
                  </span>
                </div>
                <div style={{ display: "inline-flex", alignItems: "center", gap: 9 }}>
                  <span style={{ fontVariantNumeric: "tabular-nums" }}>
                    {files.length === 0
                      ? "4-Pass Wipe"
                      : `${files.length} items · ${formatBytes(totalVaultSize)}`}
                  </span>
                  <span style={{ color: t.gold, fontSize: 7.5, opacity: 0.85 }}>&#9670;</span>
                </div>
              </div>

              {/* Input & Practical Contextual Action Row */}
              <div style={{ padding: "10px 12px 10px 14px" }}>
                <input
                  type="text"
                  className="hs-d-search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={
                    files.length === 0
                      ? "Drop scrolls anywhere, or filter sealed entries..."
                      : "Search sealed files, chambers, or extensions..."
                  }
                  aria-label="Filter sealed files"
                  style={{
                    width: "100%",
                    height: 28,
                    border: "none",
                    background: "transparent",
                    color: t.inkPrimary,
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
                          color: t.inkPrimary,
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
                          style={miniDockBtnStyle}
                        >
                          <Eye size={12} />
                          <span>Preview</span>
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => onExportFiles?.(selectedArray)}
                        style={miniDockBtnStyle}
                      >
                        <Download size={12} />
                        <span>Export</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => onShredFiles?.(selectedArray)}
                        style={{
                          ...miniDockBtnStyle,
                          color: t.shredBtnColor,
                          backgroundColor: t.shredBtnBg,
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
                          ...miniDockBtnStyle,
                          padding: "0 5px",
                          color: t.inkMuted,
                          backgroundColor: "transparent",
                        }}
                      >
                        <X size={12} />
                      </button>
                    </div>
                  ) : (
                    <span style={{ fontSize: 11.5, color: t.inkMuted }}>
                      {files.length === 0
                        ? "In-Memory Preview · Zero Temp Files"
                        : "Space: Quick Look · Enter: Preview"}
                    </span>
                  )}

                  {/* Collector's Gold-Rimmed Key Pill CTA */}
                  <button
                    type="button"
                    className="hs-btn-press"
                    onClick={onSealFiles}
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      gap: 6,
                      height: 31,
                      padding: "0 14px",
                      borderRadius: 9999,
                      border: t.dockCtaBorder,
                      backgroundColor: t.dockCtaBg,
                      color: t.dockCtaColor,
                      fontSize: 12,
                      fontWeight: 600,
                      cursor: "pointer",
                      flexShrink: 0,
                      boxShadow: t.dockCtaShadow,
                    }}
                  >
                    <KeyRound size={13} strokeWidth={2.2} style={{ color: t.dockCtaKeyColor }} />
                    <span>Seal Files</span>
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* Spacebar-Toggled Collector's-Edition Quick Look Inspector */}
          {files.length > 0 && inspectorOpen && inspectedFile && (
            <aside
              aria-label="File quick inspector"
              style={{
                width: 294,
                flexShrink: 0,
                borderLeft: t.inspectorBorder,
                backgroundColor: t.inspectorBg,
                padding: "16px 14px",
                display: "flex",
                flexDirection: "column",
                justifyContent: "space-between",
                gap: 14,
                overflowY: "auto",
                position: "relative",
              }}
            >
              {/* Soft Top Collector Glow */}
              <div
                aria-hidden="true"
                style={{
                  position: "absolute",
                  inset: 0,
                  background: t.inspectorTopGlow,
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
                      color: t.inkMuted,
                    }}
                  >
                    <span style={{ color: t.gold, fontSize: 9 }}>&#9670;</span>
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
                      border: t.inspectorCloseBorder,
                      backgroundColor: t.inspectorCloseBg,
                      color: t.inkMuted,
                      display: "inline-flex",
                      alignItems: "center",
                      justifyContent: "center",
                      cursor: "pointer",
                    }}
                  >
                    <X size={12} />
                  </button>
                </div>

                {/* Double-Hairline Framed Instant Mini-Preview Card */}
                <div
                  style={{
                    borderRadius: 12,
                    border: t.inspectorCardOuterBorder,
                    backgroundColor: t.inspectorCardOuterBg,
                    padding: 4,
                    boxShadow: "0 6px 18px rgba(0, 0, 0, 0.12)",
                  }}
                >
                  <div
                    style={{
                      borderRadius: 8.5,
                      border: t.inspectorCardInnerBorder,
                      backgroundColor: t.inspectorCardBg,
                      padding: 11,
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
                          fontFamily: "var(--font-mono)",
                          fontSize: 11,
                          lineHeight: 1.55,
                          color: t.inspectorCodeColor,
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
                        <RelicFileBadge entry={inspectedFile} theme={t} size={38} iconSize={18} />
                        <span style={{ fontSize: 11.5, color: t.inkMuted }}>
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
                      color: t.inkPrimary,
                      wordBreak: "break-word",
                      marginBottom: 3,
                    }}
                  >
                    {inspectedFile.original_name}
                  </div>
                  <div style={{ fontSize: 11.5, color: t.inkMuted }}>
                    {inspectedFile.mime_type}
                  </div>
                </div>

                {/* ◆ ARCHIVE RECORD ◆ Editorial Gold Hairline Divider */}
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
                      background: `linear-gradient(90deg, transparent, ${t.goldBorder})`,
                    }}
                  />
                  <span
                    style={{
                      fontFamily: "var(--font-mono)",
                      fontSize: 9.5,
                      letterSpacing: "0.14em",
                      color: t.gold,
                      fontWeight: 600,
                      whiteSpace: "nowrap",
                    }}
                  >
                    &#9670; ARCHIVE RECORD &#9670;
                  </span>
                  <span
                    style={{
                      flex: 1,
                      height: 1,
                      background: `linear-gradient(90deg, ${t.goldBorder}, transparent)`,
                    }}
                  />
                </div>

                {/* Collector Metadata */}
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
                  <span style={{ color: t.inkSubtle }}>Size</span>
                  <span
                    style={{
                      color: t.inkPrimary,
                      fontWeight: 550,
                      fontVariantNumeric: "tabular-nums",
                    }}
                  >
                    {formatBytes(inspectedFile.size_bytes)}
                  </span>

                  <span style={{ color: t.inkSubtle }}>Chamber</span>
                  <span
                    style={{
                      color: t.inkPrimary,
                      fontFamily: "var(--font-mono)",
                      fontSize: 10.5,
                      wordBreak: "break-all",
                    }}
                  >
                    {extractFolderPath(inspectedFile) ?? "Vault Root"}
                  </span>

                  <span style={{ color: t.inkSubtle }}>Sealed</span>
                  <span style={{ color: t.inkPrimary }}>
                    {formatDate(inspectedFile.sealed_at)}
                  </span>

                  <span style={{ color: t.inkSubtle }}>Seal Hash</span>
                  <span>
                    <span
                      style={{
                        display: "inline-block",
                        padding: "2px 7px",
                        borderRadius: 5,
                        border: t.hashChipBorder,
                        backgroundColor: t.hashChipBg,
                        color: t.gold,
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
                className="hs-btn-press"
                onClick={() => onPreviewFullscreen?.(inspectedFile)}
                style={{
                  position: "relative",
                  zIndex: 1,
                  width: "100%",
                  height: 36,
                  borderRadius: 9999,
                  border: t.fullscreenBtnBorder,
                  backgroundColor: t.fullscreenBtnBg,
                  boxShadow: t.fullscreenBtnShadow,
                  color: t.inkPrimary,
                  fontSize: 12,
                  fontWeight: 650,
                  display: "inline-flex",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: 6,
                  cursor: "pointer",
                }}
              >
                <Maximize2 size={13} style={{ color: t.gold }} />
                <span>Open Fullscreen</span>
              </button>
            </aside>
          )}
        </main>
      </div>
    </div>
  );
};

const RelicFileBadge: React.FC<{
  entry: VaultFileEntry;
  theme: GrimoireTheme;
  size?: number;
  iconSize?: number;
}> = ({ entry, theme, size = 28, iconSize = 14 }) => {
  const tone = theme.relicTones[entry.category];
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

const GoldHairlineRule: React.FC<{ gradient: string; gold: string }> = ({
  gradient,
  gold,
}) => (
  <div
    aria-hidden="true"
    style={{
      position: "relative",
      display: "flex",
      alignItems: "center",
      height: 7,
    }}
  >
    <span style={{ fontSize: 6.5, color: gold, opacity: 0.72, lineHeight: 1 }}>&#9670;</span>
    <span style={{ flex: 1, height: 1, background: gradient }} />
    <span style={{ fontSize: 7, color: gold, opacity: 0.8, lineHeight: 1, padding: "0 4px" }}>
      &#9670;
    </span>
    <span style={{ flex: 1, height: 1, background: gradient }} />
    <span style={{ fontSize: 6.5, color: gold, opacity: 0.72, lineHeight: 1 }}>&#9670;</span>
  </div>
);

const SparkleGlyph: React.FC<{
  size: number;
  gold: string;
  opacity: number;
  style: React.CSSProperties;
}> = ({ size, gold, opacity, style }) => (
  <svg
    aria-hidden="true"
    width={size}
    height={size}
    viewBox="0 0 16 16"
    fill="none"
    style={{
      position: "absolute",
      pointerEvents: "none",
      opacity,
      ...style,
    }}
  >
    <path
      d="M8 0.5 L9.4 6.6 L15.5 8 L9.4 9.4 L8 15.5 L6.6 9.4 L0.5 8 L6.6 6.6 Z"
      fill={gold}
    />
  </svg>
);

const MarginSparkles: React.FC<{ gold: string; opacity: number }> = ({
  gold,
  opacity,
}) => (
  <>
    <SparkleGlyph
      size={9}
      gold={gold}
      opacity={opacity * 0.72}
      style={{ top: 74, right: 10 }}
    />
    <SparkleGlyph
      size={7}
      gold={gold}
      opacity={opacity * 0.58}
      style={{ top: 188, right: 11 }}
    />
    <SparkleGlyph
      size={10}
      gold={gold}
      opacity={opacity * 0.75}
      style={{ bottom: 132, right: 20 }}
    />
    <SparkleGlyph
      size={11}
      gold={gold}
      opacity={opacity * 0.78}
      style={{ bottom: 92, left: 26 }}
    />
    <SparkleGlyph
      size={7}
      gold={gold}
      opacity={opacity * 0.55}
      style={{ bottom: 52, left: 54 }}
    />
  </>
);

const GrimoireKeyCrest: React.FC<{
  size: number;
  mode: ConceptDMode;
  theme: GrimoireTheme;
}> = ({ size, mode, theme }) => {
  const uid = useId().replace(/:/g, "");
  const waxGradId = `hs-wax-${uid}`;
  const goldGradId = `hs-gold-${uid}`;
  const goldDeepId = `hs-gold-deep-${uid}`;
  const isDark = mode === "dark";
  const inkStroke = isDark ? "#241608" : "#3a250a";

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 120 120"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      role="img"
      aria-label="Ornate Grimoire Key and Crimson Wax-Seal Crest"
      style={{
        position: "relative",
        zIndex: 2,
        filter: isDark
          ? "drop-shadow(0 8px 20px rgba(0, 0, 0, 0.65)) drop-shadow(0 0 18px rgba(212, 175, 95, 0.24))"
          : "drop-shadow(0 8px 18px rgba(24, 24, 27, 0.16)) drop-shadow(0 2px 10px rgba(184, 139, 42, 0.24))",
      }}
    >
      <defs>
        <radialGradient id={waxGradId} cx="40%" cy="34%" r="68%">
          <stop offset="0%" stopColor="#f03e49" />
          <stop offset="52%" stopColor="#cc1c28" />
          <stop offset="100%" stopColor="#7f0c16" />
        </radialGradient>
        <linearGradient id={goldGradId} x1="25%" y1="10%" x2="78%" y2="92%">
          <stop offset="0%" stopColor="#fff0bd" />
          <stop offset="38%" stopColor="#e3be67" />
          <stop offset="72%" stopColor="#c49736" />
          <stop offset="100%" stopColor="#f2d380" />
        </linearGradient>
        <linearGradient id={goldDeepId} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#e0b85c" />
          <stop offset="100%" stopColor="#8d661a" />
        </linearGradient>
      </defs>

      {/* Outer scalloped crimson wax-seal octagon / rosette */}
      <polygon
        points="60,20 75,26 94,26 94,45 100,60 94,75 94,94 75,94 60,100 45,94 26,94 26,75 20,60 26,45 26,26 45,26"
        fill={`url(#${waxGradId})`}
        stroke={theme.gold}
        strokeWidth="1.2"
        strokeLinejoin="round"
      />

      {/* Faceted inner crimson diamond medallion & bevel highlights */}
      <polygon
        points="60,24 96,60 60,96 24,60"
        fill="rgba(255, 255, 255, 0.06)"
        stroke={`url(#${goldGradId})`}
        strokeWidth="1"
      />
      <polygon
        points="60,24 76,60 60,60 44,60"
        fill="rgba(255, 214, 218, 0.1)"
      />
      <polygon
        points="60,96 76,60 60,60 44,60"
        fill="rgba(30, 4, 8, 0.24)"
      />

      {/* Raised inner circular wax lip + beaded antique gold filigree */}
      <circle
        cx="60"
        cy="60"
        r="31.5"
        fill="rgba(130, 12, 22, 0.58)"
        stroke={theme.gold}
        strokeWidth="1.15"
      />
      <circle
        cx="60"
        cy="60"
        r="27.5"
        stroke={theme.gold}
        strokeOpacity="0.65"
        strokeWidth="0.9"
        strokeDasharray="1.6 3.2"
      />

      {/* Subtle crossed antique-gold astrolabe flourishes flanking the key */}
      <path
        d="M35 45 C27 54 27 66 35 75 M85 45 C93 54 93 66 85 75"
        stroke={`url(#${goldGradId})`}
        strokeWidth="1.25"
        strokeLinecap="round"
      />
      <circle cx="32.5" cy="60" r="1.4" fill={`url(#${goldGradId})`} />
      <circle cx="87.5" cy="60" r="1.4" fill={`url(#${goldGradId})`} />

      {/* Ornate Antique-Gold Grimoire Key (centered upright) */}
      {/* Top fleur-de-lis spire */}
      <path
        d="M60 11.5 L62.5 16.8 L60 19.5 L57.5 16.8 Z"
        fill={`url(#${goldGradId})`}
        stroke={inkStroke}
        strokeWidth="0.7"
        strokeLinejoin="round"
      />

      {/* Quatrefoil / four-petal filigree bow */}
      <circle
        cx="60"
        cy="26.5"
        r="7.2"
        stroke={`url(#${goldGradId})`}
        strokeWidth="3.1"
        fill="none"
      />
      <circle
        cx="51.8"
        cy="34.2"
        r="6.2"
        stroke={`url(#${goldGradId})`}
        strokeWidth="2.9"
        fill="none"
      />
      <circle
        cx="68.2"
        cy="34.2"
        r="6.2"
        stroke={`url(#${goldGradId})`}
        strokeWidth="2.9"
        fill="none"
      />
      <circle
        cx="60"
        cy="41.5"
        r="6.8"
        stroke={`url(#${goldGradId})`}
        strokeWidth="2.9"
        fill="none"
      />
      {/* Crisp contour pass over bow */}
      <circle
        cx="60"
        cy="34"
        r="9.4"
        stroke={inkStroke}
        strokeOpacity="0.45"
        strokeWidth="0.7"
        fill="none"
      />

      {/* Center bow crimson cabochon jewel inside diamond bezel */}
      <polygon
        points="60,26.8 67.2,34 60,41.2 52.8,34"
        fill={`url(#${goldDeepId})`}
        stroke={inkStroke}
        strokeWidth="0.75"
      />
      <circle
        cx="60"
        cy="34"
        r="3.2"
        fill="#ef2b34"
        stroke="#fff0bd"
        strokeWidth="0.7"
      />
      <circle cx="58.9" cy="32.9" r="0.9" fill="#ffffff" fillOpacity="0.85" />

      {/* Ornate crossguard / winged collar */}
      <path
        d="M45 50.5 C48.5 47.5 54 48 60 48.5 C66 48 71.5 47.5 75 50.5 C71.5 53 66 53.5 60 53 C54 53.5 48.5 53 45 50.5 Z"
        fill={`url(#${goldGradId})`}
        stroke={inkStroke}
        strokeWidth="0.75"
        strokeLinejoin="round"
      />

      {/* Key shaft */}
      <rect
        x="57.7"
        y="49.5"
        width="4.6"
        height="52.5"
        rx="2.3"
        fill={`url(#${goldGradId})`}
        stroke={inkStroke}
        strokeWidth="0.75"
      />

      {/* Decorative fluted collar rings */}
      <rect
        x="55.8"
        y="61.5"
        width="8.4"
        height="2.7"
        rx="1.2"
        fill={`url(#${goldGradId})`}
        stroke={inkStroke}
        strokeWidth="0.65"
      />
      <rect
        x="56.5"
        y="66"
        width="7"
        height="2.2"
        rx="1.1"
        fill={`url(#${goldGradId})`}
        stroke={inkStroke}
        strokeWidth="0.65"
      />

      {/* Asymmetric stepped grimoire key bit / wards (right) + delicate left balance flourish */}
      <path
        d="M62.3 78.5 H75.5 V83.5 H68.5 V87.2 H74 V91.5 H67.2 V96.2 H77.5 V100 H62.3 Z"
        fill={`url(#${goldGradId})`}
        stroke={inkStroke}
        strokeWidth="0.75"
        strokeLinejoin="round"
      />
      <path
        d="M57.7 84.5 H51.5 L49.5 87.8 L52.5 90.8 H57.7"
        fill={`url(#${goldDeepId})`}
        stroke={inkStroke}
        strokeWidth="0.7"
        strokeLinejoin="round"
      />

      {/* Tiny terminal diamond pommel at bottom of shaft */}
      <polygon
        points="60,101.2 63.4,104.8 60,108.5 56.6,104.8"
        fill={`url(#${goldGradId})`}
        stroke={inkStroke}
        strokeWidth="0.7"
      />
    </svg>
  );
};

const CircularLogoBadge: React.FC<{
  size: number;
  borderWidth?: number;
  goldRing?: boolean;
  theme: GrimoireTheme;
}> = ({ size, borderWidth = 1.5, goldRing = false, theme }) => (
  <div
    style={{
      width: size,
      height: size,
      borderRadius: "50%",
      padding: goldRing ? 3 : 0,
      border: goldRing ? `1.5px solid ${theme.logoRingColor}` : "none",
      backgroundColor: goldRing ? theme.logoOuterPlateBg : "transparent",
      display: "inline-flex",
      alignItems: "center",
      justifyContent: "center",
      flexShrink: 0,
      boxShadow: goldRing ? theme.logoGlow : "none",
    }}
  >
    <div
      style={{
        width: "100%",
        height: "100%",
        borderRadius: "50%",
        overflow: "hidden",
        border: `${borderWidth}px solid ${theme.logoRingColor}`,
        backgroundColor: "#ef2b34",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <img
        src={conceptDLogo}
        alt="Heavenly Seal Grimoire Emblem"
        draggable={false}
        style={{
          width: "100%",
          height: "100%",
          objectFit: "cover",
          objectPosition: "center",
          display: "block",
        }}
      />
    </div>
  </div>
);

const MagicCircleWatermark: React.FC<{ size: number; theme: GrimoireTheme }> = ({
  size,
  theme,
}) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 200 200"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    aria-hidden="true"
    style={{
      position: "absolute",
      inset: 0,
      pointerEvents: "none",
    }}
  >
    <circle
      cx="100"
      cy="100"
      r="95"
      stroke={theme.magicGoldStroke}
      strokeOpacity={theme.magicGoldOpacityOuter}
      strokeWidth="1"
      strokeDasharray="3 4"
    />
    <circle
      cx="100"
      cy="100"
      r="84"
      stroke={theme.magicGoldStroke}
      strokeOpacity={theme.magicGoldOpacityInner}
      strokeWidth="1"
    />
    <circle
      cx="100"
      cy="100"
      r="74"
      stroke={theme.magicInkStroke}
      strokeOpacity={theme.magicInkOpacityOuter}
      strokeWidth="0.9"
    />
    <circle
      cx="100"
      cy="100"
      r="64"
      stroke={theme.magicGoldStroke}
      strokeOpacity={theme.magicGoldOpacityInner}
      strokeWidth="0.9"
    />
    <polygon
      points="100,15 174,100 100,185 26,100"
      stroke={theme.magicGoldStroke}
      strokeOpacity={theme.magicGoldOpacityInner}
      strokeWidth="0.9"
    />
    <polygon
      points="39,39 161,39 161,161 39,161"
      stroke={theme.magicInkStroke}
      strokeOpacity={theme.magicInkOpacityInner}
      strokeWidth="0.8"
    />
    {/* Four cardinal 4-point diamond stars */}
    <path d="M100 3 L102 8.5 L107.5 10.5 L102 12.5 L100 18 L98 12.5 L92.5 10.5 L98 8.5 Z" fill={theme.magicGoldStroke} fillOpacity={theme.magicGoldSparkleOpacity} />
    <path d="M189.5 92.5 L191.5 98 L197 100 L191.5 102 L189.5 107.5 L187.5 102 L182 100 L187.5 98 Z" fill={theme.magicGoldStroke} fillOpacity={theme.magicGoldSparkleOpacity} />
    <path d="M100 182 L102 187.5 L107.5 189.5 L102 191.5 L100 197 L98 191.5 L92.5 189.5 L98 187.5 Z" fill={theme.magicGoldStroke} fillOpacity={theme.magicGoldSparkleOpacity} />
    <path d="M10.5 92.5 L12.5 98 L18 100 L12.5 102 L10.5 107.5 L8.5 102 L3 100 L8.5 98 Z" fill={theme.magicGoldStroke} fillOpacity={theme.magicGoldSparkleOpacity} />
  </svg>
);

const CornerFiligree: React.FC<{ strokeColor: string }> = ({ strokeColor }) => {
  const cornerBase: React.CSSProperties = {
    position: "absolute",
    width: 18,
    height: 18,
    pointerEvents: "none",
    zIndex: 4,
  };
  return (
    <>
      <span
        aria-hidden="true"
        style={{
          ...cornerBase,
          top: 9,
          left: 9,
          borderTop: `1.5px solid ${strokeColor}`,
          borderLeft: `1.5px solid ${strokeColor}`,
          borderTopLeftRadius: 6,
        }}
      />
      <span
        aria-hidden="true"
        style={{
          ...cornerBase,
          top: 9,
          right: 9,
          borderTop: `1.5px solid ${strokeColor}`,
          borderRight: `1.5px solid ${strokeColor}`,
          borderTopRightRadius: 6,
        }}
      />
      <span
        aria-hidden="true"
        style={{
          ...cornerBase,
          bottom: 9,
          left: 9,
          borderBottom: `1.5px solid ${strokeColor}`,
          borderLeft: `1.5px solid ${strokeColor}`,
          borderBottomLeftRadius: 6,
        }}
      />
      <span
        aria-hidden="true"
        style={{
          ...cornerBase,
          bottom: 9,
          right: 9,
          borderBottom: `1.5px solid ${strokeColor}`,
          borderRight: `1.5px solid ${strokeColor}`,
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

const CheckboxSquare: React.FC<{ checked: boolean; theme: GrimoireTheme }> = ({
  checked,
  theme,
}) => (
  <span
    aria-hidden="true"
    style={{
      width: 15,
      height: 15,
      borderRadius: 4,
      border: checked
        ? `1.5px solid ${theme.checkboxCheckedBg}`
        : theme.checkboxUncheckedBorder,
      backgroundColor: checked ? theme.checkboxCheckedBg : theme.checkboxUncheckedBg,
      color: theme.checkboxCheckedColor,
      display: "inline-flex",
      alignItems: "center",
      justifyContent: "center",
    }}
  >
    {checked && <Check size={10.5} strokeWidth={3} />}
  </span>
);

function editorialNavStyle(active: boolean, theme: GrimoireTheme): React.CSSProperties {
  return {
    position: "relative",
    width: "100%",
    height: 30,
    padding: "0 14px 0 8px",
    borderRadius: "8px 0 0 8px",
    border: "none",
    backgroundColor: active ? theme.navActiveBg : "transparent",
    color: active ? theme.inkPrimary : theme.inkSecondary,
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
