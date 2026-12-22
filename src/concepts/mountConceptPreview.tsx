import React, { useState } from "react";
import ReactDOM from "react-dom/client";
import { VaultWorkspace } from "../components/VaultWorkspace";
import type { SessionInitInfo, VaultFileEntry } from "../types/vault";
import { ConceptBSidebarInspector } from "./ConceptBSidebarInspector";
import { ConceptCWarmGallery } from "./ConceptCWarmGallery";
import { ConceptDAnimeVault } from "./ConceptDAnimeVault";
import { ConceptETacticalVault } from "./ConceptETacticalVault";
import "../styles/theme.css";

export type ConceptVariant =
  | "b-empty"
  | "b-populated"
  | "b-inspector"
  | "c-empty"
  | "c-populated"
  | "d-empty"
  | "d-populated"
  | "d-inspector"
  | "d-dark-empty"
  | "d-dark-populated"
  | "d-dark-inspector"
  | "e-empty"
  | "e-populated"
  | "e-inspector"
  | "final-empty"
  | "final-populated";

const SAMPLE_FILES: VaultFileEntry[] = [
  {
    id: "f-01",
    original_name: "architecture_blueprint.pdf",
    relative_path: "Legal & Tax/2025/architecture_blueprint.pdf",
    extension: "pdf",
    mime_type: "application/pdf",
    category: "document",
    size_bytes: 2_845_120,
    sealed_at: "2026-12-12T18:22:00Z",
    sha256_prefix: "9f4b2a18c0e7",
  },
  {
    id: "f-02",
    original_name: "passport_scan_front.png",
    relative_path: "Identity Docs/passport_scan_front.png",
    extension: "png",
    mime_type: "image/png",
    category: "image",
    size_bytes: 1_942_016,
    sealed_at: "2026-12-13T09:15:00Z",
    sha256_prefix: "4a7c91d0e231",
  },
  {
    id: "f-03",
    original_name: "recovery_notes.md",
    relative_path: null,
    extension: "md",
    mime_type: "text/markdown",
    category: "document",
    size_bytes: 18_432,
    sealed_at: "2026-12-13T14:04:00Z",
    sha256_prefix: "7d3e11f48b20",
  },
  {
    id: "f-04",
    original_name: "board_meeting_clip.mp4",
    relative_path: "Recordings/Q4/board_meeting_clip.mp4",
    extension: "mp4",
    mime_type: "video/mp4",
    category: "media",
    size_bytes: 18_450_944,
    sealed_at: "2026-12-11T21:40:00Z",
    sha256_prefix: "3c11e920a81b",
  },
  {
    id: "f-05",
    original_name: "keystore_export.json",
    relative_path: null,
    extension: "json",
    mime_type: "application/json",
    category: "document",
    size_bytes: 4_096,
    sealed_at: "2026-12-14T11:30:00Z",
    sha256_prefix: "a82f04d19c55",
  },
  {
    id: "f-06",
    original_name: "voice_memo_09.m4a",
    relative_path: null,
    extension: "m4a",
    mime_type: "audio/mp4",
    category: "media",
    size_bytes: 3_120_640,
    sealed_at: "2026-12-10T07:50:00Z",
    sha256_prefix: "5e9012bc33f1",
  },
  {
    id: "f-07",
    original_name: "cold_archive_bundle.bin",
    relative_path: null,
    extension: "bin",
    mime_type: "application/octet-stream",
    category: "other",
    size_bytes: 8_388_608,
    sealed_at: "2026-12-09T16:10:00Z",
    sha256_prefix: "e4198ab7c204",
  },
];

const SAMPLE_INIT_INFO: SessionInitInfo = {
  is_initialized: true,
  error_code: 404,
  error_title: "Resource Not Found",
  error_subtitle: "Mocked offline preview enclave",
  hardware_id_preview: "HW-94F2-C81B-E07A",
  screenshot_blocked: true,
};

