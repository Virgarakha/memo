"use client";

import { useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  CONNECTOR_CATALOG,
  type ConnectorId,
  type ConnectorsRegistryState,
  type DriveSyncedFile,
} from "@/lib/app-connectors";
import { copyTextSafe, generateUuid } from "@/lib/id";
import {
  ArrowRight,
  ArrowUp,
  Check,
  ExternalLink,
  FileSpreadsheet,
  FileText,
  KeyRound,
  Link2,
  Loader2,
  Mic,
  Plus,
  Presentation,
  Share2,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";

export function ConnectorBrandIcon({
  id,
  size = 20,
}: {
  id: ConnectorId;
  size?: number;
}) {
  if (id === "gdrive") {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 87.3 78"
        fill="none"
        aria-hidden="true"
      >
        <path
          d="M6.6 66.85L10.45 73.5C11.25 74.9 12.4 76 13.75 76.8L27.5 53H0C0 54.55 0.4 56.1 1.2 57.5L6.6 66.85Z"
          fill="#0066DA"
        />
        <path
          d="M43.65 25L29.9 1.2C28.55 2 27.4 3.1 26.6 4.5L1.2 48.5C0.4 49.9 0 51.45 0 53H27.5L43.65 25Z"
          fill="#00AC47"
        />
        <path
          d="M73.55 76.8C74.9 76 76.05 74.9 76.85 73.5L78.45 70.75L86.1 57.5C86.9 56.1 87.3 54.55 87.3 53H59.8L65.65 64.5L73.55 76.8Z"
          fill="#EA4335"
        />
        <path
          d="M43.65 25L57.4 1.2C56.05 0.4 54.5 0 52.9 0H34.4C32.8 0 31.25 0.45 29.9 1.2L43.65 25Z"
          fill="#00832D"
        />
        <path
          d="M59.8 53H27.5L13.75 76.8C15.1 77.6 16.65 78 18.25 78H69.05C70.65 78 72.2 77.55 73.55 76.8L59.8 53Z"
          fill="#2684FC"
        />
        <path
          d="M73.4 26.5L60.7 4.5C59.9 3.1 58.75 2 57.4 1.2L43.65 25L59.8 53H87.25C87.25 51.45 86.85 49.9 86.05 48.5L73.4 26.5Z"
          fill="#FFBA00"
        />
      </svg>
    );
  }

  if (id === "github") {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 24 24"
        fill="#1c1c1e"
        aria-hidden="true"
      >
        <path
          fillRule="evenodd"
          clipRule="evenodd"
          d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.53 1.032 1.53 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0112 6.844c.85.004 1.705.115 2.504.337 1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.019 10.019 0 0022 12.017C22 6.484 17.522 2 12 2z"
        />
      </svg>
    );
  }

  if (id === "notion") {
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none">
        <rect
          x="3"
          y="3"
          width="18"
          height="18"
          rx="4"
          fill="#ffffff"
          stroke="#1c1c1e"
          strokeWidth="2"
        />
        <path
          d="M8 16.5V7.5L15.8 16.5V7.5"
          stroke="#1c1c1e"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    );
  }

  if (id === "slack") {
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none">
        <rect x="13" y="2" width="4" height="9" rx="2" fill="#2EB67D" />
        <rect x="13" y="13" width="9" height="4" rx="2" fill="#ECB22E" />
        <rect x="7" y="13" width="4" height="9" rx="2" fill="#E01E5A" />
        <rect x="2" y="7" width="9" height="4" rx="2" fill="#36C5F0" />
      </svg>
    );
  }

  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <rect
        x="2.5"
        y="5"
        width="19"
        height="14"
        rx="2.5"
        fill="#ffffff"
        stroke="#E5E7EB"
      />
      <path
        d="M3.5 6.5L12 13L20.5 6.5"
        stroke="#EA4335"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M3.5 6.5V17.5"
        stroke="#4285F4"
        strokeWidth="2.4"
        strokeLinecap="round"
      />
      <path
        d="M20.5 6.5V17.5"
        stroke="#34A853"
        strokeWidth="2.4"
        strokeLinecap="round"
      />
    </svg>
  );
}

function FileKindIcon({ mimeType }: { mimeType: DriveSyncedFile["mimeType"] }) {
  if (mimeType === "gsheet") {
    return <FileSpreadsheet className="w-4 h-4 text-[#0F9D58] shrink-0" />;
  }
  if (mimeType === "gslide") {
    return <Presentation className="w-4 h-4 text-[#F4B400] shrink-0" />;
  }
  return <FileText className="w-4 h-4 text-[#4285F4] shrink-0" />;
}

