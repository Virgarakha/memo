"use client";

import {
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { AnimatePresence, motion } from "motion/react";
import { generateUuid } from "@/lib/id";
import {
  buildSelectedTargetsForAi,
  serializeBoardContextForAi,
  type SidekickCanvasDrop,
  type SidekickChatMessage,
  type SidekickPersonaId,
} from "@/lib/ai-sidekick";
import {
  CONNECTOR_CATALOG,
  loadConnectorsState,
  parseGoogleDriveUrl,
  saveConnectorsState,
  type ConnectorId,
  type ConnectorsRegistryState,
  type DriveSyncedFile,
} from "@/lib/app-connectors";
import AppConnectorsModal, {
  ConnectorBrandIcon,
} from "@/components/board/AppConnectorsModal";
import {
  canUsePlanFeature,
  formatCategoryToPlanFeature,
  FREE_AI_DAILY_PROMPT_LIMIT,
  getAiDailyPromptLimit,
  getPlanUpgradeReason,
  isAiCanvasDropAllowedForPlan,
  type PlanFeatureKey,
} from "@/lib/plans-and-templates";
import type { CanvasWidget, PlanTier } from "@/types/memo";
import {
  ArrowRight,
  ArrowUp,
  Check,
  ChevronDown,
  Compass,
  Crown,
  FileSpreadsheet,
  FileText,
  Layers,
  Loader2,
  Mic,
  MicOff,
  Microscope,
  MoreVertical,
  PanelRight,
  Plug,
  Plus,
  Presentation,
  Sparkles,
  SquarePen,
  Trash2,
  WandSparkles,
  Workflow,
  X,
} from "lucide-react";

interface ChatThread {
  id: string;
  title: string;
  updatedAt: string;
  messages: SidekickChatMessage[];
}

interface AttachedAppSelection {
  connectorId: ConnectorId;
  fileId: string | null;
  label: string;
}

interface AiSidekickPanelProps {
  boardId: string;
  boardTitle: string;
  userName: string;
  allWidgets: CanvasWidget[];
  selectedIds: string[];
  canEdit: boolean;
  teamPlan?: PlanTier;
  onRequireUpgrade?: (feature: PlanFeatureKey) => void;
  forceExpandTick?: number;
  externalPromptRequest?: {
    id: string;
    prompt: string;
    forcedFormat?: SidekickCanvasDrop["kind"] | null;
  } | null;
  onConsumeExternalRequest?: () => void;
  onAiGenerationStart: () => void;
  onAiGenerationEnd: (hadCanvasDrop: boolean) => void;
  onDropArtifactToCanvas: (drop: SidekickCanvasDrop) => string[];
  onFocusWidgets: (widgetIds: string[]) => void;
  onClose?: () => void;
}

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  0: SpeechRecognitionAlternativeLike;
  isFinal: boolean;
}

interface SpeechRecognitionEventLike {
  results: ArrayLike<SpeechRecognitionResultLike>;
}

interface SpeechRecognitionLike {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onresult: ((ev: SpeechRecognitionEventLike) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

const PERSONAS: Array<{
  id: SidekickPersonaId;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: "copilot", label: "General Sidekick", icon: Sparkles },
  { id: "product", label: "Product Leader", icon: Compass },
  { id: "ux", label: "UX Researcher", icon: Microscope },
  { id: "architect", label: "System Architect", icon: Workflow },
];

const SLASH_TO_CONNECTOR: Record<string, ConnectorId> = {
  drive: "gdrive",
  gdrive: "gdrive",
  notion: "notion",
  slack: "slack",
  gmail: "gmail",
};

function renderCleanParagraphs(text: string) {
  const paragraphs = text
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean);

  return paragraphs.map((para, pIdx) => {
    const lines = para.split("\n");
    return (
      <p key={pIdx} className="text-[14px] leading-[1.6] text-[#1c1c1e]">
        {lines.map((line, lIdx) => {
          const segments = line.split(/(\*\*[^*]+\*\*)/g);
          return (
            <span key={lIdx}>
              {lIdx > 0 && <br />}
              {segments.map((seg, sIdx) =>
                seg.startsWith("**") && seg.endsWith("**") ? (
                  <strong key={sIdx} className="font-semibold text-[#1c1c1e]">
                    {seg.slice(2, -2)}
                  </strong>
                ) : (
                  <span key={sIdx}>{seg}</span>
                )
              )}
            </span>
          );
        })}
      </p>
    );
  });
}

function DriveFileSmallIcon({
  mimeType,
}: {
  mimeType: DriveSyncedFile["mimeType"];
}) {
  if (mimeType === "gsheet") {
    return <FileSpreadsheet className="w-3.5 h-3.5 text-[#0F9D58] shrink-0" />;
  }
  if (mimeType === "gslide") {
    return <Presentation className="w-3.5 h-3.5 text-[#F4B400] shrink-0" />;
  }
  return <FileText className="w-3.5 h-3.5 text-[#4285F4] shrink-0" />;
}

function ConnectedAppsMiniIcons() {
  return (
    <span className="inline-flex items-center gap-1.5 px-2 py-1 rounded-[9px] bg-white border border-[#ecece8] shadow-[0_1px_2px_rgba(0,0,0,0.05)] hover:border-[#c7d4ff] transition">
      <svg width="13" height="13" viewBox="0 0 24 24" fill="none">
        <path d="M8.5 3.5H15.5L22 14.8H15L8.5 3.5Z" fill="#FFC107" />
        <path d="M2 14.8L8.5 3.5L12 9.6L5.5 20.5L2 14.8Z" fill="#0F9D58" />
        <path d="M5.5 20.5H18.5L22 14.8H9L5.5 20.5Z" fill="#4285F4" />
      </svg>
      <svg width="13" height="13" viewBox="0 0 24 24" fill="none">
        <rect x="13" y="2" width="4" height="9" rx="2" fill="#2EB67D" />
        <rect x="13" y="13" width="9" height="4" rx="2" fill="#ECB22E" />
        <rect x="7" y="13" width="4" height="9" rx="2" fill="#E01E5A" />
        <rect x="2" y="7" width="9" height="4" rx="2" fill="#36C5F0" />
      </svg>
      <svg width="13" height="13" viewBox="0 0 24 24" fill="none">
        <rect
          x="3"
          y="3"
          width="18"
          height="18"
          rx="3.5"
          fill="#ffffff"
          stroke="#1c1c1e"
          strokeWidth="2"
        />
        <path
          d="M8 16.5V7.5L15.5 16.5V7.5"
          stroke="#1c1c1e"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
      <svg width="13" height="13" viewBox="0 0 24 24" fill="none">
        <path
          d="M3 6.5L12 13L21 6.5V18.5C21 19.3 20.3 20 19.5 20H4.5C3.7 20 3 19.3 3 18.5V6.5Z"
          fill="#ffffff"
          stroke="#E5E7EB"
        />
        <path
          d="M3 6.5L12 13L21 6.5"
          stroke="#EA4335"
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M3 6.5V18.5"
          stroke="#4285F4"
          strokeWidth="2.4"
          strokeLinecap="round"
        />
        <path
          d="M21 6.5V18.5"
          stroke="#34A853"
          strokeWidth="2.4"
          strokeLinecap="round"
        />
      </svg>
      <svg width="13" height="13" viewBox="0 0 24 24" fill="none">
        <rect x="2" y="2" width="20" height="20" rx="5" fill="#A3B126" />
        <circle
          cx="12"
          cy="12"
          r="5"
          stroke="#1c1c1e"
          strokeWidth="2"
          strokeDasharray="18 6"
        />
      </svg>
      <svg width="13" height="13" viewBox="0 0 24 24" fill="none">
        <rect x="3" y="3" width="18" height="18" rx="3.5" fill="#4285F4" />
        <rect x="7" y="7" width="10" height="10" rx="1.5" fill="#ffffff" />
        <path d="M3 16.5H7V21" fill="#34A853" />
        <path d="M17 3V7H21" fill="#FBBC04" />
      </svg>
    </span>
  );
}

const emptySubscribe = () => () => {};

function makeFreshThread(): ChatThread {
  return {
    id: generateUuid(),
    title: "New chat",
    updatedAt: new Date().toISOString(),
    messages: [],
  };
}