const ProductionVaultHarness: React.FC<{ initialFiles: VaultFileEntry[] }> = ({
  initialFiles,
}) => {
  const [files, setFiles] = useState<VaultFileEntry[]>(initialFiles);
  return (
    <VaultWorkspace
      files={files}
      isDecoySession={false}
      initInfo={SAMPLE_INIT_INFO}
      onFilesChanged={setFiles}
      onPanicLock={() => {}}
    />
  );
};

let activeRoot: ReactDOM.Root | null = null;

export function mountConceptPreview(variant: ConceptVariant): void {
  const existingAppRoot = document.getElementById("root");
  if (existingAppRoot) {
    existingAppRoot.style.display = "none";
  }

  let container = document.getElementById("concept-preview-root");
  if (!container) {
    container = document.createElement("div");
    container.id = "concept-preview-root";
    container.style.position = "fixed";
    container.style.inset = "0";
    container.style.zIndex = "9999";
    document.body.appendChild(container);
  }
  if (!activeRoot) {
    activeRoot = ReactDOM.createRoot(container);
  }

  let element: React.ReactNode;
  switch (variant) {
    case "b-empty":
      element = <ConceptBSidebarInspector key={variant} files={[]} />;
      break;
    case "b-populated":
      element = (
        <ConceptBSidebarInspector
          key={variant}
          files={SAMPLE_FILES}
          initialInspectedId="f-05"
          initialInspectorOpen={false}
        />
      );
      break;
    case "b-inspector":
      element = (
        <ConceptBSidebarInspector
          key={variant}
          files={SAMPLE_FILES}
          initialInspectedId="f-05"
          initialInspectorOpen={true}
          initialSelectedIds={["f-01", "f-05"]}
        />
      );
      break;
    case "c-empty":
      element = <ConceptCWarmGallery key={variant} files={[]} />;
      break;
    case "c-populated":
      element = (
        <ConceptCWarmGallery
          key={variant}
          files={SAMPLE_FILES}
          initialSelectedIds={["f-01", "f-02", "f-05"]}
        />
      );
      break;
    case "d-empty":
      element = <ConceptDAnimeVault key={variant} files={[]} />;
      break;
    case "d-populated":
      element = (
        <ConceptDAnimeVault
          key={variant}
          files={SAMPLE_FILES}
          initialInspectedId="f-05"
          initialInspectorOpen={false}
        />
      );
      break;
    case "d-inspector":
      element = (
        <ConceptDAnimeVault
          key={variant}
          files={SAMPLE_FILES}
          initialInspectedId="f-05"
          initialInspectorOpen={true}
          initialSelectedIds={["f-01", "f-05"]}
        />
      );
      break;
    case "d-dark-empty":
      element = <ConceptDAnimeVault key={variant} mode="dark" files={[]} />;
      break;
    case "d-dark-populated":
      element = (
        <ConceptDAnimeVault
          key={variant}
          mode="dark"
          files={SAMPLE_FILES}
          initialInspectedId="f-05"
          initialInspectorOpen={false}
        />
      );
      break;
    case "d-dark-inspector":
      element = (
        <ConceptDAnimeVault
          key={variant}
          mode="dark"
          files={SAMPLE_FILES}
          initialInspectedId="f-05"
          initialInspectorOpen={true}
          initialSelectedIds={["f-01", "f-05"]}
        />
      );
      break;
    case "e-empty":
      element = <ConceptETacticalVault key={variant} files={[]} />;
      break;
    case "e-populated":
      element = (
        <ConceptETacticalVault
          key={variant}
          files={SAMPLE_FILES}
          initialInspectedId="f-05"
          initialInspectorOpen={false}
        />
      );
      break;
    case "e-inspector":
      element = (
        <ConceptETacticalVault
          key={variant}
          files={SAMPLE_FILES}
          initialInspectedId="f-05"
          initialInspectorOpen={true}
          initialSelectedIds={["f-01", "f-05"]}
        />
      );
      break;
    case "final-empty":
      element = <ProductionVaultHarness key={variant} initialFiles={[]} />;
      break;
    case "final-populated":
      element = <ProductionVaultHarness key={variant} initialFiles={SAMPLE_FILES} />;
      break;
  }

  activeRoot.render(<React.StrictMode>{element}</React.StrictMode>);
}