interface AppConnectorsModalProps {
  connectorsState: ConnectorsRegistryState;
  initialConnectorId?: ConnectorId;
  onChangeConnectorsState: (next: ConnectorsRegistryState) => void;
  onUseInChat: (connectorId: ConnectorId, fileId?: string | null) => void;
  onClose: () => void;
}

export default function AppConnectorsModal({
  connectorsState,
  initialConnectorId = "gdrive",
  onChangeConnectorsState,
  onUseInChat,
  onClose,
}: AppConnectorsModalProps) {
  const [selectedId, setSelectedId] = useState<ConnectorId>(initialConnectorId);
  const [syncTab, setSyncTab] = useState<"link" | "oauth" | "manual">("link");
  const [sharedUrlInput, setSharedUrlInput] = useState("");
  const [oauthTokenInput, setOauthTokenInput] = useState(
    connectorsState.gdrive.accessToken ?? ""
  );
  const [manualTitle, setManualTitle] = useState("");
  const [manualContent, setManualContent] = useState("");
  const [githubRepoInput, setGithubRepoInput] = useState("Virgarakha/memo");
  const [githubTokenInput, setGithubTokenInput] = useState("");
  const [syncBusy, setSyncBusy] = useState(false);
  const [syncMessage, setSyncMessage] = useState<{
    kind: "ok" | "err";
    text: string;
  } | null>(null);
  const [copiedCmd, setCopiedCmd] = useState(false);

  const catalogItem =
    CONNECTOR_CATALOG.find((c) => c.id === selectedId) ?? CONNECTOR_CATALOG[0];
  const currentState = connectorsState[selectedId];

  function handleInstallConnector() {
    setSyncMessage(null);
    const next: ConnectorsRegistryState = {
      ...connectorsState,
      [selectedId]: {
        ...connectorsState[selectedId],
        installed: true,
        installedAt: new Date().toISOString(),
      },
    };
    onChangeConnectorsState(next);
    setSyncMessage({
      kind: "ok",
      text: `${catalogItem.name} berhasil di-install! Sekarang Anda dapat mengetik ${catalogItem.slashCommand} di kolom chat AI.`,
    });
  }

  function handleUninstallConnector() {
    setSyncMessage(null);
    const next: ConnectorsRegistryState = {
      ...connectorsState,
      [selectedId]: {
        ...connectorsState[selectedId],
        installed: false,
      },
    };
    onChangeConnectorsState(next);
  }

  async function handleImportGoogleLink(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = sharedUrlInput.trim();
    if (!trimmed || syncBusy) return;

    setSyncBusy(true);
    setSyncMessage(null);
    try {
      const res = await fetch("/api/integrations/gdrive", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "fetch_url",
          url: trimmed,
        }),
      });
      const data = (await res.json()) as {
        file?: DriveSyncedFile;
        error?: string;
      };
      if (!res.ok || !data.file) {
        throw new Error(
          data.error || "Gagal mengambil dokumen dari link Google Drive."
        );
      }

      const imported = data.file;
      const existing = connectorsState.gdrive.files.filter(
        (f) => f.id !== imported.id
      );
      onChangeConnectorsState({
        ...connectorsState,
        gdrive: {
          ...connectorsState.gdrive,
          installed: true,
          installedAt:
            connectorsState.gdrive.installedAt || new Date().toISOString(),
          files: [imported, ...existing],
        },
      });
      setSharedUrlInput("");
      setSyncMessage({
        kind: "ok",
        text: `Berhasil menghubungkan "${imported.name}" ke /drive!`,
      });
    } catch (err) {
      setSyncMessage({
        kind: "err",
        text:
          err instanceof Error
            ? err.message
            : "Terjadi kesalahan saat mengimpor link Google Drive.",
      });
    } finally {
      setSyncBusy(false);
    }
  }

  async function handleSyncOAuthDrive(e: React.FormEvent) {
    e.preventDefault();
    const token = oauthTokenInput.trim();
    if (!token || syncBusy) return;

    setSyncBusy(true);
    setSyncMessage(null);
    try {
      const res = await fetch("/api/integrations/gdrive", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "list_oauth",
          accessToken: token,
        }),
      });
      const data = (await res.json()) as {
        accountEmail?: string;
        files?: DriveSyncedFile[];
        error?: string;
      };
      if (!res.ok || !data.files) {
        throw new Error(
          data.error || "Gagal menyinkronkan akun Google Drive via OAuth."
        );
      }

      const apiFiles = data.files;
      const nonApiFiles = connectorsState.gdrive.files.filter(
        (f) => f.source !== "google_api"
      );
      onChangeConnectorsState({
        ...connectorsState,
        gdrive: {
          ...connectorsState.gdrive,
          installed: true,
          installedAt:
            connectorsState.gdrive.installedAt || new Date().toISOString(),
          accessToken: token,
          accountEmail: data.accountEmail,
          files: [...apiFiles, ...nonApiFiles],
        },
      });
      setSyncMessage({
        kind: "ok",
        text: `Tersinkronisasi dengan Google Drive${data.accountEmail ? ` (${data.accountEmail})` : ""}: ${apiFiles.length} file terbaru siap diakses lewat /drive.`,
      });
    } catch (err) {
      setSyncMessage({
        kind: "err",
        text:
          err instanceof Error
            ? err.message
            : "Gagal menyinkronkan OAuth Google Drive.",
      });
    } finally {
      setSyncBusy(false);
    }
  }

  async function handleSyncGitHubRepo(e: React.FormEvent) {
    e.preventDefault();
    const repo = githubRepoInput.trim();
    if (!repo || syncBusy) return;
    setSyncBusy(true);
    setSyncMessage(null);
    try {
      const res = await fetch("/api/integrations/github", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          repo,
          token: githubTokenInput.trim() || undefined,
          limit: 24,
        }),
      });
      const data = (await res.json()) as {
        repo?: string;
        file?: DriveSyncedFile;
        error?: string;
      };
      if (!res.ok || !data.file) {
        throw new Error(data.error || "Failed to sync GitHub repository.");
      }
      const imported = data.file;
      const existing = connectorsState.github.files.filter(
        (f) => f.id !== imported.id
      );
      onChangeConnectorsState({
        ...connectorsState,
        github: {
          ...connectorsState.github,
          installed: true,
          installedAt:
            connectorsState.github.installedAt || new Date().toISOString(),
          files: [imported, ...existing],
        },
      });
      setSyncMessage({
        kind: "ok",
        text: `Synced ${data.repo} Issues & Pull Requests into /github!`,
      });
    } catch (err) {
      setSyncMessage({
        kind: "err",
        text:
          err instanceof Error
            ? err.message
            : "Could not sync GitHub repository.",
      });
    } finally {
      setSyncBusy(false);
    }
  }

  function handleAddManualFile(e: React.FormEvent) {
    e.preventDefault();
    if (!manualTitle.trim() || !manualContent.trim()) return;

    const newFile: DriveSyncedFile = {
      id: `custom-${generateUuid()}`,
      name: manualTitle.trim(),
      mimeType: selectedId === "gdrive" ? "gdoc" : "note",
      updatedAt: "Baru saja",
      content: manualContent.trim().slice(0, 12_000),
      source: "workspace",
    };

    onChangeConnectorsState({
      ...connectorsState,
      [selectedId]: {
        ...connectorsState[selectedId],
        installed: true,
        installedAt:
          connectorsState[selectedId].installedAt || new Date().toISOString(),
        files: [newFile, ...connectorsState[selectedId].files],
      },
    });
    setManualTitle("");
    setManualContent("");
    setSyncMessage({
      kind: "ok",
      text: `Dokumen "${newFile.name}" ditambahkan ke ${catalogItem.slashCommand}.`,
    });
  }

  function handleRemoveFile(fileId: string) {
    onChangeConnectorsState({
      ...connectorsState,
      [selectedId]: {
        ...connectorsState[selectedId],
        files: connectorsState[selectedId].files.filter((f) => f.id !== fileId),
      },
    });
  }

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.18 }}
      onPointerDown={(e) => {
        e.stopPropagation();
        if (e.target === e.currentTarget) onClose();
      }}
      onWheel={(e) => e.stopPropagation()}
      onContextMenu={(e) => e.stopPropagation()}
      className="fixed inset-0 z-50 bg-[#050038]/35 backdrop-blur-[2px] flex items-center justify-center p-3 sm:p-5 select-text"
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.94, y: 16 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.96, y: 10 }}
        transition={{ type: "spring", stiffness: 440, damping: 30, mass: 0.8 }}
        className="relative w-full max-w-[840px] max-h-[calc(100vh-28px)] overflow-y-auto rounded-[24px] bg-white border border-[#e6e6e2] shadow-[0_24px_64px_rgba(5,0,56,0.22)] p-4 sm:p-6"
      >
        {/* Top Connector Pills + Close Button */}
        <div className="flex items-center justify-between gap-2 mb-3.5">
          <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
            {CONNECTOR_CATALOG.map((item) => {
              const isSelected = item.id === selectedId;
              const isInstalled = connectorsState[item.id]?.installed;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setSelectedId(item.id);
                    setSyncMessage(null);
                  }}
                  className={`px-3 py-1.5 rounded-full text-xs font-semibold inline-flex items-center gap-1.5 transition cursor-pointer shrink-0 ${
                    isSelected
                      ? "bg-[#eef2ff] text-[#3859ff] border border-[#c7d4ff]"
                      : "bg-[#f6f6f4] hover:bg-[#ededeb] text-[#4a4d57] border border-transparent"
                  }`}
                >
                  <ConnectorBrandIcon id={item.id} size={14} />
                  <span>{item.shortLabel}</span>
                  <code className="text-[10.5px] opacity-75">
                    {item.slashCommand}
                  </code>
                  {isInstalled && (
                    <span className="w-4 h-4 rounded-full bg-emerald-500 text-white inline-flex items-center justify-center">
                      <Check className="w-2.5 h-2.5" strokeWidth={3} />
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={onClose}
            title="Tutup"
            className="w-8 h-8 rounded-full flex items-center justify-center text-[#4a4d57] hover:bg-[#f2f2f0] transition cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* ===================================================================
            MIRO CONNECTOR SHOWCASE HERO BANNER (Matches uploaded screenshot!)
           =================================================================== */}
        <div
          className={`relative rounded-[20px] bg-gradient-to-br ${catalogItem.accentBg} overflow-hidden min-h-[360px] sm:min-h-[395px] p-5 sm:p-7 flex flex-col justify-between`}
        >
          {/* Miniature Whiteboard Preview Card on Right */}
          <div
            style={{
              backgroundImage:
                "radial-gradient(#cbd0da 1.15px, transparent 1.15px)",
              backgroundSize: "16px 16px",
            }}
            className="hidden sm:block absolute top-6 right-0 bottom-0 left-[31%] rounded-tl-[22px] bg-[#f5f6f8] border-t border-l border-white/85 shadow-[-12px_10px_32px_rgba(12,35,95,0.14)] p-4 overflow-hidden pointer-events-none"
          >
            {/* Mini top-left board title bar */}
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-[12px] bg-white border border-[#e6e6e2] shadow-2xs">
              <span className="font-display font-bold text-[15px] tracking-tight text-[#050038]">
                memo
              </span>
              <span className="w-3.5 h-3.5 rounded-[4px] bg-[#3859ff]" />
              <span className="text-[12.5px] font-semibold text-[#1c1c1e]">
                Q3 planning
              </span>
              <span className="text-[#9ca3af] text-xs pl-0.5">⋮</span>
            </div>

            <div className="mt-3 flex items-start gap-3">
              {/* Mini left toolbar */}
              <div className="w-9 rounded-[12px] bg-white border border-[#e6e6e2] shadow-2xs py-1.5 flex flex-col items-center gap-2.5 text-[#1c1c1e]">
                <span className="w-6.5 h-6.5 rounded-[8px] bg-[#7c4dff] text-white flex items-center justify-center">
                  <Sparkles className="w-3.5 h-3.5" />
                </span>
                <span className="text-[11px] font-semibold">↖</span>
                <span className="w-3.5 h-3.5 rounded-[3px] border-[1.5px] border-[#1c1c1e]" />
                <span className="text-[11px] font-serif font-bold">T</span>
                <span className="w-3.5 h-3.5 rounded-full border-[1.5px] border-[#1c1c1e]" />
              </div>

              {/* Mini Document Card */}
              <div className="w-[245px] space-y-2">
                <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[9px] bg-white border border-[#e6e6e2] shadow-2xs text-[11px] font-medium text-[#1c1c1e]">
                  <span className="w-3.5 h-3.5 rounded-[4px] bg-[#3859ff] text-white inline-flex items-center justify-center text-[8px]">
                    ≡
                  </span>
                  <span>Planning brief</span>
                  <ConnectorBrandIcon id={selectedId} size={11} />
                  <span className="text-[#9ca3af] pl-1">⤢ ⋯</span>
                </div>

                <div className="rounded-[16px] bg-white border border-[#e6e6e2] shadow-xs p-4 space-y-3">
                  <p className="text-[14px] font-bold text-[#1c1c1e]">
                    Q3 plan at a glance
                  </p>
                  <div className="space-y-1.5">
                    <p className="text-[10.5px] font-semibold text-[#1c1c1e]">
                      Key themes
                    </p>
                    <div className="h-2 w-full rounded-full bg-[#e4e6eb]" />
                    <div className="h-2 w-4/5 rounded-full bg-[#e4e6eb]" />
                  </div>
                  <div className="space-y-1.5 pt-1">
                    <p className="text-[10.5px] font-semibold text-[#1c1c1e]">
                      Decisions
                    </p>
                    <div className="h-2 w-11/12 rounded-full bg-[#e4e6eb]" />
                    <div className="h-2 w-3/5 rounded-full bg-[#e4e6eb]" />
                  </div>
                </div>
              </div>

              {/* Mini Collaborator Cursors & Decision Chips */}
              <div className="flex-1 space-y-2 pt-1 pl-1">
                <div className="inline-flex items-center gap-1 mb-1">
                  <span className="text-[#7c3aed] text-xs -mt-3">↖</span>
                  <span className="px-2.5 py-0.5 rounded-full bg-[#dcd3ff] border border-[#8b5cf6] text-[#2e1065] text-[11px] font-semibold">
                    Kate
                  </span>
                </div>

                <div className="px-2.5 py-1 rounded-full bg-[#fef08a] text-[#422006] text-[10.5px] font-medium flex items-center gap-1.5 w-fit shadow-2xs">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#ca8a04]" />
                  Budget holds at Q2 level
                </div>
                <div className="px-2.5 py-1 rounded-full bg-[#ddd6fe] text-[#2e1065] text-[10.5px] font-medium flex items-center gap-1.5 w-fit shadow-2xs">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#7c3aed]" />
                  Two hires by August
                </div>
                <div className="px-2.5 py-1 rounded-full bg-[#bbf7d0] text-[#14532d] text-[10.5px] font-medium flex items-center gap-1.5 w-fit shadow-2xs">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#16a34a]" />
                  Ship billing first
                </div>

                <div className="pt-8 pl-6 inline-flex items-center gap-1">
                  <span className="text-[#16a34a] text-xs -mt-3">↖</span>
                  <span className="px-2.5 py-0.5 rounded-full bg-[#bbf7d0] border border-[#22c55e] text-[#14532d] text-[11px] font-semibold">
                    Kristina
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Floating 3D App Tile on Left */}
          <motion.div
            key={`tile-${selectedId}`}
            initial={{ opacity: 0, scale: 0.86, y: 8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            transition={{ type: "spring", stiffness: 420, damping: 26 }}
            className="relative z-10 pt-3 sm:pt-6 pl-1 sm:pl-4"
          >
            <div className="w-[104px] h-[104px] sm:w-[126px] sm:h-[126px] rounded-[28px] bg-white shadow-[0_18px_38px_rgba(12,35,95,0.22),inset_0_-3px_0_#e7edf8] border border-white flex items-center justify-center">
              <ConnectorBrandIcon id={selectedId} size={62} />
            </div>
          </motion.div>

          {/* Overlapping Bottom-Left Prompt Preview Card */}
          <motion.div
            key={`prompt-${selectedId}`}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ type: "spring", stiffness: 420, damping: 28, delay: 0.03 }}
            className="relative z-10 mt-6 sm:mt-8 max-w-[510px] rounded-[22px] bg-white border border-[#ecece8] shadow-[0_16px_40px_rgba(10,25,70,0.16)] px-5 sm:px-6 py-4 sm:py-5"
          >
            <p className="text-[16px] sm:text-[18.5px] leading-[1.5] text-[#1c1c1e] font-normal">
              {catalogItem.heroPromptBefore}{" "}
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-[8px] bg-[#dbeafe] text-[#1d4ed8] font-medium align-baseline">
                <ConnectorBrandIcon id={selectedId} size={15} />
                <span>{catalogItem.shortLabel}</span>
              </span>{" "}
              {catalogItem.heroPromptAfter}
            </p>

            <div className="mt-4 flex items-center justify-between">
              <span className="text-[#222428]">
                <Plus className="w-5 h-5" strokeWidth={1.8} />
              </span>
              <div className="flex items-center gap-2.5">
                <Mic className="w-4.5 h-4.5 text-[#222428]" strokeWidth={1.8} />
                <span className="w-8 h-8 rounded-full bg-[#1c1c1e] text-white flex items-center justify-center">
                  <ArrowUp className="w-4 h-4" strokeWidth={2} />
                </span>
              </div>
            </div>
          </motion.div>
        </div>

        {/* Carousel Indicator Dots */}
        <div className="flex items-center justify-center gap-1.5 py-3">
          {CONNECTOR_CATALOG.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setSelectedId(item.id);
                setSyncMessage(null);
              }}
              aria-label={item.name}
              className={`rounded-full transition cursor-pointer ${
                item.id === selectedId
                  ? "w-2 h-2 bg-[#1c1c1e]"
                  : "w-1.5 h-1.5 bg-[#d4d4d0] hover:bg-[#9ca3af]"
              }`}
            />
          ))}
        </div>

        {/* ===================================================================
            FOOTER BAR: App Icon + Title + Connect / Install Button
           =================================================================== */}
        <div className="pt-1 pb-2 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="w-11 h-11 rounded-[12px] bg-[#f8f9fb] border border-[#ecece8] flex items-center justify-center shrink-0">
              <ConnectorBrandIcon id={selectedId} size={28} />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-[18px] font-semibold text-[#1c1c1e] leading-snug">
                  {catalogItem.name}
                </h2>
                {currentState.installed && (
                  <span className="px-2 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 text-[11px] font-semibold inline-flex items-center gap-1">
                    <Check className="w-3 h-3" strokeWidth={2.5} />
                    Installed ({catalogItem.slashCommand} aktif)
                  </span>
                )}
              </div>
              <p className="text-[12.5px] text-[#656b81] mt-0.5">
                by{" "}
                <span className="text-[#3859ff] font-medium">
                  {catalogItem.author}
                </span>{" "}
                •{" "}
                <span>
                  Ketik{" "}
                  <code className="px-1.5 py-0.5 rounded bg-[#f2f2ee] text-[#1c1c1e] font-semibold">
                    {catalogItem.slashCommand}
                  </code>{" "}
                  di chat AI setelah install
                </span>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => {
                void copyTextSafe(
                  `${catalogItem.slashCommand} ${catalogItem.heroPromptBefore} ${catalogItem.shortLabel} ${catalogItem.heroPromptAfter}`
                );
                setCopiedCmd(true);
                setTimeout(() => setCopiedCmd(false), 1800);
              }}
              title="Salin contoh perintah slash"
              className="w-10 h-10 rounded-full border border-[#d8dadf] hover:bg-[#f5f5f3] flex items-center justify-center text-[#3859ff] transition cursor-pointer"
            >
              {copiedCmd ? (
                <Check className="w-4 h-4 text-emerald-600" />
              ) : (
                <Share2 className="w-4 h-4" />
              )}
            </button>

            {!currentState.installed ? (
              <button
                type="button"
                onClick={handleInstallConnector}
                className="h-10 px-6 rounded-full bg-[#3859ff] hover:bg-[#2948eb] text-white text-[14px] font-semibold inline-flex items-center gap-2 shadow-xs transition cursor-pointer"
              >
                <span>Install & Connect</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            ) : (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => onUseInChat(selectedId, null)}
                  className="h-10 px-5 rounded-full bg-[#3859ff] hover:bg-[#2948eb] text-white text-[13.5px] font-semibold inline-flex items-center gap-1.5 shadow-xs transition cursor-pointer"
                >
                  <span>Pakai {catalogItem.slashCommand} di Chat</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={handleUninstallConnector}
                  className="h-10 px-3.5 rounded-full border border-[#e5e5e1] hover:bg-rose-50 hover:text-rose-600 hover:border-rose-200 text-xs font-medium text-[#656b81] transition cursor-pointer"
                >
                  Uninstall
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Status Toast inside Modal */}
        <AnimatePresence>
          {syncMessage && (
            <motion.div
              initial={{ opacity: 0, y: -6, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -4, scale: 0.98 }}
              transition={{ type: "spring", stiffness: 460, damping: 30 }}
              className={`mt-3 px-3.5 py-2.5 rounded-[12px] text-xs font-medium flex items-center justify-between gap-2 ${
                syncMessage.kind === "ok"
                  ? "bg-emerald-50 border border-emerald-200 text-emerald-800"
                  : "bg-rose-50 border border-rose-200 text-rose-700"
              }`}
            >
              <span>{syncMessage.text}</span>
              <button
                type="button"
                onClick={() => setSyncMessage(null)}
                className="opacity-70 hover:opacity-100 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </motion.div>
          )}
        </AnimatePresence>

        {/* ===================================================================
            CONNECTED FILES & LIVE GOOGLE DRIVE SYNC CONFIGURATION
           =================================================================== */}
        <AnimatePresence initial={false}>
          {currentState.installed && (
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 6 }}
              transition={{ type: "spring", stiffness: 420, damping: 32 }}
              className="mt-4 pt-4 border-t border-[#ecece8] space-y-4"
            >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-[13.5px] font-semibold text-[#1c1c1e]">
                  Dokumen Tersambung ke{" "}
                  <code className="text-[#3859ff]">
                    {catalogItem.slashCommand}
                  </code>{" "}
                  ({currentState.files.length} file)
                </h3>
                <p className="text-xs text-[#656b81]">
                  {currentState.accountEmail
                    ? `Akun Google Drive terhubung: ${currentState.accountEmail}`
                    : "AI Sidekick akan membaca isi file di bawah ini saat Anda memakai perintah slash di chat."}
                </p>
              </div>

              {selectedId === "gdrive" && (
                <div className="inline-flex rounded-[10px] bg-[#f3f3f0] p-0.5 text-xs">
                  <button
                    type="button"
                    onClick={() => setSyncTab("link")}
                    className={`px-2.5 py-1 rounded-[8px] font-medium inline-flex items-center gap-1 cursor-pointer ${
                      syncTab === "link"
                        ? "bg-white text-[#1c1c1e] shadow-2xs"
                        : "text-[#656b81]"
                    }`}
                  >
                    <Link2 className="w-3.5 h-3.5" />
                    Link Google Docs/Sheets
                  </button>
                  <button
                    type="button"
                    onClick={() => setSyncTab("oauth")}
                    className={`px-2.5 py-1 rounded-[8px] font-medium inline-flex items-center gap-1 cursor-pointer ${
                      syncTab === "oauth"
                        ? "bg-white text-[#1c1c1e] shadow-2xs"
                        : "text-[#656b81]"
                    }`}
                  >
                    <KeyRound className="w-3.5 h-3.5" />
                    Google OAuth Token
                  </button>
                  <button
                    type="button"
                    onClick={() => setSyncTab("manual")}
                    className={`px-2.5 py-1 rounded-[8px] font-medium inline-flex items-center gap-1 cursor-pointer ${
                      syncTab === "manual"
                        ? "bg-white text-[#1c1c1e] shadow-2xs"
                        : "text-[#656b81]"
                    }`}
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Tambah Dokumen
                  </button>
                </div>
              )}
            </div>

            {/* Live Google Docs / Sheets / Slides Link Importer */}
            {selectedId === "gdrive" && syncTab === "link" && (
              <form
                onSubmit={(e) => void handleImportGoogleLink(e)}
                className="rounded-[14px] bg-[#f8f9fc] border border-[#e5e8f0] p-3 flex flex-col sm:flex-row items-stretch sm:items-center gap-2"
              >
                <input
                  type="url"
                  value={sharedUrlInput}
                  onChange={(e) => setSharedUrlInput(e.target.value)}
                  placeholder="Tempel link Google Docs / Sheets / Slides (akses: Siapa saja yang memiliki link)..."
                  className="flex-1 bg-white rounded-[10px] border border-[#dce0ea] px-3 py-2 text-xs text-[#1c1c1e] placeholder:text-[#8b909e] focus:outline-none focus:border-[#3859ff]"
                />
                <button
                  type="submit"
                  disabled={syncBusy || !sharedUrlInput.trim()}
                  className="px-4 py-2 rounded-[10px] bg-[#1c1c1e] hover:bg-[#32343a] disabled:opacity-50 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer shrink-0"
                >
                  {syncBusy ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Link2 className="w-3.5 h-3.5" />
                  )}
                  <span>Impor Link Live</span>
                </button>
              </form>
            )}

            {/* Google Drive OAuth2 Access Token Sync */}
            {selectedId === "gdrive" && syncTab === "oauth" && (
              <form
                onSubmit={(e) => void handleSyncOAuthDrive(e)}
                className="rounded-[14px] bg-[#f8f9fc] border border-[#e5e8f0] p-3 space-y-2"
              >
                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                  <input
                    type="password"
                    value={oauthTokenInput}
                    onChange={(e) => setOauthTokenInput(e.target.value)}
                    placeholder="Masukkan Google OAuth2 Access Token (ya29.... scope drive.readonly)"
                    className="flex-1 bg-white rounded-[10px] border border-[#dce0ea] px-3 py-2 text-xs text-[#1c1c1e] placeholder:text-[#8b909e] focus:outline-none focus:border-[#3859ff]"
                  />
                  <button
                    type="submit"
                    disabled={syncBusy || !oauthTokenInput.trim()}
                    className="px-4 py-2 rounded-[10px] bg-[#1c1c1e] hover:bg-[#32343a] disabled:opacity-50 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer shrink-0"
                  >
                    {syncBusy ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <KeyRound className="w-3.5 h-3.5" />
                    )}
                    <span>Sync Akun Drive</span>
                  </button>
                </div>
                <p className="text-[11px] text-[#656b81]">
                  Mendukung token dari Google OAuth Playground / Google Cloud OAuth dengan scope{" "}
                  <code>https://www.googleapis.com/auth/drive.readonly</code>.
                </p>
              </form>
            )}

            {/* Live GitHub Issues & PRs Repository Importer */}
            {selectedId === "github" && (
              <form
                onSubmit={(e) => void handleSyncGitHubRepo(e)}
                className="rounded-[14px] bg-[#f8f9fc] border border-[#e5e8f0] p-3 space-y-2"
              >
                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                  <input
                    type="text"
                    value={githubRepoInput}
                    onChange={(e) => setGithubRepoInput(e.target.value)}
                    placeholder="owner/repo or https://github.com/owner/repo"
                    className="flex-1 bg-white rounded-[10px] border border-[#dce0ea] px-3 py-2 text-xs text-[#1c1c1e] placeholder:text-[#8b909e] focus:outline-none focus:border-[#3859ff]"
                  />
                  <input
                    type="password"
                    value={githubTokenInput}
                    onChange={(e) => setGithubTokenInput(e.target.value)}
                    placeholder="Optional PAT (private repos)"
                    className="sm:w-48 bg-white rounded-[10px] border border-[#dce0ea] px-3 py-2 text-xs text-[#1c1c1e] placeholder:text-[#8b909e] focus:outline-none focus:border-[#3859ff]"
                  />
                  <button
                    type="submit"
                    disabled={syncBusy || !githubRepoInput.trim()}
                    className="px-4 py-2 rounded-[10px] bg-[#1c1c1e] hover:bg-[#32343a] disabled:opacity-50 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer shrink-0"
                  >
                    {syncBusy ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Link2 className="w-3.5 h-3.5" />
                    )}
                    <span>Sync Repo</span>
                  </button>
                </div>
              </form>
            )}

            {/* Custom Document Adder */}
            {((selectedId !== "gdrive" && selectedId !== "github") ||
              syncTab === "manual") && (
              <form
                onSubmit={handleAddManualFile}
                className="rounded-[14px] bg-[#f8f9fc] border border-[#e5e8f0] p-3 space-y-2"
              >
                <input
                  type="text"
                  value={manualTitle}
                  onChange={(e) => setManualTitle(e.target.value)}
                  placeholder={`Judul dokumen ${catalogItem.shortLabel} (contoh: PRD Aplikasi E-Commerce.gdoc)`}
                  className="w-full bg-white rounded-[10px] border border-[#dce0ea] px-3 py-1.5 text-xs text-[#1c1c1e] focus:outline-none focus:border-[#3859ff]"
                />
                <textarea
                  rows={3}
                  value={manualContent}
                  onChange={(e) => setManualContent(e.target.value)}
                  placeholder="Tempel isi dokumen, catatan rapat, atau data tabel yang ingin diakses AI..."
                  className="w-full bg-white rounded-[10px] border border-[#dce0ea] px-3 py-2 text-xs text-[#1c1c1e] focus:outline-none focus:border-[#3859ff]"
                />
                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={!manualTitle.trim() || !manualContent.trim()}
                    className="px-3.5 py-1.5 rounded-[9px] bg-[#1c1c1e] hover:bg-[#32343a] disabled:opacity-50 text-white text-xs font-semibold cursor-pointer"
                  >
                    Simpan ke {catalogItem.slashCommand}
                  </button>
                </div>
              </form>
            )}

            {/* List of Connected Drive Files */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-48 overflow-y-auto pr-0.5">
              {currentState.files.map((file) => (
                <div
                  key={file.id}
                  className="group rounded-[12px] border border-[#e6e6e2] bg-white hover:border-[#b9c8ff] px-3 py-2.5 flex items-start justify-between gap-2 transition"
                >
                  <button
                    type="button"
                    onClick={() => onUseInChat(selectedId, file.id)}
                    title={`Klik untuk lampirkan "${file.name}" di chat AI`}
                    className="flex items-start gap-2.5 text-left min-w-0 flex-1 cursor-pointer"
                  >
                    <div className="mt-0.5">
                      <FileKindIcon mimeType={file.mimeType} />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-semibold text-[#1c1c1e] truncate group-hover:text-[#3859ff]">
                        {file.name}
                      </p>
                      <p className="text-[11px] text-[#787b86] truncate">
                        {file.source === "shared_link"
                          ? "Google Link Live"
                          : file.source === "google_api"
                            ? "Google Drive API"
                            : "Workspace Drive"}{" "}
                        • {file.updatedAt}
                      </p>
                    </div>
                  </button>

                  <div className="flex items-center gap-1 shrink-0">
                    {file.url && (
                      <a
                        href={file.url}
                        target="_blank"
                        rel="noreferrer"
                        title="Buka di Google Drive"
                        className="w-6 h-6 rounded-md hover:bg-[#f3f3f0] flex items-center justify-center text-[#656b81]"
                      >
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    )}
                    <button
                      type="button"
                      onClick={() => handleRemoveFile(file.id)}
                      title="Hapus file dari daftar"
                      className="w-6 h-6 rounded-md hover:bg-rose-50 hover:text-rose-600 flex items-center justify-center text-[#9ca3af] cursor-pointer"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>
    </motion.div>
  );
}