export default function AiSidekickPanel({
  boardId,
  boardTitle,
  userName,
  allWidgets,
  selectedIds,
  canEdit,
  forceExpandTick = 0,
  externalPromptRequest,
  onConsumeExternalRequest,
  onAiGenerationStart,
  onAiGenerationEnd,
  onDropArtifactToCanvas,
  onFocusWidgets,
  teamPlan = "free",
  onRequireUpgrade,
}: AiSidekickPanelProps) {
  const threadsStorageKey = `memo:sidekick-threads-v2:${boardId}`;
  const legacyStorageKey = `memo:sidekick-chat-v1:${boardId}`;

  const [persona, setPersona] = useState<SidekickPersonaId>("copilot");
  const [contextMode, setContextMode] = useState<"auto" | "board">("auto");

  // Default hidden / tucked-behind bottom-center peek state (opens ONLY on click!)
  const [isPinnedOpen, setIsPinnedOpen] = useState(false);
  const [showAppsBanner, setShowAppsBanner] = useState(true);

  // App Connectors / Plugins Registry (Google Drive /drive, Notion /notion, Slack /slack, Gmail /gmail)
  const [connectorsState, setConnectorsState] =
    useState<ConnectorsRegistryState>(() => loadConnectorsState());
  const [showConnectorsModal, setShowConnectorsModal] = useState(false);
  const [modalConnectorId, setModalConnectorId] =
    useState<ConnectorId>("gdrive");
  const [attachedApp, setAttachedApp] = useState<AttachedAppSelection | null>(
    null
  );
  const [dismissedSlashInput, setDismissedSlashInput] = useState<string | null>(
    null
  );

  // Menus inside the open chat card
  const [showThreadMenu, setShowThreadMenu] = useState(false);
  const [showMoreMenu, setShowMoreMenu] = useState(false);
  const [showPlusMenu, setShowPlusMenu] = useState(false);

  const [threads, setThreads] = useState<ChatThread[]>(() => {
    if (typeof window === "undefined") return [makeFreshThread()];
    try {
      const savedV2 = window.localStorage.getItem(threadsStorageKey);
      if (savedV2) {
        const parsed = JSON.parse(savedV2) as ChatThread[];
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
      const legacy = window.localStorage.getItem(legacyStorageKey);
      if (legacy) {
        const oldMsgs = JSON.parse(legacy) as SidekickChatMessage[];
        if (Array.isArray(oldMsgs) && oldMsgs.length > 0) {
          const firstUser = oldMsgs.find((m) => m.role === "user");
          return [
            {
              id: generateUuid(),
              title: (firstUser?.content || "Chat").slice(0, 22),
              updatedAt: new Date().toISOString(),
              messages: oldMsgs,
            },
          ];
        }
      }
    } catch {
      // Ignore storage read errors
    }
    return [makeFreshThread()];
  });

  const [activeThreadId, setActiveThreadId] = useState<string>(
    () => threads[0]?.id ?? ""
  );

  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [errorText, setErrorText] = useState<string | null>(null);
  const [aiQuota, setAiQuota] = useState<{
    usedToday: number;
    dailyLimit: number | null;
    remainingToday: number | null;
  } | null>(null);

  useEffect(() => {
    let cancelled = false;
    async function fetchQuota() {
      try {
        const res = await fetch(
          `/api/ai/sidekick?boardId=${encodeURIComponent(boardId)}`
        );
        if (!res.ok) return;
        const data = (await res.json()) as {
          quota?: {
            usedToday: number;
            dailyLimit: number | null;
            remainingToday: number | null;
          };
        };
        if (!cancelled && data.quota) {
          setAiQuota(data.quota);
        }
      } catch {
        // Ignore transient network errors
      }
    }
    void fetchQuota();
    return () => {
      cancelled = true;
    };
  }, [boardId, teamPlan]);

  const dockRef = useRef<HTMLDivElement | null>(null);
  const scrollEndRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const handledExternalIdRef = useRef<string | null>(null);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);

  const [seenExpandTick, setSeenExpandTick] = useState(forceExpandTick);
  if (forceExpandTick !== seenExpandTick) {
    setSeenExpandTick(forceExpandTick);
    if (forceExpandTick > 0) {
      setIsPinnedOpen(true);
    }
  }

  const isExpanded = isPinnedOpen;

  useEffect(() => {
    if (forceExpandTick > 0) {
      inputRef.current?.focus();
    }
  }, [forceExpandTick]);

  const activeThread = useMemo(
    () => threads.find((t) => t.id === activeThreadId) ?? threads[0],
    [threads, activeThreadId]
  );
  const messages = activeThread?.messages ?? [];

  const firstName = useMemo(() => {
    const cleaned = (userName || "Creator")
      .replace(/^Visiting\s+/i, "")
      .trim();
    return cleaned.split(/\s+/)[0] || "Creator";
  }, [userName]);

  const isHydrated = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );

  const installedConnectorItems = useMemo(
    () =>
      isHydrated
        ? CONNECTOR_CATALOG.filter((c) => connectorsState[c.id]?.installed)
        : [],
    [connectorsState, isHydrated]
  );

  // Detect live slash command typing in the persistent input bar: e.g. "/", "/d", "/drive"
  const activeSlashQuery = useMemo(() => {
    if (dismissedSlashInput === input) return null;
    const match = input.match(/(?:^|\s)\/([a-z0-9_-]*)$/i);
    if (!match) return null;
    return match[1].toLowerCase();
  }, [input, dismissedSlashInput]);

  const matchingSlashConnectors = useMemo(() => {
    if (activeSlashQuery === null) return [];
    if (!activeSlashQuery) return CONNECTOR_CATALOG;
    return CONNECTOR_CATALOG.filter(
      (c) =>
        c.slashCommand.slice(1).startsWith(activeSlashQuery) ||
        c.id.startsWith(activeSlashQuery) ||
        c.shortLabel.toLowerCase().includes(activeSlashQuery)
    );
  }, [activeSlashQuery]);

  function handleUpdateConnectorsState(next: ConnectorsRegistryState) {
    setConnectorsState(next);
    saveConnectorsState(next);
  }

  function openConnectorsModal(targetId: ConnectorId = "gdrive") {
    if (!canUsePlanFeature(teamPlan, "app_connectors")) {
      setShowPlusMenu(false);
      setShowMoreMenu(false);
      setShowThreadMenu(false);
      onRequireUpgrade?.("app_connectors");
      return;
    }
    setModalConnectorId(targetId);
    setShowPlusMenu(false);
    setShowMoreMenu(false);
    setShowThreadMenu(false);
    setShowConnectorsModal(true);
  }

  function selectSlashConnector(
    connectorId: ConnectorId,
    fileId: string | null = null
  ) {
    if (!canUsePlanFeature(teamPlan, "app_connectors")) {
      onRequireUpgrade?.("app_connectors");
      return;
    }
    const state = connectorsState[connectorId];
    const catalog =
      CONNECTOR_CATALOG.find((c) => c.id === connectorId) ??
      CONNECTOR_CATALOG[0];

    if (!state?.installed) {
      openConnectorsModal(connectorId);
      return;
    }

    const pickedFile = fileId
      ? state.files.find((f) => f.id === fileId) ?? null
      : null;

    setAttachedApp({
      connectorId,
      fileId: pickedFile ? pickedFile.id : null,
      label: pickedFile ? pickedFile.name : catalog.shortLabel,
    });

    // Remove the trailing /command token from input while preserving any preceding text
    setInput((prev) => prev.replace(/(?:^|\s)\/[a-z0-9_-]*$/i, " ").trimStart());
    setDismissedSlashInput(null);
    setErrorText(null);
    setIsPinnedOpen(true);
    setTimeout(() => inputRef.current?.focus(), 20);
  }

  // Persist threads per board
  useEffect(() => {
    if (typeof window === "undefined") return;
    try {
      window.localStorage.setItem(
        threadsStorageKey,
        JSON.stringify(threads.slice(0, 12))
      );
    } catch {
      // Ignore storage quota errors
    }
  }, [threads, threadsStorageKey]);

  // Auto-scroll to newest message when open
  useEffect(() => {
    if (isExpanded) {
      scrollEndRef.current?.scrollIntoView({ behavior: "smooth" });
    }
  }, [messages.length, loading, isExpanded]);

  // Auto-collapse chat card & close inner dropdowns when clicking anywhere outside on the board / UI
  useEffect(() => {
    function onOutsidePointerDown(ev: PointerEvent) {
      if (showConnectorsModal) return;
      const targetNode = ev.target as HTMLElement | null;
      const el = dockRef.current;
      if (el && targetNode && el.contains(targetNode)) return;
      if (targetNode?.closest?.("[data-sidekick-trigger]")) return;
      setShowThreadMenu(false);
      setShowMoreMenu(false);
      setShowPlusMenu(false);
      setIsPinnedOpen(false);
      inputRef.current?.blur();
    }

    function onKeyDown(ev: KeyboardEvent) {
      if (ev.key === "Escape" && !showConnectorsModal) {
        setShowThreadMenu(false);
        setShowMoreMenu(false);
        setShowPlusMenu(false);
        setIsPinnedOpen(false);
      }
    }

    window.addEventListener("pointerdown", onOutsidePointerDown, true);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("pointerdown", onOutsidePointerDown, true);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [showConnectorsModal]);

  const effectiveScope: "selected" | "board" =
    contextMode === "auto" && selectedIds.length > 0 ? "selected" : "board";

  const quickPrompts = useMemo(() => {
    if (!canUsePlanFeature(teamPlan, "ai_structured_generation")) {
      if (effectiveScope === "selected" && selectedIds.length > 0) {
        return [
          "Perbaiki & rapikan teks di dalam objek ini",
          "Terjemahkan isi objek ini ke Bahasa Inggris",
          "Rangkum objek yang dipilih secara singkat",
        ];
      }
      return [
        "Rangkum isi board ini secara singkat",
        "Brainstorm 4 sticky notes ide fitur utama",
        "Buat 1 shape catatan kesimpulan diskusi",
      ];
    }
    if (
      canUsePlanFeature(teamPlan, "app_connectors") &&
      connectorsState.gdrive.installed
    ) {
      return [
        "/drive Pull the Q3 planning files into a one-page brief di board",
        "/drive Buat tabel backlog dari Spreadsheet Product Backlog",
        "/drive Buat flowchart dari hasil User Research di Drive",
        "Buat 3 slide presentasi pitch deck",
        "Rangkum isi board ini",
      ];
    }
    if (effectiveScope === "selected" && selectedIds.length > 0) {
      return [
        "Perbaiki & kembangkan teks di dalam objek ini",
        "Terjemahkan isi objek ini ke Bahasa Inggris",
        "Rangkum objek yang dipilih",
        "Buat Flowchart baru dari ide terpilih",
      ];
    }
    return [
      "Buat flowchart aplikasi di board",
      "Brainstorm 6 sticky notes ide fitur",
      "Buat 3 slide presentasi pitch deck",
      "Buat kanban sprint & tabel backlog",
      "Rangkum isi board ini",
    ];
  }, [
    connectorsState.gdrive.installed,
    effectiveScope,
    selectedIds.length,
    teamPlan,
  ]);

  function updateThreadMessages(
    threadId: string,
    updater: (prevMsgs: SidekickChatMessage[], prevTitle: string) => {
      messages: SidekickChatMessage[];
      title?: string;
    }
  ) {
    setThreads((prev) =>
      prev.map((t) => {
        if (t.id !== threadId) return t;
        const res = updater(t.messages, t.title);
        return {
          ...t,
          title: res.title ?? t.title,
          updatedAt: new Date().toISOString(),
          messages: res.messages.slice(-30),
        };
      })
    );
  }

  function buildExternalConnectorContext(
    selection: AttachedAppSelection,
    latestState: ConnectorsRegistryState,
    extraLiveFile?: DriveSyncedFile | null
  ): string {
    const connState = latestState[selection.connectorId];
    const catalog =
      CONNECTOR_CATALOG.find((c) => c.id === selection.connectorId) ??
      CONNECTOR_CATALOG[0];

    const filesToInclude: DriveSyncedFile[] = [];
    if (extraLiveFile) {
      filesToInclude.push(extraLiveFile);
    }

    if (selection.fileId) {
      const target = connState.files.find((f) => f.id === selection.fileId);
      if (target && !filesToInclude.some((x) => x.id === target.id)) {
        filesToInclude.push(target);
      }
    } else {
      for (const f of connState.files) {
        if (!filesToInclude.some((x) => x.id === f.id)) {
          filesToInclude.push(f);
        }
      }
    }

    if (filesToInclude.length === 0) {
      return `Plugin ${catalog.name} (${catalog.slashCommand}) aktif, namun belum ada dokumen di dalamnya.`;
    }

    const blocks = filesToInclude.map(
      (f, idx) =>
        `--- DOKUMEN ${idx + 1}: "${f.name}" (Tipe: ${f.mimeType.toUpperCase()}, Update: ${f.updatedAt}) ---\n${f.content}`
    );

    return `Sumber Plugin Aktif: ${catalog.name} (${catalog.slashCommand})${connState.accountEmail ? ` — Akun: ${connState.accountEmail}` : ""}\nTotal Dokumen Diakses: ${filesToInclude.length}\n\n${blocks.join("\n\n").slice(0, 28_000)}`;
  }

  async function sendPrompt(
    rawPrompt: string,
    forcedFormat?: SidekickCanvasDrop["kind"] | null
  ) {
    const trimmed = rawPrompt.trim();
    if ((!trimmed && !attachedApp) || loading || !activeThread) return;

    // 0. Gate forced formats, daily quota, & structured AI generation on Free Plan
    if (forcedFormat && !isAiCanvasDropAllowedForPlan(teamPlan, forcedFormat)) {
      const forcedGated =
        formatCategoryToPlanFeature(forcedFormat) ?? "ai_structured_generation";
      onRequireUpgrade?.(forcedGated);
      return;
    }

    const effectiveDailyLimit =
      aiQuota?.dailyLimit !== undefined
        ? aiQuota.dailyLimit
        : getAiDailyPromptLimit(teamPlan);
    const effectiveRemaining =
      aiQuota?.remainingToday !== undefined
        ? aiQuota.remainingToday
        : effectiveDailyLimit;

    if (
      effectiveDailyLimit !== null &&
      effectiveRemaining !== null &&
      effectiveRemaining <= 0
    ) {
      setIsPinnedOpen(true);
      onRequireUpgrade?.("ai_daily_quota");
      return;
    }

    // 1. Detect explicit slash command inside rawPrompt (e.g. "/drive ...", "/notion ...")
    let detectedConnectorId: ConnectorId | null = null;
    const inlineSlashMatch = trimmed.match(
      /(?:^|\s)\/(drive|gdrive|notion|slack|gmail)\b/i
    );
    if (inlineSlashMatch?.[1]) {
      detectedConnectorId =
        SLASH_TO_CONNECTOR[inlineSlashMatch[1].toLowerCase()] ?? null;
    }

    const effectiveSelection: AttachedAppSelection | null =
      attachedApp ??
      (detectedConnectorId
        ? {
            connectorId: detectedConnectorId,
            fileId: null,
            label:
              CONNECTOR_CATALOG.find((c) => c.id === detectedConnectorId)
                ?.shortLabel ?? "Google Drive",
          }
        : null);

    // 2. If user invoked /drive (or another connector) BEFORE installing it -> prompt Install Modal!
    if (effectiveSelection) {
      if (!canUsePlanFeature(teamPlan, "app_connectors")) {
        onRequireUpgrade?.("app_connectors");
        return;
      }
      const connState = connectorsState[effectiveSelection.connectorId];
      const cat =
        CONNECTOR_CATALOG.find(
          (c) => c.id === effectiveSelection.connectorId
        ) ?? CONNECTOR_CATALOG[0];

      if (!connState?.installed) {
        setIsPinnedOpen(true);
        setErrorText(
          `Plugin ${cat.name} belum terpasang. Klik "Install & Connect" pada jendela plugin untuk mengaktifkan perintah ${cat.slashCommand}.`
        );
        openConnectorsModal(effectiveSelection.connectorId);
        return;
      }

      // If user ONLY typed "/drive" with no question yet, turn it into the inline pill badge!
      const promptWithoutSlash = trimmed
        .replace(/(?:^|\s)\/(drive|gdrive|notion|slack|gmail)\b/gi, " ")
        .trim();
      if (!promptWithoutSlash && !attachedApp) {
        selectSlashConnector(effectiveSelection.connectorId, null);
        return;
      }
    }

    const cleanedPromptText =
      trimmed
        .replace(/(?:^|\s)\/(drive|gdrive|notion|slack|gmail)\b/gi, " ")
        .replace(/\s{2,}/g, " ")
        .trim() ||
      `Rangkum dokumen dari ${effectiveSelection?.label || "Google Drive"} dan buatkan brief visual di board.`;

    const targetThreadId = activeThread.id;
    setErrorText(null);
    setInput("");
    setAttachedApp(null);
    setDismissedSlashInput(null);
    setShowPlusMenu(false);
    setShowThreadMenu(false);
    setShowMoreMenu(false);
    setIsPinnedOpen(true);

    const userMsg: SidekickChatMessage = {
      id: generateUuid(),
      role: "user",
      content: cleanedPromptText,
      createdAt: new Date().toISOString(),
      persona,
      attachedApp: effectiveSelection
        ? {
            connectorId: effectiveSelection.connectorId,
            label: effectiveSelection.label,
          }
        : null,
    };

    const historyForApi = activeThread.messages.slice(-8).map((m) => ({
      role: m.role,
      content: m.content,
    }));

    updateThreadMessages(targetThreadId, (prevMsgs, prevTitle) => ({
      messages: [...prevMsgs, userMsg],
      title:
        prevMsgs.length === 0 || prevTitle === "New chat"
          ? cleanedPromptText.slice(0, 22)
          : prevTitle,
    }));

    setLoading(true);
    onAiGenerationStart();

    try {
      // 3. If prompt contains a live Google Docs/Sheets/Slides URL & gdrive is installed, fetch it live!
      let extraLiveDriveFile: DriveSyncedFile | null = null;
      let latestConnectors = connectorsState;
      const urlInPromptMatch = cleanedPromptText.match(
        /https?:\/\/(?:docs|drive)\.google\.com\/[^\s]+/i
      );
      if (
        urlInPromptMatch?.[0] &&
        parseGoogleDriveUrl(urlInPromptMatch[0]) &&
        (effectiveSelection?.connectorId === "gdrive" ||
          connectorsState.gdrive.installed)
      ) {
        try {
          const gRes = await fetch("/api/integrations/gdrive", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              action: "fetch_url",
              url: urlInPromptMatch[0],
            }),
          });
          if (gRes.ok) {
            const gData = (await gRes.json()) as { file?: DriveSyncedFile };
            if (gData.file) {
              extraLiveDriveFile = gData.file;
              const deduped = connectorsState.gdrive.files.filter(
                (f) => f.id !== gData.file!.id
              );
              latestConnectors = {
                ...connectorsState,
                gdrive: {
                  ...connectorsState.gdrive,
                  files: [gData.file, ...deduped],
                },
              };
              handleUpdateConnectorsState(latestConnectors);
            }
          }
        } catch {
          // Proceed with existing synced Drive files if live URL fetch fails
        }
      }

      const previousThreadApp =
        [...activeThread.messages]
          .reverse()
          .find((m) => m.attachedApp)?.attachedApp ?? null;
      const mentionsExternalFile =
        /\b(file|dokumen|laporan|proposal|makalah|skripsi|proyek\s+akhir|jurnal|pdf|gdoc|drive)\b/i.test(
          cleanedPromptText
        );
      const fallbackSelection: AttachedAppSelection | null =
        !effectiveSelection &&
        canUsePlanFeature(teamPlan, "app_connectors") &&
        (previousThreadApp ||
          (mentionsExternalFile &&
            connectorsState.gdrive.installed &&
            connectorsState.gdrive.files.length > 0))
          ? previousThreadApp
            ? {
                connectorId: previousThreadApp.connectorId,
                fileId: null,
                label: previousThreadApp.label,
              }
            : {
                connectorId: "gdrive",
                fileId: null,
                label: connectorsState.gdrive.files[0]?.name || "Google Drive",
              }
          : null;

      const resolvedSelection = effectiveSelection ?? fallbackSelection;

      const externalAppContext = resolvedSelection
        ? buildExternalConnectorContext(
            resolvedSelection,
            latestConnectors,
            extraLiveDriveFile
          )
        : extraLiveDriveFile
          ? buildExternalConnectorContext(
              {
                connectorId: "gdrive",
                fileId: extraLiveDriveFile.id,
                label: extraLiveDriveFile.name,
              },
              latestConnectors,
              extraLiveDriveFile
            )
          : undefined;

      const boardContext = serializeBoardContextForAi(
        boardTitle,
        allWidgets,
        selectedIds,
        effectiveScope
      );

      const selectedTargets =
        effectiveScope === "selected"
          ? buildSelectedTargetsForAi(allWidgets, selectedIds)
          : [];

      const res = await fetch("/api/ai/sidekick", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          boardId,
          prompt: effectiveSelection
            ? `[Menggunakan plugin /${effectiveSelection.connectorId === "gdrive" ? "drive" : effectiveSelection.connectorId}: ${effectiveSelection.label}] ${cleanedPromptText}`
            : cleanedPromptText,
          persona: canUsePlanFeature(teamPlan, "ai_personas")
            ? persona
            : "copilot",
          boardContext,
          externalAppContext,
          selectedTargets,
          history: historyForApi,
          forcedFormat: forcedFormat ?? null,
        }),
      });

      const data = (await res.json()) as {
        reply?: string;
        followUpSuggestions?: string[];
        canvasDrop?: SidekickCanvasDrop | null;
        error?: string;
        code?: string;
        feature?: PlanFeatureKey;
        quota?: {
          usedToday: number;
          dailyLimit: number | null;
          remainingToday: number | null;
        };
      };

      if (data.quota) {
        setAiQuota(data.quota);
      }

      if (
        (res.status === 403 && data.code === "AI_FEATURE_LOCKED") ||
        (res.status === 429 && data.code === "AI_QUOTA_EXCEEDED")
      ) {
        onAiGenerationEnd(false);
        const gatedKey: PlanFeatureKey =
          data.feature ??
          (res.status === 429 ? "ai_daily_quota" : "ai_structured_generation");
        const lockReply: SidekickChatMessage = {
          id: generateUuid(),
          role: "assistant",
          content: data.error || getPlanUpgradeReason(gatedKey),
          createdAt: new Date().toISOString(),
          persona: "copilot",
        };
        updateThreadMessages(targetThreadId, (prevMsgs) => ({
          messages: [...prevMsgs, lockReply],
        }));
        onRequireUpgrade?.(gatedKey);
        return;
      }

      if (!res.ok || data.error) {
        throw new Error(
          data.error || `Gagal memproses permintaan (${res.status})`
        );
      }

      let droppedIds: string[] | undefined;
      const isDropBlockedByPlan =
        data.canvasDrop !== null &&
        data.canvasDrop !== undefined &&
        !isAiCanvasDropAllowedForPlan(teamPlan, data.canvasDrop.kind);
      const dropGatedFeature: PlanFeatureKey | null = isDropBlockedByPlan
        ? formatCategoryToPlanFeature(data.canvasDrop!.kind) ??
          "ai_structured_generation"
        : null;

      if (isDropBlockedByPlan && dropGatedFeature) {
        onRequireUpgrade?.(dropGatedFeature);
      } else if (canEdit && data.canvasDrop && data.canvasDrop.autoInsert) {
        const createdIds = onDropArtifactToCanvas(data.canvasDrop);
        if (createdIds.length > 0) {
          droppedIds = createdIds;
        }
      }

      onAiGenerationEnd(Boolean(droppedIds && droppedIds.length > 0));

      const assistantMsg: SidekickChatMessage = {
        id: generateUuid(),
        role: "assistant",
        content:
          isDropBlockedByPlan && dropGatedFeature
            ? getPlanUpgradeReason(dropGatedFeature)
            : data.reply || "Selesai! Hasil sudah saya tambahkan ke board.",
        createdAt: new Date().toISOString(),
        persona,
        followUpSuggestions: data.followUpSuggestions ?? [],
        canvasDrop: isDropBlockedByPlan ? null : (data.canvasDrop ?? null),
        droppedWidgetIds: droppedIds,
      };

      updateThreadMessages(targetThreadId, (prevMsgs) => ({
        messages: [...prevMsgs, assistantMsg],
      }));
    } catch (err) {
      onAiGenerationEnd(false);
      setErrorText(
        err instanceof Error
          ? err.message
          : "Terjadi kesalahan saat menghubungi Gemini AI."
      );
    } finally {
      setLoading(false);
    }
  }

  // Handle external prompt requests triggered from FormatsMenu ("Create with Sidekicks")
  useEffect(() => {
    if (
      !externalPromptRequest ||
      handledExternalIdRef.current === externalPromptRequest.id
    ) {
      return;
    }
    handledExternalIdRef.current = externalPromptRequest.id;
    onConsumeExternalRequest?.();
    setIsPinnedOpen(true);
    void sendPrompt(
      externalPromptRequest.prompt,
      externalPromptRequest.forcedFormat
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [externalPromptRequest]);

  function handleToggleVoiceInput() {
    if (!canUsePlanFeature(teamPlan, "ai_voice_input")) {
      onRequireUpgrade?.("ai_voice_input");
      return;
    }
    if (isListening) {
      recognitionRef.current?.stop();
      setIsListening(false);
      return;
    }

    if (typeof window === "undefined") return;
    const win = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionLike;
      webkitSpeechRecognition?: new () => SpeechRecognitionLike;
    };
    const SpeechRec = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!SpeechRec) {
      setIsPinnedOpen(true);
      setErrorText(
        "Voice input tidak didukung di browser ini. Silakan ketik perintah langsung."
      );
      return;
    }

    const rec = new SpeechRec();
    rec.lang = "id-ID";
    rec.interimResults = true;
    rec.continuous = false;
    rec.onresult = (ev) => {
      let transcript = "";
      for (let i = 0; i < ev.results.length; i++) {
        transcript += ev.results[i][0].transcript;
      }
      setInput(transcript);
    };
    rec.onerror = () => setIsListening(false);
    rec.onend = () => setIsListening(false);
    recognitionRef.current = rec;
    setIsListening(true);
    setIsPinnedOpen(true);
    rec.start();
  }

  function handleStartNewChat() {
    if (
      !canUsePlanFeature(teamPlan, "ai_multi_thread") &&
      (threads.length > 1 || (activeThread?.messages.length ?? 0) > 0)
    ) {
      setShowThreadMenu(false);
      setShowMoreMenu(false);
      onRequireUpgrade?.("ai_multi_thread");
      return;
    }
    const fresh = makeFreshThread();
    setThreads((prev) => [fresh, ...prev]);
    setActiveThreadId(fresh.id);
    setErrorText(null);
    setShowThreadMenu(false);
    setShowMoreMenu(false);
    inputRef.current?.focus();
  }

  function handleDeleteActiveThread() {
    setShowMoreMenu(false);
    setErrorText(null);
    if (threads.length <= 1) {
      const fresh = makeFreshThread();
      setThreads([fresh]);
      setActiveThreadId(fresh.id);
      return;
    }
    const remaining = threads.filter((t) => t.id !== activeThread?.id);
    setThreads(remaining);
    setActiveThreadId(remaining[0].id);
  }

  function handleManualDrop(msgId: string, drop: SidekickCanvasDrop) {
    if (!canEdit || !activeThread) return;
    const createdIds = onDropArtifactToCanvas(drop);
    if (createdIds.length > 0) {
      updateThreadMessages(activeThread.id, (prevMsgs) => ({
        messages: prevMsgs.map((m) =>
          m.id === msgId ? { ...m, droppedWidgetIds: createdIds } : m
        ),
      }));
    }
  }

  const showSlashPopover =
    activeSlashQuery !== null && matchingSlashConnectors.length > 0;

  return (
    <>
      <motion.div
        ref={dockRef}
        initial={{ opacity: 0, y: 18 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ type: "spring", stiffness: 420, damping: 32 }}
        onPointerDown={(e) => e.stopPropagation()}
        onWheel={(e) => e.stopPropagation()}
        onContextMenu={(e) => e.stopPropagation()}
        className="absolute bottom-15 lg:bottom-4 left-1/2 -translate-x-1/2 z-30 w-[min(536px,calc(100vw-24px))] flex flex-col select-text"
      >
        {/* =====================================================================
            1. UPPER MINIMALIST CHAT CARD (Slides up above the persistent prompt bar!)
               - Closed (!isExpanded): Tucked behind prompt bar (24px peek)
               - Open (isExpanded): Clean simple Miro chat card right above prompt bar
           ===================================================================== */}
        <div
          onClick={() => {
            if (!isExpanded) {
              setIsPinnedOpen(true);
              inputRef.current?.focus();
            }
          }}
          className={`relative z-10 mx-auto bg-white border border-[#e6e6e2] transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] flex flex-col ${
            isExpanded
              ? "w-full max-h-[min(420px,calc(100vh-200px))] mb-2.5 rounded-[22px] shadow-[0_10px_32px_rgba(0,0,0,0.08),0_1px_3px_rgba(0,0,0,0.04)] overflow-hidden"
              : "w-[calc(100%-32px)] h-[54px] -mb-[30px] rounded-t-[18px] px-4 pt-2.5 overflow-hidden shadow-[0_-2px_10px_rgba(0,0,0,0.03)] cursor-pointer hover:bg-[#fafaf8]"
          }`}
        >
          {/* Top-Center Handle Pill Button */}
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              if (!isExpanded) {
                setIsPinnedOpen(true);
                inputRef.current?.focus();
              } else {
                setShowThreadMenu(false);
                setShowMoreMenu(false);
                setShowPlusMenu(false);
                setIsPinnedOpen(false);
              }
            }}
            title={
              isExpanded
                ? "Klik untuk menutup kartu chat"
                : "Klik untuk membuka Sidekick AI"
            }
            className={`block w-11 h-1.5 rounded-full bg-[#e8e8e4] hover:bg-[#cfcfc9] mx-auto transition cursor-pointer shrink-0 ${
              isExpanded ? "mt-2.5" : "mb-1"
            }`}
          />

          {!isExpanded ? (
            /* Peek Horizon Strip (Top of Avatar Circle + ▲ Caret) */
            <div className="flex items-start justify-between">
              <div className="w-9 h-9 rounded-full bg-[#f3f3f1]" />
              <span className="pt-1 pr-1 text-[#767985]" aria-hidden="true">
                <svg width="8" height="5" viewBox="0 0 8 5" fill="none">
                  <path d="M4 0L7.6 4.5H0.4L4 0Z" fill="#767985" />
                </svg>
              </span>
            </div>
          ) : (
            <>
              {/* Minimalist Header: [Thread Title ⌄] ... [SquarePen | ⋮] [PanelRight] */}
              <div className="px-4 pt-2 pb-2 flex items-center justify-between gap-2 shrink-0 relative">
                <div className="relative">
                  <button
                    type="button"
                    onClick={() => {
                      setShowMoreMenu(false);
                      setShowPlusMenu(false);
                      setShowThreadMenu((o) => !o);
                    }}
                    className="h-8 px-3 rounded-[10px] border border-[#e5e5e1] bg-white hover:bg-[#f7f7f5] text-[13px] font-semibold text-[#1c1c1e] inline-flex items-center gap-1.5 shadow-[0_1px_2px_rgba(0,0,0,0.03)] transition cursor-pointer max-w-[200px]"
                  >
                    <span className="truncate">
                      {activeThread?.title || "New chat"}
                    </span>
                    <ChevronDown className="w-3.5 h-3.5 text-[#4a4d57] shrink-0" />
                  </button>

                  <AnimatePresence>
                    {showThreadMenu && (
                      <motion.div
                        initial={{ opacity: 0, y: -6, scale: 0.96 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, y: -4, scale: 0.97 }}
                        transition={{ type: "spring", stiffness: 480, damping: 30 }}
                        className="absolute left-0 top-10 z-40 w-60 rounded-[16px] bg-white border border-[#e5e5e1] shadow-[0_10px_28px_rgba(0,0,0,0.12)] p-1.5 space-y-0.5 text-xs"
                      >
                        <button
                          type="button"
                          onClick={handleStartNewChat}
                          className="w-full px-3 py-2 rounded-[10px] hover:bg-[#f3f3f0] text-[#4262ff] font-semibold flex items-center justify-between gap-2 cursor-pointer"
                        >
                          <span className="flex items-center gap-2">
                            <Plus className="w-3.5 h-3.5" />
                            <span>Chat baru</span>
                          </span>
                          {!canUsePlanFeature(teamPlan, "ai_multi_thread") && (
                            <span className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 text-[9.5px] font-bold">
                              PRO
                            </span>
                          )}
                        </button>
                        <div className="border-t border-[#ecece8] my-1" />
                        <div className="max-h-44 overflow-y-auto space-y-0.5">
                          {threads.map((t) => (
                            <button
                              key={t.id}
                              type="button"
                              onClick={() => {
                                setActiveThreadId(t.id);
                                setShowThreadMenu(false);
                              }}
                              className={`w-full px-3 py-2 rounded-[10px] text-left flex items-center justify-between gap-2 cursor-pointer ${
                                t.id === activeThread?.id
                                  ? "bg-[#f3f3f0] font-semibold text-[#1c1c1e]"
                                  : "hover:bg-[#f8f8f6] text-[#4a4d57]"
                              }`}
                            >
                              <span className="truncate">{t.title}</span>
                              {t.id === activeThread?.id && (
                                <Check className="w-3.5 h-3.5 text-[#1c1c1e] shrink-0" />
                              )}
                            </button>
                          ))}
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>

                <div className="flex items-center gap-1.5">
                  {teamPlan === "free" && (
                    <button
                      type="button"
                      onClick={() => onRequireUpgrade?.("ai_daily_quota")}
                      title="Kuota AI Harian Paket Free (Klik untuk lihat detail paket)"
                      className={`h-8 px-2.5 rounded-[10px] border text-[11px] font-bold inline-flex items-center gap-1 transition cursor-pointer ${
                        (aiQuota?.remainingToday ?? FREE_AI_DAILY_PROMPT_LIMIT) <=
                        0
                          ? "bg-rose-50 border-rose-200 text-rose-700"
                          : "bg-amber-50 border-amber-200 text-amber-900 hover:bg-amber-100"
                      }`}
                    >
                      <Crown className="w-3 h-3 text-amber-600 shrink-0" />
                      <span>
                        {aiQuota
                          ? `${aiQuota.remainingToday ?? 0}/${aiQuota.dailyLimit ?? FREE_AI_DAILY_PROMPT_LIMIT} AI`
                          : `${FREE_AI_DAILY_PROMPT_LIMIT}/${FREE_AI_DAILY_PROMPT_LIMIT} AI`}
                      </span>
                    </button>
                  )}

                  <div className="relative h-8 rounded-[10px] border border-[#e5e5e1] bg-white shadow-[0_1px_2px_rgba(0,0,0,0.03)] px-1 flex items-center gap-0.5">
                    <button
                      type="button"
                      onClick={handleStartNewChat}
                      title="Mulai chat baru"
                      className="w-6.5 h-6.5 rounded-[7px] flex items-center justify-center text-[#222428] hover:bg-[#f3f3f1] transition cursor-pointer"
                    >
                      <SquarePen
                        className="w-[14.5px] h-[14.5px]"
                        strokeWidth={1.8}
                      />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setShowThreadMenu(false);
                        setShowPlusMenu(false);
                        setShowMoreMenu((o) => !o);
                      }}
                      title="Opsi lainnya"
                      className="w-6.5 h-6.5 rounded-[7px] flex items-center justify-center text-[#222428] hover:bg-[#f3f3f1] transition cursor-pointer"
                    >
                      <MoreVertical
                        className="w-[14.5px] h-[14.5px]"
                        strokeWidth={1.8}
                      />
                    </button>

                    <AnimatePresence>
                      {showMoreMenu && (
                        <motion.div
                          initial={{ opacity: 0, y: -6, scale: 0.96 }}
                          animate={{ opacity: 1, y: 0, scale: 1 }}
                          exit={{ opacity: 0, y: -4, scale: 0.97 }}
                          transition={{ type: "spring", stiffness: 480, damping: 30 }}
                          className="absolute right-0 top-10 z-40 w-56 rounded-[16px] bg-white border border-[#e5e5e1] shadow-[0_10px_28px_rgba(0,0,0,0.12)] p-1.5 space-y-0.5 text-xs"
                        >
                          <button
                            type="button"
                            onClick={() => openConnectorsModal("gdrive")}
                            className="w-full px-2.5 py-2 rounded-[9px] hover:bg-[#eef2ff] text-[#3859ff] font-semibold flex items-center justify-between cursor-pointer"
                          >
                            <span className="flex items-center gap-2">
                              <ConnectorBrandIcon id="gdrive" size={14} />
                              <span>App Connectors (/drive)</span>
                            </span>
                            {!canUsePlanFeature(teamPlan, "app_connectors") ? (
                              <span className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 text-[9.5px] font-bold">
                                PRO
                              </span>
                            ) : (
                              connectorsState.gdrive.installed && (
                                <Check className="w-3.5 h-3.5 text-emerald-600" />
                              )
                            )}
                          </button>
                          <div className="border-t border-[#ecece8] my-1" />
                          <p className="px-2.5 py-1 text-[10.5px] font-semibold uppercase tracking-wider text-[#787b86]">
                            Mode Sidekick
                          </p>
                          {PERSONAS.map((p) => {
                            const Icon = p.icon;
                            const personaLocked =
                              p.id !== "copilot" &&
                              !canUsePlanFeature(teamPlan, "ai_personas");
                            const effectivePersona = canUsePlanFeature(
                              teamPlan,
                              "ai_personas"
                            )
                              ? persona
                              : "copilot";
                            return (
                              <button
                                key={p.id}
                                type="button"
                                onClick={() => {
                                  if (personaLocked) {
                                    setShowMoreMenu(false);
                                    onRequireUpgrade?.("ai_personas");
                                    return;
                                  }
                                  setPersona(p.id);
                                  setShowMoreMenu(false);
                                }}
                                className="w-full px-2.5 py-2 rounded-[9px] hover:bg-[#f3f3f0] flex items-center justify-between text-[#1c1c1e] font-medium cursor-pointer"
                              >
                                <span className="flex items-center gap-2">
                                  <Icon className="w-3.5 h-3.5 text-[#4a4d57]" />
                                  <span>{p.label}</span>
                                </span>
                                {personaLocked ? (
                                  <span className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 text-[9.5px] font-bold">
                                    PRO
                                  </span>
                                ) : (
                                  effectivePersona === p.id && (
                                    <Check className="w-3.5 h-3.5 text-[#4262ff]" />
                                  )
                                )}
                              </button>
                            );
                          })}
                          <div className="border-t border-[#ecece8] my-1" />
                          <button
                            type="button"
                            onClick={handleDeleteActiveThread}
                            className="w-full px-2.5 py-2 rounded-[9px] hover:bg-rose-50 text-rose-600 font-medium flex items-center gap-2 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>Hapus chat ini</span>
                          </button>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      setShowThreadMenu(false);
                      setShowMoreMenu(false);
                      setShowPlusMenu(false);
                      setIsPinnedOpen(false);
                    }}
                    title="Tutup kartu chat"
                    className="w-8 h-8 rounded-[10px] border border-[#e5e5e1] bg-white hover:bg-[#f7f7f5] shadow-[0_1px_2px_rgba(0,0,0,0.03)] flex items-center justify-center text-[#222428] transition cursor-pointer"
                  >
                    <PanelRight
                      className="w-[15px] h-[15px]"
                      strokeWidth={1.8}
                    />
                  </button>
                </div>
              </div>

              {/* Clean White Conversation Stream */}
              <div className="flex-1 overflow-y-auto px-5 pt-2 pb-4 space-y-4">
                <p className="text-[14px] text-[#3a3d45] leading-relaxed">
                  Hi {firstName}, how can I help with your board today?
                </p>

                {messages.map((msg) => {
                  if (msg.role === "user") {
                    return (
                      <motion.div
                        key={msg.id}
                        initial={{ opacity: 0, y: 8, scale: 0.97 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        transition={{ type: "spring", stiffness: 460, damping: 30 }}
                        className="flex justify-end"
                      >
                        <div className="max-w-[85%] rounded-[16px] bg-[#f2f2ee] text-[#1c1c1e] px-4 py-2.5 text-[14px] leading-relaxed space-y-1.5">
                          {msg.attachedApp && (
                            <div>
                              <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-[7px] bg-[#dbeafe] text-[#1d4ed8] text-[12px] font-medium">
                                <ConnectorBrandIcon
                                  id={msg.attachedApp.connectorId}
                                  size={12}
                                />
                                <span className="truncate max-w-[210px]">
                                  {msg.attachedApp.label}
                                </span>
                              </span>
                            </div>
                          )}
                          <p className="whitespace-pre-wrap break-words">
                            {msg.content}
                          </p>
                        </div>
                      </motion.div>
                    );
                  }

                  return (
                    <motion.div
                      key={msg.id}
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ type: "spring", stiffness: 440, damping: 30 }}
                      className="space-y-3"
                    >
                      {msg.canvasDrop && (
                        <button
                          type="button"
                          onClick={() => {
                            if (
                              msg.droppedWidgetIds &&
                              msg.droppedWidgetIds.length > 0
                            ) {
                              onFocusWidgets(msg.droppedWidgetIds);
                            } else if (canEdit && msg.canvasDrop) {
                              handleManualDrop(msg.id, msg.canvasDrop);
                            }
                          }}
                          title="Klik untuk melihat objek ini di kanvas"
                          className="w-full rounded-full border border-[#e5e5e1] bg-white hover:bg-[#f7f7f5] px-3 py-2 flex items-center gap-2.5 text-left transition cursor-pointer shadow-[0_1px_2px_rgba(0,0,0,0.02)]"
                        >
                          <span className="w-6 h-6 rounded-full bg-[#f3f3f1] flex items-center justify-center shrink-0">
                            <WandSparkles className="w-3.5 h-3.5 text-[#1c1c1e]" />
                          </span>
                          <span className="text-[13.5px] font-normal text-[#1c1c1e] truncate flex-1">
                            {msg.canvasDrop.summaryTitle}
                          </span>
                        </button>
                      )}

                      <div className="space-y-3 break-words">
                        {renderCleanParagraphs(msg.content)}
                      </div>
                    </motion.div>
                  );
                })}

                {loading && (
                  <div className="flex items-center gap-2 text-[13.5px] text-[#656b81] py-1">
                    <Loader2 className="w-4 h-4 animate-spin text-[#4262ff]" />
                    <span>Working on the board...</span>
                  </div>
                )}

                {errorText && (
                  <div className="p-3 rounded-[12px] bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center justify-between gap-2">
                    <span>{errorText}</span>
                    <button
                      type="button"
                      onClick={() => openConnectorsModal("gdrive")}
                      className="px-2.5 py-1 rounded-full bg-[#3859ff] text-white font-semibold shrink-0 cursor-pointer"
                    >
                      Buka Plugin
                    </button>
                  </div>
                )}

                <div ref={scrollEndRef} />
              </div>
            </>
          )}
        </div>

        {/* =====================================================================
            2. PERSISTENT FOREGROUND PROMPT CAPSULE (Always stays identical!)
               [ +  What shall we do next?  🎙️  ↑ ]
               [ Connect your apps for better results   (icons)  × ]
           ===================================================================== */}
        <div
          className={`relative z-20 ${
            showAppsBanner
              ? "rounded-[22px] bg-[#f3f3f0] border border-[#e4e4e0] shadow-[0_8px_26px_rgba(0,0,0,0.08),0_1px_3px_rgba(0,0,0,0.04)]"
              : ""
          }`}
        >
          {/* SLASH COMMAND (/drive) AUTOCOMPLETE & GOOGLE DRIVE PICKER POPOVER */}
          <AnimatePresence>
            {showSlashPopover && (
              <motion.div
                initial={{ opacity: 0, y: 10, scale: 0.97 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 8, scale: 0.97 }}
                transition={{ type: "spring", stiffness: 480, damping: 32 }}
                className="absolute left-0 right-0 bottom-full mb-2.5 z-40 rounded-[18px] bg-white border border-[#e5e5e1] shadow-[0_14px_36px_rgba(0,0,0,0.14)] p-2 space-y-1 text-xs max-h-72 overflow-y-auto"
              >
              <div className="px-2.5 py-1 flex items-center justify-between text-[10.5px] font-semibold uppercase tracking-wider text-[#787b86]">
                <span>App Connectors & Perintah Slash</span>
                <span>Klik atau tekan Tab</span>
              </div>

              {matchingSlashConnectors.map((item) => {
                const st = connectorsState[item.id];
                if (!st.installed) {
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => openConnectorsModal(item.id)}
                      className="w-full px-3 py-2.5 rounded-[12px] hover:bg-[#f5f7ff] border border-transparent hover:border-[#d3ddff] flex items-center justify-between gap-2 text-left transition cursor-pointer"
                    >
                      <span className="flex items-center gap-2.5 min-w-0">
                        <ConnectorBrandIcon id={item.id} size={18} />
                        <span className="min-w-0">
                          <span className="font-semibold text-[#1c1c1e] flex items-center gap-1.5">
                            <code>{item.slashCommand}</code>
                            <span>— {item.name}</span>
                          </span>
                          <span className="block text-[11px] text-[#787b86] truncate">
                            Belum terpasang • Klik untuk Install & Connect
                          </span>
                        </span>
                      </span>
                      <span className="px-2.5 py-1 rounded-full bg-[#3859ff] text-white text-[11px] font-semibold inline-flex items-center gap-1 shrink-0">
                        <span>Install</span>
                        <ArrowRight className="w-3 h-3" />
                      </span>
                    </button>
                  );
                }

                return (
                  <div
                    key={item.id}
                    className="rounded-[12px] border border-[#ecece8] bg-[#fafaf8] p-1.5 space-y-1"
                  >
                    <button
                      type="button"
                      onClick={() => selectSlashConnector(item.id, null)}
                      className="w-full px-2.5 py-2 rounded-[9px] bg-white hover:bg-[#eef2ff] border border-[#e6e6e2] flex items-center justify-between gap-2 text-left transition cursor-pointer"
                    >
                      <span className="flex items-center gap-2 min-w-0">
                        <ConnectorBrandIcon id={item.id} size={16} />
                        <span className="font-semibold text-[#1c1c1e] truncate">
                          {item.slashCommand} — Semua File {item.shortLabel} (
                          {st.files.length} dokumen)
                        </span>
                      </span>
                      <span className="px-2 py-0.5 rounded bg-[#dbeafe] text-[#1d4ed8] text-[10.5px] font-semibold shrink-0">
                        Pilih Semua ↵
                      </span>
                    </button>

                    {st.files.slice(0, 6).map((file) => (
                      <button
                        key={file.id}
                        type="button"
                        onClick={() => selectSlashConnector(item.id, file.id)}
                        className="w-full px-2.5 py-1.5 rounded-[8px] hover:bg-white flex items-center justify-between gap-2 text-left transition cursor-pointer"
                      >
                        <span className="flex items-center gap-2 min-w-0">
                          <DriveFileSmallIcon mimeType={file.mimeType} />
                          <span className="text-[12px] text-[#1c1c1e] truncate">
                            {file.name}
                          </span>
                        </span>
                        <span className="text-[10.5px] text-[#787b86] shrink-0">
                          {file.updatedAt}
                        </span>
                      </button>
                    ))}

                    <button
                      type="button"
                      onClick={() => openConnectorsModal(item.id)}
                      className="w-full px-2.5 py-1.5 rounded-[8px] hover:bg-white text-[#3859ff] font-medium text-[11.5px] flex items-center gap-1.5 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>
                        Tambah link Google Docs/Sheets atau kelola{" "}
                        {item.shortLabel}...
                      </span>
                    </button>
                  </div>
                );
              })}
              </motion.div>
            )}
          </AnimatePresence>

          {/* PLUS (+) MENU: Plugins & Quick Prompts */}
          <AnimatePresence>
            {showPlusMenu && !showSlashPopover && (
              <motion.div
                initial={{ opacity: 0, y: 10, scale: 0.97 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 8, scale: 0.97 }}
                transition={{ type: "spring", stiffness: 480, damping: 32 }}
                className="absolute left-0 bottom-full mb-2.5 z-40 w-76 rounded-[16px] bg-white border border-[#e5e5e1] shadow-[0_10px_28px_rgba(0,0,0,0.12)] p-1.5 space-y-0.5 text-xs"
              >
              <p className="px-2.5 py-1 text-[10.5px] font-semibold uppercase tracking-wider text-[#787b86]">
                Plugins & Connectors
              </p>
              <button
                type="button"
                onClick={() => {
                  setShowPlusMenu(false);
                  if (connectorsState.gdrive.installed) {
                    selectSlashConnector("gdrive", null);
                  } else {
                    openConnectorsModal("gdrive");
                  }
                }}
                className="w-full text-left px-2.5 py-2 rounded-[9px] hover:bg-[#eef2ff] flex items-center justify-between gap-2 cursor-pointer"
              >
                <span className="flex items-center gap-2 min-w-0">
                  <ConnectorBrandIcon id="gdrive" size={15} />
                  <span className="text-[12.5px] font-medium text-[#1c1c1e] truncate">
                    Google Drive (<code>/drive</code>)
                  </span>
                </span>
                {connectorsState.gdrive.installed ? (
                  <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 text-[10.5px] font-semibold shrink-0">
                    Pakai
                  </span>
                ) : (
                  <span className="px-2 py-0.5 rounded-full bg-[#3859ff] text-white text-[10.5px] font-semibold shrink-0">
                    Install
                  </span>
                )}
              </button>
              <button
                type="button"
                onClick={() => openConnectorsModal("gdrive")}
                className="w-full text-left px-2.5 py-1.5 rounded-[9px] hover:bg-[#f3f3f0] text-[12px] text-[#3859ff] font-medium flex items-center gap-2 cursor-pointer"
              >
                <Plug className="w-3.5 h-3.5" />
                <span>Kelola semua plugin aplikasi...</span>
              </button>

              <div className="border-t border-[#ecece8] my-1" />
              <p className="px-2.5 py-1 text-[10.5px] font-semibold uppercase tracking-wider text-[#787b86]">
                Quick Prompts
              </p>
              {quickPrompts.map((qp) => (
                <button
                  key={qp}
                  type="button"
                  onClick={() => void sendPrompt(qp)}
                  className="w-full text-left px-2.5 py-2 rounded-[9px] hover:bg-[#f3f3f0] text-[12.5px] text-[#1c1c1e] truncate cursor-pointer"
                >
                  {qp}
                </button>
              ))}
              {selectedIds.length > 0 && (
                <div className="border-t border-[#ecece8] pt-1 mt-1 px-2.5 py-1">
                  <button
                    type="button"
                    onClick={() =>
                      setContextMode((m) => (m === "auto" ? "board" : "auto"))
                    }
                    className="text-[11px] font-medium text-[#4262ff] hover:underline cursor-pointer"
                  >
                    Konteks:{" "}
                    {effectiveScope === "selected"
                      ? `${selectedIds.length} objek dipilih`
                      : "Seluruh board"}
                  </button>
                </div>
              )}
              </motion.div>
            )}
          </AnimatePresence>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              void sendPrompt(input);
            }}
            className={`bg-white rounded-[20px] px-3.5 py-2 flex items-center gap-2 ${
              showAppsBanner
                ? "border-b border-[#e5e5e1] shadow-[0_1px_3px_rgba(0,0,0,0.03)]"
                : "border border-[#e4e4e0] shadow-[0_8px_26px_rgba(0,0,0,0.08),0_1px_3px_rgba(0,0,0,0.04)]"
            }`}
          >
            <button
              type="button"
              onClick={() => {
                setIsPinnedOpen(true);
                setShowThreadMenu(false);
                setShowMoreMenu(false);
                setShowPlusMenu((o) => !o);
              }}
              title="Plugin & saran prompt"
              className={`w-8 h-8 rounded-full flex items-center justify-center transition cursor-pointer shrink-0 ${
                showPlusMenu
                  ? "bg-[#e8ecff] text-[#4262ff]"
                  : "text-[#222428] hover:bg-[#f3f3f1]"
              }`}
            >
              <Plus className="w-[19px] h-[19px]" strokeWidth={1.8} />
            </button>

            {effectiveScope === "selected" && (
              <span
                onClick={() => setIsPinnedOpen(true)}
                className="px-2 py-0.5 rounded-full bg-[#e8ecff] text-[#4262ff] text-[11px] font-semibold inline-flex items-center gap-1 shrink-0 cursor-pointer"
              >
                <Layers className="w-3 h-3" />
                {selectedIds.length}
              </span>
            )}

            {/* Inline Miro Light-Blue App Pill Badge (e.g. [ 🔺 Google Drive × ]) */}
            <AnimatePresence initial={false}>
              {attachedApp && (
                <motion.span
                  initial={{ opacity: 0, scale: 0.85 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.85 }}
                  transition={{ type: "spring", stiffness: 500, damping: 28 }}
                  className="inline-flex items-center gap-1.5 pl-2 pr-1.5 py-0.5 rounded-[8px] bg-[#dbeafe] text-[#1d4ed8] text-[12.5px] font-medium shrink-0 max-w-[185px]"
                >
                  <ConnectorBrandIcon id={attachedApp.connectorId} size={13} />
                  <span className="truncate">{attachedApp.label}</span>
                  <button
                    type="button"
                    onClick={() => setAttachedApp(null)}
                    title="Lepas lampiran plugin"
                    className="w-4 h-4 rounded hover:bg-blue-200/70 flex items-center justify-center cursor-pointer shrink-0"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </motion.span>
              )}
            </AnimatePresence>

            <input
              ref={inputRef}
              type="text"
              value={input}
              onFocus={() => setIsPinnedOpen(true)}
              onClick={() => setIsPinnedOpen(true)}
              onChange={(e) => {
                setInput(e.target.value);
                if (dismissedSlashInput !== null) {
                  setDismissedSlashInput(null);
                }
              }}
              onKeyDown={(e) => {
                e.stopPropagation();
                if (
                  e.key === "Backspace" &&
                  input === "" &&
                  attachedApp !== null
                ) {
                  e.preventDefault();
                  setAttachedApp(null);
                  return;
                }
                if (e.key === "Tab" && showSlashPopover) {
                  e.preventDefault();
                  const topMatch = matchingSlashConnectors[0];
                  if (topMatch) {
                    selectSlashConnector(topMatch.id, null);
                  }
                  return;
                }
                if (e.key === "Escape") {
                  if (showSlashPopover) {
                    setDismissedSlashInput(input);
                    return;
                  }
                  setShowPlusMenu(false);
                  setShowThreadMenu(false);
                  setShowMoreMenu(false);
                  setIsPinnedOpen(false);
                  (e.currentTarget as HTMLInputElement).blur();
                }
              }}
              placeholder={
                attachedApp
                  ? `Tanya atau buat visual dari ${attachedApp.label}...`
                  : isHydrated && connectorsState.gdrive.installed
                    ? "What shall we do next? (ketik /drive)"
                    : "What shall we do next?"
              }
              className="flex-1 min-w-0 bg-transparent text-[14.5px] text-[#1c1c1e] placeholder:text-[#767985] focus:outline-none py-1.5"
            />

            <button
              type="button"
              onClick={handleToggleVoiceInput}
              title={
                !canUsePlanFeature(teamPlan, "ai_voice_input")
                  ? "Voice input (PRO — Tersedia mulai Paket Starter)"
                  : isListening
                    ? "Mendengarkan... (Klik untuk berhenti)"
                    : "Voice input"
              }
              className={`relative w-8 h-8 rounded-full flex items-center justify-center transition cursor-pointer shrink-0 ${
                isListening
                  ? "bg-rose-100 text-rose-600 animate-pulse"
                  : "text-[#222428] hover:bg-[#f3f3f1]"
              }`}
            >
              {isListening ? (
                <MicOff className="w-[17px] h-[17px]" strokeWidth={1.75} />
              ) : (
                <Mic className="w-[17px] h-[17px]" strokeWidth={1.75} />
              )}
              {!canUsePlanFeature(teamPlan, "ai_voice_input") && (
                <span className="absolute -top-0.5 -right-0.5 w-3.5 h-3.5 rounded-full bg-[#ffd02f] border border-white flex items-center justify-center pointer-events-none">
                  <Crown className="w-2 h-2 text-[#050038]" />
                </span>
              )}
            </button>

            <button
              type="submit"
              disabled={loading || (!input.trim() && !attachedApp)}
              title="Send (Enter)"
              className={`w-9 h-9 rounded-[11px] flex items-center justify-center transition shrink-0 ${
                (input.trim() || attachedApp) && !loading
                  ? "bg-[#4262ff] hover:bg-[#3353ef] text-white cursor-pointer shadow-2xs"
                  : "bg-[#ededeb] text-[#a2a5b0] cursor-default"
              }`}
            >
              {loading ? (
                <Loader2 className="w-4 h-4 animate-spin text-[#4262ff]" />
              ) : (
                <ArrowUp className="w-[18px] h-[18px]" strokeWidth={1.75} />
              )}
            </button>
          </form>

          {showAppsBanner && (
            <div className="px-4 py-2 flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => openConnectorsModal("gdrive")}
                className="text-[12.5px] text-[#4a4d57] hover:text-[#1c1c1e] font-normal truncate cursor-pointer text-left flex items-center gap-1.5"
              >
                {installedConnectorItems.length > 0 ? (
                  <>
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 shrink-0" />
                    <span className="truncate">
                      Terhubung:{" "}
                      <strong className="font-medium text-[#1c1c1e]">
                        {installedConnectorItems
                          .map((c) => `${c.shortLabel} (${c.slashCommand})`)
                          .join(", ")}
                      </strong>
                    </span>
                  </>
                ) : (
                  <span>Connect your apps for better results</span>
                )}
              </button>
              <div className="flex items-center gap-2.5 shrink-0">
                <button
                  type="button"
                  onClick={() => openConnectorsModal("gdrive")}
                  title="Install & kelola plugin konektor aplikasi (Google Drive /drive)"
                  className="cursor-pointer"
                >
                  <ConnectedAppsMiniIcons />
                </button>
                <button
                  type="button"
                  onClick={() => setShowAppsBanner(false)}
                  title="Tutup banner"
                  className="w-5 h-5 rounded-full flex items-center justify-center text-[#222428] hover:bg-black/5 transition cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" strokeWidth={1.8} />
                </button>
              </div>
            </div>
          )}
        </div>
      </motion.div>

      {/* MIRO-STYLE GOOGLE DRIVE CONNECTOR / APP MARKETPLACE INSTALL MODAL */}
      <AnimatePresence>
        {showConnectorsModal && (
          <AppConnectorsModal
            connectorsState={connectorsState}
            initialConnectorId={modalConnectorId}
            onChangeConnectorsState={handleUpdateConnectorsState}
            onUseInChat={(connectorId, fileId) => {
              setShowConnectorsModal(false);
              selectSlashConnector(connectorId, fileId ?? null);
            }}
            onClose={() => setShowConnectorsModal(false)}
          />
        )}
      </AnimatePresence>
    </>
  );
}
