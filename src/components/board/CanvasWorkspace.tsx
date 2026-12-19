"use client";

import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { AnimatePresence, motion } from "motion/react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { copyTextSafe, generateUuid } from "@/lib/id";
import {
  extractAllImagesFromClipboard,
  fitImageDisplaySize,
  probeImageUrlDimensions,
  processAndUploadImageBlob,
} from "@/lib/image-paste";
import { BOARD_TEMPLATES } from "@/lib/templates";
import {
  cloneTemplateWidgetsForBoard,
  parsePortableTemplateJson,
} from "@/lib/plans-and-templates";
import ShareModal from "@/components/board/ShareModal";
import PublishTemplateModal from "@/components/templates/PublishTemplateModal";
import EmbedInsertModal from "@/components/board/EmbedInsertModal";
import VersionHistoryModal from "@/components/board/VersionHistoryModal";
import VoiceHuddleBar, {
  type VoiceHuddleBarHandle,
} from "@/components/board/VoiceHuddleBar";
import TeamScreenShare from "@/components/board/TeamScreenShare";
import NotificationBell from "@/components/notifications/NotificationBell";
import BoardPagesMenu from "@/components/board/BoardPagesMenu";
import FormatsMenu from "@/components/board/FormatsMenu";
import FormatWidgetRenderer from "@/components/board/FormatWidgetRenderer";
import type { DiagramFocusLaunchMode } from "@/components/board/MiroDiagramCardWidget";
import MiroDiagramFocusOverlay from "@/components/board/MiroDiagramFocusOverlay";
import { buildDiagramDataFromAiFlowchart } from "@/lib/diagram-engine";
import SlidePresentationOverlay, {
  type LiveSlideReaction,
} from "@/components/board/SlidePresentationOverlay";
import BoardContextMenu from "@/components/board/BoardContextMenu";
import BoardCommandPalette, {
  type CommandPaletteAction,
} from "@/components/board/BoardCommandPalette";
import {
  LiveCursorChatInputBubble,
  STAMP_PRESETS,
  StampWheelDock,
} from "@/components/board/CanvasStampAndCursorChat";
import BoardFindReplaceBar from "@/components/board/BoardFindReplaceBar";
import { parseSqlOrPrismaToDiagramData } from "@/lib/sql-to-diagram";
import { clusterStickyWidgetsIntoFrames } from "@/lib/sticky-clusterizer";
import {
  enqueueOutboxDeletes,
  enqueueOutboxUpserts,
  flushBoardOutboxToSupabase,
  getOutboxPendingCount,
} from "@/lib/offline-outbox";
import {
  loadBoardSnapshotFromIndexedDb,
  saveBoardSnapshotToIndexedDb,
} from "@/lib/offline-board-cache";
import {
  buildTableDataFromCsvRows,
  convertKanbanDataToTableData,
  convertTableDataToKanbanData,
  downloadCsvContent,
  parseCsvOrTsvRows,
  serializeWidgetToCsv,
} from "@/lib/csv-board";
import LayersPanel, {
  getWidgetDisplayLayerName,
} from "@/components/board/LayersPanel";
import AiSidekickPanel from "@/components/board/AiSidekickPanel";
import McpAgentsModal, {
  AntigravityMark,
} from "@/components/mcp/McpAgentsModal";
import GitHubSyncModal, {
  buildKanbanFromGitHubItems,
  buildTableFromGitHubItems,
  GitHubMark,
} from "@/components/board/GitHubSyncModal";
import LaserTrailsOverlay, {
  LASER_TTL_MS,
  LaserPointerIcon,
  type LaserPoint,
  type LaserStroke,
} from "@/components/board/LaserTrailsOverlay";
import PrototypePlayerOverlay from "@/components/board/PrototypePlayerOverlay";
import DocFocusDrawer from "@/components/board/DocFocusDrawer";
import CommentsDrawer, {
  CommentPinPopover,
} from "@/components/board/CommentsDrawer";
import AiIllustrationModal from "@/components/board/AiIllustrationModal";
import ImageEditorModal from "@/components/board/ImageEditorModal";
import BoardInsightsDrawer from "@/components/board/BoardInsightsDrawer";
import WorkshopSuiteModal from "@/components/board/WorkshopSuiteModal";
import ComponentLibraryDrawer from "@/components/board/ComponentLibraryDrawer";
import MeetingToBoardModal from "@/components/board/MeetingToBoardModal";
import BoardWebhooksModal from "@/components/board/BoardWebhooksModal";
import GlobalSearchAndBacklinksModal from "@/components/board/GlobalSearchAndBacklinksModal";
import TalktrackCameraOverlay from "@/components/board/TalktrackCameraOverlay";
import BoardTimelapseModal from "@/components/board/BoardTimelapseModal";
import PluginSdkDrawer from "@/components/board/PluginSdkDrawer";
import BoardLoadingScreen from "@/components/board/BoardLoadingScreen";
import ExportStudioModal from "@/components/board/ExportStudioModal";
import SchemaExportModal from "@/components/board/SchemaExportModal";
import FacilitatorKitModal from "@/components/board/FacilitatorKitModal";
import BoardAuditLogDrawer from "@/components/board/BoardAuditLogDrawer";
import FormBuilderModal from "@/components/board/FormBuilderModal";
import ProfileSettingsModal from "@/components/dashboard/ProfileSettingsModal";
import SavedViewsPopover from "@/components/board/SavedViewsPopover";
import CollaboratorsPopover from "@/components/board/CollaboratorsPopover";
import KeyboardShortcutsModal from "@/components/board/KeyboardShortcutsModal";
import { buildSmartPasteWidgets } from "@/lib/smart-paste";
import { recognizeHandDrawnStroke } from "@/lib/shape-recognizer";
import {
  loadUserPreferences,
  type MemoUserPreferences,
} from "@/lib/user-preferences";
import {
  buildWidgetsFromCsv,
  buildWidgetsFromExcalidraw,
  buildWidgetsFromMarkdown,
  extractPdfPagesClient,
} from "@/lib/file-importers";
import type { AffinityClusterResult } from "@/app/api/ai/cluster-stickies/route";
import { buildPressureStrokeSvgPath } from "@/lib/pressure-pen";
import type { DiffStatus } from "@/lib/board-diff";
import { BOARD_THEME_LIST, resolveBoardTheme } from "@/lib/board-themes";
import {
  computeSelectionMath,
  explodeFormatToStickies,
  transformStickiesToFormat,
  type TransformTargetKind,
} from "@/lib/object-transformer";
import { captureWidgetsSketchSnapshot } from "@/lib/sketch-snapshot";
import {
  applyFrameAutoLayout,
  buildSmoothSvgPath,
  resolveWidgetShadowCss,
} from "@/lib/auto-layout";
import MiroBrandLogo from "@/components/brand/MiroBrandLogo";
import {
  applyMultiSelectLayout,
  computeSmartSnapAndGuides,
  expandSelectionWithGroups,
  type MultiAlignMode,
  type SmartAlignmentGuide,
} from "@/lib/canvas-alignment";
import {
  appendMindMapBranch,
  buildInitialMindMapWidgets,
  expandMindMapNodeWithIdeas,
  getCollapsedMindMapInfo,
  relayoutMindMapTree,
  toggleMindMapNodeCollapse,
} from "@/lib/mindmap";
import {
  exportBoardOrFramesToPdf,
  exportSingleFrameAsset,
} from "@/lib/pdf-export";
import {
  isRichMediaPasteUrl,
  parseRichEmbedUrl,
  uploadPdfForBoardEmbed,
  type ParsedRichEmbed,
} from "@/lib/embed-utils";
import {
  applySidekickUpdatesToWidgets,
  buildWidgetsFromSidekickDrop,
  type SidekickCanvasDrop,
} from "@/lib/ai-sidekick";
import {
  buildFormatPreset,
  type FormatCategoryKey,
} from "@/lib/miro-formats";
import {
  executeSingleFlowStep,
  resolveDownstreamFlowChain,
  spawnChainedFlowStep,
} from "@/lib/flow-dag-runner";
import {
  buildConnectorSvgPath,
  buildFrameFlowPreviewPath,
  buildFrameFlowSvgPath,
  findContainingFrameId,
  getPresentationDeckForFrame,
  getRectAnchorOnSide,
  getWidgetAnchors,
  getWidgetBounds,
  rectsIntersect,
  resolveConnectorEndpoints,
  resolvePresentationFrameFlow,
  screenToWorld,
  serializeBoardToSvg,
  type AnchorSide,
  type Camera,
  type Rect,
} from "@/lib/canvas-geometry";
import type { Database, Json } from "@/types/database";
import type {
  Board,
  BoardAccessRequest,
  BoardComment,
  BoardMember,
  BoardPageDef,
  BoardSessionInfo,
  CameraViewBookmark,
  CanvasTool,
  CanvasWidget,
  ConnectorArrowStyle,
  ConnectorLineStyle,
  ConnectorRouting,
  FlowTransitionType,
  FrameAutoLayout,
  HistoryCommand,
  LivePresenceUser,
  MarketplaceTemplate,
  Profile,
  ShapeVariant,
  Space,
  SyncedBlock,
  Team,
  WidgetBacklink,
  WidgetStyle,
} from "@/types/memo";
import {
  AlignCenterHorizontal,
  AlignCenterVertical,
  AlignHorizontalSpaceAround,
  AlignStartHorizontal,
  AlignStartVertical,
  AlignVerticalSpaceAround,
  ArrowDownWideNarrow,
  ArrowRight,
  ArrowRightLeft,
  ArrowUpRight,
  BarChart3,
  Blocks,
  Bookmark,
  Check,
  Circle,
  Cloud,
  Columns3,
  Copy,
  Crop,
  Database as DatabaseIcon,
  Diamond,
  Dices,
  Download,
  Eye,
  EyeOff,
  FileSpreadsheet,
  FileText,
  Film,
  Frame as FrameIcon,
  GitFork,
  Grid3x3,
  Group,
  Hand,
  Hash,
  Headphones,
  History,
  Home,
  ImagePlus,
  Keyboard,
  Layers,
  LayoutGrid,
  LayoutPanelLeft,
  LayoutTemplate,
  Link2,
  Loader2,
  Lock,
  Map as MapOverviewIcon,
  Maximize2,
  MessageCircleMore,
  Mic,
  Minus,
  MonitorUp,
  MoreHorizontal,
  MousePointer2,
  MousePointerClick,
  Navigation,
  Pencil,
  PenTool,
  Pipette,
  Play,
  Plus,
  Presentation,
  Puzzle,
  Redo2,
  RefreshCw,
  Search,
  Shapes,
  Share2,
  ShieldCheck,
  SlidersHorizontal,
  Smartphone,
  Sparkles,
  Square,
  Stamp,
  StickyNote,
  Table2,
  ThumbsUp,
  Timer,
  Trash2,
  Type as TypeIcon,
  Undo2,
  Ungroup,
  Unlink,
  Unlock,
  Upload,
  Video,
  Vote,
  Wand2,
  Webhook,
  WifiOff,
  Workflow,
  X,
} from "lucide-react";

interface CanvasWorkspaceProps {
  initialBoard: Board;
  initialWidgets: CanvasWidget[];
  initialComments: BoardComment[];
  sessionInfo: BoardSessionInfo;
  currentProfile: Profile | null;
  currentTeam?: Team | null;
  currentSpace: Space | null;
  siblingBoards: Board[];
  initialMembers: BoardMember[];
  initialAccessRequests: BoardAccessRequest[];
  initialMarketplaceTemplates?: MarketplaceTemplate[];
  initialPurchasedTemplateIds?: string[];
  focusWidgetId: string | null;
  focusViewId?: string | null;
  focusCommentId?: string | null;
  embedViewOnly: boolean;
  initialPrototypeMode?: boolean;
  initialPrototypeTargetId?: string | null;
}

const STICKY_COLORS = [
  "#fff9b1",
  "#f5d128",
  "#d5f692",
  "#a6ccf5",
  "#ffcee0",
  "#dfd8fd",
  "#ffd4a8",
  "#ffffff",
];

const STROKE_COLORS = [
  "#1c1c1e",
  "#4262ff",
  "#16a34a",
  "#ca8a04",
  "#db2777",
  "#dc2626",
  "#0284c7",
];

function resolveWidgetFontFamily(
  family?: CanvasWidget["style"]["fontFamily"]
): string {
  switch (family) {
    case "display":
      return "var(--font-miro-display)";
    case "hand":
      return "var(--font-caveat), cursive";
    case "mono":
      return "var(--font-jetbrains-mono), monospace";
    default:
      return "var(--font-miro-ui)";
  }
}

const VISITOR_ANIMALS = [
  "Panda",
  "Falcon",
  "Fox",
  "Otter",
  "Koala",
  "Dolphin",
  "Tiger",
  "Lynx",
];

const VISITOR_COLORS = [
  "#ec4899",
  "#14b8a6",
  "#f59e0b",
  "#8b5cf6",
  "#0ea5e9",
  "#10b981",
];

const MEMO_CLIPBOARD_MARKER = "memo-internal-widgets-copy";
const MEMO_CLIPBOARD_STORAGE_KEY = "memo:copied-widgets-v1";

type DragInteraction =
  | {
      kind: "pan";
      startScreenX: number;
      startScreenY: number;
      startCamX: number;
      startCamY: number;
    }
  | {
      kind: "move";
      pointerId: number;
      captured: boolean;
      startWorldX: number;
      startWorldY: number;
      movingIds: string[];
      snapshotBefore: CanvasWidget[];
      initialPositions: Map<
        string,
        { x: number; y: number; endX?: number; endY?: number }
      >;
      hasMoved: boolean;
    }
  | {
      kind: "resize";
      widgetId: string;
      startWorldX: number;
      startWorldY: number;
      startWidth: number;
      startHeight: number;
      snapshotBefore: CanvasWidget[];
    }
  | {
      kind: "lasso";
      startWorldX: number;
      startWorldY: number;
      currentWorldX: number;
      currentWorldY: number;
    }
  | {
      kind: "draw_box";
      tool: "shape" | "frame";
      widgetId: string;
      startWorldX: number;
      startWorldY: number;
      snapshotBefore: CanvasWidget[];
    }
  | {
      kind: "draw_connector";
      widgetId: string;
      fromId: string | null;
      startX: number;
      startY: number;
      snapshotBefore: CanvasWidget[];
    }
  | {
      kind: "draw_pen";
      widgetId: string;
      originX: number;
      originY: number;
      points: Array<[number, number]>;
      pressures: number[];
      snapshotBefore: CanvasWidget[];
    }
  | {
      kind: "draw_laser";
      strokeId: string;
      pendingBatch: Array<[number, number]>;
      lastBroadcastAt: number;
    }
  | {
      kind: "draw_frame_flow";
      fromFrameId: string;
      fromSide: AnchorSide;
      isHotspot?: boolean;
      startX: number;
      startY: number;
      currentX: number;
      currentY: number;
      hoveredTargetFrameId: string | null;
    };

export default function CanvasWorkspace({
  initialBoard,
  initialWidgets,
  initialComments,
  sessionInfo,
  currentProfile,
  currentTeam = null,
  currentSpace,
  siblingBoards,
  initialMembers,
  initialAccessRequests,
  initialMarketplaceTemplates = [],
  initialPurchasedTemplateIds = [],
  focusWidgetId,
  focusViewId = null,
  focusCommentId = null,
  embedViewOnly,
  initialPrototypeMode = false,
  initialPrototypeTargetId = null,
}: CanvasWorkspaceProps) {
  const router = useRouter();
  const supabase = useMemo(() => createClient(), []);
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const worldLayerRef = useRef<HTMLDivElement | null>(null);
  const bgPatternRef = useRef<SVGPatternElement | null>(null);
  const bgGridPathRef = useRef<SVGPathElement | null>(null);
  const bgDotCircleRef = useRef<SVGCircleElement | null>(null);
  const activeEditorRef = useRef<HTMLTextAreaElement | HTMLInputElement | null>(
    null
  );
  const editStartedAtRef = useRef<number>(0);
  const lastWidgetTapRef = useRef<{ id: string; time: number }>({
    id: "",
    time: 0,
  });
  const lastFrameDrillAtRef = useRef<{ id: string; time: number }>({
    id: "",
    time: 0,
  });
  const importInputRef = useRef<HTMLInputElement | null>(null);
  const imageInputRef = useRef<HTMLInputElement | null>(null);
  const lastPointerWorldRef = useRef<{ x: number; y: number } | null>(null);
  const copiedWidgetsRef = useRef<CanvasWidget[]>([]);
  const lastPasteSpotRef = useRef<{ x: number; y: number; count: number }>({
    x: 0,
    y: 0,
    count: 0,
  });
  const toastTimerRef = useRef<number | null>(null);

  const [liveProfile, setLiveProfile] = useState<Profile | null>(currentProfile);
  const [userPrefs, setUserPrefs] = useState<MemoUserPreferences>(() =>
    loadUserPreferences()
  );
  const userPrefsRef = useRef<MemoUserPreferences>(userPrefs);
  useEffect(() => {
    userPrefsRef.current = userPrefs;
  }, [userPrefs]);
  const [showProfileSettings, setShowProfileSettings] = useState(false);
  const [showSavedViews, setShowSavedViews] = useState(false);
  const [clusteringStickies, setClusteringStickies] = useState(false);
  const [penAutoShape, setPenAutoShape] = useState(false);
  const [showCollaboratorsPopover, setShowCollaboratorsPopover] = useState(false);
  const [zenMode, setZenMode] = useState(false);
  const [showShortcutsModal, setShowShortcutsModal] = useState(false);
  const [reactionPickerWidgetId, setReactionPickerWidgetId] = useState<string | null>(null);

  // Stable session persona (supports both authenticated users & anonymous Visitors)
  const [basePersona] = useState(() => {
    const cid =
      typeof crypto !== "undefined"
        ? generateUuid()
        : `client-${Math.random().toString(36).slice(2, 9)}`;
    if (currentProfile) {
      return {
        clientId: cid,
        userId: currentProfile.id,
        email: currentProfile.email,
        name:
          currentProfile.full_name ||
          currentProfile.email.split("@")[0] ||
          "Member",
        color: currentProfile.avatar_color || "#6366f1",
        isVisitor: false,
      };
    }
    const idx = Math.floor(Math.random() * VISITOR_ANIMALS.length);
    return {
      clientId: cid,
      userId: null,
      email: "",
      name: `Visiting ${VISITOR_ANIMALS[idx]}`,
      color: VISITOR_COLORS[idx % VISITOR_COLORS.length],
      isVisitor: true,
    };
  });

  const persona = useMemo(
    () =>
      liveProfile
        ? {
            ...basePersona,
            name:
              liveProfile.full_name ||
              liveProfile.email.split("@")[0] ||
              basePersona.name,
            color: liveProfile.avatar_color || basePersona.color,
          }
        : basePersona,
    [basePersona, liveProfile]
  );

  const effectiveRole = embedViewOnly ? "viewer" : sessionInfo.effective_role;
  const isOwnerOrAdmin = !embedViewOnly && sessionInfo.raw_role === "owner";
  const canEdit =
    !embedViewOnly &&
    (effectiveRole === "owner" || effectiveRole === "editor");
  const canComment =
    !embedViewOnly && (canEdit || effectiveRole === "commenter");

  const [board, setBoard] = useState<Board>(initialBoard);

  // Saved Camera Views & Deep-Link Bookmarks (?view=<id>)
  const savedCameraViews = useMemo<CameraViewBookmark[]>(() => {
    const raw: unknown = board.camera_views;
    if (!Array.isArray(raw)) return [];
    const out: CameraViewBookmark[] = [];
    for (const item of raw) {
      if (!item || typeof item !== "object" || Array.isArray(item)) continue;
      const r = item as Record<string, unknown>;
      if (
        typeof r.id === "string" &&
        typeof r.name === "string" &&
        typeof r.x === "number" &&
        typeof r.y === "number" &&
        typeof r.zoom === "number"
      ) {
        out.push({
          id: r.id,
          name: r.name,
          x: r.x,
          y: r.y,
          zoom: r.zoom,
          pageId: typeof r.pageId === "string" ? r.pageId : undefined,
          createdByName:
            typeof r.createdByName === "string" ? r.createdByName : undefined,
          createdAt:
            typeof r.createdAt === "string"
              ? r.createdAt
              : new Date().toISOString(),
        });
      }
    }
    return out;
  }, [board.camera_views]);

  // Multi-Page Boards (Figma-style pages inside 1 board)
  const boardPages = useMemo<BoardPageDef[]>(() => {
    const raw: unknown = board.pages;
    if (Array.isArray(raw) && raw.length > 0) {
      const valid: BoardPageDef[] = [];
      for (const item of raw) {
        if (item && typeof item === "object" && !Array.isArray(item)) {
          const rec = item as Record<string, unknown>;
          if (typeof rec.id === "string" && rec.id.trim()) {
            valid.push({
              id: rec.id,
              name: (
                typeof rec.name === "string" && rec.name.trim()
                  ? rec.name
                  : "Untitled Page"
              ).slice(0, 48),
            });
          }
        }
      }
      if (valid.length > 0) return valid;
    }
    return [{ id: "main", name: "Page 1" }];
  }, [board]);

  const [activePageId, setActivePageId] = useState<string>(
    () => boardPages[0]?.id ?? "main"
  );
  const resolvedActivePageId = boardPages.some((p) => p.id === activePageId)
    ? activePageId
    : (boardPages[0]?.id ?? "main");
  const activePageIdRef = useRef<string>(resolvedActivePageId);
  useEffect(() => {
    activePageIdRef.current = resolvedActivePageId;
  }, [resolvedActivePageId]);

  const [widgets, setWidgetsState] = useState<CanvasWidget[]>(initialWidgets);
  const setWidgets = useCallback(
    (updater: React.SetStateAction<CanvasWidget[]>) => {
      setWidgetsState((prev) => {
        const next = typeof updater === "function" ? updater(prev) : updater;
        const pageId = activePageIdRef.current || "main";
        let changed = false;
        const stamped = next.map((w) => {
          if (w.page_id) return w;
          changed = true;
          return { ...w, page_id: pageId };
        });
        return changed ? stamped : next;
      });
    },
    []
  );
  const widgetsRef = useRef<CanvasWidget[]>(initialWidgets);
  useEffect(() => {
    widgetsRef.current = widgets;
  }, [widgets]);

  const pageWidgets = useMemo(
    () =>
      widgets.filter((w) => (w.page_id || "main") === resolvedActivePageId),
    [widgets, resolvedActivePageId]
  );

  const collapsedMindMapInfo = useMemo(
    () => getCollapsedMindMapInfo(pageWidgets),
    [pageWidgets]
  );

  const widgetCountByPage = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const pg of boardPages) counts[pg.id] = 0;
    for (const w of widgets) {
      const pid = w.page_id || "main";
      counts[pid] = (counts[pid] ?? 0) + 1;
    }
    return counts;
  }, [boardPages, widgets]);

  const [comments, setComments] = useState<BoardComment[]>(initialComments);
  const [members, setMembers] = useState<BoardMember[]>(initialMembers);
  const [accessRequests, setAccessRequests] = useState<BoardAccessRequest[]>(
    initialAccessRequests
  );

  // Camera & Viewport Dimensions
  const [camera, setCamera] = useState<Camera>({ x: 80, y: 40, zoom: 0.92 });
  const cameraRef = useRef<Camera>(camera);

  const [viewportSize, setViewportSize] = useState({ width: 1280, height: 800 });

  // Active Tool & Tool Preferences
  const [activeTool, setActiveTool] = useState<CanvasTool>(
    canEdit ? "select" : "hand"
  );
  const [stickyFill, setStickyFill] = useState("#fff9b1");
  const [shapeVariant, setShapeVariant] = useState<ShapeVariant>("rounded");
  const [penColor, setPenColor] = useState("#1c1c1e");
  const [connectorRouting, setConnectorRouting] =
    useState<ConnectorRouting>("curved");

  // Selection & Inline Text Editing
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [editingWidgetId, setEditingWidgetId] = useState<string | null>(null);
  const [spacePressed, setSpacePressed] = useState(false);
  const [lassoRect, setLassoRect] = useState<Rect | null>(null);

  // History Stacks (Per-User Local Undo / Redo)
  const [undoStack, setUndoStack] = useState<HistoryCommand[]>([]);
  const [redoStack, setRedoStack] = useState<HistoryCommand[]>([]);

  // UI Drawers & Modals
  const [showFormatsMenu, setShowFormatsMenu] = useState(false);
  const [showSpaceSidebar, setShowSpaceSidebar] = useState(false);
  const [showLayersPanel, setShowLayersPanel] = useState(false);
  const [showFramesPanel, setShowFramesPanel] = useState(false);
  const [showMinimap, setShowMinimap] = useState(false);
  const [showSidekickPanel, setShowSidekickPanel] = useState(!embedViewOnly);
  const [mobileAiOpen, setMobileAiOpen] = useState(false);
  const [showMobileBoardMenu, setShowMobileBoardMenu] = useState(false);
  const voiceHuddleRef = useRef<VoiceHuddleBarHandle | null>(null);
  const [sidekickExpandTick, setSidekickExpandTick] = useState(0);

  function openAiSidekickExpanded() {
    setShowSidekickPanel(true);
    setMobileAiOpen(true);
    setSidekickExpandTick((t) => t + 1);
  }
  const [aiCursor, setAiCursor] = useState<{
    x: number;
    y: number;
    status: "thinking" | "building" | "done";
    label: string;
  } | null>(null);
  const aiCursorTimersRef = useRef<number[]>([]);
  const [sidekickExternalRequest, setSidekickExternalRequest] = useState<{
    id: string;
    prompt: string;
    forcedFormat?: SidekickCanvasDrop["kind"] | null;
  } | null>(null);
  const [showCommentsPanel, setShowCommentsPanel] = useState(false);
  const [showTemplatesDrawer, setShowTemplatesDrawer] = useState(false);
  const [showShareModal, setShowShareModal] = useState(false);
  const [showExportMenu, setShowExportMenu] = useState(false);
  const [showGridMenu, setShowGridMenu] = useState(false);
  const [floatingPopover, setFloatingPopover] = useState<
    "color" | "frame" | null
  >(null);
  const [colorChannel, setColorChannel] = useState<"fill" | "stroke" | "text">(
    "fill"
  );
  const [customHexDraft, setCustomHexDraft] = useState<string | null>(null);
  const colorSaveTimerRef = useRef<number | null>(null);
  const colorSnapshotBeforeRef = useRef<CanvasWidget[] | null>(null);
  const [showPublishTemplateModal, setShowPublishTemplateModal] =
    useState(false);
  const [showEmbedModal, setShowEmbedModal] = useState(false);
  const [showMcpModal, setShowMcpModal] = useState(false);
  const [githubSyncTargetWidget, setGithubSyncTargetWidget] =
    useState<CanvasWidget | null>(null);
  const [showGitHubSyncModal, setShowGitHubSyncModal] = useState(false);
  const [showWorkshopModal, setShowWorkshopModal] = useState(false);
  const [workshopLiveBadge, setWorkshopLiveBadge] = useState<string | null>(
    null
  );
  const [showComponentLibrary, setShowComponentLibrary] = useState(false);
  const [showMeetingModal, setShowMeetingModal] = useState(false);
  const [showWebhooksModal, setShowWebhooksModal] = useState(false);
  const [webhooksInitialTab, setWebhooksInitialTab] = useState<
    "webhooks" | "github_push"
  >("webhooks");
  const [showGlobalSearchModal, setShowGlobalSearchModal] = useState(false);
  const [globalSearchTab, setGlobalSearchTab] = useState<
    "search" | "backlinks" | "synced"
  >("search");
  const [showTimelapseModal, setShowTimelapseModal] = useState(false);
  const [showPluginSdkDrawer, setShowPluginSdkDrawer] = useState(false);
  const [showExportStudio, setShowExportStudio] = useState(false);
  const [showSchemaExport, setShowSchemaExport] = useState(false);
  const [showFacilitatorKit, setShowFacilitatorKit] = useState(false);
  const [showAuditLogDrawer, setShowAuditLogDrawer] = useState(false);
  const [makingReal, setMakingReal] = useState(false);
  const [talktrackCameraStream, setTalktrackCameraStream] =
    useState<MediaStream | null>(null);
  const [boardRevealStage, setBoardRevealStage] = useState<
    "hydrating" | "finishing" | "done"
  >("hydrating");

  useEffect(() => {
    let raf2 = 0;
    let tFinish = 0;
    let tDone = 0;
    const raf1 = window.requestAnimationFrame(() => {
      raf2 = window.requestAnimationFrame(() => {
        tFinish = window.setTimeout(
          () => {
            setBoardRevealStage("finishing");
            tDone = window.setTimeout(
              () => {
                setBoardRevealStage("done");
              },
              embedViewOnly ? 140 : 240
            );
          },
          embedViewOnly ? 80 : 180
        );
      });
    });
    return () => {
      window.cancelAnimationFrame(raf1);
      if (raf2) window.cancelAnimationFrame(raf2);
      if (tFinish) window.clearTimeout(tFinish);
      if (tDone) window.clearTimeout(tDone);
    };
  }, [embedViewOnly]);
  const [showPrototypePlayer, setShowPrototypePlayer] =
    useState(initialPrototypeMode);
  const [prototypeTargetId, setPrototypeTargetId] = useState<string | null>(
    initialPrototypeTargetId
  );
  const [focusedDocId, setFocusedDocId] = useState<string | null>(null);
  const [showIllustrationModal, setShowIllustrationModal] = useState(false);
  const [editingImageWidgetId, setEditingImageWidgetId] = useState<
    string | null
  >(null);
  const [showInsightsDrawer, setShowInsightsDrawer] = useState(false);
  const [showHeatmapOverlay, setShowHeatmapOverlay] = useState(false);
  const [commentReactions, setCommentReactions] = useState<
    Record<string, Record<string, number>>
  >({});
  const [showVersionHistoryModal, setShowVersionHistoryModal] = useState(false);
  const [showFormBuilderModal, setShowFormBuilderModal] = useState(false);
  const [diffHighlights, setDiffHighlights] = useState<{
    label: string;
    map: Record<string, DiffStatus>;
  } | null>(null);
  const [expandingMindMapId, setExpandingMindMapId] = useState<string | null>(
    null
  );
  const [manualSyncingOutbox, setManualSyncingOutbox] = useState(false);
  const touchLongPressRef = useRef<{
    timerId: number;
    startX: number;
    startY: number;
  } | null>(null);
  const [showFlowArrows, setShowFlowArrows] = useState(true);
  const [showCommandPalette, setShowCommandPalette] = useState(false);
  const [showFindReplace, setShowFindReplace] = useState(false);
  const [showStampWheel, setShowStampWheel] = useState(false);
  const [activeStampEmoji, setActiveStampEmoji] = useState("👍");
  const [cursorChatOpen, setCursorChatOpen] = useState(false);
  const [cursorChatText, setCursorChatText] = useState("");
  const cursorChatTextRef = useRef("");
  const cursorChatClearTimerRef = useRef<number | null>(null);
  const lastMouseScreenRef = useRef<{ x: number; y: number }>({
    x: 560,
    y: 360,
  });
  const [syncStatus, setSyncStatus] = useState<"synced" | "saving" | "offline">(
    "synced"
  );
  const [pendingOutboxCount, setPendingOutboxCount] = useState<number>(() =>
    getOutboxPendingCount(initialBoard.id)
  );
  const [focusedDiagram, setFocusedDiagram] = useState<{
    widgetId: string;
    mode: DiagramFocusLaunchMode;
  } | null>(null);
  const [diagramAiDrawerOpen, setDiagramAiDrawerOpen] = useState(false);
  const [sidekickCollapseTick, setSidekickCollapseTick] = useState(0);
  const [liveSlideReactions, setLiveSlideReactions] = useState<
    LiveSlideReaction[]
  >([]);
  const [laserStrokes, setLaserStrokes] = useState<LaserStroke[]>([]);
  const handlePruneLaserStrokes = useCallback((cutoffTime: number) => {
    setLaserStrokes((prev) => {
      let changed = false;
      const next: LaserStroke[] = [];
      for (const s of prev) {
        const kept = s.points.filter((p) => p.t >= cutoffTime);
        if (kept.length !== s.points.length) changed = true;
        if (kept.length > 0) {
          next.push(kept.length === s.points.length ? s : { ...s, points: kept });
        } else {
          changed = true;
        }
      }
      return changed ? next : prev;
    });
  }, []);
  const reactionCounterRef = useRef(0);
  const csvInputRef = useRef<HTMLInputElement | null>(null);
  const pendingCsvWorldRef = useRef<{ x: number; y: number } | null>(null);
  const [activeFrameFlowDrag, setActiveFrameFlowDrag] = useState<{
    fromFrameId: string;
    fromSide: AnchorSide;
    isHotspot?: boolean;
    currentX: number;
    currentY: number;
    hoveredTargetFrameId: string | null;
  } | null>(null);
  const [smartGuides, setSmartGuides] = useState<SmartAlignmentGuide[]>([]);
  const [notifRefreshTick, setNotifRefreshTick] = useState(0);
  const [knownCollaborators, setKnownCollaborators] = useState<
    Array<{ id: string; name: string; email: string; handle: string }>
  >([]);
  const [communityTemplates, setCommunityTemplates] = useState<
    MarketplaceTemplate[]
  >(initialMarketplaceTemplates);
  void initialPurchasedTemplateIds;
  const [editingTitle, setEditingTitle] = useState(false);
  const [titleInput, setTitleInput] = useState(initialBoard.title);

  // Talktrack Walkthrough Recorder & Player State
  const [isRecordingTalktrack, setIsRecordingTalktrack] = useState(false);
  const [talktrackElapsedSec, setTalktrackElapsedSec] = useState(0);
  const [playingTalktrackId, setPlayingTalktrackId] = useState<string | null>(
    null
  );
  const talktrackRecordingRef = useRef<{
    startedAt: number;
    keyframes: Array<{ t: number; x: number; y: number; zoom: number }>;
    samplerId: number | null;
    mediaRecorder: MediaRecorder | null;
    audioChunks: Blob[];
    stream: MediaStream | null;
    hasVideo?: boolean;
  } | null>(null);
  const talktrackPlayerRef = useRef<{
    rafId: number | null;
    audio: HTMLAudioElement | null;
  }>({ rafId: null, audio: null });
  const formatSaveTimersRef = useRef<Map<string, number>>(new Map());

  // Comments Thread Popover & Local Draft Pin (prevents ghost DB rows)
  const [activeCommentId, setActiveCommentId] = useState<string | null>(null);
  const [replyText, setReplyText] = useState("");
  const [draftCommentPin, setDraftCommentPin] = useState<{
    x: number;
    y: number;
  } | null>(null);
  const [draftCommentText, setDraftCommentText] = useState("");

  // Presentation Mode (Frames Slide Walkthrough + Live Team Sync & Screen Share)
  const [presentingIndex, setPresentingIndex] = useState<number | null>(null);
  const [presentingFrameIds, setPresentingFrameIds] = useState<string[] | null>(
    null
  );
  const [isLiveSlideBroadcasting, setIsLiveSlideBroadcasting] = useState(false);
  const [screenShareStartTick, setScreenShareStartTick] = useState(0);
  const [remoteLiveSlide, setRemoteLiveSlide] = useState<{
    presenterClientId: string;
    presenterName: string;
    slideIndex: number;
    sessionId: string;
    frameIds?: string[];
  } | null>(null);
  const [followingSlidePresenterId, setFollowingSlidePresenterId] = useState<
    string | null
  >(null);
  const [dismissedSlideSessionId, setDismissedSlideSessionId] = useState<
    string | null
  >(null);
  const [remoteLaserPoint, setRemoteLaserPoint] = useState<{
    x: number;
    y: number;
  } | null>(null);
  const remoteLaserClearTimerRef = useRef<number | null>(null);
  const liveSlideSessionIdRef = useRef<string | null>(null);

  // Workshop Timer Countdown
  const [timerRemainingSec, setTimerRemainingSec] = useState<number | null>(
    null
  );
  const [showTimerMenu, setShowTimerMenu] = useState(false);

  // Request Edit Access Banner State
  const [editRequested, setEditRequested] = useState(false);

  // Image Drag-Drop, Right-Click Context Menu & Clipboard Feedback Toast State
  const [isDraggingImageOver, setIsDraggingImageOver] = useState(false);
  const [clipboardToast, setClipboardToast] = useState<string | null>(null);
  const [hasCopiedItems, setHasCopiedItems] = useState(false);
  const pendingUploadWorldRef = useRef<{ x: number; y: number } | null>(null);
  const [contextMenu, setContextMenu] = useState<{
    screenX: number;
    screenY: number;
    worldX: number;
    worldY: number;
    targetWidgetId: string | null;
  } | null>(null);

  const showClipboardFeedback = useCallback((msg: string) => {
    setClipboardToast(msg);
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      toastTimerRef.current = null;
      setClipboardToast(null);
    }, 2400);
  }, []);

  // Realtime Multiplayer Presence & Follow Mode
  const [peers, setPeers] = useState<Record<string, LivePresenceUser>>({});
  const [followingClientId, setFollowingClientId] = useState<string | null>(
    null
  );
  const channelRef = useRef<ReturnType<typeof supabase.channel> | null>(null);
  const isChannelJoinedRef = useRef<boolean>(false);
  const peerCountRef = useRef<number>(0);
  const viewportRectRef = useRef<{ left: number; top: number; width: number; height: number }>({
    left: 0,
    top: 0,
    width: 1280,
    height: 800,
  });
  const activeTouchPointersRef = useRef<Map<number, { x: number; y: number }>>(
    new Map()
  );
  const pinchGestureRef = useRef<{
    startDist: number;
    startMidX: number;
    startMidY: number;
    startCam: Camera;
  } | null>(null);
  const wheelRafRef = useRef<number | null>(null);
  const panRafRef = useRef<number | null>(null);
  const wheelIdleTimerRef = useRef<number | null>(null);
  const pendingCameraRef = useRef<Camera | null>(null);
  const lastCursorSentRef = useRef<number>(0);
  const lastBroadcastSentRef = useRef<number>(0);
  const interactionRef = useRef<DragInteraction | null>(null);

  // Direct imperative DOM/SVG transform update for 120fps zero-blink panning without mid-gesture React re-renders
  const applyCameraImperatively = useCallback((nextCam: Camera) => {
    cameraRef.current = nextCam;
    if (worldLayerRef.current) {
      worldLayerRef.current.style.transform = `translate3d(${nextCam.x}px, ${nextCam.y}px, 0) scale(${nextCam.zoom})`;
    }
    if (bgPatternRef.current) {
      bgPatternRef.current.setAttribute(
        "patternTransform",
        `translate(${nextCam.x} ${nextCam.y}) scale(${nextCam.zoom})`
      );
    }
    if (bgGridPathRef.current) {
      const crispStroke = 1 / Math.max(0.18, Math.min(2.5, nextCam.zoom));
      bgGridPathRef.current.setAttribute("stroke-width", String(crispStroke));
    }
    if (bgDotCircleRef.current) {
      const crispRadius =
        1.25 / Math.max(0.32, Math.min(2, Math.sqrt(nextCam.zoom)));
      bgDotCircleRef.current.setAttribute("r", String(crispRadius));
    }
  }, []);

  useLayoutEffect(() => {
    applyCameraImperatively(camera);
  }, [camera, board.background_style, applyCameraImperatively]);

  const startEditingWidget = useCallback((widgetId: string) => {
    editStartedAtRef.current = performance.now();
    interactionRef.current = null;
    setSelectedIds([widgetId]);
    setEditingWidgetId(widgetId);
  }, []);

  // Reliably focus & place caret at end after pointerdown/dblclick event cycle finishes
  useEffect(() => {
    if (!editingWidgetId) return;
    const raf = window.requestAnimationFrame(() => {
      const el = activeEditorRef.current;
      if (el) {
        el.focus({ preventScroll: true });
        const len = el.value.length;
        try {
          el.setSelectionRange(len, len);
        } catch {
          // Ignore input types without selection range
        }
      }
    });
    return () => window.cancelAnimationFrame(raf);
  }, [editingWidgetId]);

  const widgetMap = useMemo(
    () => new Map(widgets.map((w) => [w.id, w])),
    [widgets]
  );

  const frameFlowGraph = useMemo(
    () => resolvePresentationFrameFlow(pageWidgets),
    [pageWidgets]
  );

  const frames = frameFlowGraph.orderedFrames;

  const activePresentationFrames = useMemo(() => {
    if (
      followingSlidePresenterId &&
      remoteLiveSlide?.presenterClientId === followingSlidePresenterId &&
      Array.isArray(remoteLiveSlide.frameIds) &&
      remoteLiveSlide.frameIds.length > 0
    ) {
      const remoteResolved = remoteLiveSlide.frameIds
        .map((id) => widgetMap.get(id))
        .filter((w): w is CanvasWidget =>
          Boolean(w && w.type === "frame" && !w.style.hidden)
        );
      if (remoteResolved.length > 0) return remoteResolved;
    }

    if (presentingFrameIds && presentingFrameIds.length > 0) {
      const resolved = presentingFrameIds
        .map((id) => widgetMap.get(id))
        .filter((w): w is CanvasWidget =>
          Boolean(w && w.type === "frame" && !w.style.hidden)
        );
      if (resolved.length > 0) return resolved;
    }

    return frames;
  }, [
    followingSlidePresenterId,
    frames,
    presentingFrameIds,
    remoteLiveSlide,
    widgetMap,
  ]);

  // Measure viewport container & cache bounding rect to avoid forced layout reflows on pointermove/wheel
  useEffect(() => {
    const el = viewportRef.current;
    if (!el) return;
    const updateSize = () => {
      const r = el.getBoundingClientRect();
      viewportRectRef.current = {
        left: r.left,
        top: r.top,
        width: r.width,
        height: r.height,
      };
      setViewportSize({ width: el.clientWidth, height: el.clientHeight });
    };
    updateSize();
    const ro = new ResizeObserver(updateSize);
    ro.observe(el);
    window.addEventListener("resize", updateSize);
    return () => {
      ro.disconnect();
      window.removeEventListener("resize", updateSize);
    };
  }, []);

  // Center camera on ?moveToWidget=<id> if specified
  const focusWidgetOnMount = useCallback(
    (wId: string) => {
      const target = widgetsRef.current.find((w) => w.id === wId);
      const el = viewportRef.current;
      if (!target || !el) return;
      const zoom = target.type === "frame" ? Math.min(1, (el.clientWidth * 0.78) / Math.max(200, target.width)) : 1;
      setCamera({
        zoom,
        x: el.clientWidth / 2 - (target.x + target.width / 2) * zoom,
        y: el.clientHeight / 2 - (target.y + target.height / 2) * zoom,
      });
    },
    []
  );

  useEffect(() => {
    if (focusWidgetId) {
      focusWidgetOnMount(focusWidgetId);
    }
  }, [focusWidgetId, focusWidgetOnMount]);

  // Deep-link to saved camera bookmark when ?view=<id> is provided
  useEffect(() => {
    if (!focusViewId) return;
    const match = savedCameraViews.find((v) => v.id === focusViewId);
    if (!match) return;
    const timer = window.setTimeout(() => {
      if (match.pageId) setActivePageId(match.pageId);
      setCamera({ x: match.x, y: match.y, zoom: match.zoom });
    }, 120);
    return () => window.clearTimeout(timer);
    // Run once on initial deep-link arrival
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focusViewId]);

  // Deep-link camera pan & open thread when navigating via `?comment=<id>`
  useEffect(() => {
    if (!focusCommentId) return;
    const target = initialComments.find((c) => c.id === focusCommentId);
    if (!target) return;
    const timer = window.setTimeout(() => {
      const el = viewportRef.current;
      if (el) {
        const z = 1;
        setCamera({
          zoom: z,
          x: el.clientWidth / 2 - target.x * z,
          y: el.clientHeight / 2 - target.y * z,
        });
      }
      setActiveCommentId(target.parent_id || target.id);
    }, 120);
    return () => window.clearTimeout(timer);
  }, [focusCommentId, initialComments]);

  // Synced Workshop Timer tick
  useEffect(() => {
    if (!board.timer_ends_at) {
      setTimerRemainingSec(null);
      return;
    }
    const tick = () => {
      const diff = Math.max(
        0,
        Math.ceil((new Date(board.timer_ends_at!).getTime() - Date.now()) / 1000)
      );
      setTimerRemainingSec(diff);
    };
    tick();
    const id = window.setInterval(tick, 1000);
    return () => window.clearInterval(id);
  }, [board.timer_ends_at]);

  // Follow Facilitator / Teammate Camera Sync
  useEffect(() => {
    if (!followingClientId) return;
    const targetPeer = peers[followingClientId];
    if (targetPeer?.camera) {
      setCamera(targetPeer.camera);
    }
  }, [peers, followingClientId]);

  // Load known board/team collaborators for @mention autocomplete & in-app notifications
  useEffect(() => {
    if (!currentProfile) return;
    let cancelled = false;
    async function loadCollaborators() {
      const candidateIds = new Set<string>();
      if (board.owner_id) candidateIds.add(board.owner_id);
      members.forEach((m) => {
        if (m.user_id) candidateIds.add(m.user_id);
      });
      comments.forEach((c) => {
        if (c.author_id) candidateIds.add(c.author_id);
      });

      const invitedEmails = members
        .map((m) => m.invited_email?.toLowerCase())
        .filter((em): em is string => Boolean(em));

      const collected = new Map<
        string,
        { id: string; name: string; email: string; handle: string }
      >();

      if (board.team_id) {
        const { data: teamRows } = await supabase
          .from("team_members")
          .select("user_id")
          .eq("team_id", board.team_id);
        teamRows?.forEach((r) => candidateIds.add(r.user_id));
      }

      if (candidateIds.size > 0) {
        const { data: profs } = await supabase
          .from("profiles")
          .select("id, full_name, email")
          .in("id", Array.from(candidateIds));
        profs?.forEach((p) => {
          const cleanName = p.full_name || p.email.split("@")[0] || "Member";
          const handle = (p.email.split("@")[0] || cleanName)
            .toLowerCase()
            .replace(/[^a-z0-9._-]/g, "");
          collected.set(p.id, {
            id: p.id,
            name: cleanName,
            email: p.email,
            handle: handle || "member",
          });
        });
      }

      if (invitedEmails.length > 0) {
        const { data: emailProfs } = await supabase
          .from("profiles")
          .select("id, full_name, email")
          .in("email", invitedEmails);
        emailProfs?.forEach((p) => {
          const cleanName = p.full_name || p.email.split("@")[0] || "Member";
          const handle = (p.email.split("@")[0] || cleanName)
            .toLowerCase()
            .replace(/[^a-z0-9._-]/g, "");
          collected.set(p.id, {
            id: p.id,
            name: cleanName,
            email: p.email,
            handle: handle || "member",
          });
        });
      }

      if (!cancelled) {
        setKnownCollaborators(Array.from(collected.values()));
      }
    }
    void loadCollaborators();
    return () => {
      cancelled = true;
    };
  }, [board.owner_id, board.team_id, comments, currentProfile, members, supabase]);

  // ============================================================================
  // Supabase Realtime Channel: Strict-Mode Safe WebSocket + Zero REST Fallback
  // ============================================================================
  const sendRealtimeBroadcast = useCallback(
    (event: string, payload: Record<string, unknown>) => {
      const ch = channelRef.current;
      // Guard strictly on active WebSocket join status so @supabase/realtime-js NEVER falls back to HTTP REST
      if (!ch || !isChannelJoinedRef.current) return;
      void ch.send({
        type: "broadcast",
        event,
        payload,
      });
    },
    []
  );

  const publishCursorBroadcast = useCallback(
    (
      cursorX: number | null,
      cursorY: number | null,
      selIds: string[],
      cam: Camera
    ) => {
      // Skip completely when working solo (0 peers) or before WebSocket is SUBSCRIBED
      if (!isChannelJoinedRef.current || peerCountRef.current === 0) return;
      const now = performance.now();
      if (now - lastCursorSentRef.current < 65) return;
      lastCursorSentRef.current = now;
      sendRealtimeBroadcast("peer_cursor", {
        clientId: persona.clientId,
        cursorX,
        cursorY,
        selectedIds: selIds,
        camera: cam,
        cursorChat: cursorChatTextRef.current || null,
      });
    },
    [persona.clientId, sendRealtimeBroadcast]
  );

  const handleCursorChatChange = useCallback(
    (nextVal: string) => {
      setCursorChatText(nextVal);
      cursorChatTextRef.current = nextVal;
      if (isChannelJoinedRef.current && peerCountRef.current > 0) {
        sendRealtimeBroadcast("peer_cursor_chat", {
          clientId: persona.clientId,
          cursorChat: nextVal.trim() ? nextVal : null,
        });
      }
      if (cursorChatClearTimerRef.current !== null) {
        window.clearTimeout(cursorChatClearTimerRef.current);
      }
      if (nextVal.trim()) {
        cursorChatClearTimerRef.current = window.setTimeout(() => {
          cursorChatClearTimerRef.current = null;
          cursorChatTextRef.current = "";
          setCursorChatText("");
          if (isChannelJoinedRef.current && peerCountRef.current > 0) {
            sendRealtimeBroadcast("peer_cursor_chat", {
              clientId: persona.clientId,
              cursorChat: null,
            });
          }
        }, 12_000);
      }
    },
    [persona.clientId, sendRealtimeBroadcast]
  );

  useEffect(() => {
    let cancelled = false;
    let activeChannel: ReturnType<typeof supabase.channel> | null = null;
    const topicName = `memo-board:${board.id}`;

    async function setupRealtime() {
      // Drain any lingering channel with the same topic from React Strict Mode double-mount
      const stale = supabase
        .getChannels()
        .filter((c) => c.topic === `realtime:${topicName}`);
      if (stale.length > 0) {
        await Promise.all(stale.map((c) => supabase.removeChannel(c)));
      }
      if (cancelled) return;

      const channel = supabase.channel(topicName, {
        config: {
          presence: { key: persona.clientId },
          broadcast: { self: false },
        },
      });
      activeChannel = channel;
      channelRef.current = channel;

      channel
        .on("presence", { event: "sync" }, () => {
          if (cancelled) return;
          const state = channel.presenceState<LivePresenceUser>();
          setPeers((prev) => {
            const nextPeers: Record<string, LivePresenceUser> = {};
            Object.entries(state).forEach(([key, list]) => {
              if (key !== persona.clientId && list && list[0]) {
                const existing = prev[key];
                nextPeers[key] = {
                  ...list[0],
                  cursorX: existing?.cursorX ?? list[0].cursorX ?? null,
                  cursorY: existing?.cursorY ?? list[0].cursorY ?? null,
                  selectedIds: existing?.selectedIds ?? list[0].selectedIds ?? [],
                  camera: existing?.camera ?? list[0].camera,
                  cursorChat: existing?.cursorChat ?? list[0].cursorChat ?? null,
                };
              }
            });
            peerCountRef.current = Object.keys(nextPeers).length;
            setRemoteLiveSlide((cur) => {
              if (cur && !nextPeers[cur.presenterClientId]) {
                setFollowingSlidePresenterId(null);
                setRemoteLaserPoint(null);
                return null;
              }
              return cur;
            });
            return nextPeers;
          });
        })
        .on("broadcast", { event: "peer_cursor" }, ({ payload }) => {
          const cid = payload?.clientId as string | undefined;
          if (!cid || cid === persona.clientId) return;
          setPeers((prev) => {
            const target = prev[cid];
            if (!target) return prev;
            return {
              ...prev,
              [cid]: {
                ...target,
                cursorX: (payload.cursorX as number | null) ?? null,
                cursorY: (payload.cursorY as number | null) ?? null,
                selectedIds: (payload.selectedIds as string[]) ?? [],
                camera: (payload.camera as Camera | undefined) ?? target.camera,
                cursorChat:
                  payload.cursorChat !== undefined
                    ? (payload.cursorChat as string | null)
                    : target.cursorChat,
              },
            };
          });
        })
        .on("broadcast", { event: "peer_cursor_chat" }, ({ payload }) => {
          const cid = payload?.clientId as string | undefined;
          if (!cid || cid === persona.clientId) return;
          setPeers((prev) => {
            const target = prev[cid];
            if (!target) return prev;
            return {
              ...prev,
              [cid]: {
                ...target,
                cursorChat: (payload.cursorChat as string | null) ?? null,
              },
            };
          });
        })
        .on("broadcast", { event: "widgets_upsert" }, ({ payload }) => {
          const incoming = (payload?.widgets ?? []) as CanvasWidget[];
          if (incoming.length === 0) return;
          const incomingMap = new Map(incoming.map((w) => [w.id, w]));
          setWidgets((prev) => {
            const updated = prev.map((w) => incomingMap.get(w.id) ?? w);
            const existingIds = new Set(prev.map((w) => w.id));
            const added = incoming.filter((w) => !existingIds.has(w.id));
            return [...updated, ...added];
          });
        })
        .on("broadcast", { event: "widgets_delete" }, ({ payload }) => {
          const ids = new Set((payload?.ids ?? []) as string[]);
          if (ids.size === 0) return;
          setWidgets((prev) => prev.filter((w) => !ids.has(w.id)));
        })
        .on("broadcast", { event: "board_patch" }, ({ payload }) => {
          if (payload?.patch) {
            setBoard((prev) => ({
              ...prev,
              ...(payload.patch as Partial<Board>),
            }));
            if ((payload.patch as Partial<Board>).title) {
              setTitleInput((payload.patch as Partial<Board>).title!);
            }
          }
        })
        .on("broadcast", { event: "bring_to_me" }, ({ payload }) => {
          if (payload?.camera) {
            setCamera(payload.camera as Camera);
          }
        })
        .on("broadcast", { event: "team_slide_present" }, ({ payload }) => {
          const cid = payload?.clientId as string | undefined;
          if (!cid || cid === persona.clientId) return;
          if (!payload?.active) {
            setRemoteLiveSlide((cur) =>
              cur?.presenterClientId === cid ? null : cur
            );
            setFollowingSlidePresenterId((cur) => (cur === cid ? null : cur));
            setRemoteLaserPoint(null);
            return;
          }
          const nextSlideIdx = Math.max(0, Number(payload.slideIndex) || 0);
          const sessionId =
            (payload.sessionId as string | undefined) || `${cid}-live`;
          const rawFrameIds = Array.isArray(payload.frameIds)
            ? (payload.frameIds as unknown[]).filter(
                (item): item is string => typeof item === "string"
              )
            : undefined;
          setRemoteLiveSlide({
            presenterClientId: cid,
            presenterName: (payload.presenterName as string) || "Presenter",
            slideIndex: nextSlideIdx,
            sessionId,
            frameIds:
              rawFrameIds && rawFrameIds.length > 0 ? rawFrameIds : undefined,
          });
        })
        .on("broadcast", { event: "team_slide_laser" }, ({ payload }) => {
          const cid = payload?.clientId as string | undefined;
          if (!cid || cid === persona.clientId) return;
          setRemoteLaserPoint({
            x: Number(payload.x) || 0,
            y: Number(payload.y) || 0,
          });
          if (remoteLaserClearTimerRef.current !== null) {
            window.clearTimeout(remoteLaserClearTimerRef.current);
          }
          remoteLaserClearTimerRef.current = window.setTimeout(() => {
            remoteLaserClearTimerRef.current = null;
            setRemoteLaserPoint(null);
          }, 500);
        })
        .on("broadcast", { event: "laser_trail" }, ({ payload }) => {
          const cid = payload?.clientId as string | undefined;
          if (!cid || cid === persona.clientId) return;
          const strokeId = String(payload?.strokeId || "");
          const rawPts = Array.isArray(payload?.points)
            ? (payload.points as Array<[number, number]>)
            : [];
          if (!strokeId || rawPts.length === 0) return;
          const nowTs = Date.now();
          const incomingPts: LaserPoint[] = rawPts.map((pair) => ({
            x: Number(pair[0]) || 0,
            y: Number(pair[1]) || 0,
            t: nowTs,
          }));
          const color = String(payload?.color || "#ff3b30");
          const authorName = String(payload?.authorName || "Collaborator");
          setLaserStrokes((prev) => {
            const exists = prev.some((s) => s.id === strokeId);
            if (exists) {
              return prev.map((s) =>
                s.id === strokeId
                  ? { ...s, points: [...s.points, ...incomingPts] }
                  : s
              );
            }
            return [
              ...prev,
              {
                id: strokeId,
                clientId: cid,
                authorName,
                color,
                points: incomingPts,
              },
            ];
          });
        })
        .on("broadcast", { event: "team_slide_reaction" }, ({ payload }) => {
          const cid = payload?.clientId as string | undefined;
          if (cid === persona.clientId) return;
          const id = String(payload?.id || generateUuid());
          const emoji = String(payload?.emoji || "👏");
          const senderName = String(payload?.senderName || "Rekan Tim");
          const offsetPct = Math.min(
            86,
            Math.max(12, Number(payload?.offsetPct) || 50)
          );
          setLiveSlideReactions((prev) => [
            ...prev.slice(-16),
            { id, emoji, senderName, offsetPct },
          ]);
          window.setTimeout(() => {
            setLiveSlideReactions((prev) => prev.filter((r) => r.id !== id));
          }, 2400);
        })
        .on("broadcast", { event: "comment_reaction" }, ({ payload }) => {
          const cid = payload?.clientId as string | undefined;
          if (cid === persona.clientId) return;
          const commentId = String(payload?.commentId || "");
          const emoji = String(payload?.emoji || "");
          if (!commentId || !emoji) return;
          setCommentReactions((prev) => {
            const cur = prev[commentId] ?? {};
            return {
              ...prev,
              [commentId]: {
                ...cur,
                [emoji]: (cur[emoji] || 0) + 1,
              },
            };
          });
        })
        .on(
          "postgres_changes",
          {
            event: "*",
            schema: "public",
            table: "board_comments",
            filter: `board_id=eq.${board.id}`,
          },
          (chg) => {
            if (chg.eventType === "INSERT" || chg.eventType === "UPDATE") {
              const row = chg.new as BoardComment;
              setComments((prev) => {
                const exists = prev.some((c) => c.id === row.id);
                return exists
                  ? prev.map((c) => (c.id === row.id ? row : c))
                  : [...prev, row];
              });
            } else if (chg.eventType === "DELETE") {
              const oldId = (chg.old as { id?: string })?.id;
              if (oldId) {
                setComments((prev) => prev.filter((c) => c.id !== oldId));
              }
            }
          }
        )
        .on(
          "postgres_changes",
          {
            event: "*",
            schema: "public",
            table: "board_access_requests",
            filter: `board_id=eq.${board.id}`,
          },
          (chg) => {
            if (chg.eventType === "INSERT" || chg.eventType === "UPDATE") {
              const row = chg.new as BoardAccessRequest;
              setAccessRequests((prev) => {
                const exists = prev.some((r) => r.id === row.id);
                return exists
                  ? prev.map((r) => (r.id === row.id ? row : r))
                  : [row, ...prev];
              });
            }
          }
        )
        .subscribe(async (status) => {
          if (cancelled) return;
          isChannelJoinedRef.current = status === "SUBSCRIBED";
          if (status === "SUBSCRIBED") {
            // Announce room membership ONCE on join (cursors stream via lightweight broadcast)
            await channel.track({
              clientId: persona.clientId,
              userId: persona.userId,
              name: persona.name,
              color: persona.color,
              avatarUrl: liveProfile?.avatar_url ?? null,
              isVisitor: persona.isVisitor,
              cursorX: null,
              cursorY: null,
              selectedIds: [],
              camera: cameraRef.current,
            } satisfies LivePresenceUser);
          }
        });
    }

    void setupRealtime();

    return () => {
      cancelled = true;
      isChannelJoinedRef.current = false;
      peerCountRef.current = 0;
      channelRef.current = null;
      if (activeChannel) {
        void supabase.removeChannel(activeChannel);
      }
    };
  }, [board.id, liveProfile?.avatar_url, persona, supabase]);

  // ============================================================================
  // Persistence & Broadcast Helpers
  // ============================================================================
  const broadcastWidgetsUpsert = useCallback(
    (items: CanvasWidget[], force = false) => {
      if (
        !isChannelJoinedRef.current ||
        items.length === 0 ||
        (!force && peerCountRef.current === 0)
      ) {
        return;
      }
      const now = performance.now();
      if (!force && now - lastBroadcastSentRef.current < 40) return;
      lastBroadcastSentRef.current = now;
      sendRealtimeBroadcast("widgets_upsert", { widgets: items });
    },
    [sendRealtimeBroadcast]
  );

  const persistWidgetsUpsert = useCallback(
    async (items: CanvasWidget[]) => {
      if (!canEdit || items.length === 0) return;
      if (typeof navigator !== "undefined" && !navigator.onLine) {
        const queued = enqueueOutboxUpserts(board.id, items);
        setPendingOutboxCount(queued);
        setSyncStatus("offline");
        return;
      }

      setSyncStatus("saving");
      // Upsert frames first so parent_frame_id references are valid
      const sorted = [...items].sort((a, b) =>
        a.type === "frame" && b.type !== "frame" ? -1 : 1
      );
      const payload: Database["public"]["Tables"]["board_widgets"]["Insert"][] =
        sorted.map((w) => ({
          id: w.id,
          board_id: board.id,
          page_id: w.page_id || activePageIdRef.current || "main",
          parent_frame_id: w.parent_frame_id,
          type: w.type,
          x: w.x,
          y: w.y,
          width: w.width,
          height: w.height,
          rotation: w.rotation,
          z_index: w.z_index,
          content: w.content,
          style: w.style as unknown as NonNullable<Json>,
          is_locked: w.is_locked,
          created_by: w.created_by,
          author_name: w.author_name,
        }));
      try {
        const { error } = await supabase
          .from("board_widgets")
          .upsert(payload, { onConflict: "id" });
        if (error) {
          const queued = enqueueOutboxUpserts(board.id, items);
          setPendingOutboxCount(queued);
          setSyncStatus("offline");
          return;
        }
        if (getOutboxPendingCount(board.id) > 0) {
          const res = await flushBoardOutboxToSupabase(supabase, board.id);
          setPendingOutboxCount(res.remaining);
        }
        setSyncStatus("synced");
      } catch {
        const queued = enqueueOutboxUpserts(board.id, items);
        setPendingOutboxCount(queued);
        setSyncStatus("offline");
      }
    },
    [board.id, canEdit, supabase]
  );

  const persistWidgetsDelete = useCallback(
    async (ids: string[]) => {
      if (!canEdit || ids.length === 0) return;
      sendRealtimeBroadcast("widgets_delete", { ids });
      if (typeof navigator !== "undefined" && !navigator.onLine) {
        const queued = enqueueOutboxDeletes(board.id, ids);
        setPendingOutboxCount(queued);
        setSyncStatus("offline");
        return;
      }

      setSyncStatus("saving");
      try {
        const { error } = await supabase
          .from("board_widgets")
          .delete()
          .in("id", ids);
        if (error) {
          const queued = enqueueOutboxDeletes(board.id, ids);
          setPendingOutboxCount(queued);
          setSyncStatus("offline");
          return;
        }
        if (getOutboxPendingCount(board.id) > 0) {
          const res = await flushBoardOutboxToSupabase(supabase, board.id);
          setPendingOutboxCount(res.remaining);
        }
        setSyncStatus("synced");
      } catch {
        const queued = enqueueOutboxDeletes(board.id, ids);
        setPendingOutboxCount(queued);
        setSyncStatus("offline");
      }
    },
    [board.id, canEdit, sendRealtimeBroadcast, supabase]
  );

  // Offline-first network listener & automatic reconnect outbox flusher
  useEffect(() => {
    if (typeof window === "undefined") return;
    let cancelled = false;

    async function tryFlushPendingOutbox() {
      if (!canEdit || !navigator.onLine) return;
      const count = getOutboxPendingCount(board.id);
      if (count === 0) {
        if (!cancelled) setSyncStatus("synced");
        return;
      }
      if (!cancelled) setSyncStatus("saving");
      const res = await flushBoardOutboxToSupabase(supabase, board.id);
      if (cancelled) return;
      setPendingOutboxCount(res.remaining);
      if (res.flushed && res.remaining === 0) {
        setSyncStatus("synced");
        broadcastWidgetsUpsert(widgetsRef.current, true);
        showClipboardFeedback(
          "Koneksi pulih — perubahan offline berhasil disinkronkan ✓"
        );
      } else if (res.remaining > 0) {
        setSyncStatus("offline");
      }
    }

    function handleOnline() {
      void tryFlushPendingOutbox();
    }

    function handleOffline() {
      setSyncStatus("offline");
    }

    if (!navigator.onLine) {
      handleOffline();
    } else if (getOutboxPendingCount(board.id) > 0) {
      void tryFlushPendingOutbox();
    }

    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);
    return () => {
      cancelled = true;
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, [board.id, broadcastWidgetsUpsert, canEdit, showClipboardFeedback, supabase]);

  // IndexedDB Offline Board Snapshot Cache: hydrate when offline & continuously mirror latest widgets
  useEffect(() => {
    if (typeof window === "undefined") return;
    let cancelled = false;
    if (!navigator.onLine && widgetsRef.current.length === 0) {
      void loadBoardSnapshotFromIndexedDb(board.id).then((cached) => {
        if (cancelled || !cached || cached.widgets.length === 0) return;
        if (widgetsRef.current.length === 0) {
          setWidgets(cached.widgets);
          showClipboardFeedback(
            `Loaded ${cached.widgets.length} cached items from offline storage`
          );
        }
      });
    }
    return () => {
      cancelled = true;
    };
  }, [board.id, showClipboardFeedback]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const timer = window.setTimeout(() => {
      void saveBoardSnapshotToIndexedDb(board, widgets);
    }, 650);
    return () => window.clearTimeout(timer);
  }, [board, widgets]);

  const pushHistory = useCallback(
    (label: string, before: CanvasWidget[], after: CanvasWidget[]) => {
      setUndoStack((prev) => [...prev.slice(-39), { label, before, after }]);
      setRedoStack([]);
    },
    []
  );

  const applyHistoryDiff = useCallback(
    async (fromState: CanvasWidget[], toState: CanvasWidget[]) => {
      const toIds = new Set(toState.map((w) => w.id));
      const deletedIds = fromState
        .filter((w) => !toIds.has(w.id))
        .map((w) => w.id);

      setWidgets(toState);
      if (deletedIds.length > 0) {
        await persistWidgetsDelete(deletedIds);
      }
      if (toState.length > 0) {
        broadcastWidgetsUpsert(toState, true);
        await persistWidgetsUpsert(toState);
      }
    },
    [broadcastWidgetsUpsert, persistWidgetsDelete, persistWidgetsUpsert]
  );

  const handleUndo = useCallback(() => {
    if (!canEdit || undoStack.length === 0) return;
    const cmd = undoStack[undoStack.length - 1];
    setUndoStack((prev) => prev.slice(0, -1));
    setRedoStack((prev) => [...prev, cmd]);
    void applyHistoryDiff(cmd.after, cmd.before);
  }, [applyHistoryDiff, canEdit, undoStack]);

  const handleRedo = useCallback(() => {
    if (!canEdit || redoStack.length === 0) return;
    const cmd = redoStack[redoStack.length - 1];
    setRedoStack((prev) => prev.slice(0, -1));
    setUndoStack((prev) => [...prev, cmd]);
    void applyHistoryDiff(cmd.before, cmd.after);
  }, [applyHistoryDiff, canEdit, redoStack]);

  // Recompute bounds for Figma Auto-Layout Flex Frames AND Auto-Hug Frames
  const fitAutoHugFrames = useCallback(
    (
      list: CanvasWidget[]
    ): { list: CanvasWidget[]; updatedFrames: CanvasWidget[] } => {
      let working = list;
      const allUpdated = new Map<string, CanvasWidget>();

      // Pass 1: Figma-style Horizontal/Vertical Auto-Layout Flex Frames
      const flexFrames = working.filter(
        (w) =>
          w.type === "frame" &&
          w.style.autoLayout &&
          w.style.autoLayout.mode !== "none" &&
          !w.is_locked &&
          !w.style.hidden
      );
      for (const ff of flexFrames) {
        const res = applyFrameAutoLayout(ff.id, working);
        if (res.changedWidgets.length > 0) {
          working = res.nextWidgets;
          for (const cw of res.changedWidgets) {
            allUpdated.set(cw.id, cw);
          }
        }
      }

      // Pass 2: Standard Auto-Hug Frames (not controlled by Auto-Layout)
      const hugFrames = working.filter(
        (w) =>
          w.type === "frame" &&
          Boolean(w.style.autoHug) &&
          (!w.style.autoLayout || w.style.autoLayout.mode === "none") &&
          !w.is_locked &&
          !w.style.hidden
      );

      if (hugFrames.length > 0) {
        const map = new Map(working.map((w) => [w.id, w]));
        for (const frame of hugFrames) {
          const children = working.filter(
            (w) =>
              w.id !== frame.id &&
              w.type !== "frame" &&
              !w.style.hidden &&
              w.parent_frame_id === frame.id
          );
          if (children.length === 0) continue;

          let minX = Infinity;
          let minY = Infinity;
          let maxX = -Infinity;
          let maxY = -Infinity;

          for (const ch of children) {
            if (
              children.length > 1 &&
              ch.type === "connector" &&
              ch.style.fromId &&
              ch.style.toId
            ) {
              continue;
            }
            const b = getWidgetBounds(ch, map);
            minX = Math.min(minX, b.x);
            minY = Math.min(minY, b.y);
            maxX = Math.max(maxX, b.x + b.width);
            maxY = Math.max(maxY, b.y + b.height);
          }

          if (minX < Infinity) {
            const pad = Math.max(
              0,
              Math.min(160, Math.round(frame.style.framePadding ?? 32))
            );
            const nextX = Math.round(minX - pad);
            const nextY = Math.round(minY - pad);
            const nextW = Math.max(96, Math.round(maxX - minX + pad * 2));
            const nextH = Math.max(72, Math.round(maxY - minY + pad * 2));
            if (
              nextX !== frame.x ||
              nextY !== frame.y ||
              nextW !== frame.width ||
              nextH !== frame.height
            ) {
              allUpdated.set(frame.id, {
                ...frame,
                x: nextX,
                y: nextY,
                width: nextW,
                height: nextH,
              });
            }
          }
        }
      }

      if (allUpdated.size === 0) {
        return { list: working, updatedFrames: [] };
      }

      return {
        list: working.map((w) => allUpdated.get(w.id) ?? w),
        updatedFrames: Array.from(allUpdated.values()),
      };
    },
    []
  );

  // Delete selected unlocked widgets (Figma Frame container semantics: deleting a Frame also deletes its unlocked child layers; use Unframe / Ctrl+Shift+G to unwrap without deleting children)
  const handleDeleteSelected = useCallback(() => {
    if (!canEdit || selectedIds.length === 0) return;
    const before = widgetsRef.current;
    const deletableIds = new Set(
      before
        .filter(
          (w) =>
            selectedIds.includes(w.id) && (!w.is_locked || !persona.isVisitor)
        )
        .filter((w) => !w.is_locked)
        .map((w) => w.id)
    );
    if (deletableIds.size === 0) return;

    // Include unlocked children of any deleted Frame container
    for (const w of before) {
      if (
        w.parent_frame_id &&
        deletableIds.has(w.parent_frame_id) &&
        !w.is_locked
      ) {
        deletableIds.add(w.id);
      }
    }

    const rawAfter = before
      .filter((w) => !deletableIds.has(w.id))
      .map((w) =>
        w.parent_frame_id && deletableIds.has(w.parent_frame_id)
          ? { ...w, parent_frame_id: null }
          : w
      );

    const { list: after, updatedFrames } = fitAutoHugFrames(rawAfter);

    setWidgets(after);
    setSelectedIds([]);
    pushHistory("Delete", before, after);
    void persistWidgetsDelete(Array.from(deletableIds));
    if (updatedFrames.length > 0) {
      broadcastWidgetsUpsert(updatedFrames, true);
      void persistWidgetsUpsert(updatedFrames);
    }
  }, [
    broadcastWidgetsUpsert,
    canEdit,
    fitAutoHugFrames,
    persona.isVisitor,
    persistWidgetsDelete,
    persistWidgetsUpsert,
    pushHistory,
    selectedIds,
  ]);

  // Resolve paste destination: pointer position if inside current viewport, else viewport center
  const resolvePasteTargetWorld = useCallback(
    (explicitPoint?: { x: number; y: number }): { x: number; y: number } => {
      let base: { x: number; y: number };
      if (explicitPoint) {
        base = explicitPoint;
      } else {
        const cam = cameraRef.current;
        const vr = viewportRectRef.current;
        const viewLeft = -cam.x / cam.zoom;
        const viewTop = -cam.y / cam.zoom;
        const viewRight = viewLeft + (vr.width || 1280) / cam.zoom;
        const viewBottom = viewTop + (vr.height || 800) / cam.zoom;
        const ptr = lastPointerWorldRef.current;
        if (
          ptr &&
          ptr.x >= viewLeft &&
          ptr.x <= viewRight &&
          ptr.y >= viewTop &&
          ptr.y <= viewBottom
        ) {
          base = ptr;
        } else {
          base = {
            x: Math.round((viewLeft + viewRight) / 2),
            y: Math.round((viewTop + viewBottom) / 2),
          };
        }
      }

      const prev = lastPasteSpotRef.current;
      if (Math.hypot(base.x - prev.x, base.y - prev.y) < 12) {
        const nextCount = prev.count + 1;
        lastPasteSpotRef.current = { x: base.x, y: base.y, count: nextCount };
        return {
          x: base.x + nextCount * 24,
          y: base.y + nextCount * 24,
        };
      }
      lastPasteSpotRef.current = { x: base.x, y: base.y, count: 0 };
      return base;
    },
    []
  );

  // Insert an image Blob (from Ctrl+V screenshot/copied image, drag-drop, or file upload)
  const insertImageBlobAt = useCallback(
    async (
      blob: Blob,
      targetWorld?: { x: number; y: number },
      offsetIdx = 0
    ) => {
      if (!canEdit) return;
      const center = resolvePasteTargetWorld(targetWorld);
      const cx = center.x + offsetIdx * 28;
      const cy = center.y + offsetIdx * 28;
      const widgetId = generateUuid();
      const snapshotBefore = widgetsRef.current;

      showClipboardFeedback("Menempelkan gambar ke board...");

      try {
        const { finalUrl, naturalWidth, naturalHeight } =
          await processAndUploadImageBlob({
            blob,
            boardId: board.id,
            widgetId,
            supabase,
            onPreviewReady: ({
              previewUrl,
              naturalWidth: nw,
              naturalHeight: nh,
              displayWidth,
              displayHeight,
            }) => {
              const currentList = widgetsRef.current;
              const maxZ =
                currentList.reduce((m, w) => Math.max(m, w.z_index), 0) + 1;
              const currentFrames = currentList.filter(
                (w) => w.type === "frame"
              );
              const x = Math.round(cx - displayWidth / 2);
              const y = Math.round(cy - displayHeight / 2);
              const parentFrameId = findContainingFrameId(
                { x, y, width: displayWidth, height: displayHeight },
                currentFrames
              );
              const optimisticWidget: CanvasWidget = {
                id: widgetId,
                board_id: board.id,
                parent_frame_id: parentFrameId,
                type: "image",
                x,
                y,
                width: displayWidth,
                height: displayHeight,
                rotation: 0,
                z_index: maxZ,
                content: "",
                style: {
                  imageUrl: previewUrl,
                  naturalWidth: nw,
                  naturalHeight: nh,
                  uploading: true,
                },
                is_locked: false,
                created_by: persona.userId,
                author_name: persona.name,
              };
              setWidgets((prev) => [...prev, optimisticWidget]);
              setSelectedIds([widgetId]);
              setActiveTool("select");
            },
          });

        let committedWidget: CanvasWidget | null = null;
        const nextList = widgetsRef.current.map((w) => {
          if (w.id !== widgetId) return w;
          committedWidget = {
            ...w,
            style: {
              ...w.style,
              imageUrl: finalUrl,
              naturalWidth,
              naturalHeight,
              uploading: false,
            },
          };
          return committedWidget;
        });

        setWidgets(nextList);
        if (committedWidget) {
          const saved: CanvasWidget = committedWidget;
          pushHistory("Paste Image", snapshotBefore, nextList);
          broadcastWidgetsUpsert([saved], true);
          await persistWidgetsUpsert([saved]);
          showClipboardFeedback("Gambar berhasil di-paste ke board ✓");
        }
      } catch (err) {
        console.error("Failed pasting image:", err);
        showClipboardFeedback("Failed to process image from clipboard");
      }
    },
    [
      board.id,
      broadcastWidgetsUpsert,
      canEdit,
      persistWidgetsUpsert,
      persona.name,
      persona.userId,
      pushHistory,
      resolvePasteTargetWorld,
      showClipboardFeedback,
      supabase,
    ]
  );

  // Insert a copied HTML <img> or direct image URL onto the board
  const insertImageUrlAt = useCallback(
    async (
      url: string,
      targetWorld?: { x: number; y: number },
      offsetIdx = 0
    ) => {
      if (!canEdit) return;
      const center = resolvePasteTargetWorld(targetWorld);
      const cx = center.x + offsetIdx * 28;
      const cy = center.y + offsetIdx * 28;
      showClipboardFeedback("Memuat gambar ke board...");

      const { naturalWidth, naturalHeight } =
        await probeImageUrlDimensions(url);
      const { width, height } = fitImageDisplaySize(
        naturalWidth,
        naturalHeight
      );
      const before = widgetsRef.current;
      const maxZ = before.reduce((m, w) => Math.max(m, w.z_index), 0) + 1;
      const currentFrames = before.filter((w) => w.type === "frame");
      const x = Math.round(cx - width / 2);
      const y = Math.round(cy - height / 2);
      const parentFrameId = findContainingFrameId(
        { x, y, width, height },
        currentFrames
      );

      const imgWidget: CanvasWidget = {
        id: generateUuid(),
        board_id: board.id,
        parent_frame_id: parentFrameId,
        type: "image",
        x,
        y,
        width,
        height,
        rotation: 0,
        z_index: maxZ,
        content: "",
        style: {
          imageUrl: url,
          naturalWidth,
          naturalHeight,
          uploading: false,
        },
        is_locked: false,
        created_by: persona.userId,
        author_name: persona.name,
      };

      const after = [...before, imgWidget];
      setWidgets(after);
      setSelectedIds([imgWidget.id]);
      setActiveTool("select");
      pushHistory("Paste Image", before, after);
      broadcastWidgetsUpsert([imgWidget], true);
      await persistWidgetsUpsert([imgWidget]);
      showClipboardFeedback("Gambar berhasil di-paste ke board ✓");
    },
    [
      board.id,
      broadcastWidgetsUpsert,
      canEdit,
      persistWidgetsUpsert,
      persona.name,
      persona.userId,
      pushHistory,
      resolvePasteTargetWorld,
      showClipboardFeedback,
    ]
  );

  // Collect selected widgets (plus child widgets of any selected Frame) into internal clipboard
  const snapshotSelectedWidgetsToClipboard = useCallback((): CanvasWidget[] => {
    if (selectedIds.length === 0) return [];
    const all = widgetsRef.current;
    const pickedIds = new Set(selectedIds);
    for (const w of all) {
      if (w.parent_frame_id && pickedIds.has(w.parent_frame_id)) {
        pickedIds.add(w.id);
      }
    }
    const targets = all.filter((w) => pickedIds.has(w.id));
    if (targets.length > 0) {
      copiedWidgetsRef.current = targets;
      setHasCopiedItems(true);
      try {
        sessionStorage.setItem(
          MEMO_CLIPBOARD_STORAGE_KEY,
          JSON.stringify(targets)
        );
      } catch {
        // Ignore storage quota errors
      }
    }
    return targets;
  }, [selectedIds]);

  const handleCopySelected = useCallback(() => {
    const targets = snapshotSelectedWidgetsToClipboard();
    if (targets.length === 0) return;
    void copyTextSafe(MEMO_CLIPBOARD_MARKER);
    showClipboardFeedback(
      `${targets.length} item disalin (Ctrl+V untuk paste)`
    );
  }, [showClipboardFeedback, snapshotSelectedWidgetsToClipboard]);

  const handleCutSelected = useCallback(() => {
    const targets = snapshotSelectedWidgetsToClipboard();
    if (targets.length === 0) return;
    void copyTextSafe(MEMO_CLIPBOARD_MARKER);
    handleDeleteSelected();
    showClipboardFeedback(
      `${targets.length} item dipotong (Ctrl+V untuk paste)`
    );
  }, [
    handleDeleteSelected,
    showClipboardFeedback,
    snapshotSelectedWidgetsToClipboard,
  ]);

  const pasteCopiedBoardWidgets = useCallback(
    (targetWorld?: { x: number; y: number }): boolean => {
      if (!canEdit) return false;
      let source = copiedWidgetsRef.current;
      if (source.length === 0) {
        try {
          const raw = sessionStorage.getItem(MEMO_CLIPBOARD_STORAGE_KEY);
          if (raw) {
            const parsed = JSON.parse(raw) as CanvasWidget[];
            if (Array.isArray(parsed) && parsed.length > 0) {
              source = parsed;
              copiedWidgetsRef.current = parsed;
            }
          }
        } catch {
          // Ignore malformed storage JSON
        }
      }
      if (source.length === 0) return false;

      let minX = Infinity;
      let minY = Infinity;
      let maxX = -Infinity;
      let maxY = -Infinity;
      for (const w of source) {
        minX = Math.min(minX, w.x);
        minY = Math.min(minY, w.y);
        maxX = Math.max(maxX, w.x + w.width);
        maxY = Math.max(maxY, w.y + w.height);
      }
      const origCenterX = (minX + maxX) / 2;
      const origCenterY = (minY + maxY) / 2;
      const dest = resolvePasteTargetWorld(targetWorld);
      const dx = Math.round(dest.x - origCenterX);
      const dy = Math.round(dest.y - origCenterY);

      const before = widgetsRef.current;
      const currentFrames = before.filter((w) => w.type === "frame");
      const maxZ = before.reduce((m, w) => Math.max(m, w.z_index), 0);
      const idMap = new Map<string, string>();
      const groupIdMap = new Map<string, string>();
      source.forEach((w) => {
        idMap.set(w.id, generateUuid());
        if (w.style.groupId && !groupIdMap.has(w.style.groupId)) {
          groupIdMap.set(w.style.groupId, generateUuid());
        }
      });

      const clones: CanvasWidget[] = source.map((w, idx) => {
        const nextStyle = { ...w.style };
        if (nextStyle.groupId && groupIdMap.has(nextStyle.groupId)) {
          nextStyle.groupId = groupIdMap.get(nextStyle.groupId);
        }
        if (nextStyle.mindMapNode) {
          const mm = nextStyle.mindMapNode;
          nextStyle.mindMapNode = {
            ...mm,
            rootId: idMap.get(mm.rootId) ?? mm.rootId,
            parentId: mm.parentId ? (idMap.get(mm.parentId) ?? null) : null,
          };
        }
        if (nextStyle.fromId && idMap.has(nextStyle.fromId)) {
          nextStyle.fromId = idMap.get(nextStyle.fromId)!;
        }
        if (nextStyle.toId && idMap.has(nextStyle.toId)) {
          nextStyle.toId = idMap.get(nextStyle.toId)!;
        }
        if (nextStyle.nextFrameId) {
          nextStyle.nextFrameId = idMap.get(nextStyle.nextFrameId) ?? null;
          if (!nextStyle.nextFrameId) {
            delete nextStyle.flowFromSide;
          }
        }
        if (nextStyle.prototypeTargetFrameId) {
          nextStyle.prototypeTargetFrameId =
            idMap.get(nextStyle.prototypeTargetFrameId) ?? null;
          if (!nextStyle.prototypeTargetFrameId) {
            delete nextStyle.prototypeFromSide;
          }
        }
        if (nextStyle.isFlowStart && !nextStyle.nextFrameId) {
          nextStyle.isFlowStart = false;
        }
        if (nextStyle.endX !== undefined) nextStyle.endX += dx;
        if (nextStyle.endY !== undefined) nextStyle.endY += dy;

        const nextX = w.x + dx;
        const nextY = w.y + dy;
        let nextParentFrameId: string | null = null;
        if (w.type !== "frame") {
          if (w.parent_frame_id && idMap.has(w.parent_frame_id)) {
            nextParentFrameId = idMap.get(w.parent_frame_id)!;
          } else {
            nextParentFrameId = findContainingFrameId(
              { x: nextX, y: nextY, width: w.width, height: w.height },
              currentFrames
            );
          }
        }

        return {
          ...w,
          id: idMap.get(w.id)!,
          board_id: board.id,
          parent_frame_id: nextParentFrameId,
          x: nextX,
          y: nextY,
          z_index: w.type === "frame" ? 1 : maxZ + idx + 1,
          is_locked: false,
          style: nextStyle,
          created_by: persona.userId,
          author_name: persona.name,
        };
      });

      const after = [...before, ...clones];
      setWidgets(after);
      setSelectedIds(clones.map((c) => c.id));
      setActiveTool("select");
      pushHistory("Paste", before, after);
      broadcastWidgetsUpsert(clones, true);
      void persistWidgetsUpsert(clones);
      showClipboardFeedback("Pasted onto board ✓");
      return true;
    },
    [
      board.id,
      broadcastWidgetsUpsert,
      canEdit,
      persistWidgetsUpsert,
      persona.name,
      persona.userId,
      pushHistory,
      resolvePasteTargetWorld,
      showClipboardFeedback,
    ]
  );

  // Duplicate selected widgets (including child layers when duplicating a Frame)
  const handleDuplicateSelected = useCallback(() => {
    if (!canEdit || selectedIds.length === 0) return;
    const before = widgetsRef.current;
    const maxZ = before.reduce((m, w) => Math.max(m, w.z_index), 0);
    const idMap = new Map<string, string>();
    const groupIdMap = new Map<string, string>();

    const pickedIds = new Set(selectedIds);
    for (const w of before) {
      if (w.parent_frame_id && pickedIds.has(w.parent_frame_id)) {
        pickedIds.add(w.id);
      }
    }

    const targets = before.filter((w) => pickedIds.has(w.id));
    targets.forEach((w) => {
      idMap.set(w.id, generateUuid());
      if (w.style.groupId && !groupIdMap.has(w.style.groupId)) {
        groupIdMap.set(w.style.groupId, generateUuid());
      }
    });

    const clones: CanvasWidget[] = targets.map((w, idx) => {
      const nextStyle = { ...w.style };
      if (nextStyle.groupId && groupIdMap.has(nextStyle.groupId)) {
        nextStyle.groupId = groupIdMap.get(nextStyle.groupId);
      }
      if (nextStyle.mindMapNode) {
        const mm = nextStyle.mindMapNode;
        nextStyle.mindMapNode = {
          ...mm,
          rootId: idMap.get(mm.rootId) ?? mm.rootId,
          parentId: mm.parentId ? (idMap.get(mm.parentId) ?? null) : null,
        };
      }
      if (nextStyle.fromId && idMap.has(nextStyle.fromId)) {
        nextStyle.fromId = idMap.get(nextStyle.fromId)!;
      }
      if (nextStyle.toId && idMap.has(nextStyle.toId)) {
        nextStyle.toId = idMap.get(nextStyle.toId)!;
      }
      if (nextStyle.nextFrameId) {
        nextStyle.nextFrameId = idMap.get(nextStyle.nextFrameId) ?? null;
        if (!nextStyle.nextFrameId) {
          delete nextStyle.flowFromSide;
        }
      }
      if (nextStyle.prototypeTargetFrameId) {
        nextStyle.prototypeTargetFrameId =
          idMap.get(nextStyle.prototypeTargetFrameId) ?? null;
        if (!nextStyle.prototypeTargetFrameId) {
          delete nextStyle.prototypeFromSide;
        }
      }
      if (nextStyle.isFlowStart && !nextStyle.nextFrameId) {
        nextStyle.isFlowStart = false;
      }
      if (nextStyle.endX !== undefined) nextStyle.endX += 28;
      if (nextStyle.endY !== undefined) nextStyle.endY += 28;
      const nextParentFrameId =
        w.type === "frame"
          ? null
          : w.parent_frame_id && idMap.has(w.parent_frame_id)
            ? idMap.get(w.parent_frame_id)!
            : w.parent_frame_id;
      return {
        ...w,
        id: idMap.get(w.id)!,
        parent_frame_id: nextParentFrameId,
        x: w.x + 28,
        y: w.y + 28,
        z_index: w.type === "frame" ? 1 : maxZ + idx + 1,
        is_locked: false,
        style: nextStyle,
        created_by: persona.userId,
        author_name: persona.name,
      };
    });

    const { list: after, updatedFrames } = fitAutoHugFrames([
      ...before,
      ...clones,
    ]);
    setWidgets(after);
    const mappedSelection = selectedIds
      .map((id) => idMap.get(id))
      .filter((id): id is string => Boolean(id));
    setSelectedIds(
      mappedSelection.length > 0 ? mappedSelection : clones.map((c) => c.id)
    );
    pushHistory("Duplicate", before, after);
    const toSync = [...clones, ...updatedFrames];
    broadcastWidgetsUpsert(toSync, true);
    void persistWidgetsUpsert(toSync);
  }, [
    broadcastWidgetsUpsert,
    canEdit,
    fitAutoHugFrames,
    persistWidgetsUpsert,
    persona.name,
    persona.userId,
    pushHistory,
    selectedIds,
  ]);

  // ============================================================================
  // Multi-Select Align, Distribute, Tidy Up, Group / Ungroup, Mind Map & Embed
  // ============================================================================
  const handleGroupSelected = useCallback(() => {
    if (!canEdit || selectedIds.length < 2) return;
    const before = widgetsRef.current;
    const selSet = new Set(selectedIds);
    const newGroupId = generateUuid();
    const changed: CanvasWidget[] = [];
    const after = before.map((w) => {
      if (!selSet.has(w.id) || w.is_locked || w.type === "frame") return w;
      const updated: CanvasWidget = {
        ...w,
        style: { ...w.style, groupId: newGroupId },
      };
      changed.push(updated);
      return updated;
    });
    if (changed.length < 2) return;
    setWidgets(after);
    pushHistory("Group Objects", before, after);
    broadcastWidgetsUpsert(changed, true);
    void persistWidgetsUpsert(changed);
    showClipboardFeedback(`${changed.length} objek digabungkan ke Group ✓`);
  }, [
    broadcastWidgetsUpsert,
    canEdit,
    persistWidgetsUpsert,
    pushHistory,
    selectedIds,
    showClipboardFeedback,
  ]);

  // Figma Ctrl+Shift+G: Unframe selected Frame(s) (preserving all child layers on canvas) OR Ungroup selected Group(s)
  const handleUngroupSelected = useCallback(() => {
    if (!canEdit || selectedIds.length === 0) return;
    const before = widgetsRef.current;
    const selSet = new Set(selectedIds);
    const selectedFrameIds = new Set(
      before
        .filter((w) => selSet.has(w.id) && w.type === "frame" && !w.is_locked)
        .map((w) => w.id)
    );

    if (selectedFrameIds.size > 0) {
      const detachedChildren: CanvasWidget[] = [];
      const after = before
        .filter((w) => !selectedFrameIds.has(w.id))
        .map((w) => {
          if (w.parent_frame_id && selectedFrameIds.has(w.parent_frame_id)) {
            const detached: CanvasWidget = { ...w, parent_frame_id: null };
            detachedChildren.push(detached);
            return detached;
          }
          return w;
        });

      setWidgets(after);
      setSelectedIds(detachedChildren.map((c) => c.id));
      pushHistory("Unframe", before, after);
      void persistWidgetsDelete(Array.from(selectedFrameIds));
      if (detachedChildren.length > 0) {
        broadcastWidgetsUpsert(detachedChildren, true);
        void persistWidgetsUpsert(detachedChildren);
      }
      showClipboardFeedback("Frame dilepas, semua layer isi tetap tersimpan ✓");
      return;
    }

    const expanded = new Set(expandSelectionWithGroups(before, selectedIds));
    const changed: CanvasWidget[] = [];
    const after = before.map((w) => {
      if (!expanded.has(w.id) || !w.style.groupId || w.is_locked) return w;
      const nextStyle = { ...w.style };
      delete nextStyle.groupId;
      delete nextStyle.groupName;
      const updated: CanvasWidget = { ...w, style: nextStyle };
      changed.push(updated);
      return updated;
    });
    if (changed.length === 0) return;
    setWidgets(after);
    pushHistory("Ungroup Objects", before, after);
    broadcastWidgetsUpsert(changed, true);
    void persistWidgetsUpsert(changed);
    showClipboardFeedback("Group dipisahkan (Ungrouped) ✓");
  }, [
    broadcastWidgetsUpsert,
    canEdit,
    persistWidgetsDelete,
    persistWidgetsUpsert,
    pushHistory,
    selectedIds,
    showClipboardFeedback,
  ]);

  const handleMultiAlign = useCallback(
    (mode: MultiAlignMode) => {
      if (!canEdit || selectedIds.length < 2) return;
      const before = widgetsRef.current;
      const afterRaw = applyMultiSelectLayout(before, selectedIds, mode);
      if (afterRaw === before) return;

      const currentFrames = afterRaw.filter((w) => w.type === "frame");
      const beforeMap = new Map(before.map((w) => [w.id, w]));
      const changed: CanvasWidget[] = [];

      const after = afterRaw.map((w) => {
        const prev = beforeMap.get(w.id);
        if (!prev || (prev.x === w.x && prev.y === w.y)) return w;
        const nextParent =
          w.type === "frame"
            ? null
            : findContainingFrameId(
                { x: w.x, y: w.y, width: w.width, height: w.height },
                currentFrames,
                w.id
              );
        const updated = { ...w, parent_frame_id: nextParent };
        changed.push(updated);
        return updated;
      });

      if (changed.length === 0) return;
      setWidgets(after);
      pushHistory(
        mode === "tidy-grid" ? "Tidy Up Grid" : `Align ${mode}`,
        before,
        after
      );
      broadcastWidgetsUpsert(changed, true);
      void persistWidgetsUpsert(changed);
      if (mode === "tidy-grid") {
        showClipboardFeedback(
          `✨ ${changed.length} objek dirapikan otomatis (Tidy Up) ✓`
        );
      }
    },
    [
      broadcastWidgetsUpsert,
      canEdit,
      persistWidgetsUpsert,
      pushHistory,
      selectedIds,
      showClipboardFeedback,
    ]
  );

  const handleCreateMindMap = useCallback(
    async (explicitPoint?: { x: number; y: number }) => {
      if (!canEdit) return;
      const before = widgetsRef.current;
      const baseZ = before.reduce((m, w) => Math.max(m, w.z_index), 0);
      const cam = cameraRef.current;
      const spawn = explicitPoint ?? {
        x: Math.round((-cam.x + viewportSize.width * 0.42) / cam.zoom),
        y: Math.round((-cam.y + viewportSize.height * 0.44) / cam.zoom),
      };

      const { widgets: created, rootId } = buildInitialMindMapWidgets(
        board.id,
        spawn.x,
        spawn.y,
        baseZ,
        persona.userId,
        persona.name
      );

      const currentFrames = before.filter((w) => w.type === "frame");
      const normalized = created.map((w) => ({
        ...w,
        parent_frame_id: findContainingFrameId(
          { x: w.x, y: w.y, width: w.width, height: w.height },
          currentFrames
        ),
      }));

      const after = [...before, ...normalized];
      setWidgets(after);
      setSelectedIds([rootId]);
      setActiveTool("select");
      pushHistory("Create Mind Map", before, after);
      broadcastWidgetsUpsert(normalized, true);
      await persistWidgetsUpsert(normalized);
      showClipboardFeedback(
        "Mind Map dibuat • Tekan Tab (Sub-cabang) atau Enter (Cabang sejajar)"
      );
    },
    [
      board.id,
      broadcastWidgetsUpsert,
      canEdit,
      persistWidgetsUpsert,
      persona.name,
      persona.userId,
      pushHistory,
      showClipboardFeedback,
      viewportSize.height,
      viewportSize.width,
    ]
  );

  const handleAddMindMapNode = useCallback(
    async (sourceWidget: CanvasWidget, mode: "child" | "sibling") => {
      if (!canEdit || !sourceWidget.style.mindMapNode) return;
      const before = widgetsRef.current;
      const latestSource =
        before.find((w) => w.id === sourceWidget.id) ?? sourceWidget;
      const res = appendMindMapBranch(
        before,
        latestSource,
        mode,
        board.id,
        persona.userId,
        persona.name
      );
      if (!res) return;

      setWidgets(res.nextWidgets);
      setActiveTool("select");
      startEditingWidget(res.createdNodeId);
      pushHistory(
        mode === "child" ? "Mind Map Child" : "Mind Map Sibling",
        before,
        res.nextWidgets
      );
      broadcastWidgetsUpsert(res.addedWidgets, true);
      await persistWidgetsUpsert(res.addedWidgets);
    },
    [
      board.id,
      broadcastWidgetsUpsert,
      canEdit,
      persistWidgetsUpsert,
      persona.name,
      persona.userId,
      pushHistory,
      startEditingWidget,
    ]
  );

  const handleToggleMindMapCollapse = useCallback(
    async (nodeId: string) => {
      if (!canEdit) return;
      const before = widgetsRef.current;
      const res = toggleMindMapNodeCollapse(before, nodeId);
      if (!res) return;
      setWidgets(res.nextWidgets);
      pushHistory(
        res.isCollapsed ? "Collapse Mind Map Branch" : "Expand Mind Map Branch",
        before,
        res.nextWidgets
      );
      broadcastWidgetsUpsert(res.changedWidgets, true);
      await persistWidgetsUpsert(res.changedWidgets);
    },
    [broadcastWidgetsUpsert, canEdit, persistWidgetsUpsert, pushHistory]
  );

  const handleRelayoutMindMap = useCallback(
    async (sourceWidget: CanvasWidget) => {
      if (!canEdit || !sourceWidget.style.mindMapNode) return;
      const before = widgetsRef.current;
      const relaid = relayoutMindMapTree(
        before,
        sourceWidget.style.mindMapNode.rootId
      );
      const beforeMap = new Map(before.map((w) => [w.id, w]));
      const changed = relaid.filter((w) => {
        const prev = beforeMap.get(w.id);
        return !prev || prev.x !== w.x || prev.y !== w.y;
      });
      if (changed.length === 0) return;
      setWidgets(relaid);
      pushHistory("Re-balance Mind Map Tree", before, relaid);
      broadcastWidgetsUpsert(changed, true);
      await persistWidgetsUpsert(changed);
      showClipboardFeedback("Mind Map layout balanced ✓");
    },
    [
      broadcastWidgetsUpsert,
      canEdit,
      persistWidgetsUpsert,
      pushHistory,
      showClipboardFeedback,
    ]
  );

  const handleExpandMindMapWithAi = useCallback(
    async (sourceWidget: CanvasWidget) => {
      if (!canEdit || !sourceWidget.style.mindMapNode || expandingMindMapId) {
        return;
      }
      setExpandingMindMapId(sourceWidget.id);
      try {
        const before = widgetsRef.current;
        const latest =
          before.find((w) => w.id === sourceWidget.id) ?? sourceWidget;
        const rootNode = before.find(
          (w) => w.id === latest.style.mindMapNode?.rootId
        );
        const existingChildren = before
          .filter((w) => w.style.mindMapNode?.parentId === latest.id)
          .map((w) => w.content);

        const res = await fetch("/api/ai/mindmap-expand", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            topic: latest.content || "Topic",
            rootTopic: rootNode?.content || "",
            existingChildren,
          }),
        });
        const json = (await res.json().catch(() => ({}))) as {
          ideas?: string[];
        };
        const ideas =
          Array.isArray(json.ideas) && json.ideas.length > 0
            ? json.ideas
            : ["Key Drivers", "Challenges", "Quick Wins", "Next Steps"];

        const freshBefore = widgetsRef.current;
        const freshSource =
          freshBefore.find((w) => w.id === sourceWidget.id) ?? latest;
        const expanded = expandMindMapNodeWithIdeas(
          freshBefore,
          freshSource,
          ideas,
          board.id,
          persona.userId,
          persona.name
        );
        if (!expanded) return;

        setWidgets(expanded.nextWidgets);
        pushHistory("AI Expand Mind Map Branch", freshBefore, expanded.nextWidgets);
        broadcastWidgetsUpsert(expanded.changedWidgets, true);
        await persistWidgetsUpsert(expanded.changedWidgets);
        showClipboardFeedback(
          `AI expanded ${expanded.createdIds.length} child branches ✓`
        );
      } finally {
        setExpandingMindMapId(null);
      }
    },
    [
      board.id,
      broadcastWidgetsUpsert,
      canEdit,
      expandingMindMapId,
      persistWidgetsUpsert,
      persona.name,
      persona.userId,
      pushHistory,
      showClipboardFeedback,
    ]
  );

  const handleChainFlowStep = useCallback(
    async (sourceFlow: CanvasWidget) => {
      if (!canEdit) return;
      const before = widgetsRef.current;
      const res = spawnChainedFlowStep(sourceFlow, before, {
        boardId: board.id,
        userId: persona.userId,
        authorName: persona.name,
      });
      setWidgets(res.nextWidgets);
      setSelectedIds([res.nextFlow.id]);
      pushHistory("Chain AI Flow Step", before, res.nextWidgets);
      broadcastWidgetsUpsert([res.nextFlow, res.connector], true);
      await persistWidgetsUpsert([res.nextFlow, res.connector]);
      showClipboardFeedback("Chained downstream AI Flow step ✓");
    },
    [
      board.id,
      broadcastWidgetsUpsert,
      canEdit,
      persistWidgetsUpsert,
      persona.name,
      persona.userId,
      pushHistory,
      showClipboardFeedback,
    ]
  );

  const handleJumpToWidget = useCallback((widgetId: string) => {
    const target = widgetsRef.current.find((w) => w.id === widgetId);
    if (!target) return;
    const zoom = Math.max(0.75, Math.min(1.15, cameraRef.current.zoom));
    const el = viewportRef.current;
    const vw = el?.clientWidth || 1200;
    const vh = el?.clientHeight || 720;
    const nextCam = {
      x: Math.round(vw / 2 - (target.x + target.width / 2) * zoom),
      y: Math.round(vh / 2 - (target.y + target.height / 2) * zoom),
      zoom,
    };
    cameraRef.current = nextCam;
    setCamera(nextCam);
    setSelectedIds([target.id]);
  }, []);

  const handleCherryPickVersionWidget = useCallback(
    async (pickedWidget: CanvasWidget, label: string) => {
      if (!canEdit) return;
      const before = widgetsRef.current;
      const exists = before.some((w) => w.id === pickedWidget.id);
      const after = exists
        ? before.map((w) => (w.id === pickedWidget.id ? pickedWidget : w))
        : [...before, pickedWidget];
      setWidgets(after);
      setSelectedIds([pickedWidget.id]);
      pushHistory(`Cherry-pick ${label}`, before, after);
      broadcastWidgetsUpsert([pickedWidget], true);
      await persistWidgetsUpsert([pickedWidget]);
      showClipboardFeedback(`Restored "${label}" ✓`);
    },
    [
      broadcastWidgetsUpsert,
      canEdit,
      persistWidgetsUpsert,
      pushHistory,
      showClipboardFeedback,
    ]
  );

  const handleManualFlushOutbox = useCallback(async () => {
    if (!canEdit || manualSyncingOutbox) return;
    if (typeof navigator !== "undefined" && !navigator.onLine) {
      showClipboardFeedback("Still offline — changes remain safely queued locally.");
      return;
    }
    setManualSyncingOutbox(true);
    setSyncStatus("saving");
    const res = await flushBoardOutboxToSupabase(supabase, board.id);
    setPendingOutboxCount(res.remaining);
    setManualSyncingOutbox(false);
    if (res.remaining === 0) {
      setSyncStatus("synced");
      broadcastWidgetsUpsert(widgetsRef.current, true);
      showClipboardFeedback("All queued offline changes synced ✓");
    } else {
      setSyncStatus("offline");
      showClipboardFeedback(`${res.remaining} changes still pending sync.`);
    }
  }, [
    board.id,
    broadcastWidgetsUpsert,
    canEdit,
    manualSyncingOutbox,
    showClipboardFeedback,
    supabase,
  ]);

  const handleInsertEmbed = useCallback(
    async (
      parsed: ParsedRichEmbed,
      explicitPoint?: { x: number; y: number }
    ) => {
      if (!canEdit) return;
      const before = widgetsRef.current;
      const maxZ = before.reduce((m, w) => Math.max(m, w.z_index), 0) + 1;
      const center = resolvePasteTargetWorld(explicitPoint);
      const x = Math.round(center.x - parsed.defaultWidth / 2);
      const y = Math.round(center.y - parsed.defaultHeight / 2);
      const currentFrames = before.filter((w) => w.type === "frame");
      const parentFrameId = findContainingFrameId(
        { x, y, width: parsed.defaultWidth, height: parsed.defaultHeight },
        currentFrames
      );

      const embedWidget: CanvasWidget = {
        id: generateUuid(),
        board_id: board.id,
        parent_frame_id: parentFrameId,
        type: "embed",
        x,
        y,
        width: parsed.defaultWidth,
        height: parsed.defaultHeight,
        rotation: 0,
        z_index: maxZ,
        content: parsed.title,
        style: {
          embedData: {
            rawUrl: parsed.rawUrl,
            embedUrl: parsed.embedUrl,
            provider: parsed.provider,
          },
        },
        is_locked: false,
        created_by: persona.userId,
        author_name: persona.name,
      };

      const after = [...before, embedWidget];
      setWidgets(after);
      setSelectedIds([embedWidget.id]);
      setActiveTool("select");
      pushHistory(`Embed ${parsed.provider}`, before, after);
      broadcastWidgetsUpsert([embedWidget], true);
      await persistWidgetsUpsert([embedWidget]);
      showClipboardFeedback(`${parsed.title} disematkan ke board ✓`);
    },
    [
      board.id,
      broadcastWidgetsUpsert,
      canEdit,
      persistWidgetsUpsert,
      persona.name,
      persona.userId,
      pushHistory,
      resolvePasteTargetWorld,
      showClipboardFeedback,
    ]
  );

  const handleExportPdf = useCallback(async () => {
    setShowExportMenu(false);
    showClipboardFeedback(
      frames.length > 0
        ? `Merender ${frames.length} Slide ke dokumen PDF...`
        : "Merender board ke dokumen PDF..."
    );
    try {
      await exportBoardOrFramesToPdf(board.title, frames, widgetsRef.current);
      showClipboardFeedback("Dokumen PDF berhasil diunduh ✓");
    } catch (err) {
      console.error("Failed exporting PDF:", err);
      showClipboardFeedback("Failed to export PDF.");
    }
  }, [board.title, frames, showClipboardFeedback]);

  const handleExportSingleFrame = useCallback(
    async (frame: CanvasWidget, format: "pdf" | "png") => {
      showClipboardFeedback(
        `Mengekspor "${frame.content || "Slide"}" ke ${format.toUpperCase()}...`
      );
      try {
        await exportSingleFrameAsset(
          board.title,
          frame,
          widgetsRef.current,
          format
        );
        showClipboardFeedback(
          `Slide berhasil diunduh sebagai .${format} ✓`
        );
      } catch (err) {
        console.error("Failed exporting single frame:", err);
        showClipboardFeedback(`Failed to export slide as .${format}.`);
      }
    },
    [board.title, showClipboardFeedback]
  );

  const handleRestoreVersionSnapshot = useCallback(
    async (restoredWidgets: CanvasWidget[], versionLabel: string) => {
      if (!canEdit) return;
      const before = widgetsRef.current;
      const oldIds = before.map((w) => w.id);

      setWidgets(restoredWidgets);
      setSelectedIds([]);
      setEditingWidgetId(null);
      pushHistory(`Restore: ${versionLabel}`, before, restoredWidgets);

      if (oldIds.length > 0) {
        await persistWidgetsDelete(oldIds);
      }
      if (restoredWidgets.length > 0) {
        broadcastWidgetsUpsert(restoredWidgets, true);
        await persistWidgetsUpsert(restoredWidgets);
      }
      showClipboardFeedback(`Versi "${versionLabel}" berhasil dipulihkan ✓`);
    },
    [
      broadcastWidgetsUpsert,
      canEdit,
      persistWidgetsDelete,
      persistWidgetsUpsert,
      pushHistory,
      showClipboardFeedback,
    ]
  );

  // Wrap selected non-frame object(s) tightly in a Frame with configurable Padding & Rounded Radius
  const handleWrapSelectionInFrame = useCallback(
    (padding = 32, borderRadius = 16) => {
      if (!canEdit || selectedIds.length === 0) return;
      const before = widgetsRef.current;
      const selSet = new Set(selectedIds);
      const targets = before.filter(
        (w) => selSet.has(w.id) && w.type !== "frame"
      );
      if (targets.length === 0) return;

      const map = new Map(before.map((w) => [w.id, w]));
      let minX = Infinity;
      let minY = Infinity;
      let maxX = -Infinity;
      let maxY = -Infinity;

      for (const w of targets) {
        const b = getWidgetBounds(w, map);
        minX = Math.min(minX, b.x);
        minY = Math.min(minY, b.y);
        maxX = Math.max(maxX, b.x + b.width);
        maxY = Math.max(maxY, b.y + b.height);
      }

      const cleanPad = Math.max(0, Math.min(160, Math.round(padding)));
      const cleanRad = Math.max(0, Math.min(64, Math.round(borderRadius)));
      const frameId = generateUuid();
      const existingFrameCount = before.filter((w) => w.type === "frame").length;

      const newFrame: CanvasWidget = {
        id: frameId,
        board_id: board.id,
        parent_frame_id: null,
        type: "frame",
        x: Math.round(minX - cleanPad),
        y: Math.round(minY - cleanPad),
        width: Math.max(96, Math.round(maxX - minX + cleanPad * 2)),
        height: Math.max(72, Math.round(maxY - minY + cleanPad * 2)),
        rotation: 0,
        z_index: 1,
        content: `Frame ${existingFrameCount + 1}`,
        style: {
          fill: "#ffffff",
          stroke: "#d8d8dc",
          framePadding: cleanPad,
          borderRadius: cleanRad,
          autoHug: false,
          clipContent: false,
        },
        is_locked: false,
        created_by: persona.userId,
        author_name: persona.name,
      };

      const targetIds = new Set(targets.map((t) => t.id));
      const changed: CanvasWidget[] = [newFrame];
      const after = [
        newFrame,
        ...before.map((w) => {
          if (!targetIds.has(w.id)) return w;
          const adopted = { ...w, parent_frame_id: frameId };
          changed.push(adopted);
          return adopted;
        }),
      ];

      setWidgets(after);
      setSelectedIds([frameId]);
      setActiveTool("select");
      pushHistory("Add Frame", before, after);
      broadcastWidgetsUpsert(changed, true);
      void persistWidgetsUpsert(changed);
      showClipboardFeedback(
        `Frame dibuat (Padding ${cleanPad}px • Rounded ${cleanRad}px) ✓`
      );
    },
    [
      board.id,
      broadcastWidgetsUpsert,
      canEdit,
      persistWidgetsUpsert,
      persona.name,
      persona.userId,
      pushHistory,
      selectedIds,
      showClipboardFeedback,
    ]
  );

  // Create a custom Frame at (worldX, worldY) with explicit Padding & Rounded Radius
  const handleCreateCustomFrameAt = useCallback(
    (worldX: number, worldY: number, padding = 32, borderRadius = 16) => {
      if (!canEdit) return;
      const before = widgetsRef.current;
      const cleanPad = Math.max(0, Math.min(160, Math.round(padding)));
      const cleanRad = Math.max(0, Math.min(64, Math.round(borderRadius)));
      const wId = generateUuid();
      const width = 760;
      const height = 460;
      const x = Math.round(worldX - width / 2);
      const y = Math.round(worldY - height / 2);
      const existingFrameCount = before.filter((w) => w.type === "frame").length;

      const newFrame: CanvasWidget = {
        id: wId,
        board_id: board.id,
        parent_frame_id: null,
        type: "frame",
        x,
        y,
        width,
        height,
        rotation: 0,
        z_index: 1,
        content: `Frame ${existingFrameCount + 1}`,
        style: {
          fill: "#ffffff",
          stroke: "#cbd5e1",
          framePadding: cleanPad,
          borderRadius: cleanRad,
        },
        is_locked: false,
        created_by: persona.userId,
        author_name: persona.name,
      };

      const changed: CanvasWidget[] = [newFrame];
      const after = [...before, newFrame].map((w) => {
        if (w.id === wId || w.type === "frame" || w.parent_frame_id) return w;
        const cx = w.x + w.width / 2;
        const cy = w.y + w.height / 2;
        if (cx >= x && cx <= x + width && cy >= y && cy <= y + height) {
          const adopted = { ...w, parent_frame_id: wId };
          changed.push(adopted);
          return adopted;
        }
        return w;
      });

      setWidgets(after);
      setSelectedIds([wId]);
      setActiveTool("select");
      pushHistory("Add Frame", before, after);
      broadcastWidgetsUpsert(changed, true);
      void persistWidgetsUpsert(changed);
    },
    [
      board.id,
      broadcastWidgetsUpsert,
      canEdit,
      persistWidgetsUpsert,
      persona.name,
      persona.userId,
      pushHistory,
    ]
  );

  // Dynamically update an existing Frame's Padding, Rounded Radius, Auto-Hug & Clip Content
  // - When Auto-Hug is OFF (Fixed-Size Frame): outer Frame size NEVER shrinks; Padding acts as inner padding (like CSS border-box / Figma Fixed Frame) and aligns child layers inside the padding guide!
  // - When Auto-Hug is ON (Figma Hug Contents): outer Frame wraps tightly around its child layers + Padding.
  const handleUpdateFrameStyle = useCallback(
    (
      frameId: string,
      patch: {
        padding?: number;
        borderRadius?: number;
        autoHug?: boolean;
        clipContent?: boolean;
      }
    ) => {
      if (!canEdit) return;
      const before = widgetsRef.current;
      const frame = before.find((w) => w.id === frameId && w.type === "frame");
      if (!frame || frame.is_locked) return;

      const oldPad = frame.style.framePadding ?? 32;
      const nextPad =
        patch.padding !== undefined
          ? Math.max(0, Math.min(160, Math.round(patch.padding)))
          : oldPad;
      const nextRad =
        patch.borderRadius !== undefined
          ? Math.max(0, Math.min(64, Math.round(patch.borderRadius)))
          : (frame.style.borderRadius ?? 8);
      const nextAutoHug =
        patch.autoHug !== undefined
          ? patch.autoHug
          : Boolean(frame.style.autoHug);
      const nextClipContent =
        patch.clipContent !== undefined
          ? patch.clipContent
          : Boolean(frame.style.clipContent);

      let nextX = frame.x;
      let nextY = frame.y;
      let nextW = frame.width;
      let nextH = frame.height;
      const childShifts = new Map<string, CanvasWidget>();

      const children = before.filter(
        (w) =>
          w.id !== frameId &&
          w.type !== "frame" &&
          !w.style.hidden &&
          (w.parent_frame_id === frameId ||
            (!w.parent_frame_id &&
              w.x + w.width / 2 >= frame.x &&
              w.x + w.width / 2 <= frame.x + frame.width &&
              w.y + w.height / 2 >= frame.y &&
              w.y + w.height / 2 <= frame.y + frame.height))
      );

      let minX = Infinity;
      let minY = Infinity;
      let maxX = -Infinity;
      let maxY = -Infinity;
      if (children.length > 0) {
        const map = new Map(before.map((w) => [w.id, w]));
        for (const ch of children) {
          if (
            children.length > 1 &&
            ch.type === "connector" &&
            ch.style.fromId &&
            ch.style.toId
          ) {
            continue;
          }
          const b = getWidgetBounds(ch, map);
          minX = Math.min(minX, b.x);
          minY = Math.min(minY, b.y);
          maxX = Math.max(maxX, b.x + b.width);
          maxY = Math.max(maxY, b.y + b.height);
        }
      }

      if (nextAutoHug) {
        // Mode A: Auto-Hug ON -> wrap Frame tightly around children + nextPad
        if (minX < Infinity) {
          nextX = Math.round(minX - nextPad);
          nextY = Math.round(minY - nextPad);
          nextW = Math.max(96, Math.round(maxX - minX + nextPad * 2));
          nextH = Math.max(72, Math.round(maxY - minY + nextPad * 2));
        }
      } else if (patch.padding !== undefined && nextPad !== oldPad) {
        // Mode B: Fixed-Size Frame -> NEVER shrink outer Frame! Adjust inner padding inset & shift unlocked children aligned to the padding origin.
        nextW = Math.max(frame.width, nextPad * 2 + 64);
        nextH = Math.max(frame.height, nextPad * 2 + 48);

        if (minX < Infinity) {
          const dx =
            minX <= frame.x + Math.max(oldPad, nextPad) + 12
              ? Math.round(frame.x + nextPad - minX)
              : 0;
          const dy =
            minY <= frame.y + Math.max(oldPad, nextPad) + 12
              ? Math.round(frame.y + nextPad - minY)
              : 0;

          if (dx !== 0 || dy !== 0) {
            for (const ch of children) {
              if (ch.is_locked) continue;
              const nextChStyle =
                ch.type === "connector"
                  ? {
                      ...ch.style,
                      endX:
                        ch.style.endX !== undefined
                          ? ch.style.endX + dx
                          : ch.style.endX,
                      endY:
                        ch.style.endY !== undefined
                          ? ch.style.endY + dy
                          : ch.style.endY,
                    }
                  : ch.style;
              childShifts.set(ch.id, {
                ...ch,
                parent_frame_id: frameId,
                x: ch.x + dx,
                y: ch.y + dy,
                style: nextChStyle,
              });
            }
          }

          if (!nextClipContent) {
            nextW = Math.max(
              nextW,
              Math.round(maxX + dx - frame.x + nextPad)
            );
            nextH = Math.max(
              nextH,
              Math.round(maxY + dy - frame.y + nextPad)
            );
          }
        }
      }

      const updatedFrame: CanvasWidget = {
        ...frame,
        x: nextX,
        y: nextY,
        width: nextW,
        height: nextH,
        style: {
          ...frame.style,
          framePadding: nextPad,
          borderRadius: nextRad,
          autoHug: nextAutoHug,
          clipContent: nextClipContent,
        },
      };

      const after = before.map((w) => {
        if (w.id === frameId) return updatedFrame;
        return childShifts.get(w.id) ?? w;
      });
      const immediateBatch = [
        updatedFrame,
        ...Array.from(childShifts.values()),
      ];
      setWidgets(after);
      broadcastWidgetsUpsert(immediateBatch);

      const prevTimer = formatSaveTimersRef.current.get(frameId);
      if (prevTimer) window.clearTimeout(prevTimer);
      const timerId = window.setTimeout(() => {
        formatSaveTimersRef.current.delete(frameId);
        const latestList = widgetsRef.current;
        const toPersist = latestList.filter(
          (w) => w.id === frameId || w.parent_frame_id === frameId
        );
        if (toPersist.length > 0) {
          broadcastWidgetsUpsert(toPersist, true);
          void persistWidgetsUpsert(toPersist);
        }
      }, 220);
      formatSaveTimersRef.current.set(frameId, timerId);
    },
    [broadcastWidgetsUpsert, canEdit, persistWidgetsUpsert]
  );

  // ============================================================================
  // Figma Layers Panel Handlers (Deep Select, Rename, Hide, Lock, Z-Order, Drag-Reparent)
  // ============================================================================
  const handleSelectLayerIds = useCallback(
    (ids: string[], focusCamera = false) => {
      setEditingWidgetId(null);
      setSelectedIds(ids);
      if (focusCamera && ids[0]) {
        focusWidgetOnMount(ids[0]);
      }
    },
    [focusWidgetOnMount]
  );

  const handleRenameLayer = useCallback(
    (widgetId: string, newName: string) => {
      if (!canEdit) return;
      const before = widgetsRef.current;
      let changed: CanvasWidget | null = null;
      const after = before.map((w) => {
        if (w.id !== widgetId) return w;
        changed =
          w.type === "frame"
            ? {
                ...w,
                content: newName,
                style: { ...w.style, layerName: newName },
              }
            : {
                ...w,
                style: { ...w.style, layerName: newName },
              };
        return changed;
      });
      if (!changed) return;
      setWidgets(after);
      pushHistory("Rename Layer", before, after);
      broadcastWidgetsUpsert([changed], true);
      void persistWidgetsUpsert([changed]);
    },
    [broadcastWidgetsUpsert, canEdit, persistWidgetsUpsert, pushHistory]
  );

  const handleRenameGroup = useCallback(
    (groupId: string, newName: string) => {
      if (!canEdit) return;
      const before = widgetsRef.current;
      const changed: CanvasWidget[] = [];
      const after = before.map((w) => {
        if (w.style.groupId !== groupId) return w;
        const updated: CanvasWidget = {
          ...w,
          style: { ...w.style, groupName: newName },
        };
        changed.push(updated);
        return updated;
      });
      if (changed.length === 0) return;
      setWidgets(after);
      pushHistory("Rename Group", before, after);
      broadcastWidgetsUpsert(changed, true);
      void persistWidgetsUpsert(changed);
    },
    [broadcastWidgetsUpsert, canEdit, persistWidgetsUpsert, pushHistory]
  );

  const handleToggleHiddenLayers = useCallback(
    (widgetIds: string[], nextHidden: boolean) => {
      if (!canEdit || widgetIds.length === 0) return;
      const before = widgetsRef.current;
      const idSet = new Set(widgetIds);
      const changed: CanvasWidget[] = [];
      const rawAfter = before.map((w) => {
        if (!idSet.has(w.id)) return w;
        const updated: CanvasWidget = {
          ...w,
          style: { ...w.style, hidden: nextHidden },
        };
        changed.push(updated);
        return updated;
      });
      if (changed.length === 0) return;
      const { list: after, updatedFrames } = fitAutoHugFrames(rawAfter);
      setWidgets(after);
      if (nextHidden) {
        setSelectedIds((prev) => prev.filter((id) => !idSet.has(id)));
      }
      pushHistory(nextHidden ? "Hide Layer" : "Show Layer", before, after);
      const toSync = [...changed, ...updatedFrames];
      broadcastWidgetsUpsert(toSync, true);
      void persistWidgetsUpsert(toSync);
    },
    [
      broadcastWidgetsUpsert,
      canEdit,
      fitAutoHugFrames,
      persistWidgetsUpsert,
      pushHistory,
    ]
  );

  const handleToggleLockLayers = useCallback(
    (widgetIds: string[], nextLocked: boolean) => {
      if (!canEdit || widgetIds.length === 0) return;
      const before = widgetsRef.current;
      const idSet = new Set(widgetIds);
      const changed: CanvasWidget[] = [];
      const after = before.map((w) => {
        if (!idSet.has(w.id)) return w;
        if (w.is_locked && persona.isVisitor) return w;
        if (w.style.facilitatorLocked && !nextLocked && !isOwnerOrAdmin) {
          return w;
        }
        const updated: CanvasWidget = {
          ...w,
          is_locked: nextLocked,
          style: nextLocked
            ? w.style
            : { ...w.style, facilitatorLocked: false },
        };
        changed.push(updated);
        return updated;
      });
      if (changed.length === 0) {
        if (
          !nextLocked &&
          !isOwnerOrAdmin &&
          before.some((w) => idSet.has(w.id) && w.style.facilitatorLocked)
        ) {
          showClipboardFeedback("Protected by board facilitator (Owner only)");
        }
        return;
      }
      setWidgets(after);
      pushHistory(nextLocked ? "Lock Layer" : "Unlock Layer", before, after);
      broadcastWidgetsUpsert(changed, true);
      void persistWidgetsUpsert(changed);
    },
    [
      broadcastWidgetsUpsert,
      canEdit,
      persona.isVisitor,
      persistWidgetsUpsert,
      pushHistory,
    ]
  );

  const handleReorderLayerStep = useCallback(
    (widgetId: string, direction: "up" | "down") => {
      if (!canEdit) return;
      const before = widgetsRef.current;
      const target = before.find((w) => w.id === widgetId);
      if (!target || target.is_locked) return;

      const siblings = before
        .filter(
          (w) =>
            (target.type === "frame"
              ? w.type === "frame"
              : w.type !== "frame" &&
                (w.parent_frame_id ?? null) ===
                  (target.parent_frame_id ?? null))
        )
        .sort((a, b) => b.z_index - a.z_index);

      const idx = siblings.findIndex((s) => s.id === widgetId);
      if (idx < 0) return;
      const swapIdx = direction === "up" ? idx - 1 : idx + 1;
      if (swapIdx < 0 || swapIdx >= siblings.length) return;

      const neighbor = siblings[swapIdx];
      let nextTargetZ = neighbor.z_index;
      let nextNeighborZ = target.z_index;
      if (nextTargetZ === nextNeighborZ) {
        if (direction === "up") {
          nextTargetZ = neighbor.z_index + 1;
        } else {
          nextNeighborZ = target.z_index + 1;
        }
      }

      const updatedTarget: CanvasWidget = { ...target, z_index: nextTargetZ };
      const updatedNeighbor: CanvasWidget = {
        ...neighbor,
        z_index: nextNeighborZ,
      };
      const after = before.map((w) => {
        if (w.id === updatedTarget.id) return updatedTarget;
        if (w.id === updatedNeighbor.id) return updatedNeighbor;
        return w;
      });

      setWidgets(after);
      pushHistory("Reorder Layer", before, after);
      broadcastWidgetsUpsert([updatedTarget, updatedNeighbor], true);
      void persistWidgetsUpsert([updatedTarget, updatedNeighbor]);
    },
    [broadcastWidgetsUpsert, canEdit, persistWidgetsUpsert, pushHistory]
  );

  const handleReparentLayersToFrame = useCallback(
    (widgetIds: string[], targetFrameId: string | null) => {
      if (!canEdit || widgetIds.length === 0) return;
      const before = widgetsRef.current;
      const targetFrame = targetFrameId
        ? before.find((w) => w.id === targetFrameId && w.type === "frame") ??
          null
        : null;
      if (targetFrameId && !targetFrame) return;

      const idSet = new Set(widgetIds);
      const changed: CanvasWidget[] = [];
      let dropOffsetIdx = 0;

      const rawAfter = before.map((w) => {
        if (!idSet.has(w.id) || w.type === "frame" || w.is_locked) return w;
        if ((w.parent_frame_id ?? null) === targetFrameId) return w;

        let nextX = w.x;
        let nextY = w.y;
        let nextStyle = w.style;

        // If dragging a distant canvas layer into a Frame via Layers Panel, move it inside the Frame!
        if (
          targetFrame &&
          !rectsIntersect(
            { x: w.x, y: w.y, width: w.width, height: w.height },
            {
              x: targetFrame.x,
              y: targetFrame.y,
              width: targetFrame.width,
              height: targetFrame.height,
            }
          )
        ) {
          const pad = Math.max(16, targetFrame.style.framePadding ?? 32);
          const dx =
            Math.round(targetFrame.x + pad + dropOffsetIdx * 18) - w.x;
          const dy =
            Math.round(targetFrame.y + pad + dropOffsetIdx * 18) - w.y;
          dropOffsetIdx += 1;
          nextX = w.x + dx;
          nextY = w.y + dy;
          if (w.type === "connector") {
            nextStyle = {
              ...w.style,
              endX:
                w.style.endX !== undefined ? w.style.endX + dx : w.style.endX,
              endY:
                w.style.endY !== undefined ? w.style.endY + dy : w.style.endY,
            };
          }
        }

        const updated: CanvasWidget = {
          ...w,
          parent_frame_id: targetFrameId,
          x: nextX,
          y: nextY,
          style: nextStyle,
        };
        changed.push(updated);
        return updated;
      });

      if (changed.length === 0) return;
      const { list: after, updatedFrames } = fitAutoHugFrames(rawAfter);
      setWidgets(after);
      pushHistory(
        targetFrame ? `Move to ${targetFrame.content || "Frame"}` : "Remove from Frame",
        before,
        after
      );
      const toSync = [...changed, ...updatedFrames];
      broadcastWidgetsUpsert(toSync, true);
      void persistWidgetsUpsert(toSync);
      showClipboardFeedback(
        targetFrame
          ? `Dipindahkan ke dalam "${targetFrame.content || "Frame"}" ✓`
          : "Dikeluarkan dari Frame ke Canvas ✓"
      );
    },
    [
      broadcastWidgetsUpsert,
      canEdit,
      fitAutoHugFrames,
      persistWidgetsUpsert,
      pushHistory,
      showClipboardFeedback,
    ]
  );

  // Global keyboard shortcuts
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      const tag = (e.target as HTMLElement)?.tagName;
      const isTyping =
        tag === "INPUT" ||
        tag === "TEXTAREA" ||
        tag === "SELECT" ||
        Boolean(editingWidgetId);

      if (e.code === "Space" && !isTyping) {
        setSpacePressed(true);
      }

      if (presentingIndex !== null || focusedDiagram !== null) {
        if (
          focusedDiagram !== null &&
          (e.metaKey || e.ctrlKey) &&
          e.key.toLowerCase() === "j"
        ) {
          e.preventDefault();
          setShowSidekickPanel((o) => !o);
        }
        return;
      }

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        if (e.shiftKey && !persona.isVisitor) {
          setGlobalSearchTab("search");
          setShowGlobalSearchModal((prev) => !prev);
        } else {
          setShowCommandPalette((prev) => !prev);
        }
        return;
      }

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "h") {
        e.preventDefault();
        setShowFindReplace((prev) => !prev);
        return;
      }

      if (isTyping) return;

      if (e.key === "/" && !e.ctrlKey && !e.metaKey && !e.altKey) {
        e.preventDefault();
        setCursorChatOpen(true);
        return;
      }

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "z") {
        e.preventDefault();
        if (e.shiftKey) handleRedo();
        else handleUndo();
        return;
      }
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "y") {
        e.preventDefault();
        handleRedo();
        return;
      }
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "d") {
        e.preventDefault();
        handleDuplicateSelected();
        return;
      }
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "c") {
        // Snapshot selected board widgets without calling preventDefault so native `copy` event also fires
        snapshotSelectedWidgetsToClipboard();
        return;
      }
      if (e.altKey && !e.ctrlKey && !e.metaKey && e.key === "1") {
        e.preventDefault();
        setShowLayersPanel((prev) => {
          const next = !prev;
          if (next) setShowSpaceSidebar(false);
          return next;
        });
        return;
      }

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "a") {
        e.preventDefault();
        setSelectedIds(
          widgetsRef.current
            .filter((w) => !w.style.hidden)
            .map((w) => w.id)
        );
        return;
      }
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "j") {
        e.preventDefault();
        setShowSidekickPanel((o) => !o);
        return;
      }
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "g") {
        e.preventDefault();
        if (e.altKey) handleWrapSelectionInFrame(32, 16);
        else if (e.shiftKey) handleUngroupSelected();
        else handleGroupSelected();
        return;
      }

      if (e.key === "Delete" || e.key === "Backspace") {
        e.preventDefault();
        handleDeleteSelected();
        return;
      }

      if (e.key === "Escape") {
        setContextMenu(null);
        setFloatingPopover(null);
        setCustomHexDraft(null);
        setShowStampWheel(false);
        setShowFindReplace(false);
        setShowMobileBoardMenu(false);
        setCursorChatOpen(false);
        setActiveTool(canEdit ? "select" : "hand");
        setActiveCommentId(null);
        setDraftCommentPin(null);
        setDraftCommentText("");
        // Figma step-up: if currently drilled inside a Frame, pressing Esc selects the parent Frame first!
        if (selectedIds.length > 0) {
          const all = widgetsRef.current;
          const map = new Map(all.map((w) => [w.id, w]));
          const selectedItems = selectedIds
            .map((id) => map.get(id))
            .filter((w): w is CanvasWidget => Boolean(w));
          const sharedFrameId =
            selectedItems.length > 0 ? selectedItems[0].parent_frame_id : null;
          if (
            sharedFrameId &&
            map.has(sharedFrameId) &&
            selectedItems.every((w) => w.parent_frame_id === sharedFrameId)
          ) {
            setSelectedIds([sharedFrameId]);
            return;
          }
        }
        setSelectedIds([]);
        return;
      }

      if (e.key === "Tab" && canEdit && selectedIds.length === 1) {
        const target = widgetsRef.current.find((w) => w.id === selectedIds[0]);
        if (target && !target.is_locked && target.style.mindMapNode) {
          e.preventDefault();
          void handleAddMindMapNode(target, "child");
          return;
        }
      }

      if (e.key === "Enter" && canEdit && selectedIds.length === 1) {
        const target = widgetsRef.current.find((w) => w.id === selectedIds[0]);
        if (target && !target.is_locked && target.style.mindMapNode && !e.shiftKey) {
          e.preventDefault();
          void handleAddMindMapNode(target, "sibling");
          return;
        }
        if (target && !target.is_locked && target.type !== "pen") {
          e.preventDefault();
          startEditingWidget(target.id);
          return;
        }
      }

      // Single-key Miro tool shortcuts
      if (e.key === "\\") {
        e.preventDefault();
        setZenMode((v) => !v);
        return;
      }
      if (e.key === "?") {
        e.preventDefault();
        setShowShortcutsModal((v) => !v);
        return;
      }
      const k = e.key.toLowerCase();
      if (k === "v" && canEdit) setActiveTool("select");
      if (k === "h") setActiveTool("hand");
      if (k === "n" && canEdit) setActiveTool("sticky");
      if (k === "s" && canEdit) setActiveTool("shape");
      if (k === "t" && canEdit) setActiveTool("text");
      if (k === "c" && canEdit) setActiveTool("connector");
      if (k === "f" && canEdit) setActiveTool("frame");
      if (k === "p" && canEdit) setActiveTool("pen");
      if (k === "l") setActiveTool("laser");
      if (k === "m" && canComment) setActiveTool("comment");
    }

    function onKeyUp(e: KeyboardEvent) {
      if (e.code === "Space") {
        setSpacePressed(false);
      }
    }

    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
    };
  }, [
    canComment,
    canEdit,
    editingWidgetId,
    focusedDiagram,
    frames.length,
    handleAddMindMapNode,
    handleDeleteSelected,
    handleDuplicateSelected,
    handleGroupSelected,
    handleRedo,
    handleUndo,
    handleUngroupSelected,
    handleWrapSelectionInFrame,
    presentingIndex,
    selectedIds,
    snapshotSelectedWidgetsToClipboard,
    startEditingWidget,
  ]);

  // Global Clipboard Copy / Cut / Paste Listeners (Supports Ctrl+C / Ctrl+V images, screenshots, URLs & board widgets)
  useEffect(() => {
    function isEditableTarget(target: EventTarget | null): boolean {
      const el = target as HTMLElement | null;
      if (!el) return false;
      const tag = el.tagName;
      return (
        tag === "INPUT" ||
        tag === "TEXTAREA" ||
        tag === "SELECT" ||
        el.isContentEditable
      );
    }

    function onCopy(e: ClipboardEvent) {
      if (presentingIndex !== null) return;
      if (
        isEditableTarget(e.target) ||
        Boolean(editingWidgetId) ||
        Boolean(window.getSelection()?.toString())
      ) {
        return;
      }
      const targets = snapshotSelectedWidgetsToClipboard();
      if (targets.length === 0) return;
      e.preventDefault();
      e.clipboardData?.setData("text/plain", MEMO_CLIPBOARD_MARKER);
      showClipboardFeedback(
        `${targets.length} item disalin (Ctrl+V untuk paste)`
      );
    }

    function onCut(e: ClipboardEvent) {
      if (presentingIndex !== null || !canEdit) return;
      if (
        isEditableTarget(e.target) ||
        Boolean(editingWidgetId) ||
        Boolean(window.getSelection()?.toString())
      ) {
        return;
      }
      const targets = snapshotSelectedWidgetsToClipboard();
      if (targets.length === 0) return;
      e.preventDefault();
      e.clipboardData?.setData("text/plain", MEMO_CLIPBOARD_MARKER);
      handleDeleteSelected();
      showClipboardFeedback(
        `${targets.length} item dipotong (Ctrl+V untuk paste)`
      );
    }

    function onPaste(e: ClipboardEvent) {
      if (presentingIndex !== null || !canEdit) return;
      const isTyping =
        isEditableTarget(e.target) || Boolean(editingWidgetId);

      // 1. Check for external copied image(s) (Screenshot, Browser "Copy Image", OS File Ctrl+C, HTML <img>, Image URL)
      const extractedImages = extractAllImagesFromClipboard(e.clipboardData);
      const hasBinaryImage = extractedImages.some((it) => it.kind === "blob");

      // Allow normal text/URL paste when user is actively typing inside an input/textarea
      if (isTyping && !hasBinaryImage) {
        return;
      }

      if (extractedImages.length > 0) {
        e.preventDefault();
        if (editingWidgetId) {
          setEditingWidgetId(null);
        }
        extractedImages.forEach((item, idx) => {
          if (item.kind === "blob") {
            void insertImageBlobAt(item.blob, undefined, idx);
          } else {
            void insertImageUrlAt(item.url, undefined, idx);
          }
        });
        return;
      }

      if (isTyping) return;

      // 2. Auto-detect Rich Media URL paste (YouTube, Figma, Loom, Vimeo, Google Docs/Maps, PDF)
      const pastedPlain = e.clipboardData?.getData("text/plain")?.trim() ?? "";
      if (
        pastedPlain &&
        pastedPlain !== MEMO_CLIPBOARD_MARKER &&
        isRichMediaPasteUrl(pastedPlain)
      ) {
        const parsedEmbed = parseRichEmbedUrl(pastedPlain);
        if (parsedEmbed) {
          e.preventDefault();
          void handleInsertEmbed(parsedEmbed);
          return;
        }
      }

      // 3. Internal copied board widgets take priority when Memo clipboard marker is present
      if (pastedPlain === MEMO_CLIPBOARD_MARKER && pasteCopiedBoardWidgets()) {
        e.preventDefault();
        return;
      }

      // 4. Smart Paste Magic: Mermaid diagrams, SQL DDL -> DB Tables, Web URLs, CSV Tables, Markdown Docs, or Sticky Notes
      if (pastedPlain && pastedPlain !== MEMO_CLIPBOARD_MARKER) {
        const rect = viewportRectRef.current;
        const centerWorld = screenToWorld(
          rect.left + rect.width / 2,
          rect.top + rect.height / 2,
          rect.left,
          rect.top,
          cameraRef.current
        );
        const before = widgetsRef.current;
        const maxZ = before.reduce((acc, w) => Math.max(acc, w.z_index), 1);
        const smart = buildSmartPasteWidgets(pastedPlain, {
          boardId: board.id,
          pageId: resolvedActivePageId,
          originX: Math.round(centerWorld.x),
          originY: Math.round(centerWorld.y),
          startZIndex: maxZ + 1,
          userId: persona.userId,
          authorName: persona.name,
        });
        if (smart && smart.widgets.length > 0) {
          e.preventDefault();
          const nextAll = [...before, ...smart.widgets];
          setWidgets(nextAll);
          setSelectedIds(smart.widgets.map((w) => w.id));
          pushHistory(smart.feedbackLabel, before, nextAll);
          broadcastWidgetsUpsert(smart.widgets, true);
          void persistWidgetsUpsert(smart.widgets);
          showClipboardFeedback(smart.feedbackLabel);
          return;
        }
      }

      // 5. Fallback to internal copied board widgets (including copied board images!)
      if (pasteCopiedBoardWidgets()) {
        e.preventDefault();
      }
    }

    window.addEventListener("copy", onCopy);
    window.addEventListener("cut", onCut);
    window.addEventListener("paste", onPaste);
    return () => {
      window.removeEventListener("copy", onCopy);
      window.removeEventListener("cut", onCut);
      window.removeEventListener("paste", onPaste);
    };
  }, [
    canEdit,
    editingWidgetId,
    handleDeleteSelected,
    handleInsertEmbed,
    insertImageBlobAt,
    insertImageUrlAt,
    pasteCopiedBoardWidgets,
    presentingIndex,
    showClipboardFeedback,
    snapshotSelectedWidgetsToClipboard,
  ]);

  // ============================================================================
  // Figma-Prototype-Style Presentation Flow Arrow Handlers (Frame A -> Frame B)
  // ============================================================================
  const handleSetFrameFlowTarget = useCallback(
    (
      fromFrameId: string,
      toFrameId: string | null,
      fromSide?: AnchorSide
    ) => {
      if (!canEdit) return;
      const before = widgetsRef.current;
      const sourceFrame = before.find(
        (w) => w.id === fromFrameId && w.type === "frame"
      );
      if (!sourceFrame || sourceFrame.is_locked) return;
      if (toFrameId === fromFrameId) return;

      const targetFrame = toFrameId
        ? before.find((w) => w.id === toFrameId && w.type === "frame") ?? null
        : null;
      const resolvedToId = targetFrame ? targetFrame.id : null;

      if (
        (sourceFrame.style.nextFrameId ?? null) === resolvedToId &&
        (!resolvedToId || !fromSide || sourceFrame.style.flowFromSide === fromSide)
      ) {
        return;
      }

      let updatedSource: CanvasWidget | null = null;
      const after = before.map((w) => {
        if (w.id !== fromFrameId) return w;
        const nextStyle = {
          ...w.style,
          nextFrameId: resolvedToId,
        };
        if (resolvedToId && fromSide) {
          nextStyle.flowFromSide = fromSide;
        } else if (!resolvedToId) {
          delete nextStyle.flowFromSide;
        }
        updatedSource = {
          ...w,
          style: nextStyle,
        };
        return updatedSource;
      });

      if (!updatedSource) return;
      setWidgets(after);
      setShowFlowArrows(true);
      pushHistory(
        resolvedToId
          ? "Hubungkan Arrow Presentasi"
          : "Disconnect Presentation Arrow",
        before,
        after
      );
      broadcastWidgetsUpsert([updatedSource], true);
      void persistWidgetsUpsert([updatedSource]);
      if (targetFrame) {
        showClipboardFeedback(
          `Arah presentasi: ${getWidgetDisplayLayerName(sourceFrame)} → ${getWidgetDisplayLayerName(targetFrame)} ✓`
        );
      } else {
        showClipboardFeedback("Arrow arah presentasi dilepas");
      }
    },
    [
      broadcastWidgetsUpsert,
      canEdit,
      persistWidgetsUpsert,
      pushHistory,
      showClipboardFeedback,
    ]
  );

  const handleToggleFrameFlowStart = useCallback(
    (frameId: string) => {
      if (!canEdit) return;
      const before = widgetsRef.current;
      const target = before.find((w) => w.id === frameId && w.type === "frame");
      if (!target || target.is_locked) return;

      const makeStart = !Boolean(target.style.isFlowStart);
      const changed: CanvasWidget[] = [];
      const after = before.map((w) => {
        if (w.type !== "frame") return w;
        if (w.id === frameId) {
          const updated: CanvasWidget = {
            ...w,
            style: { ...w.style, isFlowStart: makeStart },
          };
          changed.push(updated);
          return updated;
        }
        if (makeStart && w.style.isFlowStart) {
          const cleared: CanvasWidget = {
            ...w,
            style: { ...w.style, isFlowStart: false },
          };
          changed.push(cleared);
          return cleared;
        }
        return w;
      });

      if (changed.length === 0) return;
      setWidgets(after);
      setShowFlowArrows(true);
      pushHistory("Set Flow Start", before, after);
      broadcastWidgetsUpsert(changed, true);
      void persistWidgetsUpsert(changed);
      showClipboardFeedback(
        makeStart
          ? `Flow Start dimulai dari "${getWidgetDisplayLayerName(target)}" ✓`
          : "Pin Flow Start dinonaktifkan"
      );
    },
    [
      broadcastWidgetsUpsert,
      canEdit,
      persistWidgetsUpsert,
      pushHistory,
      showClipboardFeedback,
    ]
  );

  const handleAutoConnectFramesFlow = useCallback(() => {
    if (!canEdit) return;
    const before = widgetsRef.current;
    const editableFrames = before.filter(
      (w) => w.type === "frame" && !w.style.hidden && !w.is_locked
    );
    if (editableFrames.length < 2) {
      showClipboardFeedback("Minimal butuh 2 Frame/Slide untuk dihubungkan.");
      return;
    }

    // Sort in natural reading order (row bands top-to-bottom, left-to-right within each row)
    const sorted = [...editableFrames].sort((a, b) => {
      const overlapY =
        Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y);
      const minH = Math.max(1, Math.min(a.height, b.height));
      if (overlapY / minH > 0.35) {
        return a.x - b.x || a.y - b.y;
      }
      return a.y - b.y || a.x - b.x;
    });

    const nextById = new Map<
      string,
      { nextId: string | null; isStart: boolean; side?: AnchorSide }
    >();
    sorted.forEach((f, idx) => {
      const nxt = sorted[idx + 1] ?? null;
      let side: AnchorSide | undefined;
      if (nxt) {
        const dx = nxt.x + nxt.width / 2 - (f.x + f.width / 2);
        const dy = nxt.y + nxt.height / 2 - (f.y + f.height / 2);
        if (Math.abs(dx) >= Math.abs(dy)) {
          side = dx >= 0 ? "right" : "left";
        } else {
          side = dy >= 0 ? "bottom" : "top";
        }
      }
      nextById.set(f.id, {
        nextId: nxt ? nxt.id : null,
        isStart: idx === 0,
        side,
      });
    });

    const changed: CanvasWidget[] = [];
    const after = before.map((w) => {
      const plan = nextById.get(w.id);
      if (!plan) return w;
      const nextStyle = {
        ...w.style,
        nextFrameId: plan.nextId,
        isFlowStart: plan.isStart,
      };
      if (plan.side) {
        nextStyle.flowFromSide = plan.side;
      } else {
        delete nextStyle.flowFromSide;
      }
      const updated: CanvasWidget = {
        ...w,
        style: nextStyle,
      };
      changed.push(updated);
      return updated;
    });

    setWidgets(after);
    setShowFlowArrows(true);
    pushHistory("Auto-Connect Slide Flow", before, after);
    broadcastWidgetsUpsert(changed, true);
    void persistWidgetsUpsert(changed);
    showClipboardFeedback(
      `${sorted.length} Slide dihubungkan otomatis (1 → ${sorted.length}) ✓`
    );
  }, [
    broadcastWidgetsUpsert,
    canEdit,
    persistWidgetsUpsert,
    pushHistory,
    showClipboardFeedback,
  ]);

  const handleClearAllFrameFlows = useCallback(() => {
    if (!canEdit) return;
    const before = widgetsRef.current;
    const changed: CanvasWidget[] = [];
    const after = before.map((w) => {
      if (w.is_locked) return w;
      if (
        w.type === "frame" &&
        (w.style.nextFrameId || w.style.isFlowStart)
      ) {
        const nextStyle = { ...w.style, nextFrameId: null, isFlowStart: false };
        delete nextStyle.flowFromSide;
        const updated: CanvasWidget = {
          ...w,
          style: nextStyle,
        };
        changed.push(updated);
        return updated;
      }
      if (w.type !== "frame" && w.style.prototypeTargetFrameId) {
        const nextStyle = { ...w.style, prototypeTargetFrameId: null };
        delete nextStyle.prototypeFromSide;
        const updated: CanvasWidget = {
          ...w,
          style: nextStyle,
        };
        changed.push(updated);
        return updated;
      }
      return w;
    });
    if (changed.length === 0) return;
    setWidgets(after);
    pushHistory("Reset Arrow Presentasi", before, after);
    broadcastWidgetsUpsert(changed, true);
    void persistWidgetsUpsert(changed);
    showClipboardFeedback("Semua arrow arah presentasi direset");
  }, [
    broadcastWidgetsUpsert,
    canEdit,
    persistWidgetsUpsert,
    pushHistory,
    showClipboardFeedback,
  ]);

  const handleStartFrameFlowDrag = useCallback(
    (
      e: React.PointerEvent<HTMLButtonElement>,
      sourceWidget: CanvasWidget,
      side: AnchorSide,
      isHotspot = false
    ) => {
      if (!canEdit || sourceWidget.is_locked || embedViewOnly) return;
      e.stopPropagation();
      e.preventDefault();
      setContextMenu(null);
      setFloatingPopover(null);
      setEditingWidgetId(null);
      setSelectedIds([sourceWidget.id]);
      setShowFlowArrows(true);

      const anchor = getRectAnchorOnSide(sourceWidget, side);
      interactionRef.current = {
        kind: "draw_frame_flow",
        fromFrameId: sourceWidget.id,
        fromSide: side,
        isHotspot,
        startX: anchor.x,
        startY: anchor.y,
        currentX: anchor.x,
        currentY: anchor.y,
        hoveredTargetFrameId: null,
      };
      setActiveFrameFlowDrag({
        fromFrameId: sourceWidget.id,
        fromSide: side,
        isHotspot,
        currentX: anchor.x,
        currentY: anchor.y,
        hoveredTargetFrameId: null,
      });

      try {
        viewportRef.current?.setPointerCapture(e.pointerId);
      } catch {
        // Ignore if pointer capture unavailable
      }
    },
    [canEdit, embedViewOnly]
  );

  const handleSetWidgetHotspotTarget = useCallback(
    (
      widgetId: string,
      toFrameId: string | null,
      fromSide?: AnchorSide
    ) => {
      if (!canEdit) return;
      const before = widgetsRef.current;
      const source = before.find(
        (w) => w.id === widgetId && w.type !== "frame"
      );
      if (!source || source.is_locked) return;

      const targetFrame = toFrameId
        ? before.find((w) => w.id === toFrameId && w.type === "frame") ?? null
        : null;
      const resolvedToId = targetFrame ? targetFrame.id : null;

      let updatedSource: CanvasWidget | null = null;
      const after = before.map((w) => {
        if (w.id !== widgetId) return w;
        const nextStyle = {
          ...w.style,
          prototypeTargetFrameId: resolvedToId,
        };
        if (resolvedToId && fromSide) {
          nextStyle.prototypeFromSide = fromSide;
        } else if (!resolvedToId) {
          delete nextStyle.prototypeFromSide;
        }
        updatedSource = { ...w, style: nextStyle };
        return updatedSource;
      });

      if (!updatedSource) return;
      setWidgets(after);
      setShowFlowArrows(true);
      pushHistory(
        resolvedToId ? "Link Prototype Hotspot" : "Unlink Prototype Hotspot",
        before,
        after
      );
      broadcastWidgetsUpsert([updatedSource], true);
      void persistWidgetsUpsert([updatedSource]);
      if (targetFrame) {
        showClipboardFeedback(
          `Hotspot interaktif → "${getWidgetDisplayLayerName(targetFrame)}" ✓`
        );
      } else {
        showClipboardFeedback("Hotspot interaktif dilepas");
      }
    },
    [
      broadcastWidgetsUpsert,
      canEdit,
      persistWidgetsUpsert,
      pushHistory,
      showClipboardFeedback,
    ]
  );

  const handleCycleFlowTransition = useCallback(
    (widgetId: string, isHotspot = false) => {
      if (!canEdit) return;
      const before = widgetsRef.current;
      const target = before.find((w) => w.id === widgetId);
      if (!target || target.is_locked) return;

      const order: FlowTransitionType[] = [
        "slide",
        "dissolve",
        "zoom",
        "instant",
      ];
      const current = isHotspot
        ? (target.style.prototypeTransition ?? "dissolve")
        : (target.style.flowTransition ?? "slide");
      const next = order[(order.indexOf(current) + 1) % order.length];

      const updated: CanvasWidget = {
        ...target,
        style: isHotspot
          ? { ...target.style, prototypeTransition: next }
          : { ...target.style, flowTransition: next },
      };
      const after = before.map((w) => (w.id === widgetId ? updated : w));
      setWidgets(after);
      pushHistory("Ubah Transisi Slide", before, after);
      broadcastWidgetsUpsert([updated], true);
      void persistWidgetsUpsert([updated]);
      const labels: Record<FlowTransitionType, string> = {
        slide: "Slide",
        dissolve: "Dissolve (Fade)",
        zoom: "Smart Zoom",
        instant: "Instant",
      };
      showClipboardFeedback(`Transisi diubah ke: ${labels[next]} ✓`);
    },
    [
      broadcastWidgetsUpsert,
      canEdit,
      persistWidgetsUpsert,
      pushHistory,
      showClipboardFeedback,
    ]
  );

  const handleCopyPresentationLink = useCallback(
    async (explicitFrameId?: string) => {
      if (typeof window === "undefined") return;
      let targetFrameId = explicitFrameId ?? null;
      if (!targetFrameId && selectedIds.length > 0) {
        const sel = widgetMap.get(selectedIds[0]);
        if (sel?.type === "frame") {
          targetFrameId = sel.id;
        } else if (sel?.parent_frame_id) {
          targetFrameId = sel.parent_frame_id;
        }
      }
      const chain = targetFrameId
        ? frameFlowGraph.flowChainByFrameId.get(targetFrameId)
        : frameFlowGraph.flows[0];
      const qs = chain
        ? `?flow=${chain.flowIndex}`
        : targetFrameId
          ? `?frame=${targetFrameId}`
          : "";
      const url = `${window.location.origin}/present/${board.id}${qs}`;
      await copyTextSafe(url);
      showClipboardFeedback(
        "Link khusus Mode Presentasi / Prototype Player disalin ✓"
      );
    },
    [board.id, frameFlowGraph, selectedIds, showClipboardFeedback, widgetMap]
  );

  const handleSendSlideReaction = useCallback(
    (emoji: string) => {
      reactionCounterRef.current += 1;
      const id = generateUuid();
      const offsetPct = 14 + ((reactionCounterRef.current * 27) % 70);
      setLiveSlideReactions((prev) => [
        ...prev.slice(-16),
        { id, emoji, senderName: persona.name, offsetPct },
      ]);
      window.setTimeout(() => {
        setLiveSlideReactions((prev) => prev.filter((r) => r.id !== id));
      }, 2400);
      sendRealtimeBroadcast("team_slide_reaction", {
        clientId: persona.clientId,
        id,
        emoji,
        senderName: persona.name,
        offsetPct,
      });
    },
    [persona.clientId, persona.name, sendRealtimeBroadcast]
  );

  const handleImportCsvFileAt = useCallback(
    async (file: File, targetPoint?: { x: number; y: number }) => {
      if (!canEdit) return;
      try {
        const rawText = await file.text();
        const matrix = parseCsvOrTsvRows(rawText);
        if (matrix.length === 0) {
          showClipboardFeedback("File CSV kosong atau format tidak terbaca.");
          return;
        }
        const tableData = buildTableDataFromCsvRows(matrix);
        const before = widgetsRef.current;
        const maxZ = before.reduce((m, w) => Math.max(m, w.z_index), 0);
        const el = viewportRef.current;
        const fallbackCenter = el
          ? screenToWorld(
              el.clientWidth / 2,
              el.clientHeight / 2,
              0,
              0,
              cameraRef.current
            )
          : { x: 240, y: 180 };
        const center = targetPoint ?? fallbackCenter;
        const width = Math.min(960, Math.max(520, tableData.columns.length * 165));
        const height = Math.min(640, Math.max(240, 110 + tableData.rows.length * 40));
        const x = Math.round(center.x - width / 2);
        const y = Math.round(center.y - height / 2);
        const currentFrames = before.filter(
          (w) => w.type === "frame" && !w.style.hidden
        );
        const parentFrameId = findContainingFrameId(
          { x, y, width, height },
          currentFrames
        );
        const cleanTitle =
          file.name.replace(/\.(csv|tsv|txt)$/i, "").trim() || "Imported CSV";

        const created: CanvasWidget = {
          id: generateUuid(),
          board_id: board.id,
          parent_frame_id: parentFrameId,
          type: "table",
          x,
          y,
          width,
          height,
          rotation: 0,
          z_index: maxZ + 1,
          content: cleanTitle,
          style: {
            fill: "#ffffff",
            stroke: "#16a34a",
            tableData,
          },
          is_locked: false,
          created_by: persona.userId,
          author_name: persona.name,
        };

        const after = [...before, created];
        setWidgets(after);
        setSelectedIds([created.id]);
        pushHistory("Import CSV Table", before, after);
        broadcastWidgetsUpsert([created], true);
        void persistWidgetsUpsert([created]);
        showClipboardFeedback(
          `CSV "${file.name}" diimpor menjadi Table (${tableData.rows.length} baris) ✓`
        );
      } catch {
        showClipboardFeedback("Failed to read CSV file.");
      }
    },
    [
      board.id,
      broadcastWidgetsUpsert,
      canEdit,
      persistWidgetsUpsert,
      persona.name,
      persona.userId,
      pushHistory,
      showClipboardFeedback,
    ]
  );

  const handleExportWidgetCsv = useCallback(
    (widget: CanvasWidget) => {
      const csv = serializeWidgetToCsv(widget);
      if (!csv) {
        showClipboardFeedback("Objek ini tidak memiliki data Table / Kanban.");
        return;
      }
      downloadCsvContent(widget.content || widget.type, csv);
      showClipboardFeedback("Exported to .CSV ✓");
    },
    [showClipboardFeedback]
  );

  const handleConvertTableKanban = useCallback(
    (widget: CanvasWidget) => {
      if (!canEdit || widget.is_locked) return;
      const before = widgetsRef.current;
      let converted: CanvasWidget | null = null;

      if (widget.type === "table" && widget.style.tableData) {
        const kanbanData = convertTableDataToKanbanData(widget.style.tableData);
        const nextStyle = { ...widget.style, kanbanData, stroke: "#0284c7" };
        delete nextStyle.tableData;
        converted = {
          ...widget,
          type: "kanban",
          width: Math.max(720, kanbanData.columns.length * 240),
          height: Math.max(380, widget.height),
          style: nextStyle,
        };
      } else if (widget.type === "kanban" && widget.style.kanbanData) {
        const tableData = convertKanbanDataToTableData(widget.style.kanbanData);
        const nextStyle = { ...widget.style, tableData, stroke: "#16a34a" };
        delete nextStyle.kanbanData;
        converted = {
          ...widget,
          type: "table",
          width: 680,
          height: Math.min(620, Math.max(260, 115 + tableData.rows.length * 40)),
          style: nextStyle,
        };
      }

      if (!converted) return;
      const finalWidget = converted;
      const after = before.map((w) => (w.id === widget.id ? finalWidget : w));
      setWidgets(after);
      pushHistory(
        finalWidget.type === "kanban" ? "Table → Kanban" : "Kanban → Table",
        before,
        after
      );
      broadcastWidgetsUpsert([finalWidget], true);
      void persistWidgetsUpsert([finalWidget]);
      showClipboardFeedback(
        finalWidget.type === "kanban"
          ? "Table dikonversi menjadi Kanban Board ✓"
          : "Kanban Board dikonversi menjadi Table ✓"
      );
    },
    [
      broadcastWidgetsUpsert,
      canEdit,
      persistWidgetsUpsert,
      pushHistory,
      showClipboardFeedback,
    ]
  );

  // Launch Miro-style Dedicated Slide Presentation Page (strictly scoped to the connected Prototype Flow chain!)
  const handleStartPresentation = useCallback(
    (explicitFrameId?: string) => {
      if (frames.length === 0) return;
      setEditingWidgetId(null);
      setShowFormatsMenu(false);

      let targetFrameId: string | null = explicitFrameId ?? null;

      if (!targetFrameId) {
        // 1. If a Slide / Frame is directly selected on canvas, present THAT Slide's connected flow chain
        for (const selId of selectedIds) {
          const w = widgetMap.get(selId);
          if (w && w.type === "frame" && !w.style.hidden) {
            targetFrameId = w.id;
            break;
          }
        }
      }

      if (!targetFrameId) {
        // 2. If a widget inside a Slide / Frame is selected, present its containing Slide's connected flow chain
        for (const selId of selectedIds) {
          const w = widgetMap.get(selId);
          if (!w) continue;
          const parentId =
            w.parent_frame_id ??
            findContainingFrameId(
              { x: w.x, y: w.y, width: w.width, height: w.height },
              frames
            );
          if (parentId && frames.some((f) => f.id === parentId)) {
            targetFrameId = parentId;
            break;
          }
        }
      }

      const { deckFrames, initialIndex } = getPresentationDeckForFrame(
        frameFlowGraph,
        targetFrameId
      );
      if (deckFrames.length === 0) return;

      setPresentingFrameIds(deckFrames.map((f) => f.id));
      setPresentingIndex(initialIndex);
    },
    [frameFlowGraph, frames, selectedIds, widgetMap]
  );

  // ============================================================================
  // Non-Passive Native Wheel Zoom / Pan (Eliminates passive preventDefault warning & jank)
  // ============================================================================
  useEffect(() => {
    const el = viewportRef.current;
    if (!el) return;

    function onNativeWheel(e: WheelEvent) {
      e.preventDefault();
      setContextMenu(null);
      setFollowingClientId(null);

      const baseCam = pendingCameraRef.current ?? cameraRef.current;
      const rect = viewportRectRef.current;

      let nextCam: Camera;
      const shouldZoomOnWheel =
        e.ctrlKey ||
        e.metaKey ||
        (userPrefsRef.current.scrollWheelMode === "mouse" &&
          Math.abs(e.deltaX) < Math.abs(e.deltaY));
      if (shouldZoomOnWheel) {
        const zoomFactor = Math.exp(-e.deltaY * 0.0045);
        const nextZoom = Math.min(
          3.5,
          Math.max(0.15, baseCam.zoom * zoomFactor)
        );
        const mouseX = e.clientX - rect.left;
        const mouseY = e.clientY - rect.top;
        const worldX = (mouseX - baseCam.x) / baseCam.zoom;
        const worldY = (mouseY - baseCam.y) / baseCam.zoom;
        nextCam = {
          zoom: nextZoom,
          x: mouseX - worldX * nextZoom,
          y: mouseY - worldY * nextZoom,
        };
      } else {
        nextCam = {
          ...baseCam,
          x: baseCam.x - e.deltaX,
          y: baseCam.y - e.deltaY,
        };
      }

      pendingCameraRef.current = nextCam;
      cameraRef.current = nextCam;

      if (wheelRafRef.current === null) {
        wheelRafRef.current = window.requestAnimationFrame(() => {
          wheelRafRef.current = null;
          if (pendingCameraRef.current) {
            applyCameraImperatively(pendingCameraRef.current);
            pendingCameraRef.current = null;
          }
        });
      }

      // Commit React state only after wheel scrolling settles to prevent mid-scroll VDOM blinking
      if (wheelIdleTimerRef.current !== null) {
        window.clearTimeout(wheelIdleTimerRef.current);
      }
      wheelIdleTimerRef.current = window.setTimeout(() => {
        wheelIdleTimerRef.current = null;
        setCamera(cameraRef.current);
      }, 95);
    }

    el.addEventListener("wheel", onNativeWheel, { passive: false });
    return () => {
      el.removeEventListener("wheel", onNativeWheel);
      if (wheelRafRef.current !== null) {
        window.cancelAnimationFrame(wheelRafRef.current);
        wheelRafRef.current = null;
      }
      if (wheelIdleTimerRef.current !== null) {
        window.clearTimeout(wheelIdleTimerRef.current);
        wheelIdleTimerRef.current = null;
      }
    };
  }, [applyCameraImperatively]);

  function isWidgetEffectivelyHidden(
    w: CanvasWidget,
    map: Map<string, CanvasWidget>
  ): boolean {
    if (w.style.hidden) return true;
    if (collapsedMindMapInfo.hiddenWidgetIds.has(w.id)) return true;
    if (w.parent_frame_id) {
      const parent = map.get(w.parent_frame_id);
      if (parent?.style.hidden) return true;
    }
    return false;
  }

  function findHitWidgetAtPoint(wx: number, wy: number): CanvasWidget | null {
    const map = new Map(widgetsRef.current.map((w) => [w.id, w]));
    const nonFrames = [...widgetsRef.current]
      .filter(
        (w) =>
          w.type !== "frame" &&
          w.type !== "connector" &&
          w.type !== "pen" &&
          !isWidgetEffectivelyHidden(w, map)
      )
      .sort((a, b) => b.z_index - a.z_index);
    for (const w of nonFrames) {
      if (wx >= w.x && wx <= w.x + w.width && wy >= w.y && wy <= w.y + w.height) {
        return w;
      }
    }
    const frameHits = [...widgetsRef.current]
      .filter((w) => w.type === "frame" && !w.style.hidden)
      .sort((a, b) => b.z_index - a.z_index);
    for (const f of frameHits) {
      if (wx >= f.x && wx <= f.x + f.width && wy >= f.y && wy <= f.y + f.height) {
        return f;
      }
    }
    return null;
  }

  function cancelTouchLongPress() {
    if (touchLongPressRef.current) {
      window.clearTimeout(touchLongPressRef.current.timerId);
      touchLongPressRef.current = null;
    }
  }

  function handleViewportTouchCaptureDown(
    e: React.PointerEvent<HTMLDivElement>
  ) {
    if (e.pointerType !== "touch") return;
    const el = viewportRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    viewportRectRef.current = {
      left: rect.left,
      top: rect.top,
      width: rect.width,
      height: rect.height,
    };
    activeTouchPointersRef.current.set(e.pointerId, {
      x: e.clientX,
      y: e.clientY,
    });
    if (activeTouchPointersRef.current.size === 1 && !editingWidgetId) {
      cancelTouchLongPress();
      const startX = e.clientX;
      const startY = e.clientY;
      const timerId = window.setTimeout(() => {
        touchLongPressRef.current = null;
        if (
          activeTouchPointersRef.current.size !== 1 ||
          pinchGestureRef.current
        ) {
          return;
        }
        const activeRect = viewportRectRef.current;
        const world = screenToWorld(
          startX,
          startY,
          activeRect.left,
          activeRect.top,
          cameraRef.current
        );
        const wx = Math.round(world.x);
        const wy = Math.round(world.y);
        lastPointerWorldRef.current = { x: wx, y: wy };
        const hit = findHitWidgetAtPoint(world.x, world.y);
        interactionRef.current = null;
        if (typeof navigator !== "undefined" && "vibrate" in navigator) {
          try {
            navigator.vibrate(14);
          } catch {
            // Ignore vibration permission errors
          }
        }
        if (hit) {
          if (!selectedIds.includes(hit.id)) {
            setSelectedIds([hit.id]);
          }
          setContextMenu({
            screenX: startX,
            screenY: startY,
            worldX: wx,
            worldY: wy,
            targetWidgetId: hit.id,
          });
        } else {
          setContextMenu({
            screenX: startX,
            screenY: startY,
            worldX: wx,
            worldY: wy,
            targetWidgetId: null,
          });
        }
      }, 520);
      touchLongPressRef.current = { timerId, startX, startY };
    }
    if (activeTouchPointersRef.current.size === 2) {
      cancelTouchLongPress();
      e.stopPropagation();
      interactionRef.current = null;
      setLassoRect(null);
      for (const pid of activeTouchPointersRef.current.keys()) {
        try {
          el.setPointerCapture(pid);
        } catch {
          // Ignore capture errors
        }
      }
      const pts = Array.from(activeTouchPointersRef.current.values());
      const dist = Math.max(
        20,
        Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y)
      );
      pinchGestureRef.current = {
        startDist: dist,
        startMidX: (pts[0].x + pts[1].x) / 2 - rect.left,
        startMidY: (pts[0].y + pts[1].y) / 2 - rect.top,
        startCam: cameraRef.current,
      };
    }
  }

  function handleViewportTouchCaptureUp(
    e: React.PointerEvent<HTMLDivElement>
  ) {
    if (e.pointerType !== "touch") return;
    cancelTouchLongPress();
    if (!pinchGestureRef.current) {
      activeTouchPointersRef.current.delete(e.pointerId);
    }
  }

  function handleSurfacePointerDown(e: React.PointerEvent<HTMLDivElement>) {
    setContextMenu(null);
    setFloatingPopover(null);
    setCustomHexDraft(null);
    if (e.button === 2) return;
    const el = viewportRef.current;
    if (!el) return;

    // Clicking empty surface closes open menus/editors
    setShowExportMenu(false);
    setShowGridMenu(false);
    setShowTimerMenu(false);
    setShowMobileBoardMenu(false);
    setActiveCommentId(null);
    if (draftCommentPin) {
      setDraftCommentPin(null);
      setDraftCommentText("");
    }
    if (editingWidgetId) {
      setEditingWidgetId(null);
    }

    const rect = el.getBoundingClientRect();
    viewportRectRef.current = {
      left: rect.left,
      top: rect.top,
      width: rect.width,
      height: rect.height,
    };
    const activeCam = cameraRef.current;
    if (e.pointerType === "touch" && pinchGestureRef.current) {
      return;
    }

    const world = screenToWorld(
      e.clientX,
      e.clientY,
      rect.left,
      rect.top,
      activeCam
    );
    lastPointerWorldRef.current = {
      x: Math.round(world.x),
      y: Math.round(world.y),
    };

    // Middle mouse, Spacebar, Hand tool, 1-finger touch in Select mode, or Viewer mode -> Pan camera
    if (
      e.button === 1 ||
      spacePressed ||
      activeTool === "hand" ||
      (e.pointerType === "touch" && activeTool === "select") ||
      (!canEdit && activeTool !== "comment")
    ) {
      setFollowingClientId(null);
      interactionRef.current = {
        kind: "pan",
        startScreenX: e.clientX,
        startScreenY: e.clientY,
        startCamX: activeCam.x,
        startCamY: activeCam.y,
      };
      (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
      return;
    }

    // Comment Pin Tool
    if (activeTool === "comment" && canComment) {
      void handleCreateCommentPin(world.x, world.y);
      setActiveTool(canEdit ? "select" : "hand");
      return;
    }

    // Multiplayer Ephemeral Laser Pointer Tool (works for editors & viewers, zero DB writes!)
    if (activeTool === "laser") {
      e.preventDefault();
      const strokeId = `${persona.clientId}-${Date.now()}`;
      const px = Math.round(world.x * 10) / 10;
      const py = Math.round(world.y * 10) / 10;
      const nowTs = Date.now();
      setLaserStrokes((prev) => [
        ...prev.filter((s) => s.points.some((p) => nowTs - p.t < LASER_TTL_MS)),
        {
          id: strokeId,
          clientId: persona.clientId,
          authorName: persona.name,
          color: "#ff3b30",
          points: [{ x: px, y: py, t: nowTs }],
        },
      ]);
      sendRealtimeBroadcast("laser_trail", {
        clientId: persona.clientId,
        authorName: persona.name,
        strokeId,
        color: "#ff3b30",
        points: [[px, py]],
      });
      interactionRef.current = {
        kind: "draw_laser",
        strokeId,
        pendingBatch: [],
        lastBroadcastAt: nowTs,
      };
      (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
      return;
    }

    if (!canEdit) return;

    const before = widgetsRef.current;
    const maxZ = before.reduce((m, w) => Math.max(m, w.z_index), 0) + 1;

    // Stamp / Reaction Sticker Tool
    if (activeTool === "stamp") {
      e.preventDefault();
      const preset =
        STAMP_PRESETS.find((p) => p.emoji === activeStampEmoji) ??
        STAMP_PRESETS[0];
      const size = 56;
      const x = Math.round(world.x - size / 2);
      const y = Math.round(world.y - size / 2);
      const parentFrameId = findContainingFrameId(
        { x, y, width: size, height: size },
        frames
      );
      const newSticker: CanvasWidget = {
        id: generateUuid(),
        board_id: board.id,
        parent_frame_id: parentFrameId,
        type: "sticker",
        x,
        y,
        width: size,
        height: size,
        rotation: 0,
        z_index: maxZ + 10,
        content: preset.emoji,
        style: {
          stickerData: {
            emoji: preset.emoji,
            label: preset.label,
            badgeColor: preset.bg,
          },
        },
        is_locked: false,
        created_by: persona.userId,
        author_name: persona.name,
      };
      const after = [...before, newSticker];
      setWidgets(after);
      pushHistory(`Stamp ${preset.emoji}`, before, after);
      broadcastWidgetsUpsert([newSticker], true);
      void persistWidgetsUpsert([newSticker]);
      return;
    }

    // Sticky Note Tool
    if (activeTool === "sticky") {
      e.preventDefault();
      const wId = generateUuid();
      const width = 210;
      const height = 195;
      const x = Math.round(world.x - width / 2);
      const y = Math.round(world.y - height / 2);
      const parentFrameId = findContainingFrameId(
        { x, y, width, height },
        frames
      );
      const newSticky: CanvasWidget = {
        id: wId,
        board_id: board.id,
        parent_frame_id: parentFrameId,
        type: "sticky",
        x,
        y,
        width,
        height,
        rotation: 0,
        z_index: maxZ,
        content: "",
        style: {
          fill: stickyFill,
          textColor: "#1e293b",
          fontSize: 15,
          votes: 0,
        },
        is_locked: false,
        created_by: persona.userId,
        author_name: persona.name,
      };
      const after = [...before, newSticky];
      setWidgets(after);
      setActiveTool("select");
      startEditingWidget(wId);
      pushHistory("Create Sticky", before, after);
      broadcastWidgetsUpsert([newSticky], true);
      void persistWidgetsUpsert([newSticky]);
      return;
    }

    // Text Tool
    if (activeTool === "text") {
      e.preventDefault();
      const wId = generateUuid();
      const width = 280;
      const height = 56;
      const x = Math.round(world.x);
      const y = Math.round(world.y - 18);
      const parentFrameId = findContainingFrameId(
        { x, y, width, height },
        frames
      );
      const newText: CanvasWidget = {
        id: wId,
        board_id: board.id,
        parent_frame_id: parentFrameId,
        type: "text",
        x,
        y,
        width,
        height,
        rotation: 0,
        z_index: maxZ,
        content: "",
        style: {
          textColor: "#0f172a",
          fontSize: 22,
          textAlign: "left",
        },
        is_locked: false,
        created_by: persona.userId,
        author_name: persona.name,
      };
      const after = [...before, newText];
      setWidgets(after);
      setActiveTool("select");
      startEditingWidget(wId);
      pushHistory("Create Text", before, after);
      broadcastWidgetsUpsert([newText], true);
      void persistWidgetsUpsert([newText]);
      return;
    }

    // Shape or Frame Drag-to-Draw
    if (activeTool === "shape" || activeTool === "frame") {
      const wId = generateUuid();
      const isFrame = activeTool === "frame";
      const newBox: CanvasWidget = {
        id: wId,
        board_id: board.id,
        parent_frame_id: isFrame
          ? null
          : findContainingFrameId(
              { x: world.x, y: world.y, width: 10, height: 10 },
              frames
            ),
        type: isFrame ? "frame" : "shape",
        x: Math.round(world.x),
        y: Math.round(world.y),
        width: isFrame ? 40 : 20,
        height: isFrame ? 40 : 20,
        rotation: 0,
        z_index: isFrame ? 1 : maxZ,
        content: isFrame ? `Frame ${frames.length + 1}` : "",
        style: isFrame
          ? {
              fill: "#ffffff",
              stroke: "#cbd5e1",
              framePadding: 32,
              borderRadius: 12,
              autoHug: false,
            }
          : {
              variant: shapeVariant,
              fill: "#e0e7ff",
              stroke: "#4f46e5",
              strokeWidth: 2,
              textColor: "#1e1b4b",
              fontSize: 15,
            },
        is_locked: false,
        created_by: persona.userId,
        author_name: persona.name,
      };
      setWidgets([...before, newBox]);
      setSelectedIds([wId]);
      interactionRef.current = {
        kind: "draw_box",
        tool: activeTool,
        widgetId: wId,
        startWorldX: world.x,
        startWorldY: world.y,
        snapshotBefore: before,
      };
      (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
      return;
    }

    // Smart Connector Drag-to-Connect
    if (activeTool === "connector") {
      const hitSource = findHitWidgetAtPoint(world.x, world.y);
      const wId = generateUuid();
      const newConn: CanvasWidget = {
        id: wId,
        board_id: board.id,
        parent_frame_id: hitSource?.parent_frame_id ?? null,
        type: "connector",
        x: Math.round(world.x),
        y: Math.round(world.y),
        width: 10,
        height: 10,
        rotation: 0,
        z_index: maxZ,
        content: "",
        style: {
          fromId: hitSource?.id ?? null,
          toId: null,
          endX: Math.round(world.x),
          endY: Math.round(world.y),
          stroke: "#4f46e5",
          strokeWidth: 2.5,
          routing: connectorRouting,
          endArrow: true,
        },
        is_locked: false,
        created_by: persona.userId,
        author_name: persona.name,
      };
      setWidgets([...before, newConn]);
      setSelectedIds([wId]);
      interactionRef.current = {
        kind: "draw_connector",
        widgetId: wId,
        fromId: hitSource?.id ?? null,
        startX: world.x,
        startY: world.y,
        snapshotBefore: before,
      };
      (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
      return;
    }

    // Freehand Pen Tool (supports Apple Pencil / Stylus pressure + velocity calligraphy)
    if (activeTool === "pen") {
      const wId = generateUuid();
      const originX = Math.round(world.x);
      const originY = Math.round(world.y);
      const initialPressure =
        e.pointerType === "pen" && e.pressure > 0
          ? Math.max(0.15, Math.min(1, e.pressure))
          : 0.65;
      const newPen: CanvasWidget = {
        id: wId,
        board_id: board.id,
        parent_frame_id: findContainingFrameId(
          { x: originX, y: originY, width: 4, height: 4 },
          frames
        ),
        type: "pen",
        x: originX,
        y: originY,
        width: 8,
        height: 8,
        rotation: 0,
        z_index: maxZ,
        content: "",
        style: {
          stroke: penColor,
          strokeWidth: 3.5,
          points: [[0, 0]],
          penPressures: [initialPressure],
          penVariableWidth: true,
        },
        is_locked: false,
        created_by: persona.userId,
        author_name: persona.name,
      };
      setWidgets([...before, newPen]);
      interactionRef.current = {
        kind: "draw_pen",
        widgetId: wId,
        originX,
        originY,
        points: [[0, 0]],
        pressures: [initialPressure],
        snapshotBefore: before,
      };
      (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
      return;
    }

    // Select Mode on empty background -> Start Lasso Selection
    if (!e.shiftKey) {
      setSelectedIds([]);
    }
    interactionRef.current = {
      kind: "lasso",
      startWorldX: world.x,
      startWorldY: world.y,
      currentWorldX: world.x,
      currentWorldY: world.y,
    };
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  }

  function handleWidgetNativeDoubleClick(
    e: React.MouseEvent,
    widget: CanvasWidget,
    isMasked = false
  ) {
    e.stopPropagation();
    // If this double-click just drilled into a Figma Frame to select the child layer, do not open text editor yet
    if (
      lastFrameDrillAtRef.current.id === widget.id &&
      performance.now() - lastFrameDrillAtRef.current.time < 420
    ) {
      return;
    }
    if (canEdit && !widget.is_locked && !isMasked) {
      startEditingWidget(widget.id);
    }
  }

  function handleWidgetPointerDown(
    e: React.PointerEvent,
    widget: CanvasWidget
  ) {
    setContextMenu(null);
    setFloatingPopover(null);
    setCustomHexDraft(null);
    if (e.button === 2) {
      return; // Right-click opens BoardContextMenu via onContextMenu without starting a move drag
    }
    if (spacePressed || activeTool === "hand" || e.button === 1) {
      return; // Bubble up to surface pan handler
    }
    if (activeTool === "connector" && canEdit) {
      return; // Bubble up so connector starts anchored on this widget!
    }
    if (activeTool === "comment" && canComment) {
      return; // Allow pinning comment right onto a widget!
    }
    if (activeTool === "stamp" && canEdit) {
      return; // Allow stamping sticker directly onto any sticky, card, or frame!
    }
    if (activeTool === "laser") {
      return; // Allow drawing ephemeral laser trails directly over any widget or frame!
    }

    e.stopPropagation();

    // If user is already editing this widget, let native text selection/caret work untouched
    if (editingWidgetId === widget.id) {
      return;
    }

    // Figma Frame Group-like Hierarchy Check:
    // Single-clicking a child inside an un-drilled Frame selects & moves the entire Frame container.
    // Double-clicking (or Ctrl/Cmd+Clicking, or selecting via Layers Panel) drills down into the child layer!
    const parentFrame =
      widget.type !== "frame" && widget.parent_frame_id
        ? widgetMap.get(widget.parent_frame_id) ?? null
        : null;
    const isDrilledIntoParentFrame =
      parentFrame !== null &&
      selectedIds.some((id) => {
        if (id === widget.id) return true;
        const item = widgetMap.get(id);
        return (
          item !== undefined &&
          item.id !== parentFrame.id &&
          item.parent_frame_id === parentFrame.id
        );
      });

    // Fast double-click / double-tap detector (< 380ms on the same widget)
    const now = performance.now();
    const isDoubleTap =
      lastWidgetTapRef.current.id === widget.id &&
      now - lastWidgetTapRef.current.time < 380;
    lastWidgetTapRef.current = { id: widget.id, time: now };

    if (
      isDoubleTap &&
      parentFrame &&
      !parentFrame.is_locked &&
      !isDrilledIntoParentFrame
    ) {
      e.preventDefault();
      lastFrameDrillAtRef.current = { id: widget.id, time: now };
      lastWidgetTapRef.current = { id: "", time: 0 };
      if (editingWidgetId) setEditingWidgetId(null);
      const drilled = expandSelectionWithGroups(widgetsRef.current, [
        widget.id,
      ]);
      setSelectedIds(drilled);
      interactionRef.current = null;
      return;
    }

    const isMaskedSticky =
      board.private_mode_active &&
      widget.type === "sticky" &&
      widget.author_name !== persona.name &&
      (widget.created_by ? widget.created_by !== persona.userId : true);

    if (
      isDoubleTap &&
      canEdit &&
      !widget.is_locked &&
      widget.type !== "pen" &&
      !isMaskedSticky
    ) {
      e.preventDefault();
      lastWidgetTapRef.current = { id: "", time: 0 };
      startEditingWidget(widget.id);
      return;
    }

    const rect = viewportRectRef.current;
    const world = screenToWorld(
      e.clientX,
      e.clientY,
      rect.left,
      rect.top,
      cameraRef.current
    );

    if (editingWidgetId && editingWidgetId !== widget.id) {
      setEditingWidgetId(null);
    }

    const isDeepModifier = e.ctrlKey || e.metaKey;
    const effectiveTarget =
      parentFrame &&
      !parentFrame.is_locked &&
      !isDeepModifier &&
      !isDrilledIntoParentFrame
        ? parentFrame
        : widget;

    let nextSelected = selectedIds;
    if (e.shiftKey) {
      const targetGroup = expandSelectionWithGroups(widgetsRef.current, [
        effectiveTarget.id,
      ]);
      nextSelected = selectedIds.includes(effectiveTarget.id)
        ? selectedIds.filter((id) => !targetGroup.includes(id))
        : Array.from(new Set([...selectedIds, ...targetGroup]));
      setSelectedIds(nextSelected);
    } else if (isDeepModifier) {
      nextSelected = expandSelectionWithGroups(widgetsRef.current, [widget.id]);
      setSelectedIds(nextSelected);
    } else if (!selectedIds.includes(effectiveTarget.id)) {
      nextSelected =
        effectiveTarget.type === "frame"
          ? [effectiveTarget.id]
          : expandSelectionWithGroups(widgetsRef.current, [effectiveTarget.id]);
      setSelectedIds(nextSelected);
    }

    if (!canEdit || effectiveTarget.is_locked) return;

    // Collect moving IDs: if a Frame is selected, include all its unlocked child widgets!
    const before = widgetsRef.current;
    const movingSet = new Set<string>(
      nextSelected.filter((id) => {
        const item = widgetMap.get(id);
        return item && !item.is_locked;
      })
    );
    for (const w of before) {
      if (
        w.parent_frame_id &&
        movingSet.has(w.parent_frame_id) &&
        !w.is_locked
      ) {
        movingSet.add(w.id);
      }
    }

    const initialPositions = new Map<
      string,
      { x: number; y: number; endX?: number; endY?: number }
    >();
    before.forEach((w) => {
      if (movingSet.has(w.id)) {
        initialPositions.set(w.id, {
          x: w.x,
          y: w.y,
          endX: w.style.endX,
          endY: w.style.endY,
        });
      }
    });

    // IMPORTANT: Do NOT setPointerCapture eagerly on pointerdown, or the browser cancels native click/dblclick!
    // Pointer capture is acquired lazily in pointermove once drag exceeds 3px.
    interactionRef.current = {
      kind: "move",
      pointerId: e.pointerId,
      captured: false,
      startWorldX: world.x,
      startWorldY: world.y,
      movingIds: Array.from(movingSet),
      snapshotBefore: before,
      initialPositions,
      hasMoved: false,
    };
  }

  function handleResizePointerDown(
    e: React.PointerEvent,
    widget: CanvasWidget
  ) {
    e.stopPropagation();
    if (!canEdit || widget.is_locked) return;
    const el = viewportRef.current;
    if (!el) return;
    const rect = viewportRectRef.current;
    const world = screenToWorld(
      e.clientX,
      e.clientY,
      rect.left,
      rect.top,
      cameraRef.current
    );
    interactionRef.current = {
      kind: "resize",
      widgetId: widget.id,
      startWorldX: world.x,
      startWorldY: world.y,
      startWidth: widget.width,
      startHeight: widget.height,
      snapshotBefore: widgetsRef.current,
    };
    el.setPointerCapture(e.pointerId);
  }

  function handleSurfacePointerMove(e: React.PointerEvent<HTMLDivElement>) {
    lastMouseScreenRef.current = { x: e.clientX, y: e.clientY };
    const rect = viewportRectRef.current;

    if (
      e.pointerType === "touch" &&
      activeTouchPointersRef.current.has(e.pointerId)
    ) {
      if (
        touchLongPressRef.current &&
        Math.hypot(
          e.clientX - touchLongPressRef.current.startX,
          e.clientY - touchLongPressRef.current.startY
        ) > 10
      ) {
        cancelTouchLongPress();
      }
      activeTouchPointersRef.current.set(e.pointerId, {
        x: e.clientX,
        y: e.clientY,
      });
      if (
        activeTouchPointersRef.current.size >= 2 &&
        pinchGestureRef.current
      ) {
        const pinch = pinchGestureRef.current;
        const pts = Array.from(activeTouchPointersRef.current.values());
        const curDist = Math.max(
          20,
          Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y)
        );
        const midX = (pts[0].x + pts[1].x) / 2 - rect.left;
        const midY = (pts[0].y + pts[1].y) / 2 - rect.top;
        const nextZoom = Math.max(
          0.15,
          Math.min(3.5, pinch.startCam.zoom * (curDist / pinch.startDist))
        );
        const worldMidX =
          (pinch.startMidX - pinch.startCam.x) / pinch.startCam.zoom;
        const worldMidY =
          (pinch.startMidY - pinch.startCam.y) / pinch.startCam.zoom;
        const nextCam: Camera = {
          zoom: nextZoom,
          x: midX - worldMidX * nextZoom,
          y: midY - worldMidY * nextZoom,
        };
        pendingCameraRef.current = nextCam;
        cameraRef.current = nextCam;
        if (panRafRef.current === null) {
          panRafRef.current = window.requestAnimationFrame(() => {
            panRafRef.current = null;
            if (pendingCameraRef.current) {
              applyCameraImperatively(pendingCameraRef.current);
            }
          });
        }
        return;
      }
    }

    const cam = cameraRef.current;
    const world = screenToWorld(
      e.clientX,
      e.clientY,
      rect.left,
      rect.top,
      cam
    );
    lastPointerWorldRef.current = {
      x: Math.round(world.x),
      y: Math.round(world.y),
    };

    // Lightweight WebSocket cursor broadcast (skipped completely when solo or unsubscribed)
    publishCursorBroadcast(
      Math.round(world.x),
      Math.round(world.y),
      selectedIds,
      cam
    );

    const inter = interactionRef.current;
    if (!inter) return;

    if (inter.kind === "pan") {
      const nextCam: Camera = {
        zoom: cameraRef.current.zoom,
        x: inter.startCamX + (e.clientX - inter.startScreenX),
        y: inter.startCamY + (e.clientY - inter.startScreenY),
      };
      pendingCameraRef.current = nextCam;
      cameraRef.current = nextCam;
      if (panRafRef.current === null) {
        panRafRef.current = window.requestAnimationFrame(() => {
          panRafRef.current = null;
          if (pendingCameraRef.current) {
            applyCameraImperatively(pendingCameraRef.current);
          }
        });
      }
      return;
    }

    if (inter.kind === "move") {
      const rawDx = Math.round(world.x - inter.startWorldX);
      const rawDy = Math.round(world.y - inter.startWorldY);
      if (!inter.hasMoved && Math.abs(rawDx) <= 3 && Math.abs(rawDy) <= 3) {
        return;
      }
      inter.hasMoved = true;
      if (!inter.captured) {
        inter.captured = true;
        try {
          viewportRef.current?.setPointerCapture(inter.pointerId);
        } catch {
          // Ignore if pointer already released
        }
      }
      const movingSet = new Set(inter.movingIds);

      // Compute Smart Alignment Guides & Snap-to-Object (hold Alt to temporarily bypass snap)
      let minX = Infinity;
      let minY = Infinity;
      let maxX = -Infinity;
      let maxY = -Infinity;
      for (const w of inter.snapshotBefore) {
        if (!movingSet.has(w.id) || w.type === "connector" || w.type === "pen") {
          continue;
        }
        const init = inter.initialPositions.get(w.id);
        if (!init) continue;
        minX = Math.min(minX, init.x + rawDx);
        minY = Math.min(minY, init.y + rawDy);
        maxX = Math.max(maxX, init.x + rawDx + w.width);
        maxY = Math.max(maxY, init.y + rawDy + w.height);
      }

      let dx = rawDx;
      let dy = rawDy;
      if (minX < Infinity && !e.altKey) {
        const snapThreshold = Math.max(4, Math.round(7 / Math.max(0.35, cam.zoom)));
        const snapRes = computeSmartSnapAndGuides(
          {
            x: minX,
            y: minY,
            width: Math.max(1, maxX - minX),
            height: Math.max(1, maxY - minY),
          },
          widgetsRef.current,
          movingSet,
          snapThreshold
        );
        dx = rawDx + snapRes.snapDx;
        dy = rawDy + snapRes.snapDy;
        setSmartGuides(snapRes.guides);
      } else {
        setSmartGuides([]);
      }

      const changed: CanvasWidget[] = [];
      const next = widgetsRef.current.map((w) => {
        if (!movingSet.has(w.id)) return w;
        const init = inter.initialPositions.get(w.id);
        if (!init) return w;
        const nextStyle =
          w.type === "connector"
            ? {
                ...w.style,
                endX:
                  init.endX !== undefined ? init.endX + dx : w.style.endX,
                endY:
                  init.endY !== undefined ? init.endY + dy : w.style.endY,
              }
            : w.style;
        const updated = {
          ...w,
          x: init.x + dx,
          y: init.y + dy,
          style: nextStyle,
        };
        changed.push(updated);
        return updated;
      });
      setWidgets(next);
      broadcastWidgetsUpsert(changed);
      return;
    }

    if (inter.kind === "resize") {
      const nextW = Math.max(
        72,
        Math.round(inter.startWidth + (world.x - inter.startWorldX))
      );
      const nextH = Math.max(
        48,
        Math.round(inter.startHeight + (world.y - inter.startWorldY))
      );
      let resizedWidget: CanvasWidget | null = null;
      const rawNext = widgetsRef.current.map((w) => {
        if (w.id !== inter.widgetId) return w;
        // Manually dragging a Frame's resize handle switches it from Auto-Hug to Fixed size (like Figma)
        resizedWidget =
          w.type === "frame" && w.style.autoHug
            ? {
                ...w,
                width: nextW,
                height: nextH,
                style: { ...w.style, autoHug: false },
              }
            : { ...w, width: nextW, height: nextH };
        return resizedWidget;
      });
      const { list: next, updatedFrames } =
        resizedWidget && (resizedWidget as CanvasWidget).type !== "frame"
          ? fitAutoHugFrames(rawNext)
          : { list: rawNext, updatedFrames: [] };
      setWidgets(next);
      if (resizedWidget) {
        broadcastWidgetsUpsert([resizedWidget, ...updatedFrames]);
      }
      return;
    }

    if (inter.kind === "lasso") {
      inter.currentWorldX = world.x;
      inter.currentWorldY = world.y;
      const box: Rect = {
        x: Math.min(inter.startWorldX, world.x),
        y: Math.min(inter.startWorldY, world.y),
        width: Math.abs(world.x - inter.startWorldX),
        height: Math.abs(world.y - inter.startWorldY),
      };
      setLassoRect(box);
      return;
    }

    if (inter.kind === "draw_box") {
      const x = Math.round(Math.min(inter.startWorldX, world.x));
      const y = Math.round(Math.min(inter.startWorldY, world.y));
      const width = Math.max(24, Math.round(Math.abs(world.x - inter.startWorldX)));
      const height = Math.max(24, Math.round(Math.abs(world.y - inter.startWorldY)));
      let drawn: CanvasWidget | null = null;
      const next = widgetsRef.current.map((w) => {
        if (w.id !== inter.widgetId) return w;
        drawn = { ...w, x, y, width, height };
        return drawn;
      });
      setWidgets(next);
      if (drawn) broadcastWidgetsUpsert([drawn]);
      return;
    }

    if (inter.kind === "draw_connector") {
      const hitTarget = findHitWidgetAtPoint(world.x, world.y);
      const toId =
        hitTarget && hitTarget.id !== inter.fromId ? hitTarget.id : null;
      let drawn: CanvasWidget | null = null;
      const next = widgetsRef.current.map((w) => {
        if (w.id !== inter.widgetId) return w;
        drawn = {
          ...w,
          style: {
            ...w.style,
            toId,
            endX: Math.round(world.x),
            endY: Math.round(world.y),
          },
        };
        return drawn;
      });
      setWidgets(next);
      if (drawn) broadcastWidgetsUpsert([drawn]);
      return;
    }

    if (inter.kind === "draw_pen") {
      const relX = Math.round((world.x - inter.originX) * 10) / 10;
      const relY = Math.round((world.y - inter.originY) * 10) / 10;
      const last = inter.points[inter.points.length - 1];
      const segDist = last ? Math.hypot(relX - last[0], relY - last[1]) : 99;
      if (!last || segDist >= 2.5) {
        inter.points.push([relX, relY]);
        const ptPressure =
          e.pointerType === "pen" && e.pressure > 0
            ? Math.max(0.15, Math.min(1, e.pressure))
            : Math.max(0.32, Math.min(1, 0.92 - segDist * 0.011));
        inter.pressures.push(Math.round(ptPressure * 100) / 100);
        let maxAbsX = 8;
        let maxAbsY = 8;
        for (const pt of inter.points) {
          maxAbsX = Math.max(maxAbsX, Math.abs(pt[0]) + 12);
          maxAbsY = Math.max(maxAbsY, Math.abs(pt[1]) + 12);
        }
        let drawn: CanvasWidget | null = null;
        const next = widgetsRef.current.map((w) => {
          if (w.id !== inter.widgetId) return w;
          drawn = {
            ...w,
            width: maxAbsX,
            height: maxAbsY,
            style: {
              ...w.style,
              points: [...inter.points],
              penPressures: [...inter.pressures],
              penVariableWidth: true,
            },
          };
          return drawn;
        });
        setWidgets(next);
        if (drawn) broadcastWidgetsUpsert([drawn]);
      }
      return;
    }

    if (inter.kind === "draw_laser") {
      const px = Math.round(world.x * 10) / 10;
      const py = Math.round(world.y * 10) / 10;
      const nowTs = Date.now();
      setLaserStrokes((prev) =>
        prev.map((s) => {
          if (s.id !== inter.strokeId) return s;
          const last = s.points[s.points.length - 1];
          if (last && Math.hypot(px - last.x, py - last.y) < 2) return s;
          return {
            ...s,
            points: [...s.points, { x: px, y: py, t: nowTs }],
          };
        })
      );
      inter.pendingBatch.push([px, py]);
      if (nowTs - inter.lastBroadcastAt >= 36 && inter.pendingBatch.length > 0) {
        sendRealtimeBroadcast("laser_trail", {
          clientId: persona.clientId,
          authorName: persona.name,
          strokeId: inter.strokeId,
          color: "#ff3b30",
          points: inter.pendingBatch,
        });
        inter.pendingBatch = [];
        inter.lastBroadcastAt = nowTs;
      }
      return;
    }

    if (inter.kind === "draw_frame_flow") {
      const allNow = widgetsRef.current;
      const sourceWidget = allNow.find((w) => w.id === inter.fromFrameId);
      const visibleFramesNow = allNow.filter(
        (w) => w.type === "frame" && !w.style.hidden
      );
      const excludedFrameId = inter.isHotspot
        ? (sourceWidget?.parent_frame_id ??
          (sourceWidget
            ? findContainingFrameId(sourceWidget, visibleFramesNow)
            : null))
        : inter.fromFrameId;

      const candidateFrames = visibleFramesNow.filter(
        (f) => f.id !== inter.fromFrameId && f.id !== excludedFrameId
      );
      let hitFrameId: string | null = null;
      for (let i = candidateFrames.length - 1; i >= 0; i--) {
        const f = candidateFrames[i];
        if (
          world.x >= f.x - 24 &&
          world.x <= f.x + f.width + 24 &&
          world.y >= f.y - 36 &&
          world.y <= f.y + f.height + 24
        ) {
          hitFrameId = f.id;
          break;
        }
      }
      inter.currentX = world.x;
      inter.currentY = world.y;
      inter.hoveredTargetFrameId = hitFrameId;
      setActiveFrameFlowDrag({
        fromFrameId: inter.fromFrameId,
        fromSide: inter.fromSide,
        isHotspot: inter.isHotspot,
        currentX: world.x,
        currentY: world.y,
        hoveredTargetFrameId: hitFrameId,
      });
    }
  }

  function handleSurfacePointerUp(e: React.PointerEvent<HTMLDivElement>) {
    if (e.pointerType === "touch") {
      activeTouchPointersRef.current.delete(e.pointerId);
      if (pinchGestureRef.current) {
        if (activeTouchPointersRef.current.size < 2) {
          pinchGestureRef.current = null;
          if (panRafRef.current !== null) {
            window.cancelAnimationFrame(panRafRef.current);
            panRafRef.current = null;
          }
          applyCameraImperatively(cameraRef.current);
          setCamera(cameraRef.current);
          pendingCameraRef.current = null;
        }
        return;
      }
    }

    const inter = interactionRef.current;
    interactionRef.current = null;
    if (smartGuides.length > 0) {
      setSmartGuides([]);
    }
    if (!inter) return;

    try {
      (e.currentTarget as HTMLElement).releasePointerCapture(e.pointerId);
    } catch {
      // Ignore if pointer was not captured
    }

    if (inter.kind === "pan") {
      if (panRafRef.current !== null) {
        window.cancelAnimationFrame(panRafRef.current);
        panRafRef.current = null;
      }
      if (
        e.pointerType === "touch" &&
        activeTool === "select" &&
        Math.hypot(
          e.clientX - inter.startScreenX,
          e.clientY - inter.startScreenY
        ) < 6 &&
        selectedIds.length > 0
      ) {
        setSelectedIds([]);
      }
      applyCameraImperatively(cameraRef.current);
      setCamera(cameraRef.current);
      pendingCameraRef.current = null;
      return;
    }

    if (inter.kind === "lasso") {
      if (lassoRect && (lassoRect.width > 6 || lassoRect.height > 6)) {
        const hits = widgetsRef.current
          .filter(
            (w) =>
              !isWidgetEffectivelyHidden(w, widgetMap) &&
              rectsIntersect(lassoRect, getWidgetBounds(w, widgetMap))
          )
          .map((w) => w.id);
        setSelectedIds(hits);
      }
      setLassoRect(null);
      return;
    }

    if (inter.kind === "draw_laser") {
      if (inter.pendingBatch.length > 0) {
        sendRealtimeBroadcast("laser_trail", {
          clientId: persona.clientId,
          authorName: persona.name,
          strokeId: inter.strokeId,
          color: "#ff3b30",
          points: inter.pendingBatch,
        });
      }
      return;
    }

    if (inter.kind === "draw_frame_flow") {
      setActiveFrameFlowDrag(null);
      const dragDist = Math.hypot(
        inter.currentX - inter.startX,
        inter.currentY - inter.startY
      );
      const before = widgetsRef.current;

      if (inter.isHotspot) {
        const sourceWidget = before.find(
          (w) => w.id === inter.fromFrameId && w.type !== "frame"
        );
        if (!sourceWidget) return;
        if (inter.hoveredTargetFrameId) {
          handleSetWidgetHotspotTarget(
            sourceWidget.id,
            inter.hoveredTargetFrameId,
            inter.fromSide
          );
          return;
        }
        if (dragDist >= 32 && sourceWidget.style.prototypeTargetFrameId) {
          handleSetWidgetHotspotTarget(sourceWidget.id, null);
          return;
        }
        showClipboardFeedback(
          "Tarik titik Hotspot ungu ke Slide/Frame tujuan agar objek ini bisa diklik saat presentasi"
        );
        return;
      }

      const fromFrame = before.find(
        (w) => w.id === inter.fromFrameId && w.type === "frame"
      );
      if (!fromFrame) return;

      if (inter.hoveredTargetFrameId) {
        handleSetFrameFlowTarget(
          inter.fromFrameId,
          inter.hoveredTargetFrameId,
          inter.fromSide
        );
        return;
      }

      // Quick click on a + flow handle smartly links to the nearest Frame in that handle's direction
      if (dragDist < 8) {
        const fcx = fromFrame.x + fromFrame.width / 2;
        const fcy = fromFrame.y + fromFrame.height / 2;
        const candidates = before.filter(
          (w) =>
            w.type === "frame" &&
            !w.style.hidden &&
            w.id !== fromFrame.id
        );
        let bestTarget: CanvasWidget | null = null;
        let bestScore = Infinity;
        for (const cand of candidates) {
          const ccx = cand.x + cand.width / 2;
          const ccy = cand.y + cand.height / 2;
          const dx = ccx - fcx;
          const dy = ccy - fcy;
          const inDir =
            (inter.fromSide === "right" && dx > 24) ||
            (inter.fromSide === "left" && dx < -24) ||
            (inter.fromSide === "bottom" && dy > 24) ||
            (inter.fromSide === "top" && dy < -24);
          if (!inDir) continue;
          const score =
            inter.fromSide === "right" || inter.fromSide === "left"
              ? Math.abs(dx) + Math.abs(dy) * 1.6
              : Math.abs(dy) + Math.abs(dx) * 1.6;
          if (score < bestScore) {
            bestScore = score;
            bestTarget = cand;
          }
        }
        if (bestTarget) {
          handleSetFrameFlowTarget(
            fromFrame.id,
            bestTarget.id,
            inter.fromSide
          );
        } else {
          showClipboardFeedback(
            "Tarik tombol (+) biru ke Slide tujuan untuk mengatur arah presentasi"
          );
        }
        return;
      }

      // Dragging an already-wired handle onto empty canvas unplugs the arrow (like Figma Prototype)
      if (dragDist >= 32 && fromFrame.style.nextFrameId) {
        handleSetFrameFlowTarget(fromFrame.id, null);
      }
      return;
    }

    if (inter.kind === "move") {
      if (!inter.hasMoved) return;
      // Frame Auto-Parenting on drop + Auto-Hug recalculation!
      const currentFrames = widgetsRef.current.filter(
        (w) => w.type === "frame" && !w.style.hidden
      );
      const movingSet = new Set(inter.movingIds);
      const changed: CanvasWidget[] = [];
      const rawAfter = widgetsRef.current.map((w) => {
        if (!movingSet.has(w.id)) return w;
        if (w.type === "frame") {
          changed.push(w);
          return w;
        }
        const newParent = findContainingFrameId(
          { x: w.x, y: w.y, width: w.width, height: w.height },
          currentFrames,
          w.id
        );
        const updated = { ...w, parent_frame_id: newParent };
        changed.push(updated);
        return updated;
      });
      const { list: after, updatedFrames } = fitAutoHugFrames(rawAfter);
      setWidgets(after);
      pushHistory("Move", inter.snapshotBefore, after);
      const toSync = [...changed, ...updatedFrames];
      broadcastWidgetsUpsert(toSync, true);
      void persistWidgetsUpsert(toSync);
      return;
    }

    if (inter.kind === "resize") {
      const { list: after, updatedFrames } = fitAutoHugFrames(
        widgetsRef.current
      );
      if (updatedFrames.length > 0) {
        setWidgets(after);
      }
      const target = after.find((w) => w.id === inter.widgetId);
      if (target) {
        pushHistory("Resize", inter.snapshotBefore, after);
        const toSync = [
          target,
          ...updatedFrames.filter((f) => f.id !== target.id),
        ];
        broadcastWidgetsUpsert(toSync, true);
        void persistWidgetsUpsert(toSync);
      }
      return;
    }

    if (inter.kind === "draw_box") {
      const currentFrames = widgetsRef.current.filter(
        (w) => w.type === "frame" && w.id !== inter.widgetId
      );
      const after = widgetsRef.current.map((w) => {
        if (w.id !== inter.widgetId) return w;
        // Click without drag gives clean default dimensions
        const isTiny = w.width < 36 && w.height < 36;
        const width = isTiny ? (inter.tool === "frame" ? 640 : 190) : w.width;
        const height = isTiny ? (inter.tool === "frame" ? 420 : 110) : w.height;
        return {
          ...w,
          width,
          height,
          parent_frame_id:
            inter.tool === "frame"
              ? null
              : findContainingFrameId(
                  { x: w.x, y: w.y, width, height },
                  currentFrames
                ),
        };
      });

      const finalItem = after.find((w) => w.id === inter.widgetId) ?? null;

      // If a Frame was drawn around existing orphan widgets, auto-parent them into the new Frame!
      let normalizedAfter = after;
      const createdFrame = inter.tool === "frame" ? finalItem : null;
      if (createdFrame) {
        normalizedAfter = after.map((w) => {
          if (
            w.id === createdFrame.id ||
            w.type === "frame" ||
            w.parent_frame_id
          ) {
            return w;
          }
          const cx = w.x + w.width / 2;
          const cy = w.y + w.height / 2;
          if (
            cx >= createdFrame.x &&
            cx <= createdFrame.x + createdFrame.width &&
            cy >= createdFrame.y &&
            cy <= createdFrame.y + createdFrame.height
          ) {
            return { ...w, parent_frame_id: createdFrame.id };
          }
          return w;
        });
      }

      setWidgets(normalizedAfter);
      setActiveTool("select");
      if (inter.tool === "shape" && finalItem) {
        startEditingWidget(finalItem.id);
      }
      pushHistory("Create", inter.snapshotBefore, normalizedAfter);
      const toSave = normalizedAfter.filter(
        (w) =>
          w.id === inter.widgetId ||
          (createdFrame !== null && w.parent_frame_id === createdFrame.id)
      );
      broadcastWidgetsUpsert(toSave, true);
      void persistWidgetsUpsert(toSave);
      return;
    }

    if (inter.kind === "draw_connector") {
      const conn = widgetsRef.current.find((w) => w.id === inter.widgetId);
      setActiveTool("select");
      if (conn) {
        pushHistory("Connect", inter.snapshotBefore, widgetsRef.current);
        broadcastWidgetsUpsert([conn], true);
        void persistWidgetsUpsert([conn]);
      }
      return;
    }

    if (inter.kind === "draw_pen") {
      const stroke = widgetsRef.current.find((w) => w.id === inter.widgetId);
      if (stroke) {
        if (penAutoShape && stroke.style.points && stroke.style.points.length >= 5) {
          const absPts: Array<[number, number]> = stroke.style.points.map(
            ([px, py]) => [stroke.x + px, stroke.y + py]
          );
          const recognized = recognizeHandDrawnStroke(absPts);
          if (recognized) {
            const converted: CanvasWidget =
              recognized.kind === "connector"
                ? {
                    ...stroke,
                    type: "connector",
                    x: recognized.startX,
                    y: recognized.startY,
                    width: Math.max(20, Math.abs(recognized.endX - recognized.startX)),
                    height: Math.max(20, Math.abs(recognized.endY - recognized.startY)),
                    style: {
                      stroke: stroke.style.stroke || penColor,
                      strokeWidth: Math.max(2, Math.min(4, stroke.style.strokeWidth || 2.5)),
                      endX: recognized.endX,
                      endY: recognized.endY,
                      routing: "straight",
                      endArrow: true,
                      endArrowStyle: "arrow",
                    },
                  }
                : {
                    ...stroke,
                    type: "shape",
                    x: recognized.x,
                    y: recognized.y,
                    width: recognized.width,
                    height: recognized.height,
                    style: {
                      variant: recognized.variant,
                      fill: "#ffffff",
                      stroke: stroke.style.stroke || penColor,
                      strokeWidth: 2,
                      textColor: "#1c1c1e",
                    },
                  };
            const nextAll = widgetsRef.current.map((w) =>
              w.id === stroke.id ? converted : w
            );
            setWidgets(nextAll);
            setSelectedIds([converted.id]);
            pushHistory("Auto-Shape Pen", inter.snapshotBefore, nextAll);
            broadcastWidgetsUpsert([converted], true);
            void persistWidgetsUpsert([converted]);
            showClipboardFeedback(
              recognized.kind === "connector"
                ? "Auto-Shape: Snapped stroke to Arrow"
                : `Auto-Shape: Snapped stroke to ${recognized.variant === "circle" ? "Circle" : recognized.variant === "diamond" ? "Diamond" : "Rectangle"}`
            );
            return;
          }
        }
        pushHistory("Draw Pen", inter.snapshotBefore, widgetsRef.current);
        broadcastWidgetsUpsert([stroke], true);
        void persistWidgetsUpsert([stroke]);
      }
    }
  }

  // ============================================================================
  // Widget Property Mutations (Text, Color, Variant, Vote, Lock, Z-Order)
  // ============================================================================
  function mutateSelectedWidgets(
    label: string,
    updater: (w: CanvasWidget) => CanvasWidget
  ) {
    if (!canEdit || selectedIds.length === 0) return;
    const before = widgetsRef.current;
    const selSet = new Set(selectedIds);
    const changed: CanvasWidget[] = [];
    const after = before.map((w) => {
      if (!selSet.has(w.id)) return w;
      if (w.is_locked && persona.isVisitor) return w;
      const next = updater(w);
      changed.push(next);
      return next;
    });
    if (changed.length === 0) return;
    setWidgets(after);
    pushHistory(label, before, after);
    broadcastWidgetsUpsert(changed, true);
    void persistWidgetsUpsert(changed);
  }

  function applyLiveColorToSelected(
    channel: "fill" | "stroke" | "text",
    hexColor: string
  ) {
    if (!canEdit || selectedIds.length === 0) return;
    const cleanHex = hexColor.trim();
    if (!/^#[0-9a-fA-F]{6}$/.test(cleanHex)) return;

    if (!colorSnapshotBeforeRef.current) {
      colorSnapshotBeforeRef.current = widgetsRef.current;
    }

    const selSet = new Set(selectedIds);
    const changed: CanvasWidget[] = [];
    const next = widgetsRef.current.map((w) => {
      if (!selSet.has(w.id)) return w;
      if (w.is_locked && persona.isVisitor) return w;
      const patchStyle =
        channel === "fill"
          ? { ...w.style, fill: cleanHex }
          : channel === "stroke"
            ? { ...w.style, stroke: cleanHex }
            : { ...w.style, textColor: cleanHex };
      const updated: CanvasWidget = { ...w, style: patchStyle };
      changed.push(updated);
      return updated;
    });

    if (changed.length === 0) return;
    setWidgets(next);
    broadcastWidgetsUpsert(changed);

    if (colorSaveTimerRef.current !== null) {
      window.clearTimeout(colorSaveTimerRef.current);
    }
    colorSaveTimerRef.current = window.setTimeout(() => {
      colorSaveTimerRef.current = null;
      const snapshotBefore = colorSnapshotBeforeRef.current;
      colorSnapshotBeforeRef.current = null;
      const latestSelected = widgetsRef.current.filter((w) =>
        selSet.has(w.id)
      );
      if (snapshotBefore) {
        pushHistory("Custom Color", snapshotBefore, widgetsRef.current);
      }
      if (latestSelected.length > 0) {
        broadcastWidgetsUpsert(latestSelected, true);
        void persistWidgetsUpsert(latestSelected);
      }
    }, 220);
  }

  function handleWidgetTextChange(
    widgetId: string,
    text: string,
    measuredScrollHeight?: number
  ) {
    if (!canEdit) return;
    let target: CanvasWidget | null = null;
    const rawNext = widgetsRef.current.map((w) => {
      if (w.id !== widgetId) return w;
      let nextHeight = w.height;
      if (typeof measuredScrollHeight === "number" && measuredScrollHeight > 0) {
        if (w.type === "text") {
          nextHeight = Math.max(36, Math.ceil(measuredScrollHeight + 12));
        } else if (w.type === "shape") {
          nextHeight = Math.max(w.height, Math.ceil(measuredScrollHeight + 28));
        } else if (w.type === "sticky") {
          nextHeight = Math.max(w.height, Math.ceil(measuredScrollHeight + 62));
        }
      }
      target = { ...w, content: text, height: nextHeight };
      return target;
    });
    const { list: next, updatedFrames } = fitAutoHugFrames(rawNext);
    setWidgets(next);
    if (target) {
      broadcastWidgetsUpsert([target, ...updatedFrames]);
    }
  }

  function handleWidgetTextCommit(widgetId: string) {
    setEditingWidgetId(null);
    const { list: next, updatedFrames } = fitAutoHugFrames(widgetsRef.current);
    if (updatedFrames.length > 0) {
      setWidgets(next);
    }
    const target = next.find((w) => w.id === widgetId);
    if (target) {
      const parentFrame =
        target.parent_frame_id
          ? next.find((w) => w.id === target.parent_frame_id) ?? null
          : null;
      const toSave =
        parentFrame && parentFrame.style.autoHug
          ? [target, parentFrame]
          : [target, ...updatedFrames];
      broadcastWidgetsUpsert(toSave, true);
      void persistWidgetsUpsert(toSave);
      if (target.style.syncedBlockId) {
        void syncWidgetToMasterBlock(target);
      }
    }
  }

  function handleWidgetTextBlur(
    widgetId: string,
    e: React.FocusEvent<HTMLTextAreaElement | HTMLInputElement>
  ) {
    // Guard against stray synthetic pointerup/click blur right after mounting the editor
    if (performance.now() - editStartedAtRef.current < 240) {
      const el = e.currentTarget;
      window.requestAnimationFrame(() => {
        el.focus({ preventScroll: true });
      });
      return;
    }
    handleWidgetTextCommit(widgetId);
  }

  function handleVoteSticky(widget: CanvasWidget, e?: React.MouseEvent) {
    e?.stopPropagation();
    if (!canEdit) return;
    const nextVotes = (widget.style.votes ?? 0) + 1;
    const updated: CanvasWidget = {
      ...widget,
      style: { ...widget.style, votes: nextVotes },
    };
    setWidgets((prev) =>
      prev.map((w) => (w.id === widget.id ? updated : w))
    );
    broadcastWidgetsUpsert([updated], true);
    void persistWidgetsUpsert([updated]);
  }

  // ============================================================================
  // Comments, Facilitation (Private Mode, Timer, Bring to Me), Templates & Export
  // ============================================================================
  function handleCreateCommentPin(x: number, y: number) {
    if (!canComment) return;
    setActiveCommentId(null);
    setDraftCommentPin({ x: Math.round(x), y: Math.round(y) });
    setDraftCommentText("");
  }

  async function handleSubmitDraftComment(e: React.FormEvent) {
    e.preventDefault();
    if (!canComment || !draftCommentPin) return;
    const cleanText = draftCommentText.trim();
    if (!cleanText) return;

    const nowIso = new Date().toISOString();
    const newComment: BoardComment = {
      id: generateUuid(),
      board_id: board.id,
      parent_id: null,
      x: draftCommentPin.x,
      y: draftCommentPin.y,
      content: cleanText,
      resolved: false,
      author_id: persona.userId,
      author_name: persona.name,
      author_color: persona.color,
      created_at: nowIso,
      updated_at: nowIso,
    };

    setDraftCommentPin(null);
    setDraftCommentText("");
    setComments((prev) => [...prev, newComment]);
    setActiveCommentId(newComment.id);
    setReplyText("");

    await supabase.from("board_comments").insert({
      id: newComment.id,
      board_id: newComment.board_id,
      parent_id: null,
      x: newComment.x,
      y: newComment.y,
      content: newComment.content,
      author_id: newComment.author_id,
      author_name: newComment.author_name,
      author_color: newComment.author_color,
    });
    void dispatchCommentNotifications(cleanText, newComment, false);
    dispatchBoardWebhook(
      "comment.created",
      `New comment by ${persona.name}: "${cleanText.slice(0, 140)}"`
    );
  }

  async function dispatchCommentNotifications(
    commentText: string,
    rootComment: BoardComment,
    isReply: boolean
  ) {
    if (!persona.userId) return;
    const lowered = commentText.toLowerCase();
    const mentionedRecipientIds = new Set<string>();

    for (const col of knownCollaborators) {
      if (col.id === persona.userId) continue;
      const byHandle = lowered.includes(`@${col.handle.toLowerCase()}`);
      const firstToken = col.name.split(" ")[0]?.toLowerCase() || "";
      const byFirst =
        firstToken.length >= 2 && lowered.includes(`@${firstToken}`);
      const byFullName = lowered.includes(`@${col.name.toLowerCase()}`);
      if (byHandle || byFirst || byFullName) {
        mentionedRecipientIds.add(col.id);
      }
    }

    const rowsToInsert: Database["public"]["Tables"]["notifications"]["Insert"][] =
      [];

    for (const recId of mentionedRecipientIds) {
      rowsToInsert.push({
        recipient_id: recId,
        actor_id: persona.userId,
        actor_name: persona.name,
        board_id: board.id,
        team_id: board.team_id,
        kind: "mention",
        title: `${persona.name} mentioned you in "${board.title}"`,
        body: commentText.slice(0, 160),
        link_url: `/board/${board.id}?comment=${rootComment.id}`,
      });
    }

    // Notify thread author on replies (if not already @mentioned)
    if (
      isReply &&
      rootComment.author_id &&
      rootComment.author_id !== persona.userId &&
      !mentionedRecipientIds.has(rootComment.author_id)
    ) {
      rowsToInsert.push({
        recipient_id: rootComment.author_id,
        actor_id: persona.userId,
        actor_name: persona.name,
        board_id: board.id,
        team_id: board.team_id,
        kind: "comment_reply",
        title: `${persona.name} replied to your comment in "${board.title}"`,
        body: commentText.slice(0, 160),
        link_url: `/board/${board.id}?comment=${rootComment.id}`,
      });
    } else if (
      !isReply &&
      board.owner_id &&
      board.owner_id !== persona.userId &&
      !mentionedRecipientIds.has(board.owner_id)
    ) {
      rowsToInsert.push({
        recipient_id: board.owner_id,
        actor_id: persona.userId,
        actor_name: persona.name,
        board_id: board.id,
        team_id: board.team_id,
        kind: "comment_reply",
        title: `${persona.name} added a comment on "${board.title}"`,
        body: commentText.slice(0, 160),
        link_url: `/board/${board.id}?comment=${rootComment.id}`,
      });
    }

    if (rowsToInsert.length > 0) {
      await supabase.from("notifications").insert(rowsToInsert);
      setNotifRefreshTick((t) => t + 1);
    }
  }

  async function handleAddCommentReply(rootComment: BoardComment, e: React.FormEvent) {
    e.preventDefault();
    const cleanText = replyText.trim();
    if (!canComment || !cleanText) return;

    // If root still has placeholder, update root; otherwise add reply thread row
    if (rootComment.content === "Tulis komentar...") {
      const updated = { ...rootComment, content: cleanText };
      setComments((prev) =>
        prev.map((c) => (c.id === rootComment.id ? updated : c))
      );
      setReplyText("");
      await supabase
        .from("board_comments")
        .update({ content: updated.content })
        .eq("id", rootComment.id);
      void dispatchCommentNotifications(cleanText, updated, false);
      return;
    }

    const reply: BoardComment = {
      id: generateUuid(),
      board_id: board.id,
      parent_id: rootComment.id,
      x: rootComment.x,
      y: rootComment.y,
      content: cleanText,
      resolved: false,
      author_id: persona.userId,
      author_name: persona.name,
      author_color: persona.color,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };
    setComments((prev) => [...prev, reply]);
    setReplyText("");
    await supabase.from("board_comments").insert({
      id: reply.id,
      board_id: reply.board_id,
      parent_id: reply.parent_id,
      x: reply.x,
      y: reply.y,
      content: reply.content,
      author_id: reply.author_id,
      author_name: reply.author_name,
      author_color: reply.author_color,
    });
    void dispatchCommentNotifications(cleanText, rootComment, true);
  }

  async function handleToggleResolveComment(comment: BoardComment) {
    const nextResolved = !comment.resolved;
    setComments((prev) =>
      prev.map((c) =>
        c.id === comment.id ? { ...c, resolved: nextResolved } : c
      )
    );
    if (nextResolved) setActiveCommentId(null);
    await supabase
      .from("board_comments")
      .update({ resolved: nextResolved })
      .eq("id", comment.id);
  }

  async function handlePatchBoard(patch: Partial<Board>) {
    setBoard((prev) => ({ ...prev, ...patch }));
    sendRealtimeBroadcast("board_patch", { patch });
    if (canEdit || isOwnerOrAdmin) {
      await supabase.from("boards").update(patch).eq("id", board.id);
    }
  }

  function handleStartTimer(minutes: number | null) {
    setShowTimerMenu(false);
    const endsAt = minutes
      ? new Date(Date.now() + minutes * 60 * 1000).toISOString()
      : null;
    void handlePatchBoard({ timer_ends_at: endsAt });
  }

  function handleBringEveryoneToMe() {
    sendRealtimeBroadcast("bring_to_me", { camera: cameraRef.current });
  }

  // ============================================================================
  // Miro Formats, Sidekicks, Executable Flows & Talktrack Recorder/Player
  // ============================================================================
  function dispatchBoardWebhook(
    event:
      | "comment.created"
      | "widget.created"
      | "flow.completed"
      | "github.pushed",
    summary: string,
    meta?: Record<string, unknown>
  ) {
    if (persona.isVisitor || embedViewOnly) return;
    void fetch("/api/webhooks/dispatch", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        boardId: board.id,
        boardTitle: board.title,
        event,
        summary,
        actorName: persona.name,
        meta,
      }),
    }).catch(() => {});
  }

  async function insertWidgetsAtViewportCenter(
    rawItems: CanvasWidget[],
    toastLabel: string
  ) {
    if (!canEdit || rawItems.length === 0) return;
    const before = widgetsRef.current;
    const baseZ = before.reduce((m, w) => Math.max(m, w.z_index), 0);
    const spawn = getViewportSpawnOrigin();

    const spatial = rawItems.filter((w) => w.type !== "connector");
    const minX =
      spatial.length > 0 ? Math.min(...spatial.map((w) => w.x)) : 0;
    const minY =
      spatial.length > 0 ? Math.min(...spatial.map((w) => w.y)) : 0;
    const dx = spawn.x - minX;
    const dy = spawn.y - minY;

    const prepared: CanvasWidget[] = rawItems.map((w, idx) => ({
      ...w,
      board_id: board.id,
      page_id: resolvedActivePageId,
      x: w.type === "connector" ? w.x : Math.round(w.x + dx),
      y: w.type === "connector" ? w.y : Math.round(w.y + dy),
      z_index: baseZ + idx + 1,
    }));

    const after = [...before, ...prepared];
    widgetsRef.current = after;
    setWidgets(after);
    const selectableIds = prepared
      .filter((w) => w.type !== "connector")
      .map((w) => w.id);
    if (selectableIds.length > 0) {
      setSelectedIds(selectableIds);
    }
    pushHistory(toastLabel, before, after);
    broadcastWidgetsUpsert(prepared, true);
    await persistWidgetsUpsert(prepared);
    showClipboardFeedback(toastLabel);
    dispatchBoardWebhook(
      "widget.created",
      `${persona.name}: ${toastLabel} (${prepared.length} items)`
    );
  }

  async function handleApplyWorkshopVotes(
    votesByWidgetId: Record<string, number>
  ) {
    if (!canEdit) return;
    const before = widgetsRef.current;
    const updated: CanvasWidget[] = [];
    const nowIso = new Date().toISOString();
    const after = before.map((w) => {
      const addVotes = votesByWidgetId[w.id];
      if (!addVotes) return w;
      const next: CanvasWidget = {
        ...w,
        style: {
          ...w.style,
          votes: (w.style.votes ?? 0) + addVotes,
        },
        updated_at: nowIso,
      };
      updated.push(next);
      return next;
    });
    if (updated.length === 0) return;
    widgetsRef.current = after;
    setWidgets(after);
    pushHistory("Apply Blind Dot-Votes", before, after);
    broadcastWidgetsUpsert(updated, true);
    await persistWidgetsUpsert(updated);
    showClipboardFeedback(`Applied votes to ${updated.length} items ✓`);
  }

  async function handleSaveStoryPointsToWidget(
    widgetId: string,
    points: string
  ) {
    if (!canEdit) return;
    const before = widgetsRef.current;
    const nowIso = new Date().toISOString();
    let changed: CanvasWidget | null = null;
    const after = before.map((w) => {
      if (w.id !== widgetId) return w;
      changed = {
        ...w,
        style: {
          ...w.style,
          storyPoints: points,
        },
        updated_at: nowIso,
      };
      return changed;
    });
    if (!changed) return;
    widgetsRef.current = after;
    setWidgets(after);
    pushHistory("Save Story Points", before, after);
    broadcastWidgetsUpsert([changed], true);
    await persistWidgetsUpsert([changed]);
    showClipboardFeedback(`Saved ${points} story points to card ✓`);
  }

  async function handleStampGitHubIssues(
    created: Array<{ widgetId: string; issueNumber: number; htmlUrl: string }>,
    repo: string
  ) {
    if (!canEdit || created.length === 0) return;
    const map = new Map(created.map((c) => [c.widgetId, c]));
    const before = widgetsRef.current;
    const nowIso = new Date().toISOString();
    const updated: CanvasWidget[] = [];
    const after = before.map((w) => {
      const hit = map.get(w.id);
      if (!hit) return w;
      const next: CanvasWidget = {
        ...w,
        style: {
          ...w.style,
          githubIssueNumber: hit.issueNumber,
          githubIssueUrl: hit.htmlUrl,
        },
        updated_at: nowIso,
      };
      updated.push(next);
      return next;
    });
    if (updated.length === 0) return;
    widgetsRef.current = after;
    setWidgets(after);
    pushHistory("Push to GitHub Issues", before, after);
    broadcastWidgetsUpsert(updated, true);
    await persistWidgetsUpsert(updated);
    showClipboardFeedback(
      `Created ${created.length} GitHub issue(s) in ${repo} ✓`
    );
    dispatchBoardWebhook(
      "github.pushed",
      `${persona.name} created ${created.length} GitHub issue(s) in ${repo}`
    );
  }

  // Feature 1: Make Real (Sketch-to-Live-UI AI)
  async function handleMakeRealFromSelection() {
    if (!canEdit || makingReal || selectedWidgetsList.length === 0) return;
    const capture = captureWidgetsSketchSnapshot(
      selectedWidgetsList,
      pageWidgets
    );
    if (!capture) {
      showClipboardFeedback("Select a frame, shape, sticky, or pen sketch first");
      return;
    }

    setMakingReal(true);
    setAiCursor({
      x: capture.bounds.x + capture.bounds.width + 60,
      y: capture.bounds.y + 40,
      status: "building",
      label: "Make Real: Converting sketch to interactive UI...",
    });

    try {
      const res = await fetch("/api/ai/make-real", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          imageBase64: capture.imageBase64,
          layoutSummary: capture.layoutSummary,
        }),
      });
      const json = (await res.json()) as {
        title?: string;
        html?: string;
        error?: string;
      };
      if (!res.ok || !json.html) {
        throw new Error(json.error || "Could not convert sketch.");
      }

      const before = widgetsRef.current;
      const baseZ = before.reduce((m, w) => Math.max(m, w.z_index), 0);
      const artifactWidget: CanvasWidget = {
        id: generateUuid(),
        board_id: board.id,
        page_id: resolvedActivePageId,
        parent_frame_id: null,
        type: "artifact",
        x: Math.round(capture.bounds.x + capture.bounds.width + 48),
        y: Math.round(capture.bounds.y),
        width: Math.max(480, Math.min(680, capture.bounds.width + 60)),
        height: Math.max(420, Math.min(580, capture.bounds.height + 60)),
        rotation: 0,
        z_index: baseZ + 1,
        content: json.title || "Make Real Live Prototype",
        style: {
          artifactData: {
            preset: "custom",
            theme: "light",
            html: json.html,
          },
        },
        is_locked: false,
        created_by: persona.userId,
        author_name: persona.name,
      };

      const after = [...before, artifactWidget];
      widgetsRef.current = after;
      setWidgets(after);
      setSelectedIds([artifactWidget.id]);
      pushHistory("Make Real (Sketch → Live UI)", before, after);
      broadcastWidgetsUpsert([artifactWidget], true);
      await persistWidgetsUpsert([artifactWidget]);
      showClipboardFeedback(`Make Real created "${artifactWidget.content}" ✓`);
    } catch (err) {
      showClipboardFeedback(
        err instanceof Error ? err.message : "Make Real failed"
      );
    } finally {
      setMakingReal(false);
      setAiCursor(null);
    }
  }

  // Feature 2: Cross-Board [[Backlinks]] & Bi-Directional Synced Blocks
  async function syncWidgetToMasterBlock(source: CanvasWidget) {
    const syncId = source.style.syncedBlockId;
    if (!syncId || persona.isVisitor) return;

    const nowIso = new Date().toISOString();
    // Mirror onto any other local copies on this board (across pages too)
    const mirrored: CanvasWidget[] = [];
    const next = widgetsRef.current.map((w) => {
      if (w.id === source.id || w.style.syncedBlockId !== syncId) return w;
      const updated: CanvasWidget = {
        ...w,
        content: source.content,
        style: {
          ...w.style,
          fill: source.style.fill,
          textColor: source.style.textColor,
          tableData: source.style.tableData,
          kanbanData: source.style.kanbanData,
          docData: source.style.docData,
          syncedBlockId: syncId,
        },
        updated_at: nowIso,
      };
      mirrored.push(updated);
      return updated;
    });
    if (mirrored.length > 0) {
      widgetsRef.current = next;
      setWidgets(next);
      broadcastWidgetsUpsert(mirrored, true);
      void persistWidgetsUpsert(mirrored);
    }

    await supabase
      .from("synced_blocks")
      .update({
        content: source.content,
        style: source.style as unknown as NonNullable<Json>,
        updated_by: persona.userId,
        updated_at: nowIso,
      })
      .eq("id", syncId);
  }

  async function handleAttachBacklink(
    widgetId: string,
    backlink: WidgetBacklink
  ) {
    if (!canEdit) return;
    const before = widgetsRef.current;
    let changed: CanvasWidget | null = null;
    const after = before.map((w) => {
      if (w.id !== widgetId) return w;
      const existing = w.style.backlinks ?? [];
      if (
        existing.some(
          (b) => b.boardId === backlink.boardId && b.widgetId === backlink.widgetId
        )
      ) {
        return w;
      }
      changed = {
        ...w,
        style: { ...w.style, backlinks: [...existing, backlink] },
      };
      return changed;
    });
    if (!changed) return;
    widgetsRef.current = after;
    setWidgets(after);
    pushHistory("Attach [[Backlink]]", before, after);
    broadcastWidgetsUpsert([changed], true);
    await persistWidgetsUpsert([changed]);
  }

  async function handleRemoveBacklink(widgetId: string, targetBoardId: string) {
    if (!canEdit) return;
    const before = widgetsRef.current;
    let changed: CanvasWidget | null = null;
    const after = before.map((w) => {
      if (w.id !== widgetId) return w;
      const filtered = (w.style.backlinks ?? []).filter(
        (b) => b.boardId !== targetBoardId
      );
      changed = { ...w, style: { ...w.style, backlinks: filtered } };
      return changed;
    });
    if (!changed) return;
    widgetsRef.current = after;
    setWidgets(after);
    pushHistory("Remove [[Backlink]]", before, after);
    broadcastWidgetsUpsert([changed], true);
    await persistWidgetsUpsert([changed]);
  }

  async function handleLinkWidgetToSyncedBlock(
    widgetId: string,
    block: SyncedBlock
  ) {
    if (!canEdit) return;
    const before = widgetsRef.current;
    let changed: CanvasWidget | null = null;
    const after = before.map((w) => {
      if (w.id !== widgetId) return w;
      changed = { ...w, style: { ...w.style, syncedBlockId: block.id } };
      return changed;
    });
    if (!changed) return;
    widgetsRef.current = after;
    setWidgets(after);
    pushHistory("Convert to Synced Block", before, after);
    broadcastWidgetsUpsert([changed], true);
    await persistWidgetsUpsert([changed]);
  }

  // Feature 3: Spawn Data-Linked Live Chart from Table
  async function handleCreateLinkedChartFromTable(tableWidget: CanvasWidget) {
    if (!canEdit) return;
    const before = widgetsRef.current;
    const baseZ = before.reduce((m, w) => Math.max(m, w.z_index), 0);
    const chartWidget: CanvasWidget = {
      id: generateUuid(),
      board_id: board.id,
      page_id: resolvedActivePageId,
      parent_frame_id: null,
      type: "chart",
      x: Math.round(tableWidget.x + tableWidget.width + 36),
      y: Math.round(tableWidget.y),
      width: 460,
      height: 320,
      rotation: 0,
      z_index: baseZ + 1,
      content: `${tableWidget.content || "Table"} — Live Chart`,
      style: {
        fill: "#ffffff",
        chartData: {
          title: `${tableWidget.content || "Table"} Chart`,
          chartType: "bar",
          sourceTableWidgetId: tableWidget.id,
        },
      },
      is_locked: false,
      created_by: persona.userId,
      author_name: persona.name,
    };
    const after = [...before, chartWidget];
    widgetsRef.current = after;
    setWidgets(after);
    setSelectedIds([chartWidget.id]);
    pushHistory("Create Linked Live Chart", before, after);
    broadcastWidgetsUpsert([chartWidget], true);
    await persistWidgetsUpsert([chartWidget]);
    showClipboardFeedback("Created Live Chart linked to Table ✓");
  }

  // Feature 4: Figma Auto-Layout Frame Controls
  async function handleUpdateFrameAutoLayout(
    frameId: string,
    patch: Partial<FrameAutoLayout>
  ) {
    if (!canEdit) return;
    const before = widgetsRef.current;
    const frame = before.find((w) => w.id === frameId && w.type === "frame");
    if (!frame) return;
    const current: FrameAutoLayout = frame.style.autoLayout ?? {
      mode: "none",
      gap: 16,
      align: "start",
    };
    const nextLayout: FrameAutoLayout = { ...current, ...patch };
    const updatedBase = before.map((w) =>
      w.id === frameId
        ? { ...w, style: { ...w.style, autoLayout: nextLayout } }
        : w
    );
    const { nextWidgets, changedWidgets } =
      nextLayout.mode !== "none"
        ? applyFrameAutoLayout(frameId, updatedBase, nextLayout)
        : {
            nextWidgets: updatedBase,
            changedWidgets: [updatedBase.find((w) => w.id === frameId)!],
          };

    widgetsRef.current = nextWidgets;
    setWidgets(nextWidgets);
    pushHistory("Update Frame Auto-Layout", before, nextWidgets);
    broadcastWidgetsUpsert(changedWidgets, true);
    await persistWidgetsUpsert(changedWidgets);
  }

  // Feature 5: Convert Gantt Roadmap -> Kanban Board
  async function handleConvertGanttToKanban(ganttWidget: CanvasWidget) {
    if (!canEdit) return;
    const tasks = ganttWidget.style.ganttData?.tasks ?? [];
    const before = widgetsRef.current;
    const baseZ = before.reduce((m, w) => Math.max(m, w.z_index), 0);

    const todoCards = tasks
      .filter((t) => t.progress === 0)
      .map((t) => ({ id: generateUuid(), text: t.title, tag: t.lane }));
    const doingCards = tasks
      .filter((t) => t.progress > 0 && t.progress < 100)
      .map((t) => ({
        id: generateUuid(),
        text: `${t.title} (${t.progress}%)`,
        tag: t.lane,
      }));
    const doneCards = tasks
      .filter((t) => t.progress >= 100)
      .map((t) => ({ id: generateUuid(), text: t.title, tag: t.lane }));

    const kanbanWidget: CanvasWidget = {
      id: generateUuid(),
      board_id: board.id,
      page_id: resolvedActivePageId,
      parent_frame_id: null,
      type: "kanban",
      x: Math.round(ganttWidget.x),
      y: Math.round(ganttWidget.y + ganttWidget.height + 36),
      width: 680,
      height: 330,
      rotation: 0,
      z_index: baseZ + 1,
      content: `${ganttWidget.content || "Roadmap"} — Kanban`,
      style: {
        kanbanData: {
          columns: [
            { id: "col-todo", title: "To Do", color: "#64748b", cards: todoCards },
            {
              id: "col-doing",
              title: "In Progress",
              color: "#3859ff",
              cards: doingCards,
            },
            { id: "col-done", title: "Done", color: "#10b981", cards: doneCards },
          ],
        },
      },
      is_locked: false,
      created_by: persona.userId,
      author_name: persona.name,
    };

    const after = [...before, kanbanWidget];
    widgetsRef.current = after;
    setWidgets(after);
    setSelectedIds([kanbanWidget.id]);
    pushHistory("Convert Gantt to Kanban", before, after);
    broadcastWidgetsUpsert([kanbanWidget], true);
    await persistWidgetsUpsert([kanbanWidget]);
    showClipboardFeedback("Converted Gantt Roadmap to Kanban Board ✓");
  }

  // Feature 7: Canvas Plugin SDK Style Update Handler
  function handleUpdateSelectionStyleFromPlugin(patch: Partial<WidgetStyle>) {
    if (!canEdit || selectedIds.length === 0) return;
    mutateSelectedWidgets("Plugin Style Update", (w) => ({
      ...w,
      style: { ...w.style, ...patch },
    }));
  }

  // Feature 7B: Detailed Board Audit Log Recorder (fire-and-forget)
  function recordBoardAudit(
    action: string,
    targetType: string,
    summary: string
  ) {
    if (embedViewOnly || !canEdit) return;
    void supabase
      .from("board_audit_logs")
      .insert({
        board_id: board.id,
        actor_id: persona.userId,
        actor_name: persona.name,
        action,
        target_type: targetType,
        summary: summary.slice(0, 240),
      })
      .then(() => {});
  }

  // Feature 5: Universal Object Transformer (Stickies <-> Table / Kanban / Mind Map / Gantt)
  async function handleTransformSelection(target: TransformTargetKind) {
    if (!canEdit || selectedWidgetsList.length === 0) return;
    const created = transformStickiesToFormat(selectedWidgetsList, target, {
      boardId: board.id,
      pageId: resolvedActivePageId,
      userId: persona.userId,
      authorName: persona.name,
    });
    if (created.length === 0) return;
    const before = widgetsRef.current;
    const baseZ = before.reduce((m, w) => Math.max(m, w.z_index), 0);
    const stamped = created.map((c, idx) => ({ ...c, z_index: baseZ + idx + 1 }));
    const after = [...before, ...stamped];
    widgetsRef.current = after;
    setWidgets(after);
    setSelectedIds(
      stamped.filter((w) => w.type !== "connector").map((w) => w.id)
    );
    pushHistory(`Transform to ${target}`, before, after);
    broadcastWidgetsUpsert(stamped, true);
    await persistWidgetsUpsert(stamped);
    showClipboardFeedback(
      `Transformed ${selectedWidgetsList.length} item(s) → ${target.toUpperCase()} ✓`
    );
    recordBoardAudit(
      "transform.applied",
      target,
      `Transformed ${selectedWidgetsList.length} item(s) into ${target}`
    );
  }

  async function handleExplodeWidgetToStickies(source: CanvasWidget) {
    if (!canEdit) return;
    const stickies = explodeFormatToStickies(source, {
      boardId: board.id,
      pageId: resolvedActivePageId,
      userId: persona.userId,
      authorName: persona.name,
    });
    if (stickies.length === 0) {
      showClipboardFeedback("No rows or cards to explode into stickies");
      return;
    }
    const before = widgetsRef.current;
    const baseZ = before.reduce((m, w) => Math.max(m, w.z_index), 0);
    const stamped = stickies.map((s, idx) => ({ ...s, z_index: baseZ + idx + 1 }));
    const after = [...before, ...stamped];
    widgetsRef.current = after;
    setWidgets(after);
    setSelectedIds(stamped.map((w) => w.id));
    pushHistory("Explode to Stickies", before, after);
    broadcastWidgetsUpsert(stamped, true);
    await persistWidgetsUpsert(stamped);
    showClipboardFeedback(`Exploded into ${stamped.length} sticky note(s) ✓`);
    recordBoardAudit(
      "transform.explode",
      source.type,
      `Exploded "${source.content || source.type}" into ${stamped.length} stickies`
    );
  }

  // Feature 7C: Facilitator-Only Protected Zone Toggle (Owner/Admin only)
  async function handleToggleFacilitatorProtect() {
    if (!isOwnerOrAdmin || selectedIds.length === 0) return;
    const before = widgetsRef.current;
    const idSet = new Set(selectedIds);
    const allProtected = selectedWidgetsList.every(
      (w) => w.style.facilitatorLocked
    );
    const nextProtect = !allProtected;
    const changed: CanvasWidget[] = [];
    const after = before.map((w) => {
      if (!idSet.has(w.id)) return w;
      const updated: CanvasWidget = {
        ...w,
        is_locked: nextProtect,
        style: { ...w.style, facilitatorLocked: nextProtect },
      };
      changed.push(updated);
      return updated;
    });
    if (changed.length === 0) return;
    widgetsRef.current = after;
    setWidgets(after);
    pushHistory(
      nextProtect ? "Protect Zone (Facilitator)" : "Unprotect Zone",
      before,
      after
    );
    broadcastWidgetsUpsert(changed, true);
    await persistWidgetsUpsert(changed);
    showClipboardFeedback(
      nextProtect
        ? `Protected ${changed.length} object(s) (Facilitator-only lock) ✓`
        : `Removed Facilitator protection from ${changed.length} object(s)`
    );
    recordBoardAudit(
      nextProtect ? "zone.protected" : "zone.unprotected",
      "frame",
      `${nextProtect ? "Protected" : "Unprotected"} ${changed.length} object(s)`
    );
  }

  function getViewportSpawnOrigin(): { x: number; y: number } {
    const cam = cameraRef.current;
    return {
      x: Math.round((-cam.x + viewportSize.width * 0.22) / cam.zoom),
      y: Math.round((-cam.y + viewportSize.height * 0.2) / cam.zoom),
    };
  }

  async function handleInsertFormatPreset(
    category: FormatCategoryKey,
    presetKey: string
  ) {
    if (!canEdit) return;
    const before = widgetsRef.current;
    const baseZ = before.reduce((m, w) => Math.max(m, w.z_index), 0);
    const spawn = getViewportSpawnOrigin();
    const created = buildFormatPreset(category, presetKey, {
      boardId: board.id,
      pageId: resolvedActivePageId,
      originX: spawn.x,
      originY: spawn.y,
      baseZ,
      userId: persona.userId,
      authorName: persona.name,
    });
    if (created.length === 0) return;

    const after = [...before, ...created];
    setWidgets(after);
    setSelectedIds(created.map((c) => c.id));
    setActiveTool("select");
    pushHistory(`Add ${category}`, before, after);
    broadcastWidgetsUpsert(created, true);
    await persistWidgetsUpsert(created);
  }

  function clearAiCursorTimers() {
    for (const id of aiCursorTimersRef.current) {
      window.clearTimeout(id);
      window.clearInterval(id);
    }
    aiCursorTimersRef.current = [];
  }

  useEffect(() => {
    return () => {
      for (const id of aiCursorTimersRef.current) {
        window.clearTimeout(id);
        window.clearInterval(id);
      }
      aiCursorTimersRef.current = [];
    };
  }, []);

  function resolveSidekickSpawnOrigin(): { x: number; y: number } {
    const all = widgetsRef.current;
    if (selectedIds.length > 0) {
      const selItems = all.filter((w) => selectedIds.includes(w.id));
      if (selItems.length > 0) {
        const minX = selItems.reduce((m, w) => Math.min(m, w.x), Infinity);
        const maxY = selItems.reduce(
          (m, w) => Math.max(m, w.y + w.height),
          -Infinity
        );
        return { x: Math.round(minX), y: Math.round(maxY + 88) };
      }
    }
    const existingFrames = all.filter((w) => w.type === "frame");
    if (existingFrames.length > 0) {
      const firstFrame = existingFrames[0];
      const belowY = all.reduce(
        (m, w) =>
          w.x < firstFrame.x + firstFrame.width
            ? Math.max(m, w.y + w.height)
            : m,
        firstFrame.y + firstFrame.height
      );
      return { x: Math.round(firstFrame.x), y: Math.round(belowY + 96) };
    }
    if (all.length > 0) {
      const maxX = all.reduce((m, w) => Math.max(m, w.x + w.width), 0);
      return { x: Math.round(maxX + 96), y: 80 };
    }
    return getViewportSpawnOrigin();
  }

  function frameWorldBoundsForSidekick(targetItems: CanvasWidget[]) {
    const el = viewportRef.current;
    const measurable = targetItems.filter((w) => w.type !== "connector");
    const items = measurable.length > 0 ? measurable : targetItems;
    if (!el || items.length === 0) return;

    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    for (const w of items) {
      minX = Math.min(minX, w.x);
      minY = Math.min(minY, w.y);
      maxX = Math.max(maxX, w.x + w.width);
      maxY = Math.max(maxY, w.y + w.height);
    }

    // Frame generated objects in the upper-center viewport above the bottom-center chat card
    const usableW = Math.max(320, el.clientWidth - 140);
    const usableH = Math.max(240, el.clientHeight - 360);
    const boxW = Math.max(280, maxX - minX + 180);
    const boxH = Math.max(240, maxY - minY + 180);

    const zoom = Math.min(
      1,
      Math.max(0.22, Math.min(usableW / boxW, usableH / boxH))
    );
    const centerScreenY = Math.max(150, (el.clientHeight - 300) / 2 + 24);
    setCamera({
      zoom,
      x: el.clientWidth / 2 - ((minX + maxX) / 2) * zoom,
      y: centerScreenY - ((minY + maxY) / 2) * zoom,
    });
  }

  function handleFocusSidekickWidgets(widgetIds: string[]) {
    if (widgetIds.length === 0) return;
    const idSet = new Set(widgetIds);
    const targets = widgetsRef.current.filter((w) => idSet.has(w.id));
    if (targets.length === 1) {
      focusWidgetOnMount(targets[0].id);
      return;
    }
    if (targets.length > 1) {
      frameWorldBoundsForSidekick(targets);
    }
  }

  function handleAiGenerationStart() {
    if (!canEdit) return;
    clearAiCursorTimers();

    const selectedWidgets =
      selectedIds.length > 0
        ? widgetsRef.current.filter(
            (w) =>
              selectedIds.includes(w.id) &&
              w.type !== "connector" &&
              w.type !== "pen"
          )
        : [];

    let anchorX: number;
    let anchorY: number;
    if (selectedWidgets.length > 0) {
      const minX = selectedWidgets.reduce((m, w) => Math.min(m, w.x), Infinity);
      const minY = selectedWidgets.reduce((m, w) => Math.min(m, w.y), Infinity);
      const maxX = selectedWidgets.reduce(
        (m, w) => Math.max(m, w.x + w.width),
        -Infinity
      );
      const maxY = selectedWidgets.reduce(
        (m, w) => Math.max(m, w.y + w.height),
        -Infinity
      );
      anchorX = Math.round((minX + maxX) / 2);
      anchorY = Math.round((minY + maxY) / 2);
    } else {
      const spawn = resolveSidekickSpawnOrigin();
      anchorX = spawn.x + 140;
      anchorY = spawn.y + 110;
    }

    setAiCursor({
      x: anchorX,
      y: anchorY,
      status: "thinking",
      label: "Generating...",
    });

    const el = viewportRef.current;
    if (el) {
      const curZoom = Math.min(0.95, Math.max(0.45, cameraRef.current.zoom));
      const centerScreenY = Math.max(150, (el.clientHeight - 300) / 2 + 24);
      setCamera({
        zoom: curZoom,
        x: el.clientWidth / 2 - anchorX * curZoom,
        y: centerScreenY - anchorY * curZoom,
      });
    }

    let step = 0;
    const orbitId = window.setInterval(() => {
      step += 0.65;
      setAiCursor({
        x: Math.round(anchorX + Math.cos(step) * 56),
        y: Math.round(anchorY + Math.sin(step * 1.3) * 38),
        status: "thinking",
        label: "Generating...",
      });
    }, 260);
    aiCursorTimersRef.current.push(orbitId);
  }

  function handleAiGenerationEnd(hadCanvasDrop: boolean) {
    if (!hadCanvasDrop) {
      clearAiCursorTimers();
      setAiCursor(null);
    }
  }

  function handleDropSidekickArtifactToCanvas(
    drop: SidekickCanvasDrop
  ): string[] {
    if (!canEdit) return [];
    clearAiCursorTimers();

    const before = widgetsRef.current;

    // A0. POPULATE SELECTED OR FOCUSED MIRO `Diagram` CARD DIRECTLY WHEN AI GENERATES A FLOWCHART!
    if (
      drop.kind === "flowchart" &&
      drop.flowchart &&
      drop.flowchart.nodes.length > 0
    ) {
      const targetDiagram =
        (focusedDiagram
          ? before.find(
              (w) => w.id === focusedDiagram.widgetId && w.type === "diagram"
            )
          : undefined) ??
        before.find(
          (w) =>
            selectedIds.includes(w.id) && w.type === "diagram" && !w.is_locked
        );

      if (targetDiagram && !targetDiagram.is_locked) {
        const diagramData = buildDiagramDataFromAiFlowchart(drop.flowchart);
        const updatedDiagram: CanvasWidget = {
          ...targetDiagram,
          content:
            drop.flowchart.title ||
            drop.summaryTitle ||
            (targetDiagram.content && targetDiagram.content !== "Diagram"
              ? targetDiagram.content
              : "Flowchart"),
          height: Math.max(targetDiagram.height, 500),
          style: {
            ...targetDiagram.style,
            diagramData,
          },
        };
        const nextWidgets = before.map((w) =>
          w.id === targetDiagram.id ? updatedDiagram : w
        );
        setWidgets(nextWidgets);
        setSelectedIds([updatedDiagram.id]);
        pushHistory(
          `AI Diagram: ${updatedDiagram.content}`,
          before,
          nextWidgets
        );
        broadcastWidgetsUpsert([updatedDiagram], true);
        void persistWidgetsUpsert([updatedDiagram]);
        if (!focusedDiagram) {
          frameWorldBoundsForSidekick([updatedDiagram]);
        } else {
          setFocusedDiagram({ widgetId: updatedDiagram.id, mode: "code" });
        }
        setAiCursor(null);
        return [updatedDiagram.id];
      }
    }

    // A. IN-PLACE UPDATE ON SELECTED WIDGET(S) (Text, Shape, Sticky, Doc, Table, Kanban)
    if (drop.kind === "update_selected") {
      const { nextWidgets: rawNextWidgets, updatedWidgets } =
        applySidekickUpdatesToWidgets(drop, before, selectedIds);
      if (updatedWidgets.length === 0) {
        setAiCursor(null);
        return [];
      }

      const { list: nextWidgets, updatedFrames } =
        fitAutoHugFrames(rawNextWidgets);
      const toSync = [
        ...updatedWidgets,
        ...updatedFrames.filter(
          (uf) => !updatedWidgets.some((uw) => uw.id === uf.id)
        ),
      ];

      const updatedIds = updatedWidgets.map((u) => u.id);
      setWidgets(nextWidgets);
      setSelectedIds(updatedIds);
      setEditingWidgetId(null);
      setActiveTool("select");
      pushHistory(
        `Sidekick Edit: ${drop.summaryTitle || "Update Objek"}`,
        before,
        nextWidgets
      );
      broadcastWidgetsUpsert(toSync, true);
      void persistWidgetsUpsert(toSync);
      frameWorldBoundsForSidekick(toSync);

      const lastItem = updatedWidgets[updatedWidgets.length - 1];
      setAiCursor({
        x: Math.round(lastItem.x + lastItem.width * 0.72),
        y: Math.round(lastItem.y + lastItem.height * 0.65),
        status: "building",
        label: "Updating...",
      });

      const doneId = window.setTimeout(() => {
        setAiCursor({
          x: Math.round(lastItem.x + lastItem.width + 18),
          y: Math.round(lastItem.y + lastItem.height + 16),
          status: "done",
          label: "Done!",
        });
      }, 280);
      aiCursorTimersRef.current.push(doneId);

      const fadeId = window.setTimeout(() => {
        setAiCursor(null);
      }, 9_000);
      aiCursorTimersRef.current.push(fadeId);

      return updatedIds;
    }

    // B. CREATE NEW ARTIFACT WIDGET(S) ON CANVAS
    const baseZ = before.reduce((m, w) => Math.max(m, w.z_index), 0);
    const spawn = resolveSidekickSpawnOrigin();
    const created = buildWidgetsFromSidekickDrop(drop, {
      boardId: board.id,
      pageId: resolvedActivePageId,
      originX: spawn.x,
      originY: spawn.y,
      baseZ,
      userId: persona.userId,
      authorName: persona.name,
    });
    if (created.length === 0) {
      setAiCursor(null);
      return [];
    }

    const createdIds = created.map((c) => c.id);
    const finalAfter = [...before, ...created];

    // Persist & record Undo/Redo immediately so database state is 100% safe
    pushHistory(`Sidekick: ${drop.summaryTitle}`, before, finalAfter);
    void persistWidgetsUpsert(created);
    setActiveTool("select");
    frameWorldBoundsForSidekick(created);

    const nonConnectors = created.filter((w) => w.type !== "connector");
    const connectors = created.filter((w) => w.type === "connector");
    const stepItems = nonConnectors.length > 0 ? nonConnectors : created;
    const stepMs = Math.max(
      75,
      Math.min(135, Math.round(1150 / Math.max(1, stepItems.length)))
    );

    let minX = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    for (const w of stepItems) {
      minX = Math.min(minX, w.x);
      maxX = Math.max(maxX, w.x + w.width);
      maxY = Math.max(maxY, w.y + w.height);
    }

    const revealedIds = new Set<string>();
    stepItems.forEach((item, idx) => {
      const tid = window.setTimeout(() => {
        revealedIds.add(item.id);
        const readyConnectors = connectors.filter(
          (c) =>
            c.style.fromId &&
            c.style.toId &&
            revealedIds.has(c.style.fromId) &&
            revealedIds.has(c.style.toId)
        );
        const partialCreated = [
          ...stepItems.filter((s) => revealedIds.has(s.id)),
          ...readyConnectors,
        ];
        const currentNonCreated = widgetsRef.current.filter(
          (w) => !createdIds.includes(w.id)
        );
        setWidgets([...currentNonCreated, ...partialCreated]);
        broadcastWidgetsUpsert([item, ...readyConnectors], true);
        setAiCursor({
          x: Math.round(item.x + item.width * 0.75),
          y: Math.round(item.y + item.height * 0.75),
          status: "building",
          label: "Generating...",
        });
      }, idx * stepMs);
      aiCursorTimersRef.current.push(tid);
    });

    // Finalize & park the Miro yellow "✦ Done!" cursor right beside the generated diagram!
    const doneTimer = window.setTimeout(
      () => {
        const currentNonCreated = widgetsRef.current.filter(
          (w) => !createdIds.includes(w.id)
        );
        setWidgets([...currentNonCreated, ...created]);
        broadcastWidgetsUpsert(created, true);
        setSelectedIds([]);
        setAiCursor({
          x: Math.round(minX + (maxX - minX) * 0.7 + 44),
          y: Math.round(maxY + 36),
          status: "done",
          label: "Done!",
        });
      },
      stepItems.length * stepMs + 80
    );
    aiCursorTimersRef.current.push(doneTimer);

    const fadeTimer = window.setTimeout(
      () => {
        setAiCursor(null);
      },
      stepItems.length * stepMs + 10_000
    );
    aiCursorTimersRef.current.push(fadeTimer);

    return createdIds;
  }

  async function handleGenerateWithSidekicks(
    category: FormatCategoryKey,
    prompt: string
  ) {
    if (!canEdit) return;
    const formatMap: Partial<Record<FormatCategoryKey, SidekickCanvasDrop["kind"]>> = {
      table: "table",
      kanban: "kanban",
      doc: "doc",
      prototype: "prototype",
      timeline: "timeline",
      matrix: "matrix",
      journey: "journey",
      slides: "slides",
      diagram: "flowchart",
    };
    const forced = formatMap[category] ?? null;
    setShowSidekickPanel(true);
    setSidekickExternalRequest({
      id: generateUuid(),
      prompt,
      forcedFormat: forced,
    });
  }

  function handleInlineFormatPatch(
    widgetId: string,
    patch: {
      content?: string;
      style?: CanvasWidget["style"];
      width?: number;
      height?: number;
    }
  ) {
    if (!canEdit) return;
    let updatedItem: CanvasWidget | null = null;
    const rawNext = widgetsRef.current.map((w) => {
      if (w.id !== widgetId) return w;
      updatedItem = {
        ...w,
        ...(patch.content !== undefined ? { content: patch.content } : {}),
        ...(patch.style !== undefined ? { style: patch.style } : {}),
        ...(patch.width !== undefined ? { width: patch.width } : {}),
        ...(patch.height !== undefined ? { height: patch.height } : {}),
      };
      return updatedItem;
    });
    const { list: next, updatedFrames } = fitAutoHugFrames(rawNext);
    setWidgets(next);

    if (updatedItem) {
      const snapshot: CanvasWidget = updatedItem;
      broadcastWidgetsUpsert([snapshot, ...updatedFrames]);
      const prevTimer = formatSaveTimersRef.current.get(widgetId);
      if (prevTimer) window.clearTimeout(prevTimer);
      const timerId = window.setTimeout(() => {
        formatSaveTimersRef.current.delete(widgetId);
        const latest = widgetsRef.current.find((w) => w.id === widgetId);
        if (latest) {
          const parentFrame = latest.parent_frame_id
            ? widgetsRef.current.find((w) => w.id === latest.parent_frame_id) ??
              null
            : null;
          const toSave =
            parentFrame && parentFrame.style.autoHug
              ? [latest, parentFrame]
              : [latest];
          broadcastWidgetsUpsert(toSave, true);
          void persistWidgetsUpsert(toSave);
        }
      }, 320);
      formatSaveTimersRef.current.set(widgetId, timerId);
    }
  }

  async function handleRunFlowNode(
    flowWidget: CanvasWidget,
    runPipeline = true
  ) {
    if (!canEdit) return;
    const before = widgetsRef.current;
    const chain = runPipeline
      ? resolveDownstreamFlowChain(flowWidget.id, before)
      : [flowWidget];

    if (chain.length === 0) return;

    let working = before;
    const allUpsertedMap = new Map<string, CanvasWidget>();
    let lastOutputId: string | null = null;

    for (let i = 0; i < chain.length; i++) {
      const targetId = chain[i].id;
      const liveFlow = working.find((w) => w.id === targetId);
      if (!liveFlow || liveFlow.type !== "flow") continue;

      // Mark node as running & move AI cursor to this Flow step
      const runningNode: CanvasWidget = {
        ...liveFlow,
        style: {
          ...liveFlow.style,
          flowData: {
            targetFormat: liveFlow.style.flowData?.targetFormat ?? "table",
            prompt:
              liveFlow.style.flowData?.prompt ??
              "Synthesize upstream canvas context",
            ...liveFlow.style.flowData,
            status: "running",
          },
        },
      };
      working = working.map((w) => (w.id === runningNode.id ? runningNode : w));
      widgetsRef.current = working;
      setWidgets(working);
      broadcastWidgetsUpsert([runningNode]);
      setAiCursor({
        x: runningNode.x + runningNode.width / 2,
        y: runningNode.y + runningNode.height / 2,
        status: "building",
        label:
          chain.length > 1
            ? `Running Flow (${i + 1}/${chain.length}): ${runningNode.content}`
            : `Running ${runningNode.content}`,
      });

      const stepResult = await executeSingleFlowStep(runningNode, working, {
        boardId: board.id,
        userId: persona.userId,
        authorName: persona.name,
      });

      working = stepResult.nextWidgets;
      widgetsRef.current = working;
      setWidgets(working);
      lastOutputId = stepResult.outputWidget.id;

      for (const up of stepResult.upsertedWidgets) {
        allUpsertedMap.set(up.id, up);
      }
      broadcastWidgetsUpsert(stepResult.upsertedWidgets, true);
    }

    setAiCursor(null);
    if (lastOutputId) {
      setSelectedIds([lastOutputId]);
    }
    pushHistory(
      chain.length > 1 ? `Run AI Flow Pipeline (${chain.length} steps)` : "Run AI Flow",
      before,
      working
    );
    const finalSync = Array.from(allUpsertedMap.values());
    if (finalSync.length > 0) {
      await persistWidgetsUpsert(finalSync);
    }
    showClipboardFeedback(
      chain.length > 1
        ? `Executed ${chain.length}-step AI Flow pipeline ✓`
        : "AI Flow step executed ✓"
    );
    dispatchBoardWebhook(
      "flow.completed",
      chain.length > 1
        ? `${persona.name} ran ${chain.length}-step AI Flow pipeline`
        : `${persona.name} ran AI Flow "${flowWidget.content || "Flow"}"`
    );
  }

  async function handleStartTalktrackRecording() {
    if (!canEdit || isRecordingTalktrack) return;
    let stream: MediaStream | null = null;
    let mediaRecorder: MediaRecorder | null = null;
    let hasVideo = false;
    const audioChunks: Blob[] = [];

    try {
      if (typeof navigator !== "undefined" && navigator.mediaDevices) {
        try {
          // Try Loom-style circular Camera Bubble + Mic first
          stream = await navigator.mediaDevices.getUserMedia({
            video: { width: 320, height: 320, facingMode: "user" },
            audio: true,
          });
          hasVideo = stream.getVideoTracks().length > 0;
        } catch {
          // Gracefully fall back to audio-only if camera permission/hardware is unavailable
          stream = await navigator.mediaDevices.getUserMedia({ audio: true });
          hasVideo = false;
        }
        mediaRecorder = new MediaRecorder(stream);
        mediaRecorder.ondataavailable = (ev) => {
          if (ev.data.size > 0) audioChunks.push(ev.data);
        };
        mediaRecorder.start();
      }
    } catch {
      // Microphone & camera are optional; still record visual camera tour
      stream = null;
      mediaRecorder = null;
      hasVideo = false;
    }

    if (hasVideo && stream) {
      setTalktrackCameraStream(stream);
    }

    const startedAt = performance.now();
    const initialCam = cameraRef.current;
    const keyframes = [
      { t: 0, x: initialCam.x, y: initialCam.y, zoom: initialCam.zoom },
    ];

    const samplerId = window.setInterval(() => {
      const t = Math.round(performance.now() - startedAt);
      const c = cameraRef.current;
      keyframes.push({
        t,
        x: Math.round(c.x),
        y: Math.round(c.y),
        zoom: Math.round(c.zoom * 1000) / 1000,
      });
      setTalktrackElapsedSec(Math.floor(t / 1000));
    }, 180);

    talktrackRecordingRef.current = {
      startedAt,
      keyframes,
      samplerId,
      mediaRecorder,
      audioChunks,
      stream,
      hasVideo,
    };
    setTalktrackElapsedSec(0);
    setIsRecordingTalktrack(true);
  }

  async function handleFinishTalktrackRecording(save: boolean) {
    const rec = talktrackRecordingRef.current;
    talktrackRecordingRef.current = null;
    setIsRecordingTalktrack(false);
    setTalktrackCameraStream(null);
    if (!rec) return;

    if (rec.samplerId !== null) window.clearInterval(rec.samplerId);

    let audioDataUrl: string | null = null;
    let videoDataUrl: string | null = null;
    if (rec.mediaRecorder && rec.mediaRecorder.state !== "inactive") {
      const capturedUrl = await new Promise<string | null>((resolve) => {
        rec.mediaRecorder!.onstop = () => {
          if (!save || rec.audioChunks.length === 0) {
            resolve(null);
            return;
          }
          const mime = rec.hasVideo ? "video/webm" : "audio/webm";
          const blob = new Blob(rec.audioChunks, { type: mime });
          const maxBytes = rec.hasVideo ? 1_600_000 : 450_000;
          if (blob.size > maxBytes) {
            resolve(null);
            return;
          }
          const reader = new FileReader();
          reader.onloadend = () =>
            resolve(typeof reader.result === "string" ? reader.result : null);
          reader.readAsDataURL(blob);
        };
        rec.mediaRecorder!.stop();
      });
      if (rec.hasVideo) {
        videoDataUrl = capturedUrl;
      } else {
        audioDataUrl = capturedUrl;
      }
    }
    rec.stream?.getTracks().forEach((tr) => tr.stop());

    if (!save || !canEdit) return;

    const durationMs = Math.max(1000, Math.round(performance.now() - rec.startedAt));
    const before = widgetsRef.current;
    const baseZ = before.reduce((m, w) => Math.max(m, w.z_index), 0);
    const spawn = getViewportSpawnOrigin();

    const talktrackCard: CanvasWidget = {
      id: generateUuid(),
      board_id: board.id,
      page_id: resolvedActivePageId,
      parent_frame_id: null,
      type: "talktrack",
      x: spawn.x,
      y: spawn.y,
      width: 310,
      height: 185,
      rotation: 0,
      z_index: baseZ + 1,
      content: `Board Walkthrough #${before.filter((w) => w.type === "talktrack").length + 1}`,
      style: {
        talktrackData: {
          durationMs,
          recordedBy: persona.name,
          createdAt: new Date().toISOString(),
          audioDataUrl,
          videoDataUrl,
          keyframes: rec.keyframes,
        },
      },
      is_locked: false,
      created_by: persona.userId,
      author_name: persona.name,
    };

    const after = [...before, talktrackCard];
    setWidgets(after);
    setSelectedIds([talktrackCard.id]);
    pushHistory("Record Talktrack", before, after);
    broadcastWidgetsUpsert([talktrackCard], true);
    await persistWidgetsUpsert([talktrackCard]);
  }

  function handleTogglePlayTalktrack(talktrackWidget: CanvasWidget) {
    if (playingTalktrackId === talktrackWidget.id) {
      if (talktrackPlayerRef.current.rafId !== null) {
        window.cancelAnimationFrame(talktrackPlayerRef.current.rafId);
      }
      talktrackPlayerRef.current.audio?.pause();
      talktrackPlayerRef.current = { rafId: null, audio: null };
      setPlayingTalktrackId(null);
      setCamera(cameraRef.current);
      return;
    }

    const data = talktrackWidget.style.talktrackData;
    if (!data || data.keyframes.length === 0) return;

    // Stop any previous playback
    if (talktrackPlayerRef.current.rafId !== null) {
      window.cancelAnimationFrame(talktrackPlayerRef.current.rafId);
    }
    talktrackPlayerRef.current.audio?.pause();

    let audio: HTMLAudioElement | null = null;
    if (data.audioDataUrl) {
      audio = new Audio(data.audioDataUrl);
      void audio.play().catch(() => {});
    }

    setPlayingTalktrackId(talktrackWidget.id);
    const startPlay = performance.now();
    const framesList = data.keyframes;
    const totalDur = Math.max(
      data.durationMs,
      framesList[framesList.length - 1].t
    );

    const step = () => {
      const elapsed = performance.now() - startPlay;
      if (elapsed >= totalDur) {
        const last = framesList[framesList.length - 1];
        applyCameraImperatively({ x: last.x, y: last.y, zoom: last.zoom });
        setCamera({ x: last.x, y: last.y, zoom: last.zoom });
        setPlayingTalktrackId(null);
        talktrackPlayerRef.current = { rafId: null, audio: null };
        return;
      }

      // Linear keyframe interpolation for silky 60fps walkthrough replay
      let idx = 0;
      while (idx < framesList.length - 2 && framesList[idx + 1].t < elapsed) {
        idx++;
      }
      const k0 = framesList[idx];
      const k1 = framesList[Math.min(framesList.length - 1, idx + 1)];
      const span = Math.max(1, k1.t - k0.t);
      const alpha = Math.min(1, Math.max(0, (elapsed - k0.t) / span));
      applyCameraImperatively({
        x: k0.x + (k1.x - k0.x) * alpha,
        y: k0.y + (k1.y - k0.y) * alpha,
        zoom: k0.zoom + (k1.zoom - k0.zoom) * alpha,
      });

      talktrackPlayerRef.current.rafId = window.requestAnimationFrame(step);
    };

    talktrackPlayerRef.current = {
      rafId: window.requestAnimationFrame(step),
      audio,
    };
  }

  function handleGenerateErdFromCode(
    codeWidget: CanvasWidget,
    codeText: string
  ) {
    if (!canEdit) return;
    const parsed = parseSqlOrPrismaToDiagramData(codeText);
    if (!parsed) {
      showClipboardFeedback(
        "Tidak ditemukan definisi CREATE TABLE SQL atau model Prisma pada Code Block ini."
      );
      return;
    }

    const before = widgetsRef.current;
    const baseZ = before.reduce((m, w) => Math.max(m, w.z_index), 0);
    const erdId = generateUuid();
    const erdWidget: CanvasWidget = {
      id: erdId,
      board_id: board.id,
      parent_frame_id: null,
      type: "diagram",
      x: Math.round(codeWidget.x + codeWidget.width + 90),
      y: Math.round(codeWidget.y),
      width: 760,
      height: 500,
      rotation: 0,
      z_index: baseZ + 1,
      content: parsed.title,
      style: {
        diagramData: parsed.diagramData,
      },
      is_locked: false,
      created_by: persona.userId,
      author_name: persona.name,
    };

    const linkConn: CanvasWidget = {
      id: generateUuid(),
      board_id: board.id,
      parent_frame_id: null,
      type: "connector",
      x: Math.round(codeWidget.x + codeWidget.width),
      y: Math.round(codeWidget.y + codeWidget.height / 2),
      width: 90,
      height: 10,
      rotation: 0,
      z_index: baseZ + 2,
      content: "SQL → ERD",
      style: {
        fromId: codeWidget.id,
        toId: erdId,
        stroke: "#4262ff",
        strokeWidth: 2.5,
        routing: "curved",
        endArrow: true,
      },
      is_locked: false,
      created_by: persona.userId,
      author_name: persona.name,
    };

    const created = [erdWidget, linkConn];
    const after = [...before, ...created];
    setWidgets(after);
    setSelectedIds([erdId]);
    pushHistory("Generate SQL ERD Diagram", before, after);
    broadcastWidgetsUpsert(created, true);
    void persistWidgetsUpsert(created);
    focusWidgetOnMount(erdId);
    showClipboardFeedback(
      `Diagram ERD berhasil dibuat (${parsed.tableCount} tabel) ✓`
    );
  }

  async function handleClusterStickies() {
    if (!canEdit || clusteringStickies) return;
    const before = widgetsRef.current;
    const selectedStickies = before.filter(
      (w) =>
        selectedIds.includes(w.id) &&
        w.type === "sticky" &&
        !w.is_locked &&
        !w.style.hidden
    );
    const targetStickies =
      selectedStickies.length >= 2
        ? selectedStickies
        : before.filter(
            (w) =>
              w.type === "sticky" &&
              !w.is_locked &&
              !w.style.hidden &&
              (w.page_id || "main") === resolvedActivePageId
          );

    if (targetStickies.length < 2) {
      showClipboardFeedback(
        "Select or add at least 2 sticky notes to cluster by theme."
      );
      return;
    }

    setClusteringStickies(true);
    showClipboardFeedback(
      `Clustering ${targetStickies.length} sticky notes with AI...`
    );

    try {
      const response = await fetch("/api/ai/cluster-stickies", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          boardTitle: board.title,
          items: targetStickies.map((s) => ({
            id: s.id,
            text: s.content || "Note",
          })),
        }),
      });

      if (!response.ok) {
        throw new Error("Cluster API failed");
      }

      const data = (await response.json()) as AffinityClusterResult;
      if (!Array.isArray(data.clusters) || data.clusters.length === 0) {
        throw new Error("Empty clusters");
      }

      const stickyMap = new Map(targetStickies.map((s) => [s.id, s]));
      const originX = Math.min(...targetStickies.map((s) => s.x));
      const originY = Math.min(...targetStickies.map((s) => s.y));
      let maxZ = before.reduce((acc, w) => Math.max(acc, w.z_index), 1);

      const createdFrames: CanvasWidget[] = [];
      const updatedStickyMap = new Map<string, CanvasWidget>();

      const COL_COUNT = 2;
      const CARD_W = 200;
      const CARD_H = 160;
      const GAP = 16;
      const FRAME_PAD = 24;
      const FRAME_GAP = 40;

      let cursorX = originX;
      let maxFrameBottom = originY;

      for (const cluster of data.clusters) {
        const clusterStickies = cluster.itemIds
          .map((id) => stickyMap.get(id))
          .filter((w): w is CanvasWidget => Boolean(w));
        if (clusterStickies.length === 0) continue;

        const cols = Math.min(COL_COUNT, clusterStickies.length);
        const rows = Math.ceil(clusterStickies.length / cols);
        const frameW = FRAME_PAD * 2 + cols * CARD_W + (cols - 1) * GAP;
        const frameH = FRAME_PAD * 2 + rows * CARD_H + (rows - 1) * GAP + 16;
        const frameId = generateUuid();

        const frameWidget: CanvasWidget = {
          id: frameId,
          board_id: board.id,
          page_id: resolvedActivePageId,
          parent_frame_id: null,
          type: "frame",
          x: Math.round(cursorX),
          y: Math.round(originY),
          width: frameW,
          height: frameH,
          rotation: 0,
          z_index: ++maxZ,
          content: cluster.title,
          is_locked: false,
          style: {
            fill: cluster.color || "#eef2ff",
            stroke: "#cbd5e1",
            borderRadius: 16,
            framePadding: FRAME_PAD,
          },
          created_by: persona.userId,
          author_name: persona.name,
        };
        createdFrames.push(frameWidget);

        clusterStickies.forEach((st, idx) => {
          const r = Math.floor(idx / cols);
          const c = idx % cols;
          const nextX = Math.round(cursorX + FRAME_PAD + c * (CARD_W + GAP));
          const nextY = Math.round(
            originY + FRAME_PAD + 12 + r * (CARD_H + GAP)
          );
          updatedStickyMap.set(st.id, {
            ...st,
            parent_frame_id: frameId,
            x: nextX,
            y: nextY,
            width: CARD_W,
            height: CARD_H,
            z_index: ++maxZ,
          });
        });

        cursorX += frameW + FRAME_GAP;
        maxFrameBottom = Math.max(maxFrameBottom, originY + frameH);
      }

      // Create Executive Summary Doc card to the right of all cluster frames
      const summaryDoc: CanvasWidget = {
        id: generateUuid(),
        board_id: board.id,
        page_id: resolvedActivePageId,
        parent_frame_id: null,
        type: "doc",
        x: Math.round(cursorX),
        y: Math.round(originY),
        width: 380,
        height: Math.max(340, Math.min(540, maxFrameBottom - originY)),
        rotation: 0,
        z_index: ++maxZ,
        content: data.executiveSummary?.title || "Brainstorm Synthesis",
        is_locked: false,
        style: {
          fill: "#ffffff",
          stroke: "#d8dce8",
          textColor: "#1c1c1e",
          docData: {
            subtitle: `${updatedStickyMap.size} notes · ${createdFrames.length} themes`,
            blocks: [
              { id: "h1", kind: "heading", text: "Key Themes" },
              ...(data.executiveSummary?.keyThemes ?? []).map((t, i) => ({
                id: `theme-${i}`,
                kind: "callout" as const,
                text: t,
                calloutTone: "info" as const,
              })),
              { id: "h2", kind: "heading", text: "Recommended Next Actions" },
              ...(data.executiveSummary?.nextActions ?? []).map((a, i) => ({
                id: `act-${i}`,
                kind: "todo" as const,
                text: a,
                checked: false,
              })),
            ],
          },
        },
        created_by: persona.userId,
        author_name: persona.name,
      };

      const nextAll = [
        ...before.map((w) => updatedStickyMap.get(w.id) ?? w),
        ...createdFrames,
        summaryDoc,
      ];
      const toSync = [
        ...createdFrames,
        ...Array.from(updatedStickyMap.values()),
        summaryDoc,
      ];

      setWidgets(nextAll);
      setSelectedIds([...createdFrames.map((f) => f.id), summaryDoc.id]);
      pushHistory("AI Cluster Stickies by Theme", before, nextAll);
      broadcastWidgetsUpsert(toSync, true);
      void persistWidgetsUpsert(toSync);
      if (createdFrames[0]) {
        focusWidgetOnMount(createdFrames[0].id);
      }
      showClipboardFeedback(
        `Clustered ${updatedStickyMap.size} notes into ${createdFrames.length} theme frames + synthesis card`
      );
    } catch {
      // Deterministic local fallback if network fails
      const res = clusterStickyWidgetsIntoFrames({
        stickiesToCluster: targetStickies,
        allWidgets: before,
        boardId: board.id,
        userId: persona.userId,
        authorName: persona.name,
      });
      if (res) {
        setWidgets(res.nextAllWidgets);
        setSelectedIds(res.createdFrames.map((f) => f.id));
        pushHistory("Cluster Stickies by Topic", before, res.nextAllWidgets);
        const toSync = [...res.createdFrames, ...res.updatedStickies];
        broadcastWidgetsUpsert(toSync, true);
        void persistWidgetsUpsert(toSync);
        if (res.createdFrames[0]) {
          focusWidgetOnMount(res.createdFrames[0].id);
        }
        showClipboardFeedback(
          `Grouped ${res.updatedStickies.length} sticky notes into ${res.clusterCount} frames`
        );
      }
    } finally {
      setClusteringStickies(false);
    }
  }

  function handleSaveCurrentCameraView(name: string) {
    if (!canEdit) return;
    const cam = cameraRef.current;
    const nextBookmark: CameraViewBookmark = {
      id: generateUuid().slice(0, 10),
      name: name.trim().slice(0, 42),
      x: Math.round(cam.x),
      y: Math.round(cam.y),
      zoom: Number(cam.zoom.toFixed(3)),
      pageId: resolvedActivePageId,
      createdByName: persona.name,
      createdAt: new Date().toISOString(),
    };
    const nextViews = [nextBookmark, ...savedCameraViews].slice(0, 24);
    void handlePatchBoard({
      camera_views: nextViews as unknown as Board["camera_views"],
    });
    showClipboardFeedback(`Saved camera view "${nextBookmark.name}"`);
  }

  function handleDeleteCameraView(viewId: string) {
    if (!canEdit) return;
    const nextViews = savedCameraViews.filter((v) => v.id !== viewId);
    void handlePatchBoard({
      camera_views: nextViews as unknown as Board["camera_views"],
    });
    showClipboardFeedback("Removed saved view");
  }

  function handleJumpToCameraView(view: CameraViewBookmark) {
    if (view.pageId && view.pageId !== resolvedActivePageId) {
      setActivePageId(view.pageId);
    }
    setCamera({ x: view.x, y: view.y, zoom: view.zoom });
    showClipboardFeedback(`Jumped to "${view.name}"`);
  }

  async function handleCopyEmbedSnippet(
    widgetId: string,
    kind: "frame" | "widget"
  ) {
    const origin =
      typeof window !== "undefined" ? window.location.origin : "";
    const embedUrl = `${origin}/embed/${board.id}?${kind}=${encodeURIComponent(widgetId)}`;
    const snippet = `<iframe src="${embedUrl}" width="800" height="500" style="border:1px solid #e4e4e0;border-radius:12px" allowfullscreen></iframe>`;
    await copyTextSafe(snippet);
    showClipboardFeedback(
      board.public_access === "none"
        ? `Copied ${kind} embed code (set board access to public in Share for external viewers)`
        : `Copied isolated ${kind} <iframe> embed code`
    );
  }

  function handleFlipSelectedConnectors() {
    mutateSelectedWidgets("Flip Connector Direction", (w) => {
      if (w.type !== "connector") return w;
      const nextEndX = w.x;
      const nextEndY = w.y;
      const nextStartX = w.style.endX ?? w.x + w.width;
      const nextStartY = w.style.endY ?? w.y + w.height;
      return {
        ...w,
        x: nextStartX,
        y: nextStartY,
        style: {
          ...w.style,
          fromId: w.style.toId ?? null,
          toId: w.style.fromId ?? null,
          endX: nextEndX,
          endY: nextEndY,
        },
      };
    });
    showClipboardFeedback("Flipped connector direction");
  }

  function handleToggleStickyReaction(
    widget: CanvasWidget,
    emoji: string,
    e: React.MouseEvent
  ) {
    e.stopPropagation();
    if (!canEdit && !canComment) return;
    const reactorId = persona.userId || persona.clientId;
    const before = widgetsRef.current;
    const curReactions = widget.style.reactions ?? {};
    const existingList = Array.isArray(curReactions[emoji])
      ? curReactions[emoji]
      : [];
    const hasReacted = existingList.includes(reactorId);
    const nextList = hasReacted
      ? existingList.filter((id) => id !== reactorId)
      : [...existingList, reactorId];

    const nextReactions: Record<string, string[]> = { ...curReactions };
    if (nextList.length === 0) {
      delete nextReactions[emoji];
    } else {
      nextReactions[emoji] = nextList;
    }

    const updated: CanvasWidget = {
      ...widget,
      style: {
        ...widget.style,
        reactions: nextReactions,
      },
    };
    const nextAll = before.map((w) => (w.id === widget.id ? updated : w));
    setWidgets(nextAll);
    broadcastWidgetsUpsert([updated], true);
    void persistWidgetsUpsert([updated]);
    setReactionPickerWidgetId(null);
  }

  function handleSortSelectedStickiesByVotes() {
    if (!canEdit) return;
    const before = widgetsRef.current;
    const stickies = before.filter(
      (w) =>
        selectedIds.includes(w.id) &&
        w.type === "sticky" &&
        !w.is_locked &&
        !w.style.hidden
    );
    if (stickies.length < 2) return;

    const getScore = (w: CanvasWidget) => {
      const reactionTotal = Object.values(w.style.reactions ?? {}).reduce(
        (sum, arr) => sum + (Array.isArray(arr) ? arr.length : 0),
        0
      );
      return (w.style.votes ?? 0) + reactionTotal;
    };

    const sorted = [...stickies].sort((a, b) => getScore(b) - getScore(a));
    const originX = Math.min(...stickies.map((s) => s.x));
    const originY = Math.min(...stickies.map((s) => s.y));
    const cols = Math.min(4, Math.max(2, Math.ceil(Math.sqrt(sorted.length))));
    const gap = 20;
    const cellW = Math.max(200, Math.round(sorted[0].width));
    const cellH = Math.max(160, Math.round(sorted[0].height));

    const updatedMap = new Map<string, CanvasWidget>();
    sorted.forEach((st, idx) => {
      const col = idx % cols;
      const row = Math.floor(idx / cols);
      updatedMap.set(st.id, {
        ...st,
        x: Math.round(originX + col * (cellW + gap)),
        y: Math.round(originY + row * (cellH + gap)),
      });
    });

    const nextAll = before.map((w) => updatedMap.get(w.id) ?? w);
    const changed = Array.from(updatedMap.values());
    setWidgets(nextAll);
    pushHistory("Sort Sticky Notes by Votes", before, nextAll);
    broadcastWidgetsUpsert(changed, true);
    void persistWidgetsUpsert(changed);
    showClipboardFeedback(`Sorted ${changed.length} sticky notes by top votes & reactions`);
  }

  function handleJumpToPeer(peer: LivePresenceUser) {
    const el = viewportRef.current;
    if (!el) return;
    if (peer.camera) {
      setCamera(peer.camera);
    } else if (peer.cursorX !== null && peer.cursorY !== null) {
      const z = cameraRef.current.zoom;
      setCamera({
        zoom: z,
        x: el.clientWidth / 2 - peer.cursorX * z,
        y: el.clientHeight / 2 - peer.cursorY * z,
      });
    }
    showClipboardFeedback(`Jumped to ${peer.name}`);
  }

  function handleApplyFindReplacements(
    updatedBatch: CanvasWidget[],
    summaryLabel: string
  ) {
    if (!canEdit || updatedBatch.length === 0) return;
    const before = widgetsRef.current;
    const map = new Map(updatedBatch.map((u) => [u.id, u]));
    const after = before.map((w) => map.get(w.id) ?? w);
    setWidgets(after);
    pushHistory(summaryLabel, before, after);
    broadcastWidgetsUpsert(updatedBatch, true);
    void persistWidgetsUpsert(updatedBatch);
    showClipboardFeedback(`${summaryLabel} ✓`);
  }

  async function handleInsertTemplate(templateKey: string) {
    if (!canEdit) return;
    setShowTemplatesDrawer(false);
    const tpl = BOARD_TEMPLATES.find((t) => t.key === templateKey);
    if (!tpl || tpl.key === "blank") return;

    const before = widgetsRef.current;
    // Offset new template to the right of existing content
    const maxX = before.reduce((m, w) => Math.max(m, w.x + w.width), 0);
    const maxZ = before.reduce((m, w) => Math.max(m, w.z_index), 0);
    const offsetX = before.length > 0 ? maxX + 120 : 0;

    const built = tpl.buildWidgets(board.id, persona.userId, persona.name);
    const added: CanvasWidget[] = built.map((item, idx) => ({
      id: item.id ?? generateUuid(),
      board_id: board.id,
      parent_frame_id: item.parent_frame_id ?? null,
      type: item.type as CanvasWidget["type"],
      x: (item.x ?? 0) + offsetX,
      y: item.y ?? 0,
      width: item.width ?? 200,
      height: item.height ?? 200,
      rotation: 0,
      z_index: maxZ + idx + 1,
      content: item.content ?? "",
      style: (item.style ?? {}) as CanvasWidget["style"],
      is_locked: false,
      created_by: persona.userId,
      author_name: persona.name,
    }));

    const after = [...before, ...added];
    setWidgets(after);
    pushHistory("Insert Template", before, after);
    broadcastWidgetsUpsert(added, true);
    await persistWidgetsUpsert(added);
    if (added[0]) focusWidgetOnMount(added[0].id);
  }

  async function handleInsertCommunityTemplate(tpl: MarketplaceTemplate) {
    if (!canEdit) return;

    setShowTemplatesDrawer(false);
    const before = widgetsRef.current;
    const maxX = before.reduce((m, w) => Math.max(m, w.x + w.width), 0);
    const maxZ = before.reduce((m, w) => Math.max(m, w.z_index), 0);
    const offsetX = before.length > 0 ? maxX + 120 : 0;

    const { framesInsert, restInsert } = cloneTemplateWidgetsForBoard(
      tpl.widgets_payload,
      board.id,
      persona.userId,
      persona.name,
      { x: offsetX, y: 0 }
    );

    const allInserted = [...framesInsert, ...restInsert].map((item, idx) => ({
      id: item.id ?? generateUuid(),
      board_id: board.id,
      parent_frame_id: item.parent_frame_id ?? null,
      type: item.type as CanvasWidget["type"],
      x: item.x ?? 0,
      y: item.y ?? 0,
      width: item.width ?? 200,
      height: item.height ?? 180,
      rotation: item.rotation ?? 0,
      z_index: maxZ + idx + 1,
      content: item.content ?? "",
      style: (item.style ?? {}) as CanvasWidget["style"],
      is_locked: Boolean(item.is_locked),
      created_by: persona.userId,
      author_name: persona.name,
    }));

    if (allInserted.length === 0) return;
    const after = [...before, ...allInserted];
    setWidgets(after);
    pushHistory(`Insert ${tpl.title}`, before, after);
    broadcastWidgetsUpsert(allInserted, true);
    await persistWidgetsUpsert(allInserted);
    if (allInserted[0]) focusWidgetOnMount(allInserted[0].id);
    showClipboardFeedback(`Template "${tpl.title}" ditambahkan ✓`);
  }

  function handleFitToScreen() {
    const el = viewportRef.current;
    if (!el || widgets.length === 0) {
      setCamera({ x: 80, y: 60, zoom: 1 });
      return;
    }
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    for (const w of widgets) {
      const b = getWidgetBounds(w, widgetMap);
      minX = Math.min(minX, b.x);
      minY = Math.min(minY, b.y);
      maxX = Math.max(maxX, b.x + b.width);
      maxY = Math.max(maxY, b.y + b.height);
    }
    const contentW = Math.max(300, maxX - minX + 160);
    const contentH = Math.max(300, maxY - minY + 160);
    const zoom = Math.min(
      1.25,
      Math.max(
        0.2,
        Math.min(el.clientWidth / contentW, el.clientHeight / contentH)
      )
    );
    setCamera({
      zoom,
      x: el.clientWidth / 2 - ((minX + maxX) / 2) * zoom,
      y: el.clientHeight / 2 - ((minY + maxY) / 2) * zoom,
    });
  }

  function handleExportSvg() {
    setShowExportMenu(false);
    const { svg } = serializeBoardToSvg(board.title, widgets);
    const blob = new Blob([svg], { type: "image/svg+xml;charset=utf-8" });
    downloadBlob(blob, `${slugify(board.title)}.svg`);
  }

  function handleExportPng() {
    setShowExportMenu(false);
    const { svg, width, height } = serializeBoardToSvg(board.title, widgets);
    const img = new Image();
    const svgBlob = new Blob([svg], { type: "image/svg+xml;charset=utf-8" });
    const url = URL.createObjectURL(svgBlob);
    img.onload = () => {
      const scale = 2;
      const canvas = document.createElement("canvas");
      canvas.width = Math.min(8192, width * scale);
      canvas.height = Math.min(8192, height * scale);
      const ctx = canvas.getContext("2d");
      if (ctx) {
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        canvas.toBlob((pngBlob) => {
          if (pngBlob) downloadBlob(pngBlob, `${slugify(board.title)}.png`);
        }, "image/png");
      }
      URL.revokeObjectURL(url);
    };
    img.src = url;
  }

  function handleExportJson() {
    setShowExportMenu(false);
    const payload = {
      version: 1,
      title: board.title,
      exportedAt: new Date().toISOString(),
      widgets,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: "application/json",
    });
    downloadBlob(blob, `${slugify(board.title)}.memo.json`);
  }

  async function handleImportJsonFile(e: React.ChangeEvent<HTMLInputElement>) {
    setShowExportMenu(false);
    const file = e.target.files?.[0];
    if (!file || !canEdit) return;
    try {
      const text = await file.text();
      const pkg = parsePortableTemplateJson(text);
      if (pkg.widgets.length === 0) return;

      const before = widgetsRef.current;
      const maxX = before.reduce((m, w) => Math.max(m, w.x + w.width), 0);
      const maxZ = before.reduce((m, w) => Math.max(m, w.z_index), 0);
      const offsetX = before.length > 0 ? maxX + 120 : 0;

      const { framesInsert, restInsert } = cloneTemplateWidgetsForBoard(
        pkg.widgets,
        board.id,
        persona.userId,
        persona.name,
        { x: offsetX, y: 0 }
      );

      const imported: CanvasWidget[] = [...framesInsert, ...restInsert].map(
        (item, idx) => ({
          id: item.id ?? generateUuid(),
          board_id: board.id,
          parent_frame_id: item.parent_frame_id ?? null,
          type: item.type as CanvasWidget["type"],
          x: item.x ?? 0,
          y: item.y ?? 0,
          width: item.width ?? 200,
          height: item.height ?? 180,
          rotation: item.rotation ?? 0,
          z_index: maxZ + idx + 1,
          content: item.content ?? "",
          style: (item.style ?? {}) as CanvasWidget["style"],
          is_locked: Boolean(item.is_locked),
          created_by: persona.userId,
          author_name: persona.name,
        })
      );

      const after = [...before, ...imported];
      setWidgets(after);
      pushHistory("Import Template JSON", before, after);
      broadcastWidgetsUpsert(imported, true);
      await persistWidgetsUpsert(imported);
      showClipboardFeedback(`Template "${pkg.title}" berhasil di-import ✓`);
    } catch (err) {
      console.error("Failed importing JSON backup:", err);
      showClipboardFeedback("File template .json tidak valid.");
    } finally {
      e.target.value = "";
    }
  }

  function handleUploadImageFiles(e: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files ?? []).filter((f) =>
      f.type.startsWith("image/")
    );
    const targetPoint = pendingUploadWorldRef.current ?? undefined;
    pendingUploadWorldRef.current = null;
    files.forEach((file, idx) => {
      void insertImageBlobAt(file, targetPoint, idx);
    });
    e.target.value = "";
  }

  // ============================================================================
  // Right-Click Context Menu Open & Quick Actions
  // ============================================================================
  function handleOpenContextMenu(
    e: React.MouseEvent,
    explicitWidget?: CanvasWidget | null
  ) {
    const targetEl = e.target as HTMLElement | null;
    const tag = targetEl?.tagName;
    // Allow native browser text menu ONLY when right-clicking an actively focused input/textarea
    if (
      (tag === "INPUT" || tag === "TEXTAREA") &&
      typeof document !== "undefined" &&
      document.activeElement === targetEl
    ) {
      return;
    }

    e.preventDefault();
    e.stopPropagation();
    setShowExportMenu(false);
    setShowGridMenu(false);
    setShowTimerMenu(false);
    setShowFormatsMenu(false);
    setShowTemplatesDrawer(false);
    setFloatingPopover(null);
    setCustomHexDraft(null);

    const el = viewportRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    viewportRectRef.current = {
      left: rect.left,
      top: rect.top,
      width: rect.width,
      height: rect.height,
    };
    const world = screenToWorld(
      e.clientX,
      e.clientY,
      rect.left,
      rect.top,
      cameraRef.current
    );
    const wx = Math.round(world.x);
    const wy = Math.round(world.y);
    lastPointerWorldRef.current = { x: wx, y: wy };

    const rawHit =
      explicitWidget !== undefined
        ? explicitWidget
        : findHitWidgetAtPoint(world.x, world.y);

    // Figma Frame right-click: if right-clicking a child inside an un-drilled Frame (without Ctrl/Cmd), target the Frame!
    let hit = rawHit;
    if (rawHit && rawHit.type !== "frame" && rawHit.parent_frame_id && !e.ctrlKey && !e.metaKey) {
      const parentFrame = widgetMap.get(rawHit.parent_frame_id) ?? null;
      const isDrilled =
        parentFrame !== null &&
        selectedIds.some((id) => {
          if (id === rawHit.id) return true;
          const item = widgetMap.get(id);
          return (
            item !== undefined &&
            item.id !== parentFrame.id &&
            item.parent_frame_id === parentFrame.id
          );
        });
      if (parentFrame && !parentFrame.is_locked && !isDrilled) {
        hit = parentFrame;
      }
    }

    if (hit) {
      if (!selectedIds.includes(hit.id)) {
        setSelectedIds([hit.id]);
      }
      setContextMenu({
        screenX: e.clientX,
        screenY: e.clientY,
        worldX: wx,
        worldY: wy,
        targetWidgetId: hit.id,
      });
    } else {
      setContextMenu({
        screenX: e.clientX,
        screenY: e.clientY,
        worldX: wx,
        worldY: wy,
        targetWidgetId: null,
      });
    }
  }

  async function handleContextPasteAt(worldX: number, worldY: number) {
    if (!canEdit) return;
    const point = { x: worldX, y: worldY };
    lastPointerWorldRef.current = point;

    // 1. Try reading system clipboard directly (works in Secure Contexts like localhost/HTTPS)
    if (
      typeof navigator !== "undefined" &&
      navigator.clipboard &&
      typeof navigator.clipboard.read === "function"
    ) {
      try {
        const items = await navigator.clipboard.read();
        const foundBlobs: Blob[] = [];
        let plainText: string | null = null;

        for (const item of items) {
          const imgMime = item.types.find((t) => t.startsWith("image/"));
          if (imgMime) {
            const blob = await item.getType(imgMime);
            foundBlobs.push(blob);
          } else if (item.types.includes("text/plain") && plainText === null) {
            const textBlob = await item.getType("text/plain");
            plainText = (await textBlob.text()).trim();
          }
        }

        if (foundBlobs.length > 0) {
          foundBlobs.forEach((b, idx) => {
            void insertImageBlobAt(b, point, idx);
          });
          return;
        }

        if (plainText === MEMO_CLIPBOARD_MARKER) {
          if (pasteCopiedBoardWidgets(point)) return;
        } else if (
          plainText &&
          /^(https?:\/\/[^\s"'<>]+\.(?:png|jpe?g|webp|gif|svg)(?:\?[^\s"'<>]*)?|data:image\/)/i.test(
            plainText
          )
        ) {
          await insertImageUrlAt(plainText, point, 0);
          return;
        } else if (plainText && isRichMediaPasteUrl(plainText)) {
          const parsedEmbed = parseRichEmbedUrl(plainText);
          if (parsedEmbed) {
            await handleInsertEmbed(parsedEmbed, point);
            return;
          }
        }
      } catch {
        // Browser may block programmatic clipboard.read() on non-HTTPS LAN or without permission; fall through
      }
    }

    // 2. Fallback to internal copied board widgets (works everywhere including HTTP LAN)
    if (pasteCopiedBoardWidgets(point)) {
      return;
    }

    showClipboardFeedback(
      "Tekan Ctrl+V untuk menempel gambar dari luar ke titik ini"
    );
  }

  function handleQuickCreateStickyAt(worldX: number, worldY: number) {
    if (!canEdit) return;
    const before = widgetsRef.current;
    const maxZ = before.reduce((m, w) => Math.max(m, w.z_index), 0) + 1;
    const wId = generateUuid();
    const width = 210;
    const height = 195;
    const x = Math.round(worldX - width / 2);
    const y = Math.round(worldY - height / 2);
    const parentFrameId = findContainingFrameId(
      { x, y, width, height },
      frames
    );
    const newSticky: CanvasWidget = {
      id: wId,
      board_id: board.id,
      parent_frame_id: parentFrameId,
      type: "sticky",
      x,
      y,
      width,
      height,
      rotation: 0,
      z_index: maxZ,
      content: "",
      style: {
        fill: stickyFill,
        textColor: "#1e293b",
        fontSize: 15,
        votes: 0,
      },
      is_locked: false,
      created_by: persona.userId,
      author_name: persona.name,
    };
    const after = [...before, newSticky];
    setWidgets(after);
    setActiveTool("select");
    startEditingWidget(wId);
    pushHistory("Create Sticky", before, after);
    broadcastWidgetsUpsert([newSticky], true);
    void persistWidgetsUpsert([newSticky]);
  }

  function handleQuickCreateTextAt(worldX: number, worldY: number) {
    if (!canEdit) return;
    const before = widgetsRef.current;
    const maxZ = before.reduce((m, w) => Math.max(m, w.z_index), 0) + 1;
    const wId = generateUuid();
    const width = 280;
    const height = 56;
    const x = Math.round(worldX);
    const y = Math.round(worldY - 18);
    const parentFrameId = findContainingFrameId(
      { x, y, width, height },
      frames
    );
    const newText: CanvasWidget = {
      id: wId,
      board_id: board.id,
      parent_frame_id: parentFrameId,
      type: "text",
      x,
      y,
      width,
      height,
      rotation: 0,
      z_index: maxZ,
      content: "",
      style: {
        textColor: "#0f172a",
        fontSize: 22,
        textAlign: "left",
      },
      is_locked: false,
      created_by: persona.userId,
      author_name: persona.name,
    };
    const after = [...before, newText];
    setWidgets(after);
    setActiveTool("select");
    startEditingWidget(wId);
    pushHistory("Create Text", before, after);
    broadcastWidgetsUpsert([newText], true);
    void persistWidgetsUpsert([newText]);
  }

  function handleQuickCreateShapeAt(worldX: number, worldY: number) {
    if (!canEdit) return;
    const before = widgetsRef.current;
    const maxZ = before.reduce((m, w) => Math.max(m, w.z_index), 0) + 1;
    const wId = generateUuid();
    const width = 190;
    const height = 110;
    const x = Math.round(worldX - width / 2);
    const y = Math.round(worldY - height / 2);
    const parentFrameId = findContainingFrameId(
      { x, y, width, height },
      frames
    );
    const newShape: CanvasWidget = {
      id: wId,
      board_id: board.id,
      parent_frame_id: parentFrameId,
      type: "shape",
      x,
      y,
      width,
      height,
      rotation: 0,
      z_index: maxZ,
      content: "",
      style: {
        variant: shapeVariant,
        fill: "#e0e7ff",
        stroke: "#4f46e5",
        strokeWidth: 2,
        textColor: "#1e1b4b",
        fontSize: 15,
      },
      is_locked: false,
      created_by: persona.userId,
      author_name: persona.name,
    };
    const after = [...before, newShape];
    setWidgets(after);
    setActiveTool("select");
    startEditingWidget(wId);
    pushHistory("Create Shape", before, after);
    broadcastWidgetsUpsert([newShape], true);
    void persistWidgetsUpsert([newShape]);
  }

  function handleQuickCreateSlideFrameAt(worldX: number, worldY: number) {
    if (!canEdit) return;
    const before = widgetsRef.current;
    const wId = generateUuid();
    const width = 960;
    const height = 540;
    const x = Math.round(worldX - width / 2);
    const y = Math.round(worldY - height / 2);
    const newFrame: CanvasWidget = {
      id: wId,
      board_id: board.id,
      parent_frame_id: null,
      type: "frame",
      x,
      y,
      width,
      height,
      rotation: 0,
      z_index: 1,
      content: `Slide ${frames.length + 1}`,
      style: {
        fill: "#ffffff",
        stroke: "#cbd5e1",
        framePadding: 32,
        borderRadius: 12,
        autoHug: false,
      },
      is_locked: false,
      created_by: persona.userId,
      author_name: persona.name,
    };

    const changed: CanvasWidget[] = [newFrame];
    const after = [...before, newFrame].map((w) => {
      if (w.id === wId || w.type === "frame" || w.parent_frame_id) return w;
      const cx = w.x + w.width / 2;
      const cy = w.y + w.height / 2;
      if (cx >= x && cx <= x + width && cy >= y && cy <= y + height) {
        const adopted = { ...w, parent_frame_id: wId };
        changed.push(adopted);
        return adopted;
      }
      return w;
    });

    setWidgets(after);
    setSelectedIds([wId]);
    setActiveTool("select");
    pushHistory("Create Slide Frame", before, after);
    broadcastWidgetsUpsert(changed, true);
    void persistWidgetsUpsert(changed);
  }

  async function handleQuickCreateFormatAt(
    category: FormatCategoryKey,
    presetKey: string,
    worldX: number,
    worldY: number
  ) {
    if (!canEdit) return;
    const before = widgetsRef.current;
    const baseZ = before.reduce((m, w) => Math.max(m, w.z_index), 0);
    const rawCreated = buildFormatPreset(category, presetKey, {
      boardId: board.id,
      originX: Math.round(worldX),
      originY: Math.round(worldY),
      baseZ,
      userId: persona.userId,
      authorName: persona.name,
    });
    if (rawCreated.length === 0) return;

    const created = rawCreated.map((w) =>
      w.type === "frame" || w.parent_frame_id
        ? w
        : {
            ...w,
            parent_frame_id: findContainingFrameId(
              { x: w.x, y: w.y, width: w.width, height: w.height },
              frames
            ),
          }
    );

    const after = [...before, ...created];
    setWidgets(after);
    setSelectedIds(created.map((c) => c.id));
    setActiveTool("select");
    pushHistory(`Add ${category}`, before, after);
    broadcastWidgetsUpsert(created, true);
    await persistWidgetsUpsert(created);
  }

  function handleCopyWidgetLink(widgetId: string) {
    if (typeof window === "undefined") return;
    const link = `${window.location.origin}/board/${board.id}?moveToWidget=${encodeURIComponent(widgetId)}`;
    void copyTextSafe(link);
    showClipboardFeedback("Link langsung ke objek berhasil disalin ✓");
  }

  function handleBringSelectedToFront() {
    const maxZ = widgetsRef.current.reduce((m, w) => Math.max(m, w.z_index), 0);
    let step = 1;
    mutateSelectedWidgets("Bring to Front", (w) =>
      w.type === "frame" ? w : { ...w, z_index: maxZ + step++ }
    );
  }

  function handleSendSelectedToBack() {
    const minNonFrameZ = widgetsRef.current
      .filter((w) => w.type !== "frame")
      .reduce((m, w) => Math.min(m, w.z_index), 10);
    const nextBackZ = Math.max(2, minNonFrameZ - 1);
    mutateSelectedWidgets("Send to Back", (w) =>
      w.type === "frame" ? w : { ...w, z_index: nextBackZ }
    );
  }

  function handleCycleBackground() {
    const order: Array<"dots" | "grid" | "blank"> = ["dots", "grid", "blank"];
    const nextBg =
      order[
        (order.indexOf(board.background_style as "dots" | "grid" | "blank") +
          1) %
          order.length
      ];
    void handlePatchBoard({ background_style: nextBg });
  }

  function handleCanvasDragOver(e: React.DragEvent<HTMLDivElement>) {
    if (!canEdit) return;
    if (Array.from(e.dataTransfer.types).includes("Files")) {
      e.preventDefault();
      e.dataTransfer.dropEffect = "copy";
      if (!isDraggingImageOver) setIsDraggingImageOver(true);
    }
  }

  function handleCanvasDragLeave(e: React.DragEvent<HTMLDivElement>) {
    if (e.currentTarget === e.target) {
      setIsDraggingImageOver(false);
    }
  }

  function handleCanvasDrop(e: React.DragEvent<HTMLDivElement>) {
    e.preventDefault();
    setIsDraggingImageOver(false);
    if (!canEdit) return;
    const allFiles = Array.from(e.dataTransfer.files ?? []);
    if (allFiles.length === 0) return;

    const imageFiles = allFiles.filter((f) => f.type.startsWith("image/"));
    const pdfFiles = allFiles.filter(
      (f) =>
        f.type === "application/pdf" || f.name.toLowerCase().endsWith(".pdf")
    );
    const csvFiles = allFiles.filter((f) => {
      const lower = f.name.toLowerCase();
      return (
        lower.endsWith(".csv") ||
        lower.endsWith(".tsv") ||
        f.type === "text/csv" ||
        f.type === "text/tab-separated-values"
      );
    });
    const markdownFiles = allFiles.filter((f) => {
      const lower = f.name.toLowerCase();
      return (
        lower.endsWith(".md") ||
        lower.endsWith(".markdown") ||
        lower.endsWith(".txt")
      );
    });
    const excalidrawFiles = allFiles.filter((f) => {
      const lower = f.name.toLowerCase();
      return lower.endsWith(".excalidraw") || lower.endsWith(".excalidraw.json");
    });

    if (
      imageFiles.length === 0 &&
      pdfFiles.length === 0 &&
      csvFiles.length === 0 &&
      markdownFiles.length === 0 &&
      excalidrawFiles.length === 0
    ) {
      return;
    }

    const rect = viewportRectRef.current;
    const dropWorld = screenToWorld(
      e.clientX,
      e.clientY,
      rect.left,
      rect.top,
      cameraRef.current
    );
    const point = { x: Math.round(dropWorld.x), y: Math.round(dropWorld.y) };
    lastPointerWorldRef.current = point;

    imageFiles.forEach((file, idx) => {
      void insertImageBlobAt(file, point, idx);
    });

    // Multi-page PDF -> Rasterize pages into individual annotatable image cards inside a Frame
    pdfFiles.forEach((pdfFile, idx) => {
      showClipboardFeedback(`Extracting pages from "${pdfFile.name}"...`);
      void extractPdfPagesClient(pdfFile, 12)
        .then(async (pages) => {
          if (pages.length === 0) throw new Error("No pages extracted");
          const before = widgetsRef.current;
          let maxZ = before.reduce((acc, w) => Math.max(acc, w.z_index), 1);
          const GAP = 24;
          const PAD = 28;
          const cols = Math.min(3, pages.length);
          const rows = Math.ceil(pages.length / cols);
          const cardW = pages[0].width;
          const cardH = Math.max(...pages.map((p) => p.height));
          const frameW = PAD * 2 + cols * cardW + (cols - 1) * GAP;
          const frameH = PAD * 2 + rows * cardH + (rows - 1) * GAP + 12;
          const baseX = point.x + idx * 48;
          const baseY = point.y + idx * 48;
          const frameId = generateUuid();

          const frameWidget: CanvasWidget = {
            id: frameId,
            board_id: board.id,
            page_id: resolvedActivePageId,
            parent_frame_id: null,
            type: "frame",
            x: baseX,
            y: baseY,
            width: frameW,
            height: frameH,
            rotation: 0,
            z_index: ++maxZ,
            content: `${pdfFile.name.replace(/\.pdf$/i, "")} (${pages.length}p)`,
            is_locked: false,
            style: {
              fill: "#f8fafc",
              stroke: "#cbd5e1",
              borderRadius: 16,
              framePadding: PAD,
            },
            created_by: persona.userId,
            author_name: persona.name,
          };

          const pageWidgetsToAdd: CanvasWidget[] = [];
          for (let pIdx = 0; pIdx < pages.length; pIdx++) {
            const pg = pages[pIdx];
            let imageUrl = pg.dataUrl;
            if (pg.blob) {
              const path = `pdf-pages/${board.id}/${generateUuid()}.webp`;
              const { error: upErr } = await supabase.storage
                .from("board-assets")
                .upload(path, pg.blob, {
                  cacheControl: "3600",
                  upsert: true,
                  contentType: "image/webp",
                });
              if (!upErr) {
                const { data: pub } = supabase.storage
                  .from("board-assets")
                  .getPublicUrl(path);
                if (pub?.publicUrl) imageUrl = pub.publicUrl;
              }
            }
            const r = Math.floor(pIdx / cols);
            const c = pIdx % cols;
            pageWidgetsToAdd.push({
              id: generateUuid(),
              board_id: board.id,
              page_id: resolvedActivePageId,
              parent_frame_id: frameId,
              type: "image",
              x: baseX + PAD + c * (cardW + GAP),
              y: baseY + PAD + 8 + r * (cardH + GAP),
              width: pg.width,
              height: pg.height,
              rotation: 0,
              z_index: ++maxZ,
              content: `${pdfFile.name} · Page ${pg.pageNumber}`,
              is_locked: false,
              style: {
                imageUrl,
                imageBorderRadius: 10,
                imageShadow: true,
              },
              created_by: persona.userId,
              author_name: persona.name,
            });
          }

          const created = [frameWidget, ...pageWidgetsToAdd];
          const nextAll = [...widgetsRef.current, ...created];
          setWidgets(nextAll);
          setSelectedIds([frameId]);
          pushHistory(`Import PDF (${pages.length} pages)`, before, nextAll);
          broadcastWidgetsUpsert(created, true);
          void persistWidgetsUpsert(created);
          showClipboardFeedback(
            `Imported ${pages.length} PDF page${pages.length === 1 ? "" : "s"} onto canvas`
          );
        })
        .catch(() => {
          // Graceful fallback to embedded PDF card
          void uploadPdfForBoardEmbed(supabase, board.id, pdfFile)
            .then((parsed) =>
              handleInsertEmbed(parsed, {
                x: point.x + idx * 36,
                y: point.y + idx * 36,
              })
            )
            .catch(() => {
              showClipboardFeedback("Failed to import PDF file.");
            });
        });
    });

    // CSV -> Native Miro Table View
    csvFiles.forEach((csvFile, idx) => {
      void csvFile
        .text()
        .then((txt) => {
          const before = widgetsRef.current;
          const maxZ = before.reduce((acc, w) => Math.max(acc, w.z_index), 1);
          const created = buildWidgetsFromCsv(txt, csvFile.name, {
            boardId: board.id,
            pageId: resolvedActivePageId,
            originX: point.x + idx * 44,
            originY: point.y + idx * 44,
            startZIndex: maxZ + 1,
            userId: persona.userId,
            authorName: persona.name,
          });
          if (created.length === 0) {
            void handleImportCsvFileAt(csvFile, {
              x: point.x + idx * 44,
              y: point.y + idx * 44,
            });
            return;
          }
          const nextAll = [...before, ...created];
          setWidgets(nextAll);
          setSelectedIds(created.map((w) => w.id));
          pushHistory(`Import CSV "${csvFile.name}"`, before, nextAll);
          broadcastWidgetsUpsert(created, true);
          void persistWidgetsUpsert(created);
          showClipboardFeedback(`Imported "${csvFile.name}" as interactive table`);
        })
        .catch(() => {
          showClipboardFeedback("Failed to read CSV file.");
        });
    });

    // Markdown / Text -> Structured Doc Card
    markdownFiles.forEach((mdFile, idx) => {
      void mdFile
        .text()
        .then((txt) => {
          const before = widgetsRef.current;
          const maxZ = before.reduce((acc, w) => Math.max(acc, w.z_index), 1);
          const created = buildWidgetsFromMarkdown(txt, mdFile.name, {
            boardId: board.id,
            pageId: resolvedActivePageId,
            originX: point.x + idx * 44,
            originY: point.y + idx * 44,
            startZIndex: maxZ + 1,
            userId: persona.userId,
            authorName: persona.name,
          });
          if (created.length === 0) return;
          const nextAll = [...before, ...created];
          setWidgets(nextAll);
          setSelectedIds(created.map((w) => w.id));
          pushHistory(`Import Markdown "${mdFile.name}"`, before, nextAll);
          broadcastWidgetsUpsert(created, true);
          void persistWidgetsUpsert(created);
          showClipboardFeedback(`Imported "${mdFile.name}" as Doc card`);
        })
        .catch(() => {
          showClipboardFeedback("Failed to import Markdown file.");
        });
    });

    // Excalidraw JSON -> Native editable shapes, text, arrows & pen strokes
    excalidrawFiles.forEach((exFile, idx) => {
      void exFile
        .text()
        .then((txt) => {
          const before = widgetsRef.current;
          const maxZ = before.reduce((acc, w) => Math.max(acc, w.z_index), 1);
          const created = buildWidgetsFromExcalidraw(txt, {
            boardId: board.id,
            pageId: resolvedActivePageId,
            originX: point.x + idx * 60,
            originY: point.y + idx * 60,
            startZIndex: maxZ + 1,
            userId: persona.userId,
            authorName: persona.name,
          });
          if (created.length === 0) {
            showClipboardFeedback("No drawable elements found in Excalidraw file.");
            return;
          }
          const nextAll = [...before, ...created];
          setWidgets(nextAll);
          setSelectedIds(created.map((w) => w.id));
          pushHistory(`Import Excalidraw "${exFile.name}"`, before, nextAll);
          broadcastWidgetsUpsert(created, true);
          void persistWidgetsUpsert(created);
          showClipboardFeedback(
            `Converted ${created.length} Excalidraw elements onto Memo canvas`
          );
        })
        .catch(() => {
          showClipboardFeedback("Invalid Excalidraw JSON file.");
        });
    });
  }

  async function handleRequestEditorUpgrade() {
    if (!persona.userId || !persona.email) {
      router.push(`/login?next=${encodeURIComponent(`/board/${board.id}`)}`);
      return;
    }
    setEditRequested(true);
    await supabase.from("board_access_requests").upsert(
      {
        board_id: board.id,
        requester_id: persona.userId,
        requester_email: persona.email.toLowerCase(),
        requested_role: "editor",
        message: "Meminta upgrade hak akses menjadi Editor dari dalam board.",
        status: "pending",
      },
      { onConflict: "board_id,requester_id" }
    );
    if (board.owner_id && board.owner_id !== persona.userId) {
      await supabase.from("notifications").insert({
        recipient_id: board.owner_id,
        actor_id: persona.userId,
        actor_name: persona.name,
        board_id: board.id,
        team_id: board.team_id,
        kind: "access_request",
        title: `${persona.name} meminta akses Edit di "${board.title}"`,
        body: `Buka menu Share di board untuk menyetujui permintaan (${persona.email}).`,
        link_url: `/board/${board.id}`,
      });
    }
  }

  // ============================================================================
  // Viewport Culling & Scene Graph Ordering
  // ============================================================================
  const visibleWorldRect = useMemo<Rect>(() => {
    const pad = 1200 / camera.zoom;
    return {
      x: -camera.x / camera.zoom - pad,
      y: -camera.y / camera.zoom - pad,
      width: viewportSize.width / camera.zoom + pad * 2,
      height: viewportSize.height / camera.zoom + pad * 2,
    };
  }, [camera, viewportSize]);

  const culledWidgets = useMemo(() => {
    const selSet = new Set(selectedIds);
    const visibleItems = pageWidgets.filter((w) => {
      if (w.style.hidden) return false;
      if (w.parent_frame_id) {
        const parent = widgetMap.get(w.parent_frame_id);
        if (parent?.style.hidden) return false;
      }
      return true;
    });
    // Keep all widgets stably mounted when board has <= 350 items so zero DOM nodes mount/unmount during panning
    const list =
      visibleItems.length <= 350
        ? visibleItems
        : visibleItems.filter(
            (w) =>
              selSet.has(w.id) ||
              w.id === editingWidgetId ||
              rectsIntersect(visibleWorldRect, getWidgetBounds(w, widgetMap))
          );
    return [...list].sort((a, b) => {
      if (a.type === "frame" && b.type !== "frame") return -1;
      if (a.type !== "frame" && b.type === "frame") return 1;
      return a.z_index - b.z_index;
    });
  }, [pageWidgets, selectedIds, editingWidgetId, visibleWorldRect, widgetMap]);

  // Compute CSS clip-path for child widgets inside a Frame with Figma `Clip Content` enabled
  const computeChildClipInfo = useCallback(
    (
      w: CanvasWidget,
      isEditing: boolean
    ): { completelyClipped: boolean; clipPath?: string } => {
      if (w.type === "frame" || !w.parent_frame_id || isEditing) {
        return { completelyClipped: false };
      }
      const parentFrame = widgetMap.get(w.parent_frame_id);
      if (!parentFrame || parentFrame.type !== "frame" || !parentFrame.style.clipContent) {
        return { completelyClipped: false };
      }
      const topClip = Math.max(0, Math.round(parentFrame.y - w.y));
      const leftClip = Math.max(0, Math.round(parentFrame.x - w.x));
      const rightClip = Math.max(
        0,
        Math.round(w.x + w.width - (parentFrame.x + parentFrame.width))
      );
      const bottomClip = Math.max(
        0,
        Math.round(w.y + w.height - (parentFrame.y + parentFrame.height))
      );
      if (
        topClip === 0 &&
        leftClip === 0 &&
        rightClip === 0 &&
        bottomClip === 0
      ) {
        return { completelyClipped: false };
      }
      if (
        topClip + bottomClip >= Math.max(36, w.height) ||
        leftClip + rightClip >= Math.max(36, w.width)
      ) {
        return { completelyClipped: true };
      }
      return {
        completelyClipped: false,
        clipPath: `inset(${topClip}px ${rightClip}px ${bottomClip}px ${leftClip}px)`,
      };
    },
    [widgetMap]
  );

  // Finite SVG bounding box for connectors, pen strokes & Frame Prototype Flow Arrows (prevents Chromium 1x1 overflow-visible SVG GPU tile blink)
  const vectorLayerBounds = useMemo<Rect>(() => {
    let minX = -1000;
    let minY = -1000;
    let maxX = 2400;
    let maxY = 1800;
    for (const w of widgets) {
      if (
        w.type !== "connector" &&
        w.type !== "pen" &&
        w.type !== "frame" &&
        !w.style.prototypeTargetFrameId
      ) {
        continue;
      }
      const b = getWidgetBounds(w, widgetMap);
      minX = Math.min(minX, b.x - 450);
      minY = Math.min(minY, b.y - 450);
      maxX = Math.max(maxX, b.x + b.width + 450);
      maxY = Math.max(maxY, b.y + b.height + 450);
    }
    if (activeFrameFlowDrag) {
      minX = Math.min(minX, activeFrameFlowDrag.currentX - 450);
      minY = Math.min(minY, activeFrameFlowDrag.currentY - 450);
      maxX = Math.max(maxX, activeFrameFlowDrag.currentX + 450);
      maxY = Math.max(maxY, activeFrameFlowDrag.currentY + 450);
    }
    return {
      x: Math.floor(minX),
      y: Math.floor(minY),
      width: Math.max(2000, Math.ceil(maxX - minX)),
      height: Math.max(1600, Math.ceil(maxY - minY)),
    };
  }, [activeFrameFlowDrag, widgets, widgetMap]);

  // Peer selections map: widgetId -> peer color & name
  const peerSelectionByWidget = useMemo(() => {
    const map = new Map<string, { color: string; name: string }>();
    Object.values(peers).forEach((p) => {
      (p.selectedIds ?? []).forEach((id) => {
        map.set(id, { color: p.color, name: p.name });
      });
    });
    return map;
  }, [peers]);

  const primarySelected =
    selectedIds.length > 0 ? widgetMap.get(selectedIds[0]) ?? null : null;

  const selectedWidgetsList = useMemo(
    () =>
      selectedIds
        .map((id) => widgetMap.get(id))
        .filter((w): w is CanvasWidget => Boolean(w)),
    [selectedIds, widgetMap]
  );

  const activeBoardTheme = useMemo(
    () => resolveBoardTheme(board.canvas_theme),
    [board.canvas_theme]
  );

  const selectionMath = useMemo(
    () => computeSelectionMath(selectedWidgetsList),
    [selectedWidgetsList]
  );

  const hasGroupedInSelection = useMemo(
    () => selectedIds.some((id) => Boolean(widgetMap.get(id)?.style.groupId)),
    [selectedIds, widgetMap]
  );

  const pendingRequestCount = accessRequests.filter(
    (r) => r.status === "pending"
  ).length;

  const rootComments = useMemo(
    () => comments.filter((c) => !c.parent_id && !c.resolved),
    [comments]
  );

  const peerList = Object.values(peers);

  return (
    <div
      style={{ backgroundColor: activeBoardTheme.canvasBg }}
      className={`fixed inset-0 overflow-hidden text-[#1c1c1e] select-none flex flex-col transition-colors duration-200 ${activeBoardTheme.rootClass} ${zenMode ? "memo-zen-mode" : ""}`}
    >
      {/* Zen Focus Mode Exit Pill */}
      {zenMode && (
        <button
          type="button"
          onClick={() => setZenMode(false)}
          className="memo-zen-exit-pill miro-island fixed top-3 right-3 z-50 h-8 px-3 rounded-full text-[11.5px] font-semibold inline-flex items-center gap-1.5 shadow-md cursor-pointer opacity-80 hover:opacity-100 transition"
          title="Exit Zen Focus Mode (\)"
        >
          <Eye className="w-3.5 h-3.5 text-[#3859ff]" />
          <span>Exit Zen</span>
          <kbd className="px-1 py-0.2 rounded bg-black/8 text-[10px] font-mono">\</kbd>
        </button>
      )}
      {/* Miro-Style Seamless Board Loading & Hydration Reveal Transition */}
      <AnimatePresence>
        {boardRevealStage !== "done" && (
          <BoardLoadingScreen
            boardTitle={board.title}
            subtitle="Preparing canvas..."
            phase={boardRevealStage === "finishing" ? "finishing" : "fetching"}
            compact={embedViewOnly}
          />
        )}
      </AnimatePresence>

      {/* Hidden File Input for JSON Import & Image Upload */}
      <input
        ref={importInputRef}
        type="file"
        accept=".json"
        onChange={handleImportJsonFile}
        className="hidden"
      />
      <input
        ref={imageInputRef}
        type="file"
        accept="image/*"
        multiple
        onChange={handleUploadImageFiles}
        className="hidden"
      />

      {/* ========================================================================
          1. TOP MIRO CHROME BAR (Board Bar Left + Collaboration Bar Right)
         ======================================================================== */}
      {!embedViewOnly && (
        <header className="absolute top-2 sm:top-3 left-2 sm:left-3 right-2 sm:right-3 z-30 pointer-events-none flex items-center justify-between gap-1.5 sm:gap-3">
          {/* Top-Left Miro Board Bar */}
          <div className="pointer-events-auto miro-island rounded-[10px] h-10 sm:h-11 px-1.5 sm:px-2.5 flex items-center gap-1 sm:gap-1.5 min-w-0 shrink">
            <Link
              href={persona.isVisitor ? "/" : "/dashboard"}
              title="Back to Dashboard"
              className="px-1 sm:px-1.5 py-1 rounded-[7px] hover:bg-[#f2f2f3] transition flex items-center shrink-0"
            >
              <span className="sm:hidden flex items-center">
                <MiroBrandLogo size="sm" showWordmark={false} />
              </span>
              <span className="hidden sm:flex items-center">
                <MiroBrandLogo size="sm" showWordmark />
              </span>
            </Link>

            {!persona.isVisitor && siblingBoards.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  setShowLayersPanel(false);
                  setShowSpaceSidebar((o) => !o);
                }}
                title="Open Space & Board Switcher"
                className={`hidden sm:flex w-8 h-8 rounded-[7px] items-center justify-center transition cursor-pointer ${
                  showSpaceSidebar
                    ? "bg-[#e8ecff] text-[#4262ff]"
                    : "text-[#1c1c1e] hover:bg-[#f2f2f3]"
                }`}
              >
                <LayoutPanelLeft className="w-[17px] h-[17px]" />
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                setShowSpaceSidebar(false);
                setShowLayersPanel((o) => !o);
              }}
              title="Figma Layers Panel (Alt+1)"
              className={`h-8 px-1.5 sm:px-2 rounded-[7px] inline-flex items-center gap-1.5 text-[12px] font-semibold transition cursor-pointer shrink-0 ${
                showLayersPanel
                  ? "bg-[#e8ecff] text-[#4262ff]"
                  : "text-[#1c1c1e] hover:bg-[#f2f2f3]"
              }`}
            >
              <Layers className="w-4 h-4" />
              <span className="hidden sm:inline">Layers</span>
            </button>

            <div className="h-5 w-px bg-[#e6e6e6] mx-0.5 shrink-0" />

            {editingTitle && (canEdit || isOwnerOrAdmin) ? (
              <input
                type="text"
                autoFocus
                value={titleInput}
                onChange={(e) => setTitleInput(e.target.value)}
                onBlur={() => {
                  setEditingTitle(false);
                  if (titleInput.trim()) {
                    void handlePatchBoard({ title: titleInput.trim() });
                  }
                }}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    setEditingTitle(false);
                    if (titleInput.trim()) {
                      void handlePatchBoard({ title: titleInput.trim() });
                    }
                  }
                }}
                className="px-2 py-0.5 text-[14px] font-semibold rounded-[6px] border border-[#4262ff] focus:outline-none w-48"
              />
            ) : (
              <button
                type="button"
                onClick={() => {
                  if (canEdit || isOwnerOrAdmin) setEditingTitle(true);
                }}
                className="px-1.5 sm:px-2 py-1 rounded-[6px] hover:bg-[#f2f2f3] text-[13px] sm:text-[14px] font-semibold text-[#1c1c1e] truncate max-w-[84px] min-[380px]:max-w-[120px] sm:max-w-[240px] cursor-pointer"
              >
                {board.title}
              </button>
            )}

            {currentSpace && (
              <span className="hidden md:inline-flex items-center gap-1 px-2 py-0.5 rounded-[6px] bg-[#f2f2f3] text-[11px] font-medium text-[#656b81]">
                <span>{currentSpace.icon}</span>
                <span className="max-w-[110px] truncate">
                  {currentSpace.name}
                </span>
              </span>
            )}

            {/* Multi-Page Switcher Pill (Figma-style Pages inside 1 Board) */}
            <BoardPagesMenu
              pages={boardPages}
              activePageId={resolvedActivePageId}
              widgetCountByPage={widgetCountByPage}
              canEdit={canEdit}
              onSelectPage={(pid) => {
                setSelectedIds([]);
                setEditingWidgetId(null);
                setActivePageId(pid);
              }}
              onAddPage={(customName) => {
                const newId = `pg-${generateUuid().slice(0, 8)}`;
                const nextPages: BoardPageDef[] = [
                  ...boardPages,
                  {
                    id: newId,
                    name: customName || `Page ${boardPages.length + 1}`,
                  },
                ];
                setSelectedIds([]);
                setEditingWidgetId(null);
                setActivePageId(newId);
                void handlePatchBoard({
                  pages: nextPages as unknown as NonNullable<Json>,
                });
                showClipboardFeedback(`Created ${nextPages[nextPages.length - 1].name} ✓`);
              }}
              onRenamePage={(pid, nextName) => {
                const nextPages = boardPages.map((p) =>
                  p.id === pid ? { ...p, name: nextName } : p
                );
                void handlePatchBoard({
                  pages: nextPages as unknown as NonNullable<Json>,
                });
              }}
              onDuplicatePage={(pid) => {
                const srcPage = boardPages.find((p) => p.id === pid);
                if (!srcPage) return;
                const newId = `pg-${generateUuid().slice(0, 8)}`;
                const nextPages: BoardPageDef[] = [
                  ...boardPages,
                  { id: newId, name: `${srcPage.name} Copy` },
                ];
                const sourceItems = widgetsRef.current.filter(
                  (w) => (w.page_id || "main") === pid
                );
                const idMap = new Map<string, string>();
                for (const item of sourceItems) {
                  idMap.set(item.id, generateUuid());
                }
                const cloned: CanvasWidget[] = sourceItems.map((item) => ({
                  ...item,
                  id: idMap.get(item.id)!,
                  page_id: newId,
                  parent_frame_id:
                    item.parent_frame_id && idMap.has(item.parent_frame_id)
                      ? idMap.get(item.parent_frame_id)!
                      : null,
                  style: {
                    ...item.style,
                    fromId:
                      item.style.fromId && idMap.has(item.style.fromId)
                        ? idMap.get(item.style.fromId)!
                        : item.style.fromId,
                    toId:
                      item.style.toId && idMap.has(item.style.toId)
                        ? idMap.get(item.style.toId)!
                        : item.style.toId,
                  },
                }));
                setActivePageId(newId);
                setSelectedIds([]);
                if (cloned.length > 0) {
                  setWidgets((prev) => [...prev, ...cloned]);
                  broadcastWidgetsUpsert(cloned, true);
                  void persistWidgetsUpsert(cloned);
                }
                void handlePatchBoard({
                  pages: nextPages as unknown as NonNullable<Json>,
                });
                showClipboardFeedback(`Duplicated ${srcPage.name} ✓`);
              }}
              onDeletePage={(pid) => {
                if (boardPages.length <= 1) return;
                const nextPages = boardPages.filter((p) => p.id !== pid);
                const toDeleteIds = widgetsRef.current
                  .filter((w) => (w.page_id || "main") === pid)
                  .map((w) => w.id);
                if (resolvedActivePageId === pid) {
                  setActivePageId(nextPages[0]?.id ?? "main");
                  setSelectedIds([]);
                }
                if (toDeleteIds.length > 0) {
                  const delSet = new Set(toDeleteIds);
                  setWidgets((prev) => prev.filter((w) => !delSet.has(w.id)));
                  void persistWidgetsDelete(toDeleteIds);
                }
                void handlePatchBoard({
                  pages: nextPages as unknown as NonNullable<Json>,
                });
                showClipboardFeedback("Page deleted");
              }}
            />

            {/* Board Grid Settings Popover */}
            {canEdit && (
              <div className="relative hidden sm:flex items-center shrink-0">
                <button
                  type="button"
                  title="Board Grid Settings"
                  onClick={() => {
                    setShowTimerMenu(false);
                    setShowExportMenu(false);
                    setShowGridMenu((o) => !o);
                  }}
                  className={`w-8 h-8 rounded-[7px] flex items-center justify-center transition cursor-pointer ${
                    showGridMenu
                      ? "bg-[#e8ecff] text-[#4262ff]"
                      : "text-[#1c1c1e] hover:bg-[#f2f2f3]"
                  }`}
                >
                  <SlidersHorizontal className="w-4 h-4" />
                </button>

                <AnimatePresence>
                  {showGridMenu && (
                    <motion.div
                      initial={{ opacity: 0, y: -6, scale: 0.96 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: -4, scale: 0.97 }}
                      transition={{ type: "spring", stiffness: 480, damping: 30 }}
                      className="absolute left-0 top-11 z-40 w-48 rounded-[14px] miro-popover p-1.5 text-[13px] space-y-0.5"
                    >
                      <p className="px-2.5 py-1 text-[10.5px] font-semibold uppercase tracking-wider text-[#787b86]">
                        Board Grid
                      </p>
                      {(
                        [
                          { key: "grid", label: "Line grid (Miro)" },
                          { key: "dots", label: "Dot grid" },
                          { key: "blank", label: "No grid (Blank)" },
                        ] as const
                      ).map((opt) => (
                        <button
                          key={opt.key}
                          type="button"
                          onClick={() => {
                            setShowGridMenu(false);
                            void handlePatchBoard({ background_style: opt.key });
                          }}
                          className="w-full flex items-center justify-between px-2.5 py-2 rounded-[8px] hover:bg-[#f2f2f3] font-medium text-[#1c1c1e] cursor-pointer"
                        >
                          <span className="flex items-center gap-2">
                            <Grid3x3 className="w-3.5 h-3.5 text-[#656b81]" />
                            <span>{opt.label}</span>
                          </span>
                          {board.background_style === opt.key && (
                            <Check className="w-3.5 h-3.5 text-[#4262ff]" />
                          )}
                        </button>
                      ))}

                      <div className="my-1.5 border-t border-[#ecece9]" />
                      <p className="px-2.5 py-1 text-[10.5px] font-semibold uppercase tracking-wider text-[#787b86]">
                        Canvas Theme
                      </p>
                      <div className="px-2 pb-1.5 grid grid-cols-5 gap-1.5">
                        {BOARD_THEME_LIST.map((th) => {
                          const isCurrent = activeBoardTheme.id === th.id;
                          return (
                            <button
                              key={th.id}
                              type="button"
                              title={th.label}
                              onClick={() => {
                                void handlePatchBoard({ canvas_theme: th.id });
                                recordBoardAudit(
                                  "theme.changed",
                                  "board",
                                  `Switched canvas theme to ${th.label}`
                                );
                              }}
                              style={{
                                backgroundColor: th.swatchBg,
                                borderColor: isCurrent
                                  ? "#4262ff"
                                  : th.swatchBorder,
                              }}
                              className={`h-7 rounded-lg border-2 transition cursor-pointer flex items-center justify-center ${
                                isCurrent ? "ring-2 ring-[#4262ff]/35" : ""
                              }`}
                            >
                              {isCurrent && (
                                <Check
                                  className={`w-3.5 h-3.5 ${th.isDark ? "text-white" : "text-[#4262ff]"}`}
                                />
                              )}
                            </button>
                          );
                        })}
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            )}

            {/* Quiet Sync Status Indicator */}
            {canEdit && (
              <span
                title={
                  syncStatus === "offline"
                    ? `Offline: ${pendingOutboxCount} changes queued locally`
                    : syncStatus === "saving"
                      ? "Saving changes..."
                      : "All changes saved"
                }
                className={`hidden sm:inline-flex items-center gap-1.5 px-2 py-0.5 rounded-[5px] text-[11px] font-medium transition ${
                  syncStatus === "offline"
                    ? "bg-[#f3f3f1] text-[#1c1c1e] border border-[#dcdcd8]"
                    : "text-[#8e8e93]"
                }`}
              >
                {syncStatus === "offline" ? (
                  <>
                    <WifiOff className="w-3 h-3 shrink-0" />
                    <span>
                      Offline
                      {pendingOutboxCount > 0 ? ` (${pendingOutboxCount})` : ""}
                    </span>
                  </>
                ) : syncStatus === "saving" ? (
                  <>
                    <Loader2 className="w-3 h-3 animate-spin shrink-0" />
                    <span>Saving</span>
                  </>
                ) : (
                  <>
                    <span className="w-1.5 h-1.5 rounded-full bg-[#8e8e93]/60 shrink-0" />
                    <span>Saved</span>
                  </>
                )}
              </span>
            )}

            {/* Role Status Pill & Request Editor Rights Trigger */}
            {!canEdit ? (
              <div className="flex items-center gap-1.5">
                <span className="px-2 py-0.5 rounded-[6px] bg-[#f2f2f3] text-[#656b81] text-[11px] font-semibold capitalize">
                  {effectiveRole} only
                </span>
                {editRequested ? (
                  <span className="px-2 py-0.5 rounded-[6px] bg-emerald-50 text-emerald-700 text-[11px] font-semibold">
                    Request Sent ✓
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={handleRequestEditorUpgrade}
                    className="px-2.5 py-1 rounded-[7px] bg-[#e8ecff] hover:bg-[#dce2ff] text-[#4262ff] text-[11px] font-semibold transition cursor-pointer"
                  >
                    Request edit access
                  </button>
                )}
              </div>
            ) : null}
          </div>

          {/* Top-Right Miro Collaboration & Facilitation Bar */}
          <div className="pointer-events-auto miro-island rounded-[10px] h-10 sm:h-11 px-1.5 sm:px-2 flex items-center gap-0.5 whitespace-nowrap shrink-0">
            {/* Zone 1: Facilitation & Board Utility Icons (Uniform 32x32 buttons) */}
            <button
              type="button"
              onClick={() => setShowCommandPalette(true)}
              title="Search & Command Palette (Ctrl+K)"
              className="hidden sm:flex w-8 h-8 rounded-[7px] items-center justify-center text-[#1c1c1e] hover:bg-[#f2f2f3] transition cursor-pointer shrink-0"
            >
              <Search className="w-[17px] h-[17px]" />
            </button>

            <div
              className={`relative ${
                timerRemainingSec !== null && timerRemainingSec > 0
                  ? "flex"
                  : "hidden md:flex"
              } items-center shrink-0`}
            >
              <button
                type="button"
                onClick={() => {
                  if (!canEdit) return;
                  setShowGridMenu(false);
                  setShowExportMenu(false);
                  setShowTimerMenu((o) => !o);
                }}
                title="Timer"
                className={`h-8 ${
                  timerRemainingSec !== null && timerRemainingSec > 0
                    ? "px-2 bg-[#ffd02f] text-[#050038] font-bold"
                    : "w-8 justify-center text-[#1c1c1e] hover:bg-[#f2f2f3]"
                } rounded-[7px] inline-flex items-center gap-1.5 text-[12px] font-medium transition cursor-pointer`}
              >
                <Timer className="w-[17px] h-[17px] shrink-0" />
                {timerRemainingSec !== null && timerRemainingSec > 0 && (
                  <span className="font-mono">
                    {Math.floor(timerRemainingSec / 60)}:
                    {String(timerRemainingSec % 60).padStart(2, "0")}
                  </span>
                )}
              </button>

              {showTimerMenu && canEdit && (
                <div className="absolute right-0 top-10 z-40 w-40 rounded-[10px] bg-white border border-[#e4e4e0] shadow-[0_10px_28px_rgba(15,23,42,0.12)] p-1 space-y-0.5 text-xs">
                  {[1, 3, 5, 10].map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => handleStartTimer(m)}
                      className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-[6px] hover:bg-[#f3f3f1] font-medium text-[#1c1c1e] cursor-pointer"
                    >
                      <span>{m} min</span>
                      <Play className="w-3 h-3 text-[#656871]" />
                    </button>
                  ))}
                  {timerRemainingSec !== null && (
                    <button
                      type="button"
                      onClick={() => handleStartTimer(null)}
                      className="w-full text-left px-2.5 py-1.5 rounded-[6px] hover:bg-rose-50 text-rose-600 font-medium cursor-pointer"
                    >
                      Stop timer
                    </button>
                  )}
                </div>
              )}
            </div>

            {/* Private Brainstorming Mode Toggle */}
            {(canEdit || board.private_mode_active) && (
              <button
                type="button"
                disabled={!canEdit}
                onClick={() => {
                  void handlePatchBoard({
                    private_mode_active: !board.private_mode_active,
                  });
                }}
                title="Private Mode (Hide teammates' sticky note contents)"
                className={`h-8 ${
                  board.private_mode_active
                    ? "px-2 bg-[#4262ff] text-white inline-flex"
                    : "w-8 justify-center text-[#1c1c1e] hover:bg-[#f2f2f3] hidden md:inline-flex"
                } rounded-[7px] items-center gap-1.5 text-[12px] font-medium transition cursor-pointer shrink-0`}
              >
                {board.private_mode_active ? (
                  <EyeOff className="w-[17px] h-[17px] shrink-0" />
                ) : (
                  <Eye className="w-[17px] h-[17px] shrink-0" />
                )}
                {board.private_mode_active && (
                  <span className="hidden lg:inline font-semibold">Private</span>
                )}
              </button>
            )}

            {/* Quick Talktrack Video Walkthrough Button */}
            {canEdit && (
              <button
                type="button"
                onClick={() => void handleStartTalktrackRecording()}
                title="Record Talktrack Walkthrough"
                className={`w-8 h-8 rounded-[7px] ${
                  isRecordingTalktrack ? "flex" : "hidden md:flex"
                } items-center justify-center transition cursor-pointer shrink-0 ${
                  isRecordingTalktrack
                    ? "bg-rose-100 text-rose-600"
                    : "text-[#1c1c1e] hover:bg-[#f2f2f3]"
                }`}
              >
                <Video className="w-[17px] h-[17px]" />
              </button>
            )}

            {/* Board Version History & Snapshot Restore */}
            {!persona.isVisitor && (
              <button
                type="button"
                onClick={() => setShowVersionHistoryModal(true)}
                title="Board Version History & Snapshot Restore"
                className="hidden sm:flex w-8 h-8 rounded-[7px] items-center justify-center text-[#1c1c1e] hover:bg-[#f2f2f3] transition cursor-pointer shrink-0"
              >
                <History className="w-[17px] h-[17px]" />
              </button>
            )}

            {/* Live WebRTC Voice / Audio Huddle */}
            {!embedViewOnly && (
              <VoiceHuddleBar
                ref={voiceHuddleRef}
                boardId={board.id}
                persona={{
                  clientId: persona.clientId,
                  userId: persona.userId,
                  name: persona.name,
                  color: persona.color,
                }}
                avatarUrl={liveProfile?.avatar_url ?? null}
              />
            )}

            {/* Live WebRTC Team Screen Share (Share Screen / Window / Tab + Audio) */}
            {!embedViewOnly && (
              <TeamScreenShare
                boardId={board.id}
                persona={{
                  clientId: persona.clientId,
                  userId: persona.userId,
                  name: persona.name,
                  color: persona.color,
                }}
                externalStartTick={screenShareStartTick}
                onNotify={showClipboardFeedback}
              />
            )}

            {/* In-App Notifications Center (Mentions, Replies, Invites) */}
            {currentProfile && (
              <NotificationBell
                userId={currentProfile.id}
                refreshTick={notifRefreshTick}
              />
            )}

            {/* Export & Import Menu (Desktop; mobile accesses Export/Import + hidden top-bar tools via ⋯ Board Menu) */}
            <div className="relative hidden sm:flex items-center shrink-0">
              <button
                type="button"
                onClick={() => {
                  setShowGridMenu(false);
                  setShowTimerMenu(false);
                  setShowExportMenu((o) => !o);
                }}
                title="Export & Import"
                className={`w-8 h-8 rounded-[7px] flex items-center justify-center transition cursor-pointer ${
                  showExportMenu
                    ? "bg-[#e8ecff] text-[#4262ff]"
                    : "text-[#1c1c1e] hover:bg-[#f2f2f3]"
                }`}
              >
                <Download className="w-[17px] h-[17px]" />
              </button>

              <AnimatePresence>
                {showExportMenu && (
                  <motion.div
                    initial={{ opacity: 0, y: -4 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -4 }}
                    transition={{ duration: 0.14 }}
                    className="absolute right-0 top-10 z-40 w-56 rounded-[10px] bg-white border border-[#e4e4e0] shadow-[0_12px_32px_rgba(15,23,42,0.12)] p-1 text-[12.5px] space-y-0.5"
                  >
                    <p className="px-2.5 pt-1 pb-0.5 text-[10.5px] font-semibold uppercase tracking-wider text-[#8e8e93]">
                      Export
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        setShowExportMenu(false);
                        setShowExportStudio(true);
                      }}
                      className="w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-[6px] bg-[#eef2ff]/70 hover:bg-[#e1e8ff] text-[#3859ff] font-semibold cursor-pointer"
                    >
                      <Presentation className="w-3.5 h-3.5 shrink-0" />
                      <span className="truncate">Export Studio (.PPTX / TSX / PRD)</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setShowExportMenu(false);
                        setShowAuditLogDrawer(true);
                      }}
                      className="w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-[6px] hover:bg-[#f3f3f1] text-[#1c1c1e] cursor-pointer"
                    >
                      <ShieldCheck className="w-3.5 h-3.5 text-[#555861] shrink-0" />
                      <span className="truncate">Board Audit Log (.CSV)</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleExportPdf()}
                      className="w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-[6px] hover:bg-[#f3f3f1] text-[#1c1c1e] cursor-pointer"
                    >
                      <FileText className="w-3.5 h-3.5 text-[#555861] shrink-0" />
                      <span className="truncate">
                        {frames.length > 0
                          ? `Export PDF (${frames.length} slides)`
                          : "Export PDF"}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={handleExportPng}
                      className="w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-[6px] hover:bg-[#f3f3f1] text-[#1c1c1e] cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5 text-[#555861]" />
                      <span>Export PNG</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleExportSvg}
                      className="w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-[6px] hover:bg-[#f3f3f1] text-[#1c1c1e] cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5 text-[#555861] shrink-0" />
                      <span>Export SVG</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleExportJson}
                      className="w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-[6px] hover:bg-[#f3f3f1] text-[#1c1c1e] cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5 text-[#555861] shrink-0" />
                      <span>Export JSON backup</span>
                    </button>
                    {currentProfile && (
                      <button
                        type="button"
                        onClick={() => {
                          setShowExportMenu(false);
                          setShowPublishTemplateModal(true);
                        }}
                        className="w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-[6px] hover:bg-[#f3f3f1] font-medium text-[#1c1c1e] cursor-pointer"
                      >
                        <LayoutTemplate className="w-3.5 h-3.5 text-[#555861] shrink-0" />
                        <span>Publish as template...</span>
                      </button>
                    )}
                    {canEdit && (
                      <div className="pt-1 mt-1 border-t border-[#ecece9] space-y-0.5">
                        <p className="px-2.5 pt-1 pb-0.5 text-[10.5px] font-semibold uppercase tracking-wider text-[#8e8e93]">
                          Import
                        </p>
                        <button
                          type="button"
                          onClick={() => {
                            setShowExportMenu(false);
                            pendingCsvWorldRef.current = null;
                            csvInputRef.current?.click();
                          }}
                          className="w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-[6px] hover:bg-[#f3f3f1] text-[#1c1c1e] cursor-pointer"
                        >
                          <FileSpreadsheet className="w-3.5 h-3.5 text-[#555861]" />
                          <span>Import CSV</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setShowExportMenu(false);
                            importInputRef.current?.click();
                          }}
                          className="w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-[6px] hover:bg-[#f3f3f1] text-[#1c1c1e] cursor-pointer"
                        >
                          <Upload className="w-3.5 h-3.5 text-[#555861]" />
                          <span>Import JSON</span>
                        </button>
                      </div>
                    )}
                    <div className="sm:hidden pt-1 mt-1 border-t border-[#ecece9] space-y-0.5">
                      <button
                        type="button"
                        onClick={() => {
                          setShowExportMenu(false);
                          if (frames.length === 0) {
                            showClipboardFeedback(
                              "Add a frame (F) first to start presenting"
                            );
                            return;
                          }
                          handleStartPresentation();
                        }}
                        className="w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-[6px] hover:bg-[#f3f3f1] font-medium text-[#1c1c1e] cursor-pointer"
                      >
                        <Presentation className="w-3.5 h-3.5 text-[#555861] shrink-0" />
                        <span>Present slides</span>
                      </button>
                      {!persona.isVisitor && (
                        <button
                          type="button"
                          onClick={() => {
                            setShowExportMenu(false);
                            setShowVersionHistoryModal(true);
                          }}
                          className="w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-[6px] hover:bg-[#f3f3f1] text-[#1c1c1e] cursor-pointer"
                        >
                          <History className="w-3.5 h-3.5 text-[#555861] shrink-0" />
                          <span>Version history</span>
                        </button>
                      )}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            <div className="h-5 w-px bg-[#e6e6e6] mx-1.5 hidden sm:block shrink-0" />

            {/* Zone 2: Live Collaborator Profile Avatars + Who's Here Popover (Mobile & Desktop) */}
            <div className="relative flex items-center gap-1.5 shrink-0">
              {/* Mobile Compact Live Peer Avatars (tap to open Who's Here popover) */}
              {peerList.length > 0 && (
                <button
                  type="button"
                  onClick={() => setShowCollaboratorsPopover((o) => !o)}
                  title="View online collaborators"
                  className="flex sm:hidden items-center -space-x-1.5 mr-0.5 cursor-pointer"
                >
                  {peerList.slice(0, 3).map((peer) => {
                    const isFollowing = followingClientId === peer.clientId;
                    return (
                      <span
                        key={peer.clientId}
                        className={`relative w-6.5 h-6.5 rounded-full text-white text-[10px] font-bold flex items-center justify-center ring-2 shrink-0 ${
                          isFollowing
                            ? "ring-[#4262ff] scale-105"
                            : "ring-white"
                        }`}
                        style={{ backgroundColor: peer.color }}
                      >
                        {peer.avatarUrl ? (
                          /* eslint-disable-next-line @next/next/no-img-element */
                          <img
                            src={peer.avatarUrl}
                            alt={peer.name}
                            referrerPolicy="no-referrer"
                            className="w-full h-full rounded-full object-cover"
                          />
                        ) : (
                          peer.name[0]?.toUpperCase()
                        )}
                        <span className="absolute -bottom-0.5 -right-0.5 w-2 h-2 rounded-full bg-emerald-500 ring-1.5 ring-white" />
                      </span>
                    );
                  })}
                  {peerList.length > 3 && (
                    <span className="w-6.5 h-6.5 rounded-full bg-[#f2f2f3] text-[#1c1c1e] text-[9.5px] font-bold flex items-center justify-center ring-2 ring-white shrink-0">
                      +{peerList.length - 3}
                    </span>
                  )}
                </button>
              )}

              {/* Desktop Full Online Collaborator Stack (You + up to 5 Online Peers with Profile Photos) */}
              <div className="hidden sm:flex items-center -space-x-1.5">
                {liveProfile?.avatar_url ? (
                  <button
                    type="button"
                    onClick={() => setShowProfileSettings(true)}
                    title={`${persona.name} (You · Online) — Click to edit profile & preferences`}
                    className="relative w-7 h-7 rounded-full ring-2 ring-white hover:scale-105 transition shrink-0 cursor-pointer"
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={liveProfile.avatar_url}
                      alt={persona.name}
                      referrerPolicy="no-referrer"
                      className="w-full h-full rounded-full object-cover"
                    />
                    <span className="absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-emerald-500 ring-2 ring-white" />
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      if (liveProfile) setShowProfileSettings(true);
                    }}
                    title={`${persona.name} (You${persona.isVisitor ? " - Visitor" : ""} · Online)${liveProfile ? " — Click to edit profile & preferences" : ""}`}
                    className={`relative w-7 h-7 rounded-full text-white text-[11px] font-bold flex items-center justify-center ring-2 ring-white shrink-0 ${
                      liveProfile ? "hover:scale-105 transition cursor-pointer" : ""
                    }`}
                    style={{ backgroundColor: persona.color }}
                  >
                    {persona.name[0]?.toUpperCase()}
                    <span className="absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-emerald-500 ring-2 ring-white" />
                  </button>
                )}
                {peerList.slice(0, 5).map((peer) => {
                  const isFollowing = followingClientId === peer.clientId;
                  return (
                    <button
                      key={peer.clientId}
                      type="button"
                      onClick={() =>
                        setFollowingClientId(isFollowing ? null : peer.clientId)
                      }
                      title={`${peer.name}${peer.isVisitor ? " (Visitor)" : ""} — Online · Click to ${isFollowing ? "stop following" : "follow viewport"}`}
                      className={`relative w-7 h-7 rounded-full text-white text-[11px] font-bold flex items-center justify-center ring-2 transition cursor-pointer shrink-0 ${
                        isFollowing
                          ? "ring-[#4262ff] scale-110 z-10"
                          : "ring-white hover:scale-105"
                      }`}
                      style={{ backgroundColor: peer.color }}
                    >
                      {peer.avatarUrl ? (
                        /* eslint-disable-next-line @next/next/no-img-element */
                        <img
                          src={peer.avatarUrl}
                          alt={peer.name}
                          referrerPolicy="no-referrer"
                          className="w-full h-full rounded-full object-cover"
                        />
                      ) : (
                        peer.name[0]?.toUpperCase()
                      )}
                      <span className="absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-emerald-500 ring-2 ring-white" />
                    </button>
                  );
                })}
                {peerList.length > 5 && (
                  <span className="w-7 h-7 rounded-full bg-[#f2f2f3] text-[#1c1c1e] text-[10px] font-bold flex items-center justify-center ring-2 ring-white shrink-0">
                    +{peerList.length - 5}
                  </span>
                )}
              </div>

              <button
                type="button"
                onClick={() => setShowCollaboratorsPopover((o) => !o)}
                title="Who's here — view all online collaborators"
                className={`hidden sm:inline-flex h-7 px-2 rounded-[7px] items-center gap-1 text-[11px] font-semibold transition cursor-pointer shrink-0 ${
                  showCollaboratorsPopover
                    ? "bg-[#e8ecff] text-[#4262ff]"
                    : "text-[#555861] hover:bg-[#f2f2f3]"
                }`}
              >
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                <span className="tabular-nums">{1 + peerList.length}</span>
              </button>

              {canEdit && peerList.length > 0 && (
                <button
                  type="button"
                  onClick={handleBringEveryoneToMe}
                  title="Bring everyone to me"
                  className="hidden sm:flex w-7 h-7 rounded-[7px] items-center justify-center text-[#4262ff] hover:bg-[#e8ecff] transition cursor-pointer shrink-0"
                >
                  <Navigation className="w-3.5 h-3.5" />
                </button>
              )}

              {showCollaboratorsPopover && (
                <div className="absolute top-[calc(100%+10px)] right-0 z-50">
                  <CollaboratorsPopover
                    you={{
                      name: persona.name,
                      color: persona.color,
                      avatarUrl: liveProfile?.avatar_url ?? null,
                      isVisitor: persona.isVisitor,
                      canEditProfile: Boolean(liveProfile),
                    }}
                    peers={peerList}
                    followingClientId={followingClientId}
                    canBringEveryone={canEdit}
                    onFollowPeer={(cid) => setFollowingClientId(cid)}
                    onJumpToPeer={handleJumpToPeer}
                    onBringEveryoneToMe={handleBringEveryoneToMe}
                    onOpenProfileSettings={() => setShowProfileSettings(true)}
                    onClose={() => setShowCollaboratorsPopover(false)}
                  />
                </div>
              )}
            </div>

            <div className="h-5 w-px bg-[#e6e6e6] mx-1.5 hidden sm:block shrink-0" />

            {/* Zone 3: Primary Board Actions (Workshop Live Pill, Insights, MCP, Sidekick, Present, Share) */}
            <div className="flex items-center gap-1 shrink-0">
              {workshopLiveBadge && (
                <button
                  type="button"
                  onClick={() => setShowWorkshopModal(true)}
                  title="Open active Workshop session"
                  className="h-8 px-2.5 rounded-[7px] bg-[#eef2ff] border border-[#c7d4ff] text-[#3859ff] text-[11.5px] font-semibold inline-flex items-center gap-1.5 hover:bg-[#e1e8ff] transition cursor-pointer"
                >
                  <Vote className="w-3.5 h-3.5 shrink-0" />
                  <span className="max-w-[96px] truncate">
                    {workshopLiveBadge}
                  </span>
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  setShowFramesPanel(false);
                  setShowCommentsPanel(false);
                  setShowMinimap(false);
                  setShowInsightsDrawer((o) => !o);
                }}
                title="Board Insights, Activity Feed & Embed"
                className={`hidden sm:inline-flex h-8 w-8 rounded-[7px] items-center justify-center transition cursor-pointer ${
                  showInsightsDrawer || showHeatmapOverlay
                    ? "bg-[#eef2ff] text-[#3859ff]"
                    : "text-[#555861] hover:bg-[#f2f2f3]"
                }`}
              >
                <BarChart3 className="w-4 h-4" />
              </button>

              {!persona.isVisitor && (
                <button
                  type="button"
                  onClick={() => setShowMcpModal(true)}
                  title="Connect Antigravity & AI Agents via MCP"
                  className="hidden sm:inline-flex h-8 px-2 rounded-[7px] text-[12px] font-medium items-center gap-1.5 text-[#1c1c1e] hover:bg-[#f2f2f3] transition cursor-pointer"
                >
                  <AntigravityMark className="w-3.5 h-3.5 shrink-0" />
                  <span className="hidden xl:inline">MCP</span>
                </button>
              )}

              {/* Mobile AI Sheet Toggle (starts closed on mobile so canvas & left dock stay unobstructed) */}
              <button
                type="button"
                onClick={() => {
                  setShowMobileBoardMenu(false);
                  if (mobileAiOpen) {
                    setMobileAiOpen(false);
                  } else {
                    openAiSidekickExpanded();
                  }
                }}
                title="AI Sidekick (Ctrl+J)"
                className={`sm:hidden h-8 w-8 rounded-[7px] text-[12.5px] font-medium inline-flex items-center justify-center transition cursor-pointer ${
                  mobileAiOpen
                    ? "bg-[#eef2ff] text-[#4262ff]"
                    : "text-[#1c1c1e] hover:bg-[#f2f2f3]"
                }`}
              >
                <Sparkles className="w-4 h-4 shrink-0" />
              </button>

              {/* Mobile & Tablet Board Menu (⋯) — exposes Audio Huddle, Screen Share, Timer, Private Mode, Talktrack, Grid, Insights, MCP, Export & Import */}
              <button
                type="button"
                onClick={() => {
                  setMobileAiOpen(false);
                  setShowGridMenu(false);
                  setShowTimerMenu(false);
                  setShowExportMenu(false);
                  setShowMobileBoardMenu((o) => !o);
                }}
                title="More board tools & menu"
                className={`md:hidden h-8 w-8 rounded-[7px] inline-flex items-center justify-center transition cursor-pointer ${
                  showMobileBoardMenu
                    ? "bg-[#eef2ff] text-[#4262ff]"
                    : "text-[#1c1c1e] hover:bg-[#f2f2f3]"
                }`}
              >
                <MoreHorizontal className="w-[18px] h-[18px]" />
              </button>

              {/* Desktop AI Dock Toggle */}
              <button
                type="button"
                onClick={() => setShowSidekickPanel((o) => !o)}
                title="AI Sidekick (Ctrl+J)"
                className={`hidden sm:inline-flex h-8 px-2.5 rounded-[7px] text-[12.5px] font-medium items-center gap-1.5 transition cursor-pointer ${
                  showSidekickPanel
                    ? "bg-[#eef2ff] text-[#4262ff]"
                    : "text-[#1c1c1e] hover:bg-[#f2f2f3]"
                }`}
              >
                <Sparkles className="w-3.5 h-3.5 shrink-0" />
                <span className="hidden lg:inline">AI</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  if (frames.length === 0) {
                    showClipboardFeedback(
                      "Add a frame (F) first to start presenting"
                    );
                    return;
                  }
                  handleStartPresentation();
                }}
                title="Present slides"
                className="hidden sm:inline-flex h-8 px-2.5 rounded-[7px] bg-[#f2f2f3] hover:bg-[#e6e6e9] text-[#1c1c1e] text-[12.5px] font-medium items-center gap-1.5 transition cursor-pointer"
              >
                <Presentation className="w-3.5 h-3.5 shrink-0" />
                <span className="hidden md:inline">Present</span>
              </button>

              <button
                type="button"
                onClick={() => setShowShareModal(true)}
                className="relative h-8 px-2.5 sm:px-3 rounded-[7px] bg-[#4262ff] hover:bg-[#3353ef] text-white text-[12px] sm:text-[12.5px] font-semibold inline-flex items-center gap-1.5 transition cursor-pointer"
              >
                <Share2 className="w-3.5 h-3.5 shrink-0" />
                <span className="hidden min-[380px]:inline">Share</span>
                {isOwnerOrAdmin && pendingRequestCount > 0 && (
                  <span className="ml-0.5 px-1.5 py-0.2 rounded-full bg-[#ffd02f] text-[#050038] text-[10px] font-black">
                    {pendingRequestCount}
                  </span>
                )}
              </button>
            </div>
          </div>
        </header>
      )}

      {/* Talktrack Recording Floating HUD */}
      {isRecordingTalktrack && (
        <div className="absolute top-16 left-1/2 -translate-x-1/2 z-40 px-3.5 py-1.5 rounded-[8px] bg-[#1c1c1e] text-white text-xs font-medium flex items-center gap-3 shadow-lg">
          <span className="w-2 h-2 rounded-full bg-rose-500 animate-pulse" />
          <span className="tabular-nums">
            Recording Talktrack ({Math.floor(talktrackElapsedSec / 60)}:
            {String(talktrackElapsedSec % 60).padStart(2, "0")})
          </span>
          <button
            type="button"
            onClick={() => void handleFinishTalktrackRecording(true)}
            className="px-2.5 py-1 rounded-[5px] bg-[#4262ff] hover:bg-[#3353ef] text-white font-medium cursor-pointer"
          >
            Save
          </button>
          <button
            type="button"
            onClick={() => void handleFinishTalktrackRecording(false)}
            className="text-[#a1a1aa] hover:text-white cursor-pointer"
          >
            Cancel
          </button>
        </div>
      )}

      {/* Following Banner */}
      {followingClientId && peers[followingClientId] && (
        <div className="absolute top-16 left-1/2 -translate-x-1/2 z-30 px-3 py-1.5 rounded-[8px] bg-[#1c1c1e] text-white text-xs font-medium flex items-center gap-2.5 shadow-md">
          <span>Following {peers[followingClientId].name}</span>
          <button
            type="button"
            onClick={() => setFollowingClientId(null)}
            className="text-[#a1a1aa] hover:text-white underline cursor-pointer"
          >
            Stop
          </button>
        </div>
      )}

      {/* Live Team Slide Presentation Invitation Banner */}
      {presentingIndex === null &&
        remoteLiveSlide &&
        frames.length > 0 &&
        dismissedSlideSessionId !== remoteLiveSlide.sessionId && (
          <div className="absolute top-16 left-1/2 -translate-x-1/2 z-40 px-3.5 py-1.5 rounded-[8px] bg-[#1c1c1e] text-white text-xs font-medium flex items-center gap-3 shadow-lg">
            <span className="w-2 h-2 rounded-full bg-rose-500 animate-pulse shrink-0" />
            <span>
              <strong>{remoteLiveSlide.presenterName}</strong> is presenting (
              {Math.min(
                remoteLiveSlide.slideIndex + 1,
                remoteLiveSlide.frameIds?.length || frames.length
              )}
              /{remoteLiveSlide.frameIds?.length || frames.length})
            </span>
            <button
              type="button"
              onClick={() => {
                const totalDeck =
                  remoteLiveSlide.frameIds?.length || frames.length;
                setFollowingSlidePresenterId(remoteLiveSlide.presenterClientId);
                setPresentingFrameIds(remoteLiveSlide.frameIds ?? null);
                setPresentingIndex(
                  Math.min(
                    Math.max(0, remoteLiveSlide.slideIndex),
                    Math.max(0, totalDeck - 1)
                  )
                );
              }}
              className="px-2.5 py-1 rounded-[5px] bg-[#4262ff] hover:bg-[#3353ef] text-white font-medium cursor-pointer"
            >
              Join
            </button>
            <button
              type="button"
              onClick={() =>
                setDismissedSlideSessionId(remoteLiveSlide.sessionId)
              }
              className="text-[#a1a1aa] hover:text-white cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

      {/* ========================================================================
          2. IN-BOARD CONTEXTUAL SPACE SIDEBAR (Miro Space Switcher Flow)
         ======================================================================== */}
      {showSpaceSidebar && !embedViewOnly && (
        <aside className="absolute left-2 sm:left-3 top-14 sm:top-18 bottom-14 sm:bottom-16 w-[min(256px,calc(100vw-16px))] z-40 sm:z-30 rounded-2xl bg-white/95 backdrop-blur-md border border-slate-200 shadow-xl flex flex-col overflow-hidden">
          <div className="p-3.5 border-b border-slate-100 flex items-center justify-between">
            <span className="text-xs font-bold text-slate-800 truncate">
              {currentSpace
                ? `${currentSpace.icon} ${currentSpace.name}`
                : "Workspace Boards"}
            </span>
            <button
              type="button"
              onClick={() => setShowSpaceSidebar(false)}
              className="p-1 rounded-lg hover:bg-slate-100 text-slate-400 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="flex-1 overflow-y-auto p-2 space-y-1">
            {siblingBoards
              .filter((b) =>
                currentSpace ? b.space_id === currentSpace.id : true
              )
              .map((sb) => (
                <Link
                  key={sb.id}
                  href={`/board/${sb.id}`}
                  className={`flex items-center justify-between px-3 py-2 rounded-xl text-xs font-medium transition ${
                    sb.id === board.id
                      ? "bg-indigo-50 text-indigo-700 font-bold"
                      : "text-slate-700 hover:bg-slate-100"
                  }`}
                >
                  <span className="truncate">{sb.title}</span>
                  {sb.id === board.id && (
                    <Check className="w-3.5 h-3.5 shrink-0" />
                  )}
                </Link>
              ))}
          </div>
          <div className="p-2.5 border-t border-slate-100">
            <Link
              href="/dashboard"
              className="w-full h-8 px-3 rounded-[7px] bg-[#f3f3f1] hover:bg-[#e8e8e5] text-[#1c1c1e] text-xs font-medium flex items-center justify-center gap-1.5"
            >
              <Home className="w-3.5 h-3.5" />
              All boards
            </Link>
          </div>
        </aside>
      )}

      {/* ========================================================================
          2B. FIGMA-STYLE HIERARCHICAL LAYERS PANEL (Frames, Groups & Child Layers)
         ======================================================================== */}
      <AnimatePresence>
        {showLayersPanel && !embedViewOnly && presentingIndex === null && (
          <LayersPanel
            widgets={pageWidgets}
            selectedIds={selectedIds}
            canEdit={canEdit}
            pages={boardPages}
            activePageId={resolvedActivePageId}
            widgetCountByPage={widgetCountByPage}
            onSelectPage={(pid) => {
              setSelectedIds([]);
              setEditingWidgetId(null);
              setActivePageId(pid);
            }}
            onAddPage={() => {
              const newId = `pg-${generateUuid().slice(0, 8)}`;
              const nextPages: BoardPageDef[] = [
                ...boardPages,
                { id: newId, name: `Page ${boardPages.length + 1}` },
              ];
              setSelectedIds([]);
              setEditingWidgetId(null);
              setActivePageId(newId);
              void handlePatchBoard({ pages: nextPages as unknown as NonNullable<Json> });
              showClipboardFeedback(`Created Page ${boardPages.length + 1} ✓`);
            }}
            onRenamePage={(pid, nextName) => {
              const nextPages = boardPages.map((p) =>
                p.id === pid ? { ...p, name: nextName } : p
              );
              void handlePatchBoard({ pages: nextPages as unknown as NonNullable<Json> });
            }}
            onDuplicatePage={(pid) => {
              const srcPage = boardPages.find((p) => p.id === pid);
              if (!srcPage) return;
              const newId = `pg-${generateUuid().slice(0, 8)}`;
              const nextPages: BoardPageDef[] = [
                ...boardPages,
                { id: newId, name: `${srcPage.name} Copy` },
              ];
              const sourceItems = widgetsRef.current.filter(
                (w) => (w.page_id || "main") === pid
              );
              const idMap = new Map<string, string>();
              for (const item of sourceItems) idMap.set(item.id, generateUuid());
              const cloned: CanvasWidget[] = sourceItems.map((item) => ({
                ...item,
                id: idMap.get(item.id)!,
                page_id: newId,
                parent_frame_id:
                  item.parent_frame_id && idMap.has(item.parent_frame_id)
                    ? idMap.get(item.parent_frame_id)!
                    : null,
              }));
              setActivePageId(newId);
              setSelectedIds([]);
              if (cloned.length > 0) {
                setWidgets((prev) => [...prev, ...cloned]);
                broadcastWidgetsUpsert(cloned, true);
                void persistWidgetsUpsert(cloned);
              }
              void handlePatchBoard({ pages: nextPages as unknown as NonNullable<Json> });
            }}
            onDeletePage={(pid) => {
              if (boardPages.length <= 1) return;
              const nextPages = boardPages.filter((p) => p.id !== pid);
              const toDeleteIds = widgetsRef.current
                .filter((w) => (w.page_id || "main") === pid)
                .map((w) => w.id);
              if (resolvedActivePageId === pid) {
                setActivePageId(nextPages[0]?.id ?? "main");
                setSelectedIds([]);
              }
              if (toDeleteIds.length > 0) {
                const delSet = new Set(toDeleteIds);
                setWidgets((prev) => prev.filter((w) => !delSet.has(w.id)));
                void persistWidgetsDelete(toDeleteIds);
              }
              void handlePatchBoard({ pages: nextPages as unknown as NonNullable<Json> });
            }}
            onSelectLayerIds={handleSelectLayerIds}
            onRenameLayer={handleRenameLayer}
            onRenameGroup={handleRenameGroup}
            onToggleHidden={handleToggleHiddenLayers}
            onToggleLock={handleToggleLockLayers}
            onReorderLayerStep={handleReorderLayerStep}
            onReparentLayersToFrame={handleReparentLayersToFrame}
            onWrapSelectionInFrame={() => handleWrapSelectionInFrame(32, 16)}
            onGroupSelected={handleGroupSelected}
            onUngroupOrUnframeSelected={handleUngroupSelected}
            onClose={() => setShowLayersPanel(false)}
          />
        )}
      </AnimatePresence>

      {/* ========================================================================
          3. LEFT CREATION TOOLBAR + FORMATS FLYOUT + UNDO/REDO (100% Miro Dock)
         ======================================================================== */}
      {!embedViewOnly && presentingIndex === null && (
        <div
          className={`absolute top-[54px] sm:top-1/2 sm:-translate-y-1/2 z-30 flex flex-col items-start gap-1.5 sm:gap-2 transition-all ${
            showLayersPanel
              ? "left-2 md:left-74"
              : showSpaceSidebar
                ? "left-2 md:left-66"
                : "left-2 sm:left-3"
          }`}
        >
          <div className="w-[38px] sm:w-[46px] miro-island rounded-[11px] sm:rounded-[12px] p-[3px] sm:p-[4px] flex flex-col items-center gap-[2px]">
            {canEdit ? (
              <>
                <ToolButton
                  active={activeTool === "select" && !showFormatsMenu}
                  onClick={() => {
                    setShowFormatsMenu(false);
                    setActiveTool("select");
                  }}
                  label="Select (V) • Hold Space to pan"
                >
                  <MousePointer2 className="w-[18px] h-[18px]" />
                </ToolButton>
                <ToolButton
                  active={activeTool === "hand" && !showFormatsMenu}
                  onClick={() => {
                    setShowFormatsMenu(false);
                    setActiveTool("hand");
                  }}
                  label="Pan / Hand (H)"
                >
                  <Hand className="w-[18px] h-[18px]" />
                </ToolButton>
              </>
            ) : (
              <>
                <ToolButton
                  active={activeTool === "hand"}
                  onClick={() => setActiveTool("hand")}
                  label="Pan / Hand (H / Space)"
                >
                  <Hand className="w-[18px] h-[18px]" />
                </ToolButton>
                <ToolButton
                  active={activeTool === "laser"}
                  onClick={() => setActiveTool("laser")}
                  label="Laser Pointer (L)"
                >
                  <LaserPointerIcon className="w-[18px] h-[18px]" />
                </ToolButton>
              </>
            )}

            {canEdit && (
              <div className="hidden sm:flex">
                <ToolButton
                  active={showTemplatesDrawer}
                  onClick={() => {
                    setShowFormatsMenu(false);
                    setShowStampWheel(false);
                    setShowTemplatesDrawer((o) => !o);
                  }}
                  label="Templates"
                >
                  <LayoutTemplate className="w-[18px] h-[18px]" />
                </ToolButton>
              </div>
            )}

            {canEdit && (
              <>
                {/* Sticky Note + Right-Side Color Submenu Flyout */}
                <div className="relative flex items-center">
                  <ToolButton
                    active={activeTool === "sticky"}
                    onClick={() => {
                      setShowFormatsMenu(false);
                      setShowTemplatesDrawer(false);
                      setActiveTool("sticky");
                    }}
                    label="Sticky note (N)"
                  >
                    <StickyNote className="w-[18px] h-[18px]" />
                  </ToolButton>

                  <AnimatePresence>
                    {activeTool === "sticky" &&
                      !showFormatsMenu &&
                      !showTemplatesDrawer && (
                        <motion.div
                          initial={{ opacity: 0, x: -8, scale: 0.94 }}
                          animate={{ opacity: 1, x: 0, scale: 1 }}
                          exit={{ opacity: 0, x: -6, scale: 0.95 }}
                          transition={{
                            type: "spring",
                            stiffness: 500,
                            damping: 32,
                          }}
                          className="absolute left-[calc(100%+12px)] top-1/2 -translate-y-1/2 z-40 miro-popover rounded-[14px] p-2.5 grid grid-cols-2 gap-2 w-[84px]"
                        >
                          {STICKY_COLORS.map((c) => (
                            <button
                              key={c}
                              type="button"
                              onClick={() => setStickyFill(c)}
                              title={`Sticky Color ${c}`}
                              className={`w-7 h-7 rounded-[6px] border cursor-pointer transition shadow-2xs ${
                                stickyFill === c
                                  ? "ring-2 ring-[#4262ff] ring-offset-1 border-black/15 scale-105"
                                  : "border-black/12 hover:scale-105"
                              }`}
                              style={{ backgroundColor: c }}
                            />
                          ))}
                          {/* Custom Sticky Note Color Picker */}
                          <label
                            title="Custom Sticky Color"
                            style={{
                              background:
                                "conic-gradient(#ef4444, #f59e0b, #eab308, #22c55e, #06b6d4, #3b82f6, #8b5cf6, #ec4899, #ef4444)",
                            }}
                            className="col-span-2 h-7 rounded-[6px] p-[2px] cursor-pointer hover:scale-[1.03] transition shadow-2xs flex items-center justify-center"
                          >
                            <span
                              className="w-full h-full rounded-[4px] border border-white/80 flex items-center justify-center gap-1 text-[10px] font-bold text-slate-800 bg-white/85 backdrop-blur-2xs"
                            >
                              <Pipette className="w-3 h-3" />
                              <span>Custom</span>
                            </span>
                            <input
                              type="color"
                              value={
                                /^#[0-9a-fA-F]{6}$/.test(stickyFill)
                                  ? stickyFill
                                  : "#fff9b1"
                              }
                              onChange={(e) => setStickyFill(e.target.value)}
                              className="sr-only"
                            />
                          </label>
                        </motion.div>
                      )}
                  </AnimatePresence>
                </div>

                <ToolButton
                  active={activeTool === "text"}
                  onClick={() => {
                    setShowFormatsMenu(false);
                    setShowTemplatesDrawer(false);
                    setActiveTool("text");
                  }}
                  label="Text (T)"
                >
                  <TypeIcon className="w-[18px] h-[18px]" />
                </ToolButton>

                {/* Shapes + Right-Side Variant Submenu Flyout */}
                <div className="relative flex items-center">
                  <ToolButton
                    active={activeTool === "shape"}
                    onClick={() => {
                      setShowFormatsMenu(false);
                      setShowTemplatesDrawer(false);
                      setActiveTool("shape");
                    }}
                    label="Shapes & Lines (S)"
                  >
                    <Shapes className="w-[18px] h-[18px]" />
                  </ToolButton>

                  <AnimatePresence>
                    {activeTool === "shape" &&
                      !showFormatsMenu &&
                      !showTemplatesDrawer && (
                        <motion.div
                          initial={{ opacity: 0, x: -8, scale: 0.94 }}
                          animate={{ opacity: 1, x: 0, scale: 1 }}
                          exit={{ opacity: 0, x: -6, scale: 0.95 }}
                          transition={{
                            type: "spring",
                            stiffness: 500,
                            damping: 32,
                          }}
                          className="absolute left-[calc(100%+12px)] top-1/2 -translate-y-1/2 z-40 miro-popover rounded-[12px] p-1.5 flex flex-col gap-1 items-center w-[46px]"
                        >
                          {(
                            [
                              ["rounded", Square],
                              ["circle", Circle],
                              ["diamond", Diamond],
                            ] as const
                          ).map(([variant, IconComp]) => (
                            <button
                              key={variant}
                              type="button"
                              onClick={() => setShapeVariant(variant)}
                              className={`w-8 h-8 rounded-[7px] flex items-center justify-center cursor-pointer transition ${
                                shapeVariant === variant
                                  ? "bg-[#e8ecff] text-[#4262ff]"
                                  : "text-[#1c1c1e] hover:bg-[#f2f2f3]"
                              }`}
                            >
                              <IconComp className="w-4 h-4" />
                            </button>
                          ))}
                        </motion.div>
                      )}
                  </AnimatePresence>
                </div>

                <ToolButton
                  active={activeTool === "connector"}
                  onClick={() => {
                    setShowFormatsMenu(false);
                    setShowTemplatesDrawer(false);
                    setActiveTool("connector");
                  }}
                  label="Connection line (C)"
                >
                  <ArrowUpRight className="w-[18px] h-[18px]" />
                </ToolButton>

                {/* Pen + Right-Side Ink Color Submenu Flyout */}
                <div className="relative flex items-center">
                  <ToolButton
                    active={activeTool === "pen"}
                    onClick={() => {
                      setShowFormatsMenu(false);
                      setShowTemplatesDrawer(false);
                      setActiveTool("pen");
                    }}
                    label="Pen (P)"
                  >
                    <PenTool className="w-[18px] h-[18px]" />
                  </ToolButton>

                  <AnimatePresence>
                    {activeTool === "pen" &&
                      !showFormatsMenu &&
                      !showTemplatesDrawer && (
                        <motion.div
                          initial={{ opacity: 0, x: -8, scale: 0.94 }}
                          animate={{ opacity: 1, x: 0, scale: 1 }}
                          exit={{ opacity: 0, x: -6, scale: 0.95 }}
                          transition={{
                            type: "spring",
                            stiffness: 500,
                            damping: 32,
                          }}
                          className="absolute left-[calc(100%+12px)] top-1/2 -translate-y-1/2 z-40 miro-popover rounded-[12px] p-2 flex flex-col gap-2 items-center w-[44px]"
                        >
                          {STROKE_COLORS.slice(0, 6).map((c) => (
                            <button
                              key={c}
                              type="button"
                              onClick={() => setPenColor(c)}
                              className={`w-5 h-5 rounded-full border cursor-pointer transition ${
                                penColor === c
                                  ? "ring-2 ring-[#4262ff] ring-offset-1 border-white scale-110"
                                  : "border-black/15 hover:scale-110"
                              }`}
                              style={{ backgroundColor: c }}
                            />
                          ))}
                          {/* Custom Pen Ink Color Picker */}
                          <label
                            title="Custom Ink Color"
                            style={{
                              background:
                                "conic-gradient(#ef4444, #f59e0b, #eab308, #22c55e, #06b6d4, #3b82f6, #8b5cf6, #ec4899, #ef4444)",
                            }}
                            className="w-5 h-5 rounded-full p-[2px] cursor-pointer hover:scale-110 transition shadow-2xs"
                          >
                            <span
                              className="block w-full h-full rounded-full border border-white"
                              style={{ backgroundColor: penColor }}
                            />
                            <input
                              type="color"
                              value={
                                /^#[0-9a-fA-F]{6}$/.test(penColor)
                                  ? penColor
                                  : "#1c1c1e"
                              }
                              onChange={(e) => setPenColor(e.target.value)}
                              className="sr-only"
                            />
                          </label>
                          <div className="w-6 h-px bg-[#ecece9]" />
                          <button
                            type="button"
                            onClick={() => {
                              setPenAutoShape((v) => {
                                const next = !v;
                                showClipboardFeedback(
                                  next
                                    ? "Auto-Shape Pen ON — rough boxes, circles & arrows snap to vectors"
                                    : "Auto-Shape Pen OFF — freehand ink"
                                );
                                return next;
                              });
                            }}
                            title={
                              penAutoShape
                                ? "Auto-Shape Recognition: ON (click to disable)"
                                : "Auto-Shape Recognition: OFF (snap rough sketches to shapes & arrows)"
                            }
                            className={`w-7 h-7 rounded-lg flex items-center justify-center transition cursor-pointer ${
                              penAutoShape
                                ? "bg-[#3859ff] text-white shadow-xs"
                                : "text-[#555861] hover:bg-[#f2f2f3]"
                            }`}
                          >
                            <Shapes className="w-3.5 h-3.5" />
                          </button>
                        </motion.div>
                      )}
                  </AnimatePresence>
                </div>

                <div className="hidden sm:flex">
                  <ToolButton
                    active={activeTool === "laser"}
                    onClick={() => {
                      setShowFormatsMenu(false);
                      setShowTemplatesDrawer(false);
                      setActiveTool("laser");
                    }}
                    label="Laser Pointer (L)"
                  >
                    <LaserPointerIcon className="w-[18px] h-[18px]" />
                  </ToolButton>
                </div>

                <ToolButton
                  active={activeTool === "frame"}
                  onClick={() => {
                    setShowFormatsMenu(false);
                    setShowTemplatesDrawer(false);
                    setActiveTool("frame");
                  }}
                  label="Frame (F)"
                >
                  <FrameIcon className="w-[18px] h-[18px]" />
                </ToolButton>

                <div className="hidden sm:flex">
                  <ToolButton
                    active={activeTool === "stamp" || showStampWheel}
                    onClick={() => {
                      setShowFormatsMenu(false);
                      setShowTemplatesDrawer(false);
                      setShowStampWheel((o) => {
                        const next = !o;
                        if (next) setActiveTool("stamp");
                        else if (activeTool === "stamp") setActiveTool("select");
                        return next;
                      });
                    }}
                    label="Stamp Stickers & Live Cursor Chat (/)"
                  >
                    <Stamp className="w-[18px] h-[18px]" />
                  </ToolButton>
                </div>
              </>
            )}

            {canComment && (
              <ToolButton
                active={activeTool === "comment"}
                onClick={() => {
                  setShowFormatsMenu(false);
                  setShowTemplatesDrawer(false);
                  setActiveTool("comment");
                }}
                label="Comment (M)"
              >
                <MessageCircleMore className="w-[18px] h-[18px]" />
              </ToolButton>
            )}

            {canEdit && (
              <>
                <div className="w-6 h-px bg-[#e8e8e8] my-1" />
                <ToolButton
                  active={false}
                  onClick={() => imageInputRef.current?.click()}
                  label="Upload / Paste Image (Ctrl+V)"
                >
                  <ImagePlus className="w-[18px] h-[18px]" />
                </ToolButton>
                <ToolButton
                  active={showFormatsMenu}
                  onClick={() => {
                    setShowTemplatesDrawer(false);
                    setShowStampWheel(false);
                    setShowFormatsMenu((o) => !o);
                  }}
                  label="Formats, Apps & Integrations (+)"
                >
                  <Plus className="w-[18px] h-[18px]" />
                </ToolButton>
              </>
            )}
          </div>

          {/* Separate Vertical Undo / Redo Pill (Desktop Left Dock — mobile uses Bottom-Left horizontal bar) */}
          {canEdit && (
            <div className="hidden sm:flex w-[46px] miro-island rounded-[12px] p-[4px] flex-col items-center gap-[2px]">
              <button
                type="button"
                disabled={undoStack.length === 0}
                onClick={handleUndo}
                title="Undo (Ctrl+Z)"
                className="w-9 h-9 rounded-[8px] flex items-center justify-center text-[#1c1c1e] hover:bg-[#f2f2f3] disabled:opacity-30 cursor-pointer"
              >
                <Undo2 className="w-[18px] h-[18px]" />
              </button>
              <button
                type="button"
                disabled={redoStack.length === 0}
                onClick={handleRedo}
                title="Redo (Ctrl+Shift+Z)"
                className="w-9 h-9 rounded-[8px] flex items-center justify-center text-[#1c1c1e] hover:bg-[#f2f2f3] disabled:opacity-30 cursor-pointer"
              >
                <Redo2 className="w-[18px] h-[18px]" />
              </button>
            </div>
          )}
        </div>
      )}

      {/* Mobile & Tablet Board Menu Bottom Sheet (Triggered by Top-Right ⋯ button) */}
      <AnimatePresence>
        {showMobileBoardMenu && !embedViewOnly && presentingIndex === null && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.14 }}
              onPointerDown={(e) => {
                e.stopPropagation();
                setShowMobileBoardMenu(false);
              }}
              className="fixed inset-0 z-40 bg-black/25"
            />
            <motion.div
              initial={{ opacity: 0, y: 24 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 18 }}
              transition={{ type: "spring", stiffness: 500, damping: 34 }}
              onPointerDown={(e) => e.stopPropagation()}
              onWheel={(e) => e.stopPropagation()}
              className="fixed inset-x-2 bottom-2 z-50 max-h-[78dvh] overflow-y-auto rounded-[18px] bg-white border border-[#e4e4e0] shadow-[0_16px_48px_rgba(0,0,0,0.22)] pb-3 select-none text-[13.5px] text-[#1c1c1e]"
            >
              {/* Sticky Sheet Header */}
              <div className="sticky top-0 z-10 bg-white/95 backdrop-blur-xs pt-2 pb-2 px-3.5 border-b border-[#ecece9] flex flex-col gap-1.5">
                <div className="w-10 h-1 rounded-full bg-[#dcdcd8] mx-auto" />
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-[#1c1c1e]">
                    Board menu
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowMobileBoardMenu(false)}
                    title="Close"
                    className="w-7 h-7 rounded-full hover:bg-[#f2f2f0] flex items-center justify-center text-[#656871] cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <div className="p-2 space-y-2.5">
                {/* Section 1: Live & Collaboration */}
                <div className="space-y-0.5">
                  <p className="px-2.5 py-1 text-[10.5px] font-semibold uppercase tracking-wider text-[#8e8e93]">
                    Live &amp; Collaboration
                  </p>

                  <button
                    type="button"
                    onClick={() => {
                      setShowMobileBoardMenu(false);
                      voiceHuddleRef.current?.triggerHuddle();
                    }}
                    className="w-full px-3 py-2.5 rounded-[10px] hover:bg-[#f3f3f1] flex items-center justify-between gap-2 text-left cursor-pointer"
                  >
                    <span className="flex items-center gap-2.5">
                      <Headphones className="w-4 h-4 text-emerald-600 shrink-0" />
                      <span className="font-medium">Voice Huddle (Audio)</span>
                    </span>
                    <span className="text-[11px] font-medium text-[#656871]">
                      WebRTC
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setShowMobileBoardMenu(false);
                      setScreenShareStartTick((t) => t + 1);
                    }}
                    className="w-full px-3 py-2.5 rounded-[10px] hover:bg-[#f3f3f1] flex items-center justify-between gap-2 text-left cursor-pointer"
                  >
                    <span className="flex items-center gap-2.5">
                      <MonitorUp className="w-4 h-4 text-[#3859ff] shrink-0" />
                      <span className="font-medium">Share Screen</span>
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setShowMobileBoardMenu(false);
                      if (frames.length === 0) {
                        showClipboardFeedback(
                          "Add a frame (F) first to start presenting"
                        );
                        return;
                      }
                      handleStartPresentation();
                    }}
                    className="w-full px-3 py-2.5 rounded-[10px] hover:bg-[#f3f3f1] flex items-center justify-between gap-2 text-left cursor-pointer"
                  >
                    <span className="flex items-center gap-2.5">
                      <Presentation className="w-4 h-4 text-[#555861] shrink-0" />
                      <span className="font-medium">Present Slides</span>
                    </span>
                    {frames.length > 0 && (
                      <span className="px-2 py-0.5 rounded-full bg-[#f2f2f0] text-[11px] font-semibold text-[#555861]">
                        {frames.length}
                      </span>
                    )}
                  </button>

                  {canEdit && (
                    <button
                      type="button"
                      onClick={() => {
                        setShowMobileBoardMenu(false);
                        void handleStartTalktrackRecording();
                      }}
                      className="w-full px-3 py-2.5 rounded-[10px] hover:bg-[#f3f3f1] flex items-center justify-between gap-2 text-left cursor-pointer"
                    >
                      <span className="flex items-center gap-2.5">
                        <Video className="w-4 h-4 text-rose-500 shrink-0" />
                        <span className="font-medium">
                          {isRecordingTalktrack
                            ? "Stop Talktrack Recording"
                            : "Record Talktrack"}
                        </span>
                      </span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => {
                      setShowMobileBoardMenu(false);
                      setShowWorkshopModal(true);
                    }}
                    className="w-full px-3 py-2.5 rounded-[10px] hover:bg-[#eef2ff] flex items-center justify-between gap-2 text-left cursor-pointer"
                  >
                    <span className="flex items-center gap-2.5">
                      <Vote className="w-4 h-4 text-[#3859ff] shrink-0" />
                      <span className="font-medium">
                        Workshop: Voting &amp; Poker
                      </span>
                    </span>
                    {workshopLiveBadge && (
                      <span className="px-2 py-0.5 rounded-full bg-[#eef2ff] text-[10.5px] font-semibold text-[#3859ff]">
                        Live
                      </span>
                    )}
                  </button>

                  {(canEdit || board.private_mode_active) && (
                    <button
                      type="button"
                      disabled={!canEdit}
                      onClick={() => {
                        void handlePatchBoard({
                          private_mode_active: !board.private_mode_active,
                        });
                      }}
                      className="w-full px-3 py-2.5 rounded-[10px] hover:bg-[#f3f3f1] disabled:opacity-50 flex items-center justify-between gap-2 text-left cursor-pointer"
                    >
                      <span className="flex items-center gap-2.5">
                        {board.private_mode_active ? (
                          <EyeOff className="w-4 h-4 text-[#4262ff] shrink-0" />
                        ) : (
                          <Eye className="w-4 h-4 text-[#555861] shrink-0" />
                        )}
                        <span className="font-medium">Private Mode</span>
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                          board.private_mode_active
                            ? "bg-[#eef2ff] text-[#4262ff]"
                            : "bg-[#f2f2f0] text-[#656871]"
                        }`}
                      >
                        {board.private_mode_active ? "On" : "Off"}
                      </span>
                    </button>
                  )}

                  {canEdit && (
                    <div className="px-3 py-2 rounded-[10px] bg-[#fafaf9] border border-[#ecece9] space-y-2">
                      <span className="text-[11px] font-semibold uppercase tracking-wider text-[#656871] block">
                        Canvas Theme
                      </span>
                      <div className="grid grid-cols-5 gap-1.5">
                        {BOARD_THEME_LIST.map((th) => {
                          const isCurrent = activeBoardTheme.id === th.id;
                          return (
                            <button
                              key={th.id}
                              type="button"
                              title={th.label}
                              onClick={() => {
                                void handlePatchBoard({ canvas_theme: th.id });
                                recordBoardAudit(
                                  "theme.changed",
                                  "board",
                                  `Switched canvas theme to ${th.label}`
                                );
                              }}
                              style={{
                                backgroundColor: th.swatchBg,
                                borderColor: isCurrent
                                  ? "#4262ff"
                                  : th.swatchBorder,
                              }}
                              className={`h-7 rounded-lg border-2 flex items-center justify-center cursor-pointer ${
                                isCurrent ? "ring-2 ring-[#4262ff]/35" : ""
                              }`}
                            >
                              {isCurrent && (
                                <Check
                                  className={`w-3.5 h-3.5 ${
                                    th.isDark ? "text-white" : "text-[#4262ff]"
                                  }`}
                                />
                              )}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {canEdit && (
                    <div className="px-3 py-2 rounded-[10px] bg-[#fafaf9] border border-[#ecece9] flex items-center justify-between gap-2">
                      <span className="flex items-center gap-2 text-xs font-medium text-[#1c1c1e]">
                        <Timer className="w-4 h-4 text-[#555861] shrink-0" />
                        <span>Timer</span>
                      </span>
                      <div className="flex items-center gap-1 flex-wrap justify-end">
                        {[1, 3, 5, 10].map((m) => (
                          <button
                            key={m}
                            type="button"
                            onClick={() => {
                              handleStartTimer(m);
                              setShowMobileBoardMenu(false);
                            }}
                            className="h-7 px-2 rounded-[7px] bg-white border border-[#e4e4e0] hover:border-[#4262ff] text-[11.5px] font-semibold text-[#1c1c1e] cursor-pointer"
                          >
                            {m}m
                          </button>
                        ))}
                        {timerRemainingSec !== null && (
                          <button
                            type="button"
                            onClick={() => {
                              handleStartTimer(null);
                              setShowMobileBoardMenu(false);
                            }}
                            className="h-7 px-2 rounded-[7px] bg-rose-50 border border-rose-200 text-[11.5px] font-semibold text-rose-600 cursor-pointer"
                          >
                            Stop
                          </button>
                        )}
                      </div>
                    </div>
                  )}
                </div>

                {/* Section 2: Board & Tools */}
                <div className="pt-2 border-t border-[#ecece9] space-y-0.5">
                  <p className="px-2.5 py-1 text-[10.5px] font-semibold uppercase tracking-wider text-[#8e8e93]">
                    Board &amp; Tools
                  </p>

                  <button
                    type="button"
                    onClick={() => {
                      setShowMobileBoardMenu(false);
                      setShowCommandPalette(true);
                    }}
                    className="w-full px-3 py-2.5 rounded-[10px] hover:bg-[#f3f3f1] flex items-center gap-2.5 text-left cursor-pointer"
                  >
                    <Search className="w-4 h-4 text-[#555861] shrink-0" />
                    <span className="font-medium">Search &amp; Commands</span>
                  </button>

                  {!persona.isVisitor && siblingBoards.length > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        setShowMobileBoardMenu(false);
                        setShowLayersPanel(false);
                        setShowSpaceSidebar(true);
                      }}
                      className="w-full px-3 py-2.5 rounded-[10px] hover:bg-[#f3f3f1] flex items-center gap-2.5 text-left cursor-pointer"
                    >
                      <LayoutPanelLeft className="w-4 h-4 text-[#555861] shrink-0" />
                      <span className="font-medium">Spaces &amp; Boards</span>
                    </button>
                  )}

                  {canEdit && (
                    <>
                      <button
                        type="button"
                        onClick={() => {
                          setShowMobileBoardMenu(false);
                          setShowComponentLibrary(true);
                        }}
                        className="w-full px-3 py-2.5 rounded-[10px] hover:bg-[#f3f3f1] flex items-center gap-2.5 text-left cursor-pointer"
                      >
                        <Blocks className="w-4 h-4 text-[#555861] shrink-0" />
                        <span className="font-medium">
                          Components &amp; Icon Kits
                        </span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setShowMobileBoardMenu(false);
                          setShowMeetingModal(true);
                        }}
                        className="w-full px-3 py-2.5 rounded-[10px] hover:bg-[#eef2ff] flex items-center gap-2.5 text-left cursor-pointer"
                      >
                        <Mic className="w-4 h-4 text-[#3859ff] shrink-0" />
                        <span className="font-medium">AI Meeting-to-Board</span>
                      </button>
                    </>
                  )}

                  {!persona.isVisitor && (
                    <button
                      type="button"
                      onClick={() => {
                        setShowMobileBoardMenu(false);
                        setWebhooksInitialTab("webhooks");
                        setShowWebhooksModal(true);
                      }}
                      className="w-full px-3 py-2.5 rounded-[10px] hover:bg-[#f3f3f1] flex items-center gap-2.5 text-left cursor-pointer"
                    >
                      <Webhook className="w-4 h-4 text-[#555861] shrink-0" />
                      <span className="font-medium">
                        Webhooks &amp; GitHub Push
                      </span>
                    </button>
                  )}

                  {!persona.isVisitor && (
                    <button
                      type="button"
                      onClick={() => {
                        setShowMobileBoardMenu(false);
                        setGlobalSearchTab("search");
                        setShowGlobalSearchModal(true);
                      }}
                      className="w-full px-3 py-2.5 rounded-[10px] hover:bg-[#f3f3f1] flex items-center gap-2.5 text-left cursor-pointer"
                    >
                      <Link2 className="w-4 h-4 text-[#555861] shrink-0" />
                      <span className="font-medium">
                        Global Search &amp; [[Backlinks]]
                      </span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => {
                      setShowMobileBoardMenu(false);
                      setShowTimelapseModal(true);
                    }}
                    className="w-full px-3 py-2.5 rounded-[10px] hover:bg-[#f3f3f1] flex items-center gap-2.5 text-left cursor-pointer"
                  >
                    <Film className="w-4 h-4 text-[#555861] shrink-0" />
                    <span className="font-medium">Board Timelapse Replay</span>
                  </button>

                  {!persona.isVisitor && canEdit && (
                    <button
                      type="button"
                      onClick={() => {
                        setShowMobileBoardMenu(false);
                        setShowPluginSdkDrawer(true);
                      }}
                      className="w-full px-3 py-2.5 rounded-[10px] hover:bg-[#eef2ff] flex items-center gap-2.5 text-left cursor-pointer"
                    >
                      <Puzzle className="w-4 h-4 text-[#3859ff] shrink-0" />
                      <span className="font-medium">Canvas Plugins (SDK)</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => {
                      setShowMobileBoardMenu(false);
                      setShowExportStudio(true);
                    }}
                    className="w-full px-3 py-2.5 rounded-[10px] hover:bg-[#f3f3f1] flex items-center gap-2.5 text-left cursor-pointer"
                  >
                    <Presentation className="w-4 h-4 text-[#3859ff] shrink-0" />
                    <span className="font-medium">
                      Export Studio (.PPTX / TSX / PRD)
                    </span>
                  </button>

                  {canEdit && (
                    <>
                      <button
                        type="button"
                        onClick={() => {
                          setShowMobileBoardMenu(false);
                          setShowSchemaExport(true);
                        }}
                        className="w-full px-3 py-2.5 rounded-[10px] hover:bg-[#f3f3f1] flex items-center gap-2.5 text-left cursor-pointer"
                      >
                        <DatabaseIcon className="w-4 h-4 text-[#555861] shrink-0" />
                        <span className="font-medium">
                          DB Schema Designer (SQL / Prisma)
                        </span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setShowMobileBoardMenu(false);
                          setShowFacilitatorKit(true);
                        }}
                        className="w-full px-3 py-2.5 rounded-[10px] hover:bg-[#eef2ff] flex items-center gap-2.5 text-left cursor-pointer"
                      >
                        <Dices className="w-4 h-4 text-[#3859ff] shrink-0" />
                        <span className="font-medium">
                          Spin-the-Wheel &amp; Focus Audio
                        </span>
                      </button>
                    </>
                  )}

                  <button
                    type="button"
                    onClick={() => {
                      setShowMobileBoardMenu(false);
                      setShowAuditLogDrawer(true);
                    }}
                    className="w-full px-3 py-2.5 rounded-[10px] hover:bg-[#f3f3f1] flex items-center gap-2.5 text-left cursor-pointer"
                  >
                    <ShieldCheck className="w-4 h-4 text-[#555861] shrink-0" />
                    <span className="font-medium">Board Audit Log</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setShowMobileBoardMenu(false);
                      setShowFramesPanel(false);
                      setShowCommentsPanel(false);
                      setShowMinimap(false);
                      setShowInsightsDrawer(true);
                    }}
                    className="w-full px-3 py-2.5 rounded-[10px] hover:bg-[#f3f3f1] flex items-center gap-2.5 text-left cursor-pointer"
                  >
                    <BarChart3 className="w-4 h-4 text-[#555861] shrink-0" />
                    <span className="font-medium">
                      Board Insights &amp; Embed
                    </span>
                  </button>

                  {!persona.isVisitor && (
                    <>
                      <button
                        type="button"
                        onClick={() => {
                          setShowMobileBoardMenu(false);
                          setShowMcpModal(true);
                        }}
                        className="w-full px-3 py-2.5 rounded-[10px] hover:bg-[#eef2ff] flex items-center gap-2.5 text-left cursor-pointer"
                      >
                        <AntigravityMark className="w-4 h-4 shrink-0" />
                        <span className="font-medium">
                          Connect MCP Agents (Antigravity)
                        </span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setShowMobileBoardMenu(false);
                          setShowVersionHistoryModal(true);
                        }}
                        className="w-full px-3 py-2.5 rounded-[10px] hover:bg-[#f3f3f1] flex items-center gap-2.5 text-left cursor-pointer"
                      >
                        <History className="w-4 h-4 text-[#555861] shrink-0" />
                        <span className="font-medium">Version History</span>
                      </button>
                    </>
                  )}

                  {canEdit && (
                    <div className="px-3 py-2 rounded-[10px] bg-[#fafaf9] border border-[#ecece9] space-y-2">
                      <span className="text-[11px] font-semibold uppercase tracking-wider text-[#656871] block">
                        Canvas Theme
                      </span>
                      <div className="grid grid-cols-5 gap-1.5">
                        {BOARD_THEME_LIST.map((th) => {
                          const isCurrent = activeBoardTheme.id === th.id;
                          return (
                            <button
                              key={th.id}
                              type="button"
                              title={th.label}
                              onClick={() => {
                                void handlePatchBoard({ canvas_theme: th.id });
                                recordBoardAudit(
                                  "theme.changed",
                                  "board",
                                  `Switched canvas theme to ${th.label}`
                                );
                              }}
                              style={{
                                backgroundColor: th.swatchBg,
                                borderColor: isCurrent
                                  ? "#4262ff"
                                  : th.swatchBorder,
                              }}
                              className={`h-7 rounded-lg border-2 flex items-center justify-center cursor-pointer ${
                                isCurrent ? "ring-2 ring-[#4262ff]/35" : ""
                              }`}
                            >
                              {isCurrent && (
                                <Check
                                  className={`w-3.5 h-3.5 ${
                                    th.isDark ? "text-white" : "text-[#4262ff]"
                                  }`}
                                />
                              )}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {canEdit && (
                    <div className="px-3 py-2 rounded-[10px] bg-[#fafaf9] border border-[#ecece9] flex items-center justify-between gap-2">
                      <span className="flex items-center gap-2 text-xs font-medium text-[#1c1c1e]">
                        <Grid3x3 className="w-4 h-4 text-[#555861] shrink-0" />
                        <span>Grid</span>
                      </span>
                      <div className="flex items-center gap-1">
                        {(
                          [
                            { key: "grid", label: "Lines" },
                            { key: "dots", label: "Dots" },
                            { key: "blank", label: "Blank" },
                          ] as const
                        ).map((opt) => (
                          <button
                            key={opt.key}
                            type="button"
                            onClick={() => {
                              void handlePatchBoard({
                                background_style: opt.key,
                              });
                            }}
                            className={`h-7 px-2.5 rounded-[7px] text-[11.5px] font-semibold border transition cursor-pointer ${
                              board.background_style === opt.key
                                ? "bg-[#eef2ff] border-[#4262ff] text-[#4262ff]"
                                : "bg-white border-[#e4e4e0] text-[#555861]"
                            }`}
                          >
                            {opt.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                {/* Section 3: Export & Import */}
                <div className="pt-2 border-t border-[#ecece9] space-y-1.5">
                  <p className="px-2.5 py-0.5 text-[10.5px] font-semibold uppercase tracking-wider text-[#8e8e93]">
                    Export &amp; Import
                  </p>
                  <div className="grid grid-cols-2 gap-1.5 px-1">
                    <button
                      type="button"
                      onClick={() => {
                        setShowMobileBoardMenu(false);
                        void handleExportPdf();
                      }}
                      className="h-9 px-2.5 rounded-[9px] bg-[#fafaf9] hover:bg-[#f2f2ef] border border-[#ecece9] text-xs font-medium flex items-center gap-2 cursor-pointer"
                    >
                      <FileText className="w-3.5 h-3.5 text-[#555861] shrink-0" />
                      <span className="truncate">Export PDF</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setShowMobileBoardMenu(false);
                        handleExportPng();
                      }}
                      className="h-9 px-2.5 rounded-[9px] bg-[#fafaf9] hover:bg-[#f2f2ef] border border-[#ecece9] text-xs font-medium flex items-center gap-2 cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5 text-[#555861] shrink-0" />
                      <span className="truncate">Export PNG</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setShowMobileBoardMenu(false);
                        handleExportSvg();
                      }}
                      className="h-9 px-2.5 rounded-[9px] bg-[#fafaf9] hover:bg-[#f2f2ef] border border-[#ecece9] text-xs font-medium flex items-center gap-2 cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5 text-[#555861] shrink-0" />
                      <span className="truncate">Export SVG</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setShowMobileBoardMenu(false);
                        handleExportJson();
                      }}
                      className="h-9 px-2.5 rounded-[9px] bg-[#fafaf9] hover:bg-[#f2f2ef] border border-[#ecece9] text-xs font-medium flex items-center gap-2 cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5 text-[#555861] shrink-0" />
                      <span className="truncate">Export JSON</span>
                    </button>
                    {currentProfile && (
                      <button
                        type="button"
                        onClick={() => {
                          setShowMobileBoardMenu(false);
                          setShowPublishTemplateModal(true);
                        }}
                        className="col-span-2 h-9 px-2.5 rounded-[9px] bg-[#fafaf9] hover:bg-[#f2f2ef] border border-[#ecece9] text-xs font-medium flex items-center gap-2 cursor-pointer"
                      >
                        <LayoutTemplate className="w-3.5 h-3.5 text-[#555861] shrink-0" />
                        <span>Publish as template...</span>
                      </button>
                    )}
                    {canEdit && (
                      <>
                        <button
                          type="button"
                          onClick={() => {
                            setShowMobileBoardMenu(false);
                            pendingCsvWorldRef.current = null;
                            csvInputRef.current?.click();
                          }}
                          className="h-9 px-2.5 rounded-[9px] bg-[#fafaf9] hover:bg-[#f2f2ef] border border-[#ecece9] text-xs font-medium flex items-center gap-2 cursor-pointer"
                        >
                          <FileSpreadsheet className="w-3.5 h-3.5 text-[#555861] shrink-0" />
                          <span className="truncate">Import CSV</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setShowMobileBoardMenu(false);
                            importInputRef.current?.click();
                          }}
                          className="h-9 px-2.5 rounded-[9px] bg-[#fafaf9] hover:bg-[#f2f2ef] border border-[#ecece9] text-xs font-medium flex items-center gap-2 cursor-pointer"
                        >
                          <Upload className="w-3.5 h-3.5 text-[#555861] shrink-0" />
                          <span className="truncate">Import JSON</span>
                        </button>
                      </>
                    )}
                  </div>
                </div>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>

      {/* Mobile Bottom-Left Horizontal Undo / Redo Island (Never collides with Left Rail or Bottom-Right Zoom Bar) */}
      {!embedViewOnly && presentingIndex === null && canEdit && (
        <div className="sm:hidden absolute left-2 bottom-2 z-30 miro-island rounded-[10px] h-9 px-1 flex items-center gap-0.5">
          <button
            type="button"
            disabled={undoStack.length === 0}
            onClick={handleUndo}
            title="Undo"
            className="w-8 h-8 rounded-[7px] flex items-center justify-center text-[#1c1c1e] hover:bg-[#f2f2f3] disabled:opacity-30 cursor-pointer"
          >
            <Undo2 className="w-4 h-4" />
          </button>
          <button
            type="button"
            disabled={redoStack.length === 0}
            onClick={handleRedo}
            title="Redo"
            className="w-8 h-8 rounded-[7px] flex items-center justify-center text-[#1c1c1e] hover:bg-[#f2f2f3] disabled:opacity-30 cursor-pointer"
          >
            <Redo2 className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Stamp / Reaction Sticker Wheel & Cursor Chat Dock */}
      <StampWheelDock
        open={showStampWheel && canEdit && presentingIndex === null}
        activeEmoji={activeStampEmoji}
        onSelectStamp={(emoji) => {
          setActiveStampEmoji(emoji);
          setActiveTool("stamp");
          setShowStampWheel(false);
        }}
        onOpenCursorChat={() => setCursorChatOpen(true)}
        onClose={() => setShowStampWheel(false)}
      />

      {/* Live Cursor Chat Floating Bubble (Triggered via `/` anywhere on canvas) */}
      <LiveCursorChatInputBubble
        open={cursorChatOpen && presentingIndex === null}
        screenX={lastMouseScreenRef.current.x}
        screenY={lastMouseScreenRef.current.y}
        color={persona.color}
        text={cursorChatText}
        onChangeText={handleCursorChatChange}
        onClose={() => setCursorChatOpen(false)}
      />

      {/* Board-Wide Find & Replace Bar (`Ctrl+H`) */}
      <AnimatePresence>
        {showFindReplace && presentingIndex === null && !focusedDiagram && (
          <BoardFindReplaceBar
            widgets={widgets}
            canEdit={canEdit}
            onFocusWidget={(wId) => {
              focusWidgetOnMount(wId);
              setSelectedIds([wId]);
            }}
            onApplyWidgetReplacements={handleApplyFindReplacements}
            onClose={() => setShowFindReplace(false)}
          />
        )}
      </AnimatePresence>

      {/* Miro Cascading Formats & Activities Flyout Menu */}
      <AnimatePresence>
        {showFormatsMenu && canEdit && (
          <FormatsMenu
            leftOffsetClass={
              showLayersPanel
                ? "sm:left-88"
                : showSpaceSidebar
                  ? "sm:left-80"
                  : "sm:left-17"
            }
            onSelectPreset={(cat, preset) =>
              void handleInsertFormatPreset(cat, preset)
            }
            onGenerateWithSidekicks={(cat, prompt) =>
              void handleGenerateWithSidekicks(cat, prompt)
            }
            onStartTalktrack={() => void handleStartTalktrackRecording()}
            onCreateMindMap={() => void handleCreateMindMap()}
            onOpenEmbedModal={() => setShowEmbedModal(true)}
            onOpenAiIllustration={() => setShowIllustrationModal(true)}
            onOpenGitHubSync={() => {
              setGithubSyncTargetWidget(null);
              setShowGitHubSyncModal(true);
            }}
            onOpenPrototypePlayer={() => {
              setPrototypeTargetId(selectedIds[0] ?? null);
              setShowPrototypePlayer(true);
            }}
            onOpenMcpModal={
              !persona.isVisitor ? () => setShowMcpModal(true) : undefined
            }
            onOpenInsightsDrawer={() => {
              setShowFramesPanel(false);
              setShowCommentsPanel(false);
              setShowMinimap(false);
              setShowInsightsDrawer(true);
            }}
            onOpenTemplates={() => setShowTemplatesDrawer(true)}
            onOpenStamps={() => {
              setShowStampWheel(true);
              setActiveTool("stamp");
            }}
            onOpenWorkshop={() => setShowWorkshopModal(true)}
            onOpenComponentLibrary={() => setShowComponentLibrary(true)}
            onOpenMeetingSynthesizer={() => setShowMeetingModal(true)}
            onOpenWebhooks={
              !persona.isVisitor
                ? () => {
                    setWebhooksInitialTab("webhooks");
                    setShowWebhooksModal(true);
                  }
                : undefined
            }
            onOpenGlobalSearch={
              !persona.isVisitor
                ? () => {
                    setGlobalSearchTab("search");
                    setShowGlobalSearchModal(true);
                  }
                : undefined
            }
            onOpenTimelapse={() => setShowTimelapseModal(true)}
            onOpenPluginSdk={
              !persona.isVisitor
                ? () => setShowPluginSdkDrawer(true)
                : undefined
            }
            onOpenExportStudio={() => setShowExportStudio(true)}
            onOpenSchemaExport={() => setShowSchemaExport(true)}
            onOpenFacilitatorKit={() => setShowFacilitatorKit(true)}
            onOpenAuditLog={() => setShowAuditLogDrawer(true)}
            onOpenFormBuilder={() => setShowFormBuilderModal(true)}
            onClose={() => setShowFormatsMenu(false)}
          />
        )}
      </AnimatePresence>

      {/* Templates Quick-Insert Popover */}
      <AnimatePresence>
        {showTemplatesDrawer && canEdit && (
          <motion.div
            initial={{ opacity: 0, x: -12, scale: 0.96 }}
            animate={{ opacity: 1, x: 0, scale: 1 }}
            exit={{ opacity: 0, x: -8, scale: 0.97 }}
            transition={{ type: "spring", stiffness: 480, damping: 32 }}
            className={`absolute left-12 right-2 sm:right-auto ${
              showLayersPanel
                ? "sm:left-88"
                : showSpaceSidebar
                  ? "sm:left-80"
                  : "sm:left-18"
            } top-[54px] sm:top-1/2 sm:-translate-y-1/2 z-40 sm:w-72 rounded-2xl bg-white border border-slate-200 shadow-2xl p-3 space-y-2`}
          >
          <div className="flex items-center justify-between px-1">
            <span className="text-xs font-bold text-slate-800">
              Add Template to Canvas
            </span>
            <button
              type="button"
              onClick={() => setShowTemplatesDrawer(false)}
              className="p-1 rounded-lg hover:bg-slate-100 text-slate-400 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="space-y-1.5 max-h-80 overflow-y-auto">
            {communityTemplates.length > 0 && (
              <>
                <p className="px-1 pt-0.5 text-[10px] font-bold uppercase tracking-wider text-[#4262ff]">
                  Community Templates
                </p>
                {communityTemplates.map((ct) => (
                  <button
                    key={ct.id}
                    type="button"
                    onClick={() => void handleInsertCommunityTemplate(ct)}
                    className="w-full text-left p-2 rounded-xl border border-slate-200/80 hover:border-[#4262ff] hover:bg-[#eef2ff]/40 transition flex items-start gap-2.5 cursor-pointer"
                  >
                    <div
                      style={{
                        backgroundColor: ct.thumbnail_accent || "#f4f5f8",
                      }}
                      className="w-12 h-9 rounded-lg overflow-hidden border border-black/5 flex items-center justify-center shrink-0"
                    >
                      {ct.thumbnail_url ? (
                        /* eslint-disable-next-line @next/next/no-img-element */
                        <img
                          src={ct.thumbnail_url}
                          alt={ct.title}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <LayoutTemplate className="w-4 h-4 text-[#4262ff]" />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-medium text-[#1c1c1e] truncate">
                        {ct.title}
                      </p>
                      <p className="text-[10.5px] text-[#6e6e73] truncate">
                        by {ct.creator_name} · {ct.widget_count} items
                      </p>
                    </div>
                  </button>
                ))}
                <div className="border-t border-[#ecece9] my-1.5" />
                <p className="px-1 text-[11px] text-[#8e8e93]">
                  Starter layouts
                </p>
              </>
            )}
            {BOARD_TEMPLATES.filter((t) => t.key !== "blank").map((tpl) => (
              <button
                key={tpl.key}
                type="button"
                onClick={() => void handleInsertTemplate(tpl.key)}
                className="w-full text-left p-2.5 rounded-xl border border-slate-200/80 hover:border-indigo-400 hover:bg-indigo-50/40 transition flex items-start gap-2.5 cursor-pointer"
              >
                <span
                  className="w-9 h-9 rounded-lg flex items-center justify-center text-lg shrink-0"
                  style={{ backgroundColor: tpl.accent }}
                >
                  {tpl.badge}
                </span>
                <div className="min-w-0">
                  <p className="text-xs font-bold text-slate-900 truncate">
                    {tpl.name}
                  </p>
                  <p className="text-[11px] text-slate-500 line-clamp-2">
                    {tpl.description}
                  </p>
                </div>
              </button>
            ))}
          </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ========================================================================
          4. COMPACT FLOATING SELECTION BAR (Minimal Icon-First Miro / Figma Bar)
         ======================================================================== */}
      <AnimatePresence>
        {canEdit && primarySelected && !editingWidgetId && presentingIndex === null && (() => {
          const colorChannels: Array<{
            key: "fill" | "stroke" | "text";
            label: string;
          }> =
            primarySelected.type === "frame"
              ? [
                  { key: "fill", label: "Fill" },
                  { key: "stroke", label: "Border" },
                ]
              : primarySelected.type === "shape"
                ? [
                    { key: "fill", label: "Fill" },
                    { key: "stroke", label: "Border" },
                    { key: "text", label: "Text" },
                  ]
                : primarySelected.type === "sticky"
                  ? [
                      { key: "fill", label: "Fill" },
                      { key: "text", label: "Text" },
                    ]
                  : primarySelected.type === "text"
                    ? [{ key: "text", label: "Text" }]
                    : primarySelected.type === "connector" ||
                        primarySelected.type === "pen"
                      ? [{ key: "stroke", label: "Stroke" }]
                      : [];

          const activeChannel =
            colorChannels.find((c) => c.key === colorChannel)?.key ??
            colorChannels[0]?.key ??
            "fill";

          const currentChannelColor =
            activeChannel === "fill"
              ? primarySelected.style.fill ||
                (primarySelected.type === "sticky"
                  ? "#fff9b1"
                  : primarySelected.type === "shape"
                    ? "#e8ecff"
                    : "#ffffff")
              : activeChannel === "stroke"
                ? primarySelected.style.stroke ||
                  (primarySelected.type === "frame"
                    ? "#d8d8dc"
                    : primarySelected.type === "shape"
                      ? "#4262ff"
                      : "#1c1c1e")
                : primarySelected.style.textColor || "#1c1c1e";

          const normalizedPickerHex = /^#[0-9a-fA-F]{6}$/.test(
            currentChannelColor
          )
            ? currentChannelColor
            : "#ffffff";

          const presetPalette =
            activeChannel === "text" || activeChannel === "stroke"
              ? [
                  "#1c1c1e",
                  "#475569",
                  "#94a3b8",
                  "#d8d8dc",
                  "#ffffff",
                  "#4262ff",
                  "#7c3aed",
                  "#16a34a",
                  "#ca8a04",
                  "#db2777",
                  "#dc2626",
                  "#0284c7",
                ]
              : [
                  "#ffffff",
                  "#f4f5f7",
                  "#fff9b1",
                  "#fde68a",
                  "#dcfce7",
                  "#e0f2fe",
                  "#e8ecff",
                  "#fae8ff",
                  "#fee2e2",
                  "#ffd4a8",
                  "#4262ff",
                  "#1c1c1e",
                ];

          return (
            <motion.div
              initial={{ opacity: 0, y: -8, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -6, scale: 0.97 }}
              transition={{ type: "spring", stiffness: 500, damping: 32 }}
              onPointerDown={(e) => e.stopPropagation()}
              className="absolute top-[54px] sm:top-16 left-[52px] right-2 sm:left-1/2 sm:right-auto sm:-translate-x-1/2 z-30 sm:max-w-[calc(100vw-16px)] flex flex-col items-start sm:items-center"
            >
              <div className="max-w-full miro-popover rounded-[11px] px-1.5 py-1 flex flex-nowrap items-center justify-start sm:justify-center gap-1 text-xs overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden [&>*]:shrink-0">
              {/* 1. Single Color Swatch Button (Popover renders outside scroll strip below) */}
              {colorChannels.length > 0 && (
                <div className="flex items-center">
                  <button
                    type="button"
                    disabled={primarySelected.is_locked}
                    onClick={() => {
                      setCustomHexDraft(null);
                      setFloatingPopover((p) =>
                        p === "color" ? null : "color"
                      );
                    }}
                    title="Color (Presets & Custom HEX)"
                    className={`w-8 h-8 sm:w-7 sm:h-7 rounded-[7px] flex items-center justify-center transition cursor-pointer disabled:opacity-40 ${
                      floatingPopover === "color"
                        ? "bg-[#e8ecff]"
                        : "hover:bg-[#f2f2f3]"
                    }`}
                  >
                    <span
                      className="w-4.5 h-4.5 rounded-full border border-black/20 shadow-2xs"
                      style={{
                        backgroundColor:
                          primarySelected.type === "text"
                            ? primarySelected.style.textColor || "#1c1c1e"
                            : primarySelected.type === "connector" ||
                                primarySelected.type === "pen"
                              ? primarySelected.style.stroke || "#1c1c1e"
                              : primarySelected.style.fill || "#ffffff",
                      }}
                    />
                  </button>
                </div>
              )}

              {/* 2. Compact Font Family & Font Size (Sticky / Shape / Text) */}
              {(primarySelected.type === "sticky" ||
                primarySelected.type === "shape" ||
                primarySelected.type === "text") && (
                <div className="flex items-center gap-0.5 pl-1 border-l border-slate-200">
                  <select
                    disabled={primarySelected.is_locked}
                    value={primarySelected.style.fontFamily || "sans"}
                    onChange={(e) =>
                      mutateSelectedWidgets("Change Font", (w) => ({
                        ...w,
                        style: {
                          ...w.style,
                          fontFamily:
                            e.target.value as CanvasWidget["style"]["fontFamily"],
                        },
                      }))
                    }
                    title="Font"
                    className="h-7 px-1.5 rounded-[6px] hover:bg-[#f2f2f3] bg-transparent font-medium text-[11.5px] text-[#1c1c1e] focus:outline-none cursor-pointer"
                  >
                    <option value="sans">Sans</option>
                    <option value="display">Display</option>
                    <option value="hand">Hand</option>
                    <option value="mono">Mono</option>
                  </select>

                  <button
                    type="button"
                    disabled={primarySelected.is_locked}
                    onClick={() =>
                      mutateSelectedWidgets("Font -", (w) => ({
                        ...w,
                        style: {
                          ...w.style,
                          fontSize: Math.max(11, (w.style.fontSize || 15) - 2),
                        },
                      }))
                    }
                    title="Decrease font size"
                    className="w-6 h-7 rounded-[6px] flex items-center justify-center hover:bg-[#f2f2f3] cursor-pointer"
                  >
                    <Minus className="w-3 h-3" />
                  </button>
                  <span className="font-mono text-[11px] w-5 text-center text-slate-700">
                    {primarySelected.style.fontSize || 15}
                  </span>
                  <button
                    type="button"
                    disabled={primarySelected.is_locked}
                    onClick={() =>
                      mutateSelectedWidgets("Font +", (w) => ({
                        ...w,
                        style: {
                          ...w.style,
                          fontSize: Math.min(48, (w.style.fontSize || 15) + 2),
                        },
                      }))
                    }
                    title="Increase font size"
                    className="w-6 h-7 rounded-[6px] flex items-center justify-center hover:bg-[#f2f2f3] cursor-pointer"
                  >
                    <Plus className="w-3 h-3" />
                  </button>
                </div>
              )}

              {/* 3. Shape / Connector Variant */}
              {primarySelected.type === "shape" && (
                <select
                  disabled={primarySelected.is_locked}
                  value={primarySelected.style.variant || "rounded"}
                  onChange={(e) =>
                    mutateSelectedWidgets("Change Shape", (w) => ({
                      ...w,
                      style: {
                        ...w.style,
                        variant: e.target.value as ShapeVariant,
                      },
                    }))
                  }
                  title="Shape Variant"
                  className="h-7 px-1.5 rounded-[6px] hover:bg-[#f2f2f3] bg-transparent font-medium text-[11.5px] cursor-pointer focus:outline-none"
                >
                  <option value="rounded">Rounded</option>
                  <option value="rect">Rect</option>
                  <option value="circle">Circle</option>
                  <option value="diamond">Diamond</option>
                  <option value="pill">Pill</option>
                </select>
              )}

              {primarySelected.type === "connector" && (
                <div className="flex items-center gap-0.5">
                  <select
                    disabled={primarySelected.is_locked}
                    value={primarySelected.style.routing || "curved"}
                    onChange={(e) => {
                      const nextRouting = e.target.value as ConnectorRouting;
                      setConnectorRouting(nextRouting);
                      mutateSelectedWidgets("Connector Routing", (w) => ({
                        ...w,
                        style: { ...w.style, routing: nextRouting },
                      }));
                    }}
                    title="Connector Path Routing"
                    className="h-7 px-1.5 rounded-[6px] hover:bg-[#f2f2f3] bg-transparent font-medium text-[11.5px] cursor-pointer focus:outline-none"
                  >
                    <option value="curved">Curved</option>
                    <option value="elbow">Elbow</option>
                    <option value="straight">Straight</option>
                  </select>

                  <select
                    disabled={primarySelected.is_locked}
                    value={primarySelected.style.lineStyle || "solid"}
                    onChange={(e) => {
                      const nextLine = e.target.value as ConnectorLineStyle;
                      mutateSelectedWidgets("Connector Line Style", (w) => ({
                        ...w,
                        style: { ...w.style, lineStyle: nextLine },
                      }));
                    }}
                    title="Line Dash Style"
                    className="h-7 px-1.5 rounded-[6px] hover:bg-[#f2f2f3] bg-transparent font-medium text-[11.5px] cursor-pointer focus:outline-none"
                  >
                    <option value="solid">Solid</option>
                    <option value="dashed">Dashed</option>
                    <option value="dotted">Dotted</option>
                  </select>

                  <select
                    disabled={primarySelected.is_locked}
                    value={
                      primarySelected.style.startArrowStyle ??
                      (primarySelected.style.startArrow ? "arrow" : "none")
                    }
                    onChange={(e) => {
                      const nextCap = e.target.value as ConnectorArrowStyle;
                      mutateSelectedWidgets("Start Arrowhead", (w) => ({
                        ...w,
                        style: {
                          ...w.style,
                          startArrowStyle: nextCap,
                          startArrow: nextCap !== "none",
                        },
                      }));
                    }}
                    title="Start Cap Style"
                    className="h-7 px-1.5 rounded-[6px] hover:bg-[#f2f2f3] bg-transparent font-medium text-[11.5px] cursor-pointer focus:outline-none"
                  >
                    <option value="none">Start: None</option>
                    <option value="arrow">Start: Arrow</option>
                    <option value="diamond">Start: Diamond</option>
                    <option value="circle">Start: Dot</option>
                    <option value="crowfoot">Start: 1:N ERD</option>
                  </select>

                  <select
                    disabled={primarySelected.is_locked}
                    value={
                      primarySelected.style.endArrowStyle ??
                      (primarySelected.style.endArrow === false
                        ? "none"
                        : "arrow")
                    }
                    onChange={(e) => {
                      const nextCap = e.target.value as ConnectorArrowStyle;
                      mutateSelectedWidgets("End Arrowhead", (w) => ({
                        ...w,
                        style: {
                          ...w.style,
                          endArrowStyle: nextCap,
                          endArrow: nextCap !== "none",
                        },
                      }));
                    }}
                    title="End Cap Style"
                    className="h-7 px-1.5 rounded-[6px] hover:bg-[#f2f2f3] bg-transparent font-medium text-[11.5px] cursor-pointer focus:outline-none"
                  >
                    <option value="arrow">End: Arrow</option>
                    <option value="none">End: None</option>
                    <option value="diamond">End: Diamond</option>
                    <option value="circle">End: Dot</option>
                    <option value="crowfoot">End: 1:N ERD</option>
                  </select>

                  {!primarySelected.is_locked && (
                    <>
                      <button
                        type="button"
                        onClick={handleFlipSelectedConnectors}
                        title="Flip Connector Direction"
                        className="w-7 h-7 rounded-[6px] hover:bg-[#f2f2f3] text-[#1c1c1e] flex items-center justify-center cursor-pointer"
                      >
                        <ArrowRightLeft className="w-3.5 h-3.5 text-[#555861]" />
                      </button>
                      <button
                        type="button"
                        onClick={() => startEditingWidget(primarySelected.id)}
                        title="Edit Connector Edge Label (or Double-Click line)"
                        className="h-7 px-2 rounded-[6px] hover:bg-[#f2f2f3] text-[#1c1c1e] text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                      >
                        <TypeIcon className="w-3 h-3 text-[#555861]" />
                        <span>Label</span>
                      </button>
                    </>
                  )}
                </div>
              )}

              {/* 4. Mind Map Keyboard-First Branching, AI Expand, Collapse & Re-layout */}
              {Boolean(primarySelected.style.mindMapNode) &&
                !primarySelected.is_locked && (
                  <div className="flex items-center gap-0.5 pl-1 border-l border-slate-200">
                    <button
                      type="button"
                      onClick={() =>
                        void handleAddMindMapNode(primarySelected, "child")
                      }
                      title="Add Child Branch (Tab)"
                      className="w-7 h-7 rounded-[7px] bg-[#eef2ff] hover:bg-[#e1e8ff] text-[#4262ff] flex items-center justify-center cursor-pointer"
                    >
                      <GitFork className="w-3.5 h-3.5" />
                    </button>
                    {primarySelected.style.mindMapNode?.parentId !== null && (
                      <button
                        type="button"
                        onClick={() =>
                          void handleAddMindMapNode(primarySelected, "sibling")
                        }
                        title="Add Sibling Branch (Enter)"
                        className="w-7 h-7 rounded-[7px] hover:bg-[#f2f2f3] text-slate-700 flex items-center justify-center cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={expandingMindMapId === primarySelected.id}
                      onClick={() =>
                        void handleExpandMindMapWithAi(primarySelected)
                      }
                      title="Expand Branch with AI (adds 4 smart sub-ideas)"
                      className="h-7 px-2 rounded-[7px] bg-violet-50 hover:bg-violet-100 text-violet-700 text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer disabled:opacity-60"
                    >
                      {expandingMindMapId === primarySelected.id ? (
                        <Loader2 className="w-3 h-3 animate-spin" />
                      ) : (
                        <Sparkles className="w-3 h-3" />
                      )}
                      <span className="hidden sm:inline">AI Expand</span>
                    </button>
                    {(collapsedMindMapInfo.descendantCountByNodeId.get(
                      primarySelected.id
                    ) ?? 0) > 0 && (
                      <button
                        type="button"
                        onClick={() =>
                          void handleToggleMindMapCollapse(primarySelected.id)
                        }
                        title={
                          primarySelected.style.mindMapNode?.collapsed
                            ? "Expand hidden branch"
                            : "Collapse branch"
                        }
                        className="h-7 px-2 rounded-[7px] hover:bg-[#f2f2f3] text-slate-700 text-[11px] font-semibold cursor-pointer"
                      >
                        {primarySelected.style.mindMapNode?.collapsed
                          ? `+${collapsedMindMapInfo.descendantCountByNodeId.get(primarySelected.id)}`
                          : "Fold"}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => void handleRelayoutMindMap(primarySelected)}
                      title="Auto-balance Mind Map Tree"
                      className="w-7 h-7 rounded-[7px] hover:bg-[#f2f2f3] text-slate-600 flex items-center justify-center cursor-pointer"
                    >
                      <LayoutGrid className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}

              {/* 5. Multi-Select Smart Tidy Up, Auto-Layout, Align & Group */}
              {selectedIds.length >= 2 && (
                <div className="flex items-center gap-0.5 pl-1 border-l border-slate-200">
                  <button
                    type="button"
                    onClick={() => handleMultiAlign("tidy-smart")}
                    title="Smart Tidy Up (Auto-detects Flowchart Tree vs Grid)"
                    className="h-7 px-2 rounded-[7px] bg-emerald-50 hover:bg-emerald-100 text-emerald-800 text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                  >
                    <LayoutGrid className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">Tidy up</span>
                  </button>
                  {selectedWidgetsList.filter((w) => w.type === "sticky")
                    .length >= 2 && (
                    <>
                      <button
                        type="button"
                        disabled={clusteringStickies}
                        onClick={() => void handleClusterStickies()}
                        title="AI Affinity Clustering — Group selected sticky notes into theme frames + executive summary"
                        className="h-7 px-2 rounded-[7px] bg-[#eef2ff] hover:bg-[#e0e7ff] disabled:opacity-60 text-[#3859ff] text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                      >
                        {clusteringStickies ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <Sparkles className="w-3.5 h-3.5" />
                        )}
                        <span className="hidden sm:inline">Cluster AI</span>
                      </button>
                      <button
                        type="button"
                        onClick={handleSortSelectedStickiesByVotes}
                        title="Sort selected sticky notes by top votes & reactions"
                        className="h-7 px-2 rounded-[7px] hover:bg-[#f2f2f3] text-[#1c1c1e] text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                      >
                        <ArrowDownWideNarrow className="w-3.5 h-3.5 text-[#555861]" />
                        <span className="hidden md:inline">Sort votes</span>
                      </button>
                    </>
                  )}
                  <button
                    type="button"
                    onClick={() => handleMultiAlign("tidy-flow")}
                    title="Auto-Layout Connected Flowchart / Tree"
                    className="w-7 h-7 rounded-[7px] hover:bg-violet-50 text-violet-700 flex items-center justify-center cursor-pointer"
                  >
                    <Workflow className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleMultiAlign("left")}
                    title="Align Left"
                    className="w-7 h-7 rounded-[7px] hover:bg-[#f2f2f3] text-slate-700 flex items-center justify-center cursor-pointer"
                  >
                    <AlignStartVertical className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleMultiAlign("center-h")}
                    title="Align Center"
                    className="w-7 h-7 rounded-[7px] hover:bg-[#f2f2f3] text-slate-700 flex items-center justify-center cursor-pointer"
                  >
                    <AlignCenterVertical className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleMultiAlign("top")}
                    title="Align Top"
                    className="w-7 h-7 rounded-[7px] hover:bg-[#f2f2f3] text-slate-700 flex items-center justify-center cursor-pointer"
                  >
                    <AlignStartHorizontal className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleMultiAlign("center-v")}
                    title="Align Middle"
                    className="w-7 h-7 rounded-[7px] hover:bg-[#f2f2f3] text-slate-700 flex items-center justify-center cursor-pointer"
                  >
                    <AlignCenterHorizontal className="w-3.5 h-3.5" />
                  </button>
                  {selectedIds.length >= 3 && (
                    <>
                      <button
                        type="button"
                        onClick={() => handleMultiAlign("distribute-h")}
                        title="Distribute Horizontally"
                        className="w-7 h-7 rounded-[7px] hover:bg-[#f2f2f3] text-slate-700 flex items-center justify-center cursor-pointer"
                      >
                        <AlignHorizontalSpaceAround className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleMultiAlign("distribute-v")}
                        title="Distribute Vertically"
                        className="w-7 h-7 rounded-[7px] hover:bg-[#f2f2f3] text-slate-700 flex items-center justify-center cursor-pointer"
                      >
                        <AlignVerticalSpaceAround className="w-3.5 h-3.5" />
                      </button>
                    </>
                  )}
                  <button
                    type="button"
                    onClick={handleGroupSelected}
                    title="Group (Ctrl+G)"
                    className="w-7 h-7 rounded-[7px] hover:bg-[#eef2ff] text-[#4262ff] flex items-center justify-center cursor-pointer"
                  >
                    <Group className="w-3.5 h-3.5" />
                  </button>
                  {selectedIds.filter(
                    (id) => widgetMap.get(id)?.type === "sticky"
                  ).length >= 2 && (
                    <button
                      type="button"
                      onClick={handleClusterStickies}
                      title="Cluster selected stickies by topic"
                      className="h-7 px-2 rounded-[6px] bg-[#f3f3f1] hover:bg-[#e8e8e5] text-[#1c1c1e] font-medium text-[11px] inline-flex items-center gap-1 cursor-pointer"
                    >
                      <LayoutGrid className="w-3 h-3 text-[#555861]" />
                      <span>Cluster</span>
                    </button>
                  )}
                </div>
              )}

              {hasGroupedInSelection && (
                <button
                  type="button"
                  onClick={handleUngroupSelected}
                  title="Ungroup (Ctrl+Shift+G)"
                  className="w-7 h-7 rounded-[7px] bg-amber-50 hover:bg-amber-100 text-amber-800 flex items-center justify-center cursor-pointer"
                >
                  <Ungroup className="w-3.5 h-3.5" />
                </button>
              )}

              {/* 6. Frame Compact Icon Controls (Popover renders outside scroll strip below) */}
              {primarySelected.type === "frame" && (
                <div className="flex items-center gap-0.5 pl-1 border-l border-slate-200">
                  {!primarySelected.is_locked && (
                    <>
                      <button
                        type="button"
                        onClick={() =>
                          setFloatingPopover((p) =>
                            p === "frame" ? null : "frame"
                          )
                        }
                        title="Frame Settings (Padding, Rounded, Auto-Hug, Clip)"
                        className={`w-8 h-8 sm:w-7 sm:h-7 rounded-[7px] flex items-center justify-center transition cursor-pointer ${
                          floatingPopover === "frame"
                            ? "bg-[#e8ecff] text-[#4262ff]"
                            : "hover:bg-[#f2f2f3] text-slate-700"
                        }`}
                      >
                        <SlidersHorizontal className="w-3.5 h-3.5" />
                      </button>

                      <button
                        type="button"
                        onClick={() =>
                          handleToggleFrameFlowStart(primarySelected.id)
                        }
                        title={
                          primarySelected.style.isFlowStart
                            ? "Active Flow Start (Presentation Slide #1)"
                            : "Set as Flow Start (First Presentation Slide)"
                        }
                        className={`w-7 h-7 rounded-[7px] flex items-center justify-center transition cursor-pointer ${
                          primarySelected.style.isFlowStart ||
                          (frameFlowGraph.hasFlowArrows &&
                            frameFlowGraph.startFrameId === primarySelected.id)
                            ? "bg-[#e0f2fe] text-[#0284c7]"
                            : "hover:bg-[#f0f9ff] text-slate-600 hover:text-[#0d99ff]"
                        }`}
                      >
                        <Workflow className="w-3.5 h-3.5" />
                      </button>

                      {Boolean(primarySelected.style.nextFrameId) && (
                        <button
                          type="button"
                          onClick={() =>
                            handleSetFrameFlowTarget(primarySelected.id, null)
                          }
                          title="Disconnect Presentation Flow Arrow"
                          className="w-7 h-7 rounded-[7px] hover:bg-rose-50 text-rose-500 flex items-center justify-center cursor-pointer"
                        >
                          <Unlink className="w-3.5 h-3.5" />
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={handleUngroupSelected}
                        title="Unframe (Ctrl+Shift+G)"
                        className="w-7 h-7 rounded-[7px] hover:bg-amber-50 text-amber-700 flex items-center justify-center cursor-pointer"
                      >
                        <Ungroup className="w-3.5 h-3.5" />
                      </button>
                    </>
                  )}

                  <button
                    type="button"
                    onClick={() => handleStartPresentation(primarySelected.id)}
                    title="Present Slide"
                    className="w-7 h-7 rounded-[7px] bg-[#4262ff] hover:bg-[#3353ef] text-white flex items-center justify-center cursor-pointer"
                  >
                    <Play className="w-3.5 h-3.5 fill-current" />
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setPrototypeTargetId(primarySelected.id);
                      setShowPrototypePlayer(true);
                    }}
                    title="Preview in Interactive Prototype Device Player"
                    className="w-7 h-7 rounded-[7px] hover:bg-violet-50 text-violet-700 flex items-center justify-center cursor-pointer"
                  >
                    <Smartphone className="w-3.5 h-3.5" />
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      void handleExportSingleFrame(primarySelected, "pdf")
                    }
                    title="Export Slide as PDF"
                    className="w-7 h-7 rounded-[7px] hover:bg-rose-50 text-rose-600 flex items-center justify-center cursor-pointer"
                  >
                    <FileText className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}

              {/* 7. Quick Add Frame, Save Component & Push to GitHub Icons */}
              {primarySelected.type !== "frame" && (
                <button
                  type="button"
                  onClick={() => handleWrapSelectionInFrame(32, 16)}
                  title="Add Frame (Ctrl+Alt+G)"
                  className="w-7 h-7 rounded-[7px] hover:bg-[#f2f2f3] text-[#4262ff] flex items-center justify-center cursor-pointer"
                >
                  <FrameIcon className="w-3.5 h-3.5" />
                </button>
              )}

              {!persona.isVisitor && (
                <button
                  type="button"
                  onClick={() => setShowComponentLibrary(true)}
                  title="Save selection to Team Component Library"
                  className="w-7 h-7 rounded-[7px] hover:bg-[#f2f2f3] text-[#555861] hover:text-[#1c1c1e] flex items-center justify-center cursor-pointer"
                >
                  <Blocks className="w-3.5 h-3.5" />
                </button>
              )}

              {!persona.isVisitor &&
                selectedWidgetsList.some(
                  (w) =>
                    w.type === "sticky" ||
                    w.type === "shape" ||
                    w.type === "text"
                ) && (
                  <button
                    type="button"
                    onClick={() => {
                      setWebhooksInitialTab("github_push");
                      setShowWebhooksModal(true);
                    }}
                    title="Push selected items as GitHub Issues"
                    className="w-7 h-7 rounded-[7px] hover:bg-[#f2f2f3] text-[#1c1c1e] flex items-center justify-center cursor-pointer"
                  >
                    <GitHubMark className="w-3.5 h-3.5" />
                  </button>
                )}

              {/* Feature 1: Make Real (Sketch-to-Live-UI AI) */}
              {selectedWidgetsList.some((w) =>
                ["frame", "shape", "sticky", "text", "pen"].includes(w.type)
              ) && (
                <button
                  type="button"
                  disabled={makingReal}
                  onClick={() => void handleMakeRealFromSelection()}
                  title="Make Real: Turn selected sketch/wireframe into interactive HTML/Tailwind UI"
                  className="h-7 px-2 rounded-[7px] bg-[#eef2ff] hover:bg-[#dfe7ff] disabled:opacity-50 text-[#3859ff] text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                >
                  {makingReal ? (
                    <Loader2 className="w-3 h-3 animate-spin" />
                  ) : (
                    <Wand2 className="w-3 h-3" />
                  )}
                  <span className="hidden sm:inline">Make Real</span>
                </button>
              )}

              {/* Feature 2: Attach [[Backlink]] or Convert to Synced Block */}
              {!persona.isVisitor && (
                <button
                  type="button"
                  onClick={() => {
                    setGlobalSearchTab("backlinks");
                    setShowGlobalSearchModal(true);
                  }}
                  title="Attach [[Backlink]] or Synced Block (Ctrl+Shift+K)"
                  className="w-7 h-7 rounded-[7px] hover:bg-[#f2f2f3] text-[#555861] hover:text-[#3859ff] flex items-center justify-center cursor-pointer"
                >
                  <Link2 className="w-3.5 h-3.5" />
                </button>
              )}

              {/* Feature 5A: Instant Live Selection Math Pill (Excel-style Sum/Avg/Story Points) */}
              {selectionMath && (
                <span
                  title={`Min: ${selectionMath.min} · Max: ${selectionMath.max} · Votes: ${selectionMath.votesSum}`}
                  className="h-7 px-2 rounded-[7px] bg-emerald-50 border border-emerald-200 text-emerald-800 text-[10.5px] font-bold inline-flex items-center gap-1.5 whitespace-nowrap"
                >
                  {selectionMath.numericCount > 0 && (
                    <span>
                      Σ {selectionMath.sum.toLocaleString("en-US")} · avg{" "}
                      {selectionMath.avg.toLocaleString("en-US")}
                    </span>
                  )}
                  {selectionMath.storyPointsSum > 0 && (
                    <span>{selectionMath.storyPointsSum} pts</span>
                  )}
                </span>
              )}

              {/* Feature 5B: 1-Click Universal Object Transformer */}
              {selectedWidgetsList.filter(
                (w) => w.type === "sticky" || w.type === "shape" || w.type === "text"
              ).length >= 2 && (
                <select
                  defaultValue=""
                  onChange={(e) => {
                    const val = e.target.value as TransformTargetKind | "";
                    e.target.value = "";
                    if (val) void handleTransformSelection(val);
                  }}
                  title="1-Click Transform selected items into Table, Kanban, Mind Map, or Gantt"
                  className="h-7 px-1.5 rounded-[7px] bg-[#f3f3f1] hover:bg-[#e8e8e5] text-[#1c1c1e] text-[11px] font-semibold cursor-pointer focus:outline-none"
                >
                  <option value="" disabled>
                    ⇄ Transform
                  </option>
                  <option value="table">→ Table</option>
                  <option value="kanban">→ Kanban</option>
                  <option value="mindmap">→ Mind Map</option>
                  <option value="gantt">→ Gantt Roadmap</option>
                </select>
              )}

              {selectedIds.length === 1 &&
                (primarySelected.type === "table" ||
                  primarySelected.type === "kanban" ||
                  primarySelected.type === "gantt") && (
                  <button
                    type="button"
                    onClick={() => void handleExplodeWidgetToStickies(primarySelected)}
                    title="Explode rows/cards into individual Sticky Notes"
                    className="h-7 px-2 rounded-[7px] hover:bg-[#f2f2f3] text-[#555861] hover:text-[#1c1c1e] text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                  >
                    <ArrowRightLeft className="w-3 h-3" />
                    <span className="hidden sm:inline">→ Stickies</span>
                  </button>
                )}

              {/* Feature 7: Facilitator-Only Protected Zone Lock (Owner/Admin only) */}
              {isOwnerOrAdmin && (
                <button
                  type="button"
                  onClick={() => void handleToggleFacilitatorProtect()}
                  title={
                    primarySelected.style.facilitatorLocked
                      ? "Facilitator Protected (Click to unprotect)"
                      : "Protect Zone (Only Board Owner can unlock/edit)"
                  }
                  className={`w-7 h-7 rounded-[7px] flex items-center justify-center transition cursor-pointer ${
                    primarySelected.style.facilitatorLocked
                      ? "bg-amber-100 text-amber-800"
                      : "hover:bg-[#f2f2f3] text-[#555861] hover:text-amber-700"
                  }`}
                >
                  <ShieldCheck className="w-3.5 h-3.5" />
                </button>
              )}

              {/* 7B. Unlink Interactive Hotspot button when widget has a hotspot target */}
              {primarySelected.type !== "frame" &&
                !primarySelected.is_locked &&
                Boolean(primarySelected.style.prototypeTargetFrameId) && (
                  <button
                    type="button"
                    onClick={() =>
                      handleSetWidgetHotspotTarget(primarySelected.id, null)
                    }
                    title="Unlink Interactive Hotspot from this object"
                    className="w-7 h-7 rounded-[7px] bg-violet-50 hover:bg-rose-50 text-violet-700 hover:text-rose-600 flex items-center justify-center cursor-pointer"
                  >
                    <MousePointerClick className="w-3.5 h-3.5" />
                  </button>
                )}

              {/* 7C. CSV Export & Table <-> Kanban 1-Click Converter */}
              {(primarySelected.type === "table" ||
                primarySelected.type === "kanban") && (
                <>
                  <button
                    type="button"
                    onClick={() => handleExportWidgetCsv(primarySelected)}
                    title="Export to .CSV file"
                    className="w-7 h-7 rounded-[7px] hover:bg-emerald-50 text-emerald-700 flex items-center justify-center cursor-pointer"
                  >
                    <FileSpreadsheet className="w-3.5 h-3.5" />
                  </button>
                  {!primarySelected.is_locked && (
                    <button
                      type="button"
                      onClick={() => handleConvertTableKanban(primarySelected)}
                      title={
                        primarySelected.type === "table"
                          ? "Convert Table to Kanban Board"
                          : "Convert Kanban Board to Table"
                      }
                      className="w-7 h-7 rounded-[7px] hover:bg-sky-50 text-sky-700 flex items-center justify-center cursor-pointer"
                    >
                      {primarySelected.type === "table" ? (
                        <Columns3 className="w-3.5 h-3.5" />
                      ) : (
                        <Table2 className="w-3.5 h-3.5" />
                      )}
                    </button>
                  )}
                  {!primarySelected.is_locked && (
                    <button
                      type="button"
                      onClick={() => {
                        setGithubSyncTargetWidget(primarySelected);
                        setShowGitHubSyncModal(true);
                      }}
                      title={
                        primarySelected.style.githubRepo
                          ? `Re-sync GitHub (${primarySelected.style.githubRepo})`
                          : "Sync with GitHub Issues & Pull Requests"
                      }
                      className="w-7 h-7 rounded-[7px] hover:bg-slate-100 text-[#1c1c1e] flex items-center justify-center cursor-pointer"
                    >
                      <GitHubMark className="w-3.5 h-3.5" />
                    </button>
                  )}
                </>
              )}

              {/* 7D. Focus Doc Editor button when a Doc widget is selected */}
              {primarySelected.type === "doc" && (
                <button
                  type="button"
                  onClick={() => setFocusedDocId(primarySelected.id)}
                  title="Open Focus Doc Editor (Slash / commands & Markdown)"
                  className="h-7 px-2 rounded-[7px] bg-sky-50 hover:bg-sky-100 text-sky-700 text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                >
                  <FileText className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Focus Doc</span>
                </button>
              )}

              {/* 8. Image Crop / Background Eraser & Fit Ratio */}
              {primarySelected.type === "image" &&
                !primarySelected.is_locked && (
                  <button
                    type="button"
                    onClick={() => setEditingImageWidgetId(primarySelected.id)}
                    title="Crop, Corner Radius & Remove White Background"
                    className="h-7 px-2 rounded-[7px] bg-[#eef2ff] hover:bg-[#e0e7ff] text-[#3859ff] text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Crop className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">Edit Image</span>
                  </button>
                )}
              {primarySelected.type === "image" &&
                !primarySelected.is_locked &&
                Boolean(primarySelected.style.naturalWidth) &&
                Boolean(primarySelected.style.naturalHeight) && (
                  <button
                    type="button"
                    onClick={() =>
                      mutateSelectedWidgets("Reset Image Ratio", (w) => {
                        const nw = w.style.naturalWidth || w.width;
                        const nh = w.style.naturalHeight || w.height;
                        return {
                          ...w,
                          height: Math.max(48, Math.round(w.width * (nh / nw))),
                        };
                      })
                    }
                    title="Reset Image Aspect Ratio"
                    className="w-7 h-7 rounded-[7px] hover:bg-[#f2f2f3] text-slate-700 flex items-center justify-center cursor-pointer"
                  >
                    <Maximize2 className="w-3.5 h-3.5" />
                  </button>
                )}

              <div className="h-4 w-px bg-slate-200 mx-0.5" />

              {/* 9. Universal Icon-Only Actions: Sidekick, Edit, Duplicate, Lock, Delete, More */}
              <button
                type="button"
                data-sidekick-trigger="true"
                onClick={() => {
                  setFloatingPopover(null);
                  openAiSidekickExpanded();
                }}
                title="Sidekick AI (Ctrl+J)"
                className="w-7 h-7 rounded-[7px] bg-[#f4f2ff] hover:bg-[#e9e4ff] text-[#5b3ff8] flex items-center justify-center cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5" />
              </button>

              {!primarySelected.is_locked && primarySelected.type !== "pen" && (
                <button
                  type="button"
                  onClick={() => {
                    setFloatingPopover(null);
                    startEditingWidget(primarySelected.id);
                  }}
                  title={
                    primarySelected.type === "frame"
                      ? "Rename Frame (Enter)"
                      : "Edit Text (Double-Click / Enter)"
                  }
                  className="h-8 sm:h-7 px-2 sm:px-0 sm:w-7 rounded-[7px] bg-[#eef2ff] sm:bg-transparent hover:bg-[#e0e7ff] sm:hover:bg-[#f2f2f3] text-[#3859ff] sm:text-slate-700 flex items-center justify-center gap-1 font-semibold text-[11.5px] cursor-pointer"
                >
                  <Pencil className="w-3.5 h-3.5" />
                  <span className="sm:hidden">Edit</span>
                </button>
              )}

              <button
                type="button"
                onClick={handleDuplicateSelected}
                title="Duplicate (Ctrl+D)"
                className="w-8 h-8 sm:w-7 sm:h-7 rounded-[7px] hover:bg-[#f2f2f3] text-slate-700 flex items-center justify-center cursor-pointer"
              >
                <Copy className="w-3.5 h-3.5" />
              </button>

              <button
                type="button"
                disabled={primarySelected.is_locked && persona.isVisitor}
                onClick={() =>
                  mutateSelectedWidgets("Toggle Lock", (w) => ({
                    ...w,
                    is_locked: !w.is_locked,
                  }))
                }
                title={
                  primarySelected.is_locked && persona.isVisitor
                    ? "Visitors cannot unlock items"
                    : primarySelected.is_locked
                      ? "Unlock"
                      : "Lock"
                }
                className={`w-8 h-8 sm:w-7 sm:h-7 rounded-[7px] flex items-center justify-center transition cursor-pointer ${
                  primarySelected.is_locked
                    ? "bg-amber-100 text-amber-800"
                    : "hover:bg-[#f2f2f3] text-slate-700"
                } disabled:opacity-40`}
              >
                {primarySelected.is_locked ? (
                  <Lock className="w-3.5 h-3.5" />
                ) : (
                  <Unlock className="w-3.5 h-3.5" />
                )}
              </button>

              {!primarySelected.is_locked && (
                <button
                  type="button"
                  onClick={handleDeleteSelected}
                  title="Delete (Del)"
                  className="w-8 h-8 sm:w-7 sm:h-7 rounded-[7px] hover:bg-rose-50 text-rose-600 flex items-center justify-center cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              )}

              <button
                type="button"
                onClick={(e) => {
                  setFloatingPopover(null);
                  const r = e.currentTarget.getBoundingClientRect();
                  setContextMenu({
                    screenX: Math.round(r.left),
                    screenY: Math.round(r.bottom + 8),
                    worldX: Math.round(
                      primarySelected.x + primarySelected.width / 2
                    ),
                    worldY: Math.round(
                      primarySelected.y + primarySelected.height / 2
                    ),
                    targetWidgetId: primarySelected.id,
                  });
                }}
                title="More actions"
                className="w-8 h-8 sm:w-7 sm:h-7 rounded-[7px] hover:bg-[#f2f2f3] text-slate-700 flex items-center justify-center cursor-pointer"
              >
                <MoreHorizontal className="w-3.5 h-3.5" />
              </button>
              </div>

              {/* Unclipped Floating Sub-Popovers (Color Picker & Frame Settings) */}
              <AnimatePresence>
                {floatingPopover === "color" &&
                  colorChannels.length > 0 &&
                  !primarySelected.is_locked && (
                    <motion.div
                      initial={{ opacity: 0, y: -6, scale: 0.96 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: -4, scale: 0.97 }}
                      transition={{
                        type: "spring",
                        stiffness: 500,
                        damping: 32,
                      }}
                      className="mt-2 w-56 miro-popover rounded-[14px] p-2.5 z-50 space-y-2.5"
                    >
                      {colorChannels.length > 1 && (
                        <div className="grid grid-cols-3 gap-1 p-0.5 rounded-[8px] bg-[#f2f2f3]">
                          {colorChannels.map((ch) => (
                            <button
                              key={ch.key}
                              type="button"
                              onClick={() => {
                                setColorChannel(ch.key);
                                setCustomHexDraft(null);
                              }}
                              className={`py-1 rounded-[6px] text-[11px] font-semibold transition cursor-pointer ${
                                activeChannel === ch.key
                                  ? "bg-white text-[#050038] shadow-2xs"
                                  : "text-[#656b81] hover:text-[#1c1c1e]"
                              }`}
                            >
                              {ch.label}
                            </button>
                          ))}
                        </div>
                      )}

                      {/* Preset Swatches */}
                      <div className="grid grid-cols-6 gap-1.5">
                        {presetPalette.map((c) => (
                          <button
                            key={c}
                            type="button"
                            onClick={() => {
                              setCustomHexDraft(null);
                              applyLiveColorToSelected(activeChannel, c);
                            }}
                            title={c}
                            className={`w-6.5 h-6.5 rounded-full border transition cursor-pointer hover:scale-110 ${
                              currentChannelColor.toLowerCase() ===
                              c.toLowerCase()
                                ? "ring-2 ring-[#4262ff] ring-offset-1 border-black/15"
                                : "border-black/15"
                            }`}
                            style={{ backgroundColor: c }}
                          />
                        ))}
                      </div>

                      {/* Custom Color Wheel + HEX Input */}
                      <div className="pt-2 border-t border-slate-100 flex items-center gap-2">
                        <label
                          title="Pick any custom color"
                          style={{
                            background:
                              "conic-gradient(#ef4444, #f59e0b, #eab308, #22c55e, #06b6d4, #3b82f6, #8b5cf6, #ec4899, #ef4444)",
                          }}
                          className="relative w-7 h-7 rounded-full p-[2px] cursor-pointer hover:scale-105 transition shrink-0 shadow-2xs"
                        >
                          <span
                            className="w-full h-full rounded-full border border-white flex items-center justify-center"
                            style={{ backgroundColor: normalizedPickerHex }}
                          >
                            <Pipette className="w-3 h-3 text-slate-700 mix-blend-difference invert" />
                          </span>
                          <input
                            type="color"
                            value={normalizedPickerHex}
                            onChange={(e) => {
                              setCustomHexDraft(e.target.value.toUpperCase());
                              applyLiveColorToSelected(
                                activeChannel,
                                e.target.value
                              );
                            }}
                            className="sr-only"
                          />
                        </label>

                        <input
                          type="text"
                          maxLength={7}
                          value={
                            customHexDraft ?? normalizedPickerHex.toUpperCase()
                          }
                          onChange={(e) => {
                            const raw = e.target.value.startsWith("#")
                              ? e.target.value
                              : `#${e.target.value}`;
                            setCustomHexDraft(raw.toUpperCase());
                            if (/^#[0-9a-fA-F]{6}$/.test(raw)) {
                              applyLiveColorToSelected(activeChannel, raw);
                            }
                          }}
                          onBlur={() => setCustomHexDraft(null)}
                          placeholder="#FFFFFF"
                          className="flex-1 px-2 py-1 rounded-[7px] border border-slate-200 bg-slate-50 focus:bg-white focus:border-[#4262ff] focus:outline-none font-mono text-[11px] font-semibold text-slate-800 uppercase select-text"
                        />
                      </div>

                      {/* Feature 4: Opacity & Drop Shadow Inspector */}
                      <div className="pt-2 border-t border-slate-100 space-y-2">
                        <div className="space-y-1">
                          <div className="flex items-center justify-between text-[10.5px] font-semibold text-slate-600">
                            <span>Opacity</span>
                            <span className="font-mono text-[#3859ff]">
                              {Math.round((primarySelected.style.opacity ?? 1) * 100)}%
                            </span>
                          </div>
                          <input
                            type="range"
                            min={20}
                            max={100}
                            step={5}
                            value={Math.round(
                              (primarySelected.style.opacity ?? 1) * 100
                            )}
                            onChange={(e) => {
                              const nextOp = Number(e.target.value) / 100;
                              mutateSelectedWidgets("Opacity", (w) => ({
                                ...w,
                                style: { ...w.style, opacity: nextOp },
                              }));
                            }}
                            className="w-full accent-[#3859ff] cursor-pointer"
                          />
                        </div>

                        <div className="flex items-center justify-between gap-1">
                          <span className="text-[10.5px] font-semibold text-slate-600">
                            Shadow
                          </span>
                          <div className="flex items-center gap-1">
                            {(
                              [
                                { id: "none", label: "Off" },
                                { id: "sm", label: "Soft" },
                                { id: "md", label: "Med" },
                                { id: "lg", label: "Deep" },
                              ] as const
                            ).map((sh) => (
                              <button
                                key={sh.id}
                                type="button"
                                onClick={() =>
                                  mutateSelectedWidgets("Drop Shadow", (w) => ({
                                    ...w,
                                    style: { ...w.style, shadow: sh.id },
                                  }))
                                }
                                className={`px-1.5 py-0.5 rounded text-[10px] font-semibold border cursor-pointer ${
                                  (primarySelected.style.shadow ?? "none") ===
                                  sh.id
                                    ? "bg-[#eef2ff] border-[#3859ff] text-[#3859ff]"
                                    : "bg-slate-50 border-slate-200 text-slate-600"
                                }`}
                              >
                                {sh.label}
                              </button>
                            ))}
                          </div>
                        </div>
                      </div>
                    </motion.div>
                  )}

                {floatingPopover === "frame" &&
                  primarySelected.type === "frame" &&
                  !primarySelected.is_locked && (
                    <motion.div
                      initial={{ opacity: 0, y: -6, scale: 0.96 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: -4, scale: 0.97 }}
                      transition={{
                        type: "spring",
                        stiffness: 500,
                        damping: 32,
                      }}
                      className="mt-2 w-56 miro-popover rounded-[14px] p-3 z-50 space-y-2.5"
                    >
                      <div className="space-y-1">
                        <div className="flex items-center justify-between text-[11px] font-semibold text-slate-700">
                          <span>Padding</span>
                          <span className="font-mono text-[#4262ff]">
                            {primarySelected.style.framePadding ?? 32}px
                          </span>
                        </div>
                        <input
                          type="range"
                          min={0}
                          max={96}
                          step={4}
                          value={primarySelected.style.framePadding ?? 32}
                          onChange={(e) =>
                            handleUpdateFrameStyle(primarySelected.id, {
                              padding: Number(e.target.value),
                            })
                          }
                          className="w-full accent-[#4262ff] cursor-pointer"
                        />
                      </div>

                      <div className="space-y-1 pt-1.5 border-t border-slate-100">
                        <div className="flex items-center justify-between text-[11px] font-semibold text-slate-700">
                          <span>Rounded</span>
                          <span className="font-mono text-[#4262ff]">
                            {primarySelected.style.borderRadius ?? 8}px
                          </span>
                        </div>
                        <input
                          type="range"
                          min={0}
                          max={48}
                          step={2}
                          value={primarySelected.style.borderRadius ?? 8}
                          onChange={(e) =>
                            handleUpdateFrameStyle(primarySelected.id, {
                              borderRadius: Number(e.target.value),
                            })
                          }
                          className="w-full accent-[#4262ff] cursor-pointer"
                        />
                      </div>

                      <div className="pt-1.5 border-t border-slate-100 flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() =>
                            handleUpdateFrameStyle(primarySelected.id, {
                              autoHug: !Boolean(primarySelected.style.autoHug),
                            })
                          }
                          className={`flex-1 py-1 rounded-[7px] text-[11px] font-semibold border transition cursor-pointer ${
                            primarySelected.style.autoHug
                              ? "bg-[#eef2ff] border-[#4262ff] text-[#4262ff]"
                              : "bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100"
                          }`}
                        >
                          Auto-Hug
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            handleUpdateFrameStyle(primarySelected.id, {
                              clipContent: !Boolean(
                                primarySelected.style.clipContent
                              ),
                            })
                          }
                          className={`flex-1 py-1 rounded-[7px] text-[11px] font-semibold border transition cursor-pointer ${
                            primarySelected.style.clipContent
                              ? "bg-[#eef2ff] border-[#4262ff] text-[#4262ff]"
                              : "bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100"
                          }`}
                        >
                          Clip
                        </button>
                      </div>

                      {/* Feature 4: Figma Auto-Layout Flex Container */}
                      <div className="pt-2 border-t border-slate-100 space-y-1.5">
                        <div className="flex items-center justify-between text-[11px] font-semibold text-slate-700">
                          <span>Auto-Layout</span>
                          <div className="flex items-center gap-0.5 bg-slate-100 p-0.5 rounded-[6px]">
                            {(
                              [
                                { id: "none", label: "Off" },
                                { id: "horizontal", label: "Row →" },
                                { id: "vertical", label: "Col ↓" },
                              ] as const
                            ).map((m) => (
                              <button
                                key={m.id}
                                type="button"
                                onClick={() =>
                                  void handleUpdateFrameAutoLayout(
                                    primarySelected.id,
                                    { mode: m.id }
                                  )
                                }
                                className={`px-1.5 py-0.5 rounded text-[10px] font-semibold cursor-pointer ${
                                  (primarySelected.style.autoLayout?.mode ??
                                    "none") === m.id
                                    ? "bg-white text-[#3859ff] shadow-2xs"
                                    : "text-slate-600"
                                }`}
                              >
                                {m.label}
                              </button>
                            ))}
                          </div>
                        </div>
                        {primarySelected.style.autoLayout &&
                          primarySelected.style.autoLayout.mode !== "none" && (
                            <div className="flex items-center justify-between gap-1.5 pt-0.5">
                              <label className="text-[10.5px] text-slate-600 font-medium flex items-center gap-1">
                                <span>Gap</span>
                                <input
                                  type="number"
                                  min={0}
                                  max={64}
                                  step={4}
                                  value={
                                    primarySelected.style.autoLayout.gap ?? 16
                                  }
                                  onChange={(e) =>
                                    void handleUpdateFrameAutoLayout(
                                      primarySelected.id,
                                      { gap: Number(e.target.value) }
                                    )
                                  }
                                  className="w-12 h-6 px-1 rounded border border-slate-200 text-[10.5px] font-mono text-center"
                                />
                              </label>
                              <select
                                value={
                                  primarySelected.style.autoLayout.align ??
                                  "start"
                                }
                                onChange={(e) =>
                                  void handleUpdateFrameAutoLayout(
                                    primarySelected.id,
                                    {
                                      align: e.target
                                        .value as FrameAutoLayout["align"],
                                    }
                                  )
                                }
                                className="h-6 px-1.5 rounded border border-slate-200 text-[10.5px] bg-white cursor-pointer"
                              >
                                <option value="start">Start</option>
                                <option value="center">Center</option>
                                <option value="end">End</option>
                                <option value="stretch">Stretch</option>
                              </select>
                            </div>
                          )}
                      </div>

                      <div className="pt-2 border-t border-slate-100 space-y-1.5">
                        <div className="flex items-center justify-between text-[11px] font-medium text-[#555861]">
                          <span className="inline-flex items-center gap-1">
                            <Workflow className="w-3 h-3 text-[#555861]" />
                            Presentation flow
                          </span>
                          {frameFlowGraph.hasFlowArrows && (
                            <button
                              type="button"
                              onClick={() =>
                                setShowFlowArrows((prev) => !prev)
                              }
                              className="text-[10.5px] font-medium text-[#4262ff] hover:underline cursor-pointer"
                            >
                              {showFlowArrows ? "Hide" : "Show"}
                            </button>
                          )}
                        </div>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() =>
                              handleToggleFrameFlowStart(primarySelected.id)
                            }
                            className={`flex-1 py-1 px-2 rounded-[6px] text-[10.5px] font-medium border transition cursor-pointer ${
                              primarySelected.style.isFlowStart ||
                              (frameFlowGraph.hasFlowArrows &&
                                frameFlowGraph.startFrameId ===
                                  primarySelected.id)
                                ? "bg-[#eef2ff] border-[#4262ff] text-[#4262ff]"
                                : "bg-[#fafaf9] border-[#e4e4e0] text-[#555861] hover:bg-[#f2f2f0]"
                            }`}
                          >
                            Flow start
                          </button>
                          {frames.length >= 2 && (
                            <button
                              type="button"
                              onClick={handleAutoConnectFramesFlow}
                              title="Auto-connect slides in order"
                              className="flex-1 py-1 px-2 rounded-[6px] text-[10.5px] font-medium border border-[#e4e4e0] bg-[#fafaf9] hover:bg-[#f2f2f0] text-[#1c1c1e] transition cursor-pointer"
                            >
                              Auto-connect
                            </button>
                          )}
                        </div>
                        {Boolean(primarySelected.style.nextFrameId) && (
                          <button
                            type="button"
                            onClick={() =>
                              handleSetFrameFlowTarget(primarySelected.id, null)
                            }
                            className="w-full py-1 rounded-[6px] text-[10.5px] font-medium border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-600 transition cursor-pointer"
                          >
                            Disconnect flow arrow
                          </button>
                        )}

                        <button
                          type="button"
                          onClick={() =>
                            void handleCopyPresentationLink(primarySelected.id)
                          }
                          className="w-full py-1 px-2 rounded-[6px] text-[10.5px] font-medium border border-[#e4e4e0] bg-white hover:bg-[#f5f5f3] text-[#1c1c1e] inline-flex items-center justify-center gap-1 transition cursor-pointer"
                        >
                          <Link2 className="w-3 h-3 text-[#555861]" />
                          Copy player link
                        </button>
                      </div>

                      <div className="pt-2 border-t border-slate-100 space-y-1">
                        <span className="text-[11px] font-medium text-[#555861]">
                          Speaker notes
                        </span>
                        <textarea
                          rows={2}
                          value={primarySelected.style.speakerNotes ?? ""}
                          onChange={(e) => {
                            const val = e.target.value;
                            handleInlineFormatPatch(primarySelected.id, {
                              style: {
                                ...primarySelected.style,
                                speakerNotes: val,
                              },
                            });
                          }}
                          placeholder="Private presenter notes..."
                          className="w-full rounded-[6px] border border-[#dcdcd8] bg-[#fafaf9] px-2 py-1.5 text-[11px] text-[#1c1c1e] placeholder:text-[#8e8e93] focus:outline-none focus:border-[#4262ff] resize-none"
                        />
                      </div>
                    </motion.div>
                  )}
              </AnimatePresence>
            </motion.div>
          );
        })()}
      </AnimatePresence>

      {/* Active Tool Mode Indicator Pill (Shows helpful hint + Done button for non-Select tools) */}
      <AnimatePresence>
        {!embedViewOnly &&
          presentingIndex === null &&
          !focusedDiagram &&
          activeTool !== "select" &&
          activeTool !== "hand" && (() => {
            const toolMeta: Record<string, { label: string; hint: string }> = {
              sticky: { label: "Sticky note", hint: "Click canvas to place" },
              text: { label: "Text", hint: "Click canvas to type" },
              shape: { label: "Shape", hint: "Click or drag to draw" },
              connector: { label: "Connector", hint: "Drag between objects" },
              pen: { label: "Pen", hint: "Draw freehand" },
              laser: { label: "Laser pointer", hint: "Drag to highlight" },
              frame: { label: "Frame", hint: "Click or drag to create" },
              stamp: {
                label: `Stamp ${activeStampEmoji}`,
                hint: "Click canvas to drop",
              },
              comment: { label: "Comment", hint: "Click canvas to pin" },
            };
            const info = toolMeta[activeTool];
            if (!info) return null;
            const offsetTop =
              canEdit && primarySelected && !editingWidgetId
                ? "top-[104px] sm:top-[112px]"
                : "top-[54px] sm:top-16";
            return (
              <motion.div
                initial={{ opacity: 0, y: -6, scale: 0.96 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -6, scale: 0.96 }}
                transition={{ duration: 0.14 }}
                onPointerDown={(e) => e.stopPropagation()}
                className={`absolute ${offsetTop} left-[52px] sm:left-1/2 sm:-translate-x-1/2 z-30 max-w-[calc(100vw-60px)] sm:max-w-[calc(100vw-24px)] px-3 py-1.5 rounded-full bg-[#1c1c1e]/95 text-white shadow-[0_8px_24px_rgba(0,0,0,0.2)] flex items-center gap-2 text-[11.5px]`}
              >
                <span className="w-1.5 h-1.5 rounded-full bg-[#4262ff] shrink-0" />
                <span className="font-semibold whitespace-nowrap">
                  {info.label}
                </span>
                <span className="hidden sm:inline text-white/70 whitespace-nowrap">
                  · {info.hint}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setShowStampWheel(false);
                    setActiveTool(canEdit ? "select" : "hand");
                  }}
                  className="ml-1 px-2 py-0.5 rounded-full bg-white/15 hover:bg-white/25 text-white text-[11px] font-semibold transition cursor-pointer shrink-0"
                >
                  Done
                </button>
              </motion.div>
            );
          })()}
      </AnimatePresence>

      {/* ========================================================================
          5. INFINITE CANVAS INTERACTIVE SURFACE
         ======================================================================== */}
      <div
        ref={viewportRef}
        onPointerDownCapture={handleViewportTouchCaptureDown}
        onPointerUpCapture={handleViewportTouchCaptureUp}
        onPointerCancelCapture={handleViewportTouchCaptureUp}
        onPointerDown={handleSurfacePointerDown}
        onPointerMove={handleSurfacePointerMove}
        onPointerUp={handleSurfacePointerUp}
        onPointerCancel={handleSurfacePointerUp}
        onContextMenu={(e) => handleOpenContextMenu(e)}
        onDragOver={handleCanvasDragOver}
        onDragLeave={handleCanvasDragLeave}
        onDrop={handleCanvasDrop}
        className={`memo-canvas-surface relative flex-1 overflow-hidden bg-[#f2f2f2] ${
          spacePressed || activeTool === "hand"
            ? "cursor-grab active:cursor-grabbing"
            : activeTool === "select"
              ? "cursor-default"
              : "cursor-crosshair"
        }`}
      >
        {/* Blank Board Quick-Start Empty State (Auto-hides once any widget is added on active page) */}
        <AnimatePresence>
          {pageWidgets.length === 0 &&
            canEdit &&
            !embedViewOnly &&
            presentingIndex === null &&
            !focusedDiagram &&
            !showTemplatesDrawer &&
            !showFormatsMenu &&
            !draftCommentPin && (
              <motion.div
                initial={{ opacity: 0, y: 8, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 6, scale: 0.98 }}
                transition={{ duration: 0.16 }}
                className="absolute inset-0 z-10 pointer-events-none flex items-center justify-center p-4"
              >
                <div
                  onPointerDown={(e) => e.stopPropagation()}
                  className="pointer-events-auto max-w-md w-full rounded-2xl bg-white/95 backdrop-blur-sm border border-[#e4e4e0] shadow-[0_12px_36px_rgba(15,23,42,0.08)] p-5 text-center space-y-3.5"
                >
                  <div className="space-y-1">
                    <h2 className="text-[15px] font-semibold text-[#1c1c1e] tracking-[-0.01em]">
                      Start building on this board
                    </h2>
                    <p className="text-xs text-[#656871]">
                      Drop a sticky note, map a flowchart, start from a
                      template, or ask AI to generate a layout.
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center justify-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        const cx = Math.round(
                          (viewportSize.width / 2 - camera.x) / camera.zoom
                        );
                        const cy = Math.round(
                          (viewportSize.height / 2 - camera.y) / camera.zoom
                        );
                        handleQuickCreateStickyAt(cx, cy);
                      }}
                      className="h-8 px-3 rounded-lg bg-[#fff9b1] hover:bg-[#fef08a] border border-[#e6d96a] text-[#1c1c1e] text-xs font-semibold inline-flex items-center gap-1.5 transition cursor-pointer"
                    >
                      <StickyNote className="w-3.5 h-3.5" />
                      <span>Sticky note</span>
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        void handleInsertFormatPreset("diagram", "default")
                      }
                      className="h-8 px-3 rounded-lg bg-[#fafaf9] hover:bg-[#f2f2ef] border border-[#e4e4e0] text-[#1c1c1e] text-xs font-medium inline-flex items-center gap-1.5 transition cursor-pointer"
                    >
                      <GitFork className="w-3.5 h-3.5 text-[#555861]" />
                      <span>Diagram</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowTemplatesDrawer(true)}
                      className="h-8 px-3 rounded-lg bg-[#fafaf9] hover:bg-[#f2f2ef] border border-[#e4e4e0] text-[#1c1c1e] text-xs font-medium inline-flex items-center gap-1.5 transition cursor-pointer"
                    >
                      <LayoutTemplate className="w-3.5 h-3.5 text-[#555861]" />
                      <span>Templates</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        openAiSidekickExpanded();
                      }}
                      className="h-8 px-3 rounded-lg bg-[#eef2ff] hover:bg-[#e0e7ff] border border-[#c7d4ff] text-[#3859ff] text-xs font-semibold inline-flex items-center gap-1.5 transition cursor-pointer"
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>Ask AI</span>
                    </button>
                    {!persona.isVisitor && (
                      <button
                        type="button"
                        onClick={() => setShowMcpModal(true)}
                        className="h-8 px-3 rounded-lg bg-[#fafaf9] hover:bg-[#f2f2ef] border border-[#e4e4e0] text-[#1c1c1e] text-xs font-medium inline-flex items-center gap-1.5 transition cursor-pointer"
                      >
                        <AntigravityMark className="w-3.5 h-3.5" />
                        <span>Connect MCP</span>
                      </button>
                    )}
                  </div>
                </div>
              </motion.div>
            )}
        </AnimatePresence>

        {/* Drag-and-Drop Image / PDF / CSV Visual Overlay */}
        {isDraggingImageOver && (
          <div className="absolute inset-3 z-40 rounded-2xl border-2 border-dashed border-[#4262ff] bg-[#4262ff]/8 pointer-events-none flex items-center justify-center">
            <div className="px-5 py-3 rounded-xl miro-popover flex items-center gap-2.5 text-sm font-semibold text-[#4262ff]">
              <ImagePlus className="w-5 h-5" />
              <span>
                Drop PDFs, Markdown, Excalidraw, CSV, or Images here to add to the board
              </span>
            </div>
          </div>
        )}

        {/* Clipboard / Image Paste Status Toast */}
        <AnimatePresence>
          {clipboardToast && (
            <motion.div
              initial={{ opacity: 0, y: -10, scale: 0.95 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -8, scale: 0.95 }}
              transition={{ type: "spring", stiffness: 480, damping: 30 }}
              className="absolute top-16 left-1/2 -translate-x-1/2 z-40 px-4 py-2 rounded-[8px] bg-[#1c1c1e] text-white text-xs font-medium shadow-xl pointer-events-none flex items-center gap-2"
            >
              <span>{clipboardToast}</span>
            </motion.div>
          )}
        </AnimatePresence>
        {/* Vector Infinite Grid / Dot Background Pattern (Miro #f2f2f2 + Crisp Zoom-Adaptive Grid/Dots) */}
        {board.background_style !== "blank" && (
          <svg className="absolute inset-0 w-full h-full pointer-events-none">
            <defs>
              <pattern
                ref={bgPatternRef}
                id="memo-world-grid-pattern"
                width={board.background_style === "grid" ? 48 : 24}
                height={board.background_style === "grid" ? 48 : 24}
                patternUnits="userSpaceOnUse"
                patternTransform={`translate(${camera.x} ${camera.y}) scale(${camera.zoom})`}
              >
                {board.background_style === "grid" ? (
                  <path
                    ref={bgGridPathRef}
                    d="M 48 0 L 0 0 0 48"
                    fill="none"
                    stroke={activeBoardTheme.gridMajor}
                    strokeWidth={1 / Math.max(0.18, Math.min(2.5, camera.zoom))}
                  />
                ) : (
                  <circle
                    ref={bgDotCircleRef}
                    cx={12}
                    cy={12}
                    r={1.25 / Math.max(0.32, Math.min(2, Math.sqrt(camera.zoom)))}
                    fill={activeBoardTheme.dotColor}
                  />
                )}
              </pattern>
            </defs>
            <rect
              width="100%"
              height="100%"
              fill="url(#memo-world-grid-pattern)"
            />
          </svg>
        )}

        {/* World Coordinate Transform Layer (GPU-Composited, Imperatively Driven During Pan) */}
        <div
          ref={worldLayerRef}
          className="absolute left-0 top-0 origin-top-left"
          style={{
            willChange: "transform",
            backfaceVisibility: "hidden",
          }}
        >
          {/* A. FRAMES, STICKIES, SHAPES, TEXT WIDGETS */}
          {culledWidgets.map((w) => {
            if (w.type === "connector" || w.type === "pen") return null;

            const isSelected = selectedIds.includes(w.id);
            const isEditing = editingWidgetId === w.id;
            const peerSel = peerSelectionByWidget.get(w.id);

            // Private Mode masking: hide text on sticky notes created by OTHER collaborators!
            const isMaskedByPrivateMode =
              board.private_mode_active &&
              w.type === "sticky" &&
              w.author_name !== persona.name &&
              (w.created_by ? w.created_by !== persona.userId : true);

            if (w.type === "frame") {
              const hasSelectedChild = selectedIds.some(
                (id) =>
                  id !== w.id && widgetMap.get(id)?.parent_frame_id === w.id
              );
              const frameLabel = getWidgetDisplayLayerName(w);
              const isFlowHoverTarget =
                activeFrameFlowDrag?.hoveredTargetFrameId === w.id;
              const isFlowDragSource =
                activeFrameFlowDrag?.fromFrameId === w.id;
              const flowChain = frameFlowGraph.flowChainByFrameId.get(w.id);
              const flowStepNumber = frameFlowGraph.flowOrderByFrameId.get(
                w.id
              );
              const isFlowStartFrame = Boolean(
                flowChain && flowChain.startFrameId === w.id
              );
              const isInConnectedFlow = Boolean(flowChain);
              const hasValidNextFrame = Boolean(
                w.style.nextFrameId &&
                  widgetMap.get(w.style.nextFrameId)?.type === "frame" &&
                  !widgetMap.get(w.style.nextFrameId)?.style.hidden
              );
              const activeOutgoingSide: AnchorSide | null = hasValidNextFrame
                ? (w.style.flowFromSide ?? "right")
                : null;

              return (
                <motion.div
                  key={w.id}
                  initial={{ opacity: 0, scale: 0.94 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ type: "spring", stiffness: 420, damping: 30, mass: 0.75 }}
                  onPointerDown={(e) => handleWidgetPointerDown(e, w)}
                  style={{
                    left: w.x,
                    top: w.y,
                    width: w.width,
                    height: w.height,
                    borderRadius: w.style.borderRadius ?? 8,
                    backgroundColor: w.style.fill || "#ffffff",
                    borderColor: isFlowHoverTarget
                      ? "#0d99ff"
                      : isSelected
                        ? "#4262ff"
                        : hasSelectedChild
                          ? "#8da2fb"
                          : peerSel
                            ? peerSel.color
                            : w.style.stroke || "#d8d8dc",
                  }}
                  className={`group/frame absolute border-[1.5px] shadow-2xs transition-shadow ${
                    isFlowHoverTarget
                      ? "ring-4 ring-[#0d99ff]/35 shadow-lg"
                      : ""
                  }`}
                >
                  {/* Visual Inner Padding Guide when Frame is selected */}
                  {isSelected && (w.style.framePadding ?? 32) > 0 && (
                    <div
                      style={{
                        inset: Math.min(
                          w.style.framePadding ?? 32,
                          Math.floor(Math.min(w.width, w.height) / 2) - 4
                        ),
                        borderRadius: Math.max(
                          2,
                          (w.style.borderRadius ?? 8) - 4
                        ),
                      }}
                      className="absolute border border-dashed border-[#4262ff]/30 pointer-events-none"
                    />
                  )}
                  {/* Figma-Style Clean Single-Line `# Frame` Header Bar + Prototype Flow Badge */}
                  <div className="absolute -top-7 left-0 right-0 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 min-w-0 max-w-[calc(100%-86px)]">
                      {isFlowStartFrame ? (
                        <button
                          type="button"
                          onPointerDown={(e) => e.stopPropagation()}
                          onClick={(e) => {
                            e.stopPropagation();
                            if (canEdit && !w.is_locked) {
                              handleToggleFrameFlowStart(w.id);
                            }
                          }}
                          title={`Starting Slide ${
                            frameFlowGraph.flows.length > 1 && flowChain
                              ? `Flow ${flowChain.flowIndex}`
                              : "Presentation"
                          } (${flowChain?.frames.length ?? 1} Slides) — Click to pin/unpin`}
                          className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-[5px] bg-[#0d99ff] hover:bg-[#0284c7] text-white text-[10px] font-bold shadow-2xs shrink-0 cursor-pointer"
                        >
                          <Play className="w-2.5 h-2.5 fill-current" />
                          <span>
                            {frameFlowGraph.flows.length > 1 && flowChain
                              ? `Flow ${flowChain.flowIndex}`
                              : "Start"}
                            {flowStepNumber ? ` • ${flowStepNumber}` : ""}
                          </span>
                        </button>
                      ) : isInConnectedFlow && flowStepNumber ? (
                        <span
                          title={`Presentation Slide Order #${flowStepNumber}`}
                          className="inline-flex items-center px-1.5 py-0.5 rounded-[5px] bg-[#e0f2fe] text-[#0369a1] border border-[#7dd3fc] text-[10px] font-bold shrink-0"
                        >
                          #{flowStepNumber}
                        </span>
                      ) : null}

                      {isEditing ? (
                        <input
                          ref={(el) => {
                            activeEditorRef.current = el;
                          }}
                          type="text"
                          autoFocus
                          value={w.content}
                          onPointerDown={(e) => e.stopPropagation()}
                          onMouseDown={(e) => e.stopPropagation()}
                          onClick={(e) => e.stopPropagation()}
                          onDoubleClick={(e) => e.stopPropagation()}
                          onChange={(e) =>
                            handleWidgetTextChange(w.id, e.target.value)
                          }
                          onBlur={(e) => handleWidgetTextBlur(w.id, e)}
                          onKeyDown={(e) => {
                            e.stopPropagation();
                            if (e.key === "Enter" || e.key === "Escape") {
                              handleWidgetTextCommit(w.id);
                            }
                          }}
                          className="px-2 py-0.5 text-xs font-semibold bg-white border border-[#4262ff] rounded shadow-xs focus:outline-none select-text cursor-text w-44"
                        />
                      ) : (
                        <button
                          type="button"
                          onPointerDown={(e) => handleWidgetPointerDown(e, w)}
                          onDoubleClick={(e) => {
                            e.stopPropagation();
                            if (canEdit && !w.is_locked) {
                              startEditingWidget(w.id);
                            }
                          }}
                          title={`${frameLabel} — Click to select Frame, double-click title to rename`}
                          className={`inline-flex items-center gap-1 text-xs font-semibold px-1.5 py-0.5 rounded transition cursor-pointer min-w-0 max-w-full ${
                            isSelected || hasSelectedChild
                              ? "text-[#4262ff] bg-[#eef2ff]/90"
                              : "text-[#656b81] hover:text-[#1c1c1e] hover:bg-black/5"
                          }`}
                        >
                          <Hash className="w-3 h-3 shrink-0 opacity-80" />
                          <span className="truncate whitespace-nowrap">
                            {frameLabel}
                          </span>
                        </button>
                      )}
                      {w.style.autoHug && (isSelected || hasSelectedChild) && (
                        <span className="px-1.5 py-0.2 rounded bg-[#eef2ff] text-[#4262ff] text-[9.5px] font-bold shrink-0">
                          Hug
                        </span>
                      )}
                      {w.style.clipContent &&
                        (isSelected || hasSelectedChild) && (
                          <span className="px-1.5 py-0.2 rounded bg-slate-200/80 text-slate-700 text-[9.5px] font-bold shrink-0">
                            Clip
                          </span>
                        )}
                      {w.is_locked && (
                        <Lock className="w-3 h-3 text-amber-600 shrink-0" />
                      )}
                    </div>

                    <button
                      type="button"
                      onPointerDown={(e) => e.stopPropagation()}
                      onClick={(e) => {
                        e.stopPropagation();
                        handleStartPresentation(w.id);
                      }}
                      title="Presentasikan mulai dari Slide ini"
                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-[5px] text-[10px] font-semibold transition cursor-pointer shrink-0 ${
                        isSelected
                          ? "bg-[#4262ff] text-white shadow-xs"
                          : "bg-white/95 text-[#656b81] hover:bg-[#e8ecff] hover:text-[#4262ff] border border-[#e6e6e6]"
                      }`}
                    >
                      <Play className="w-2.5 h-2.5 fill-current" />
                      Present
                    </button>
                  </div>

                  {/* Figma-Prototype Interactive `+` Flow Connector Handles (Top / Right / Bottom / Left) */}
                  {canEdit && !w.is_locked && !embedViewOnly && (
                    <>
                      {(
                        ["right", "bottom", "left", "top"] as AnchorSide[]
                      ).map((side) => {
                        const isWiredSide = activeOutgoingSide === side;
                        const alwaysVisible =
                          isSelected || isFlowDragSource || isWiredSide;
                        const posClass =
                          side === "right"
                            ? "top-1/2 -right-3 -translate-y-1/2"
                            : side === "left"
                              ? "top-1/2 -left-3 -translate-y-1/2"
                              : side === "bottom"
                                ? "left-1/2 -bottom-3 -translate-x-1/2"
                                : "left-1/2 -top-3 -translate-x-1/2";

                        return (
                          <button
                            key={side}
                            type="button"
                            onPointerDown={(e) =>
                              handleStartFrameFlowDrag(e, w, side)
                            }
                            onClick={(e) => e.stopPropagation()}
                            title={
                              isWiredSide
                                ? "Tarik ke Slide lain untuk ubah arah presentasi, atau tarik ke ruang kosong untuk melepas"
                                : "Tarik panah ke Slide lain untuk menentukan arah presentasi (atau klik untuk hubungkan ke Slide terdekat)"
                            }
                            className={`absolute ${posClass} w-6 h-6 rounded-full border-2 flex items-center justify-center shadow-md transition-all cursor-crosshair z-30 ${
                              isWiredSide
                                ? "bg-[#0d99ff] border-white text-white hover:bg-[#0284c7] hover:scale-115"
                                : "bg-white border-[#0d99ff] text-[#0d99ff] hover:bg-[#0d99ff] hover:text-white hover:scale-115"
                            } ${
                              alwaysVisible
                                ? "opacity-100 scale-100"
                                : "opacity-0 scale-90 group-hover/frame:opacity-100 group-hover/frame:scale-100"
                            }`}
                          >
                            {isWiredSide ? (
                              <ArrowRight
                                className={`w-3 h-3 stroke-[2.7] ${
                                  side === "bottom"
                                    ? "rotate-90"
                                    : side === "left"
                                      ? "rotate-180"
                                      : side === "top"
                                        ? "-rotate-90"
                                        : ""
                                }`}
                              />
                            ) : (
                              <Plus className="w-3.5 h-3.5 stroke-[2.7]" />
                            )}
                          </button>
                        );
                      })}
                    </>
                  )}

                  {isSelected && canEdit && !w.is_locked && (
                    <ResizeHandle
                      onPointerDown={(e) => handleResizePointerDown(e, w)}
                    />
                  )}
                </motion.div>
              );
            }

            const childClip = computeChildClipInfo(w, isEditing);
            if (childClip.completelyClipped && !isSelected) {
              return null;
            }

            if (w.type === "sticky") {
              return (
                <motion.div
                  key={w.id}
                  initial={{ opacity: 0, scale: 0.88 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ type: "spring", stiffness: 460, damping: 28, mass: 0.7 }}
                  onPointerDown={(e) => handleWidgetPointerDown(e, w)}
                  onDoubleClick={(e) =>
                    handleWidgetNativeDoubleClick(e, w, isMaskedByPrivateMode)
                  }
                  style={{
                    left: w.x,
                    top: w.y,
                    width: w.width,
                    height: w.height,
                    backgroundColor: w.style.fill || "#fff9b1",
                    color: w.style.textColor || "#1c1c1e",
                    fontSize: w.style.fontSize || 15,
                    fontFamily: resolveWidgetFontFamily(w.style.fontFamily),
                    clipPath: childClip.clipPath,
                    opacity: w.style.opacity ?? 1,
                    boxShadow: resolveWidgetShadowCss(w.style.shadow),
                    outline: isSelected
                      ? "2px solid #4262ff"
                      : peerSel
                        ? `2px solid ${peerSel.color}`
                        : "1px solid rgba(5, 0, 56, 0.06)",
                  }}
                  className="absolute rounded-[4px] miro-sticky-shadow p-4 flex flex-col justify-between group"
                >
                  {isMaskedByPrivateMode ? (
                    <div className="flex-1 flex flex-col items-center justify-center text-center opacity-60 gap-1">
                      <EyeOff className="w-5 h-5" />
                      <span className="text-xs font-semibold">
                        Tersembunyi (Private Mode)
                      </span>
                    </div>
                  ) : isEditing ? (
                    <textarea
                      ref={(el) => {
                        activeEditorRef.current = el;
                      }}
                      autoFocus
                      value={w.content}
                      onPointerDown={(e) => e.stopPropagation()}
                      onMouseDown={(e) => e.stopPropagation()}
                      onClick={(e) => e.stopPropagation()}
                      onDoubleClick={(e) => e.stopPropagation()}
                      onChange={(e) =>
                        handleWidgetTextChange(
                          w.id,
                          e.target.value,
                          e.currentTarget.scrollHeight
                        )
                      }
                      onBlur={(e) => handleWidgetTextBlur(w.id, e)}
                      onKeyDown={(e) => {
                        e.stopPropagation();
                        if (e.key === "Escape") handleWidgetTextCommit(w.id);
                      }}
                      placeholder="Ketik ide..."
                      className="w-full h-full bg-transparent resize-none focus:outline-none leading-snug font-medium select-text cursor-text"
                    />
                  ) : (
                    <div className="whitespace-pre-wrap break-words leading-snug font-medium overflow-hidden flex-1">
                      {w.content || (
                        <span className="opacity-40">
                          Double-click to type...
                        </span>
                      )}
                    </div>
                  )}

                  {/* Sticky Footer: Author + Emoji Reactions + Story Points + GitHub Issue + Voting */}
                  <div className="pt-2 flex flex-wrap items-center justify-between gap-1 text-[10px] opacity-90 relative">
                    <div className="flex items-center gap-1 min-w-0 flex-wrap">
                      <span className="truncate font-semibold max-w-[70px] opacity-75">
                        {isMaskedByPrivateMode ? "Anonim" : w.author_name}
                      </span>
                      {Object.entries(w.style.reactions ?? {}).map(
                        ([emoji, reactors]) => {
                          if (!Array.isArray(reactors) || reactors.length === 0)
                            return null;
                          const meId = persona.userId || persona.clientId;
                          const mine = reactors.includes(meId);
                          return (
                            <button
                              key={emoji}
                              type="button"
                              onPointerDown={(e) => e.stopPropagation()}
                              onClick={(e) =>
                                handleToggleStickyReaction(w, emoji, e)
                              }
                              className={`inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full text-[9.5px] leading-none transition cursor-pointer ${
                                mine
                                  ? "bg-[#3859ff]/18 text-[#1d4ed8] font-bold ring-1 ring-[#3859ff]/35"
                                  : "bg-black/8 hover:bg-black/14 text-[#1c1c1e] font-semibold"
                              }`}
                            >
                              <span>{emoji}</span>
                              <span className="tabular-nums">
                                {reactors.length}
                              </span>
                            </button>
                          );
                        }
                      )}
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      {(canEdit || canComment) && (
                        <div className="relative">
                          <button
                            type="button"
                            onPointerDown={(e) => e.stopPropagation()}
                            onClick={(e) => {
                              e.stopPropagation();
                              setReactionPickerWidgetId((cur) =>
                                cur === w.id ? null : w.id
                              );
                            }}
                            title="Add emoji reaction"
                            className={`px-1 py-0.5 rounded-full text-[10px] transition cursor-pointer ${
                              reactionPickerWidgetId === w.id
                                ? "bg-black/12 opacity-100"
                                : "opacity-0 group-hover:opacity-100 hover:bg-black/10"
                            }`}
                          >
                            +😀
                          </button>
                          {reactionPickerWidgetId === w.id && (
                            <div
                              onPointerDown={(e) => e.stopPropagation()}
                              className="absolute bottom-full right-0 mb-1 z-30 rounded-full bg-white border border-[#e4e4e0] shadow-lg px-1.5 py-1 flex items-center gap-1"
                            >
                              {["🔥", "👍", "❤️", "💡"].map((em) => (
                                <button
                                  key={em}
                                  type="button"
                                  onClick={(e) =>
                                    handleToggleStickyReaction(w, em, e)
                                  }
                                  className="w-6 h-6 rounded-full hover:bg-[#f2f2ef] text-[13px] flex items-center justify-center cursor-pointer transition hover:scale-110"
                                >
                                  {em}
                                </button>
                              ))}
                            </div>
                          )}
                        </div>
                      )}
                      {w.style.syncedBlockId && (
                        <span
                          title="Bi-Directional Synced Block"
                          className="px-1.5 py-0.5 rounded-full bg-emerald-600 text-white font-bold text-[9px] leading-none inline-flex items-center gap-0.5"
                        >
                          <RefreshCw className="w-2 h-2" />
                        </span>
                      )}
                      {(w.style.backlinks ?? []).slice(0, 1).map((bl) => (
                        <button
                          key={`${bl.boardId}-${bl.widgetId ?? "b"}`}
                          type="button"
                          onPointerDown={(e) => e.stopPropagation()}
                          onClick={(e) => {
                            e.stopPropagation();
                            const qs = bl.widgetId
                              ? `?widget=${encodeURIComponent(bl.widgetId)}`
                              : "";
                            router.push(`/board/${bl.boardId}${qs}`);
                          }}
                          title={`Jump to [[${bl.label || bl.boardTitle}]]`}
                          className="px-1.5 py-0.5 rounded-full bg-white/85 border border-black/15 text-[#3859ff] font-bold text-[9px] leading-none max-w-[78px] truncate hover:bg-[#eef2ff] cursor-pointer"
                        >
                          [[{bl.boardTitle}]]
                        </button>
                      ))}
                      {w.style.storyPoints && (
                        <span
                          title="Planning Poker Story Points"
                          className="px-1.5 py-0.5 rounded-full bg-[#3859ff] text-white font-bold text-[9.5px] leading-none"
                        >
                          {w.style.storyPoints} pt
                        </span>
                      )}
                      {w.style.githubIssueNumber && (
                        <a
                          href={w.style.githubIssueUrl || "#"}
                          target="_blank"
                          rel="noreferrer"
                          onPointerDown={(e) => e.stopPropagation()}
                          onClick={(e) => e.stopPropagation()}
                          title={`Open GitHub Issue #${w.style.githubIssueNumber}`}
                          className="px-1.5 py-0.5 rounded-full bg-[#1c1c1e] text-white font-bold text-[9.5px] leading-none hover:bg-[#3859ff] transition"
                        >
                          #{w.style.githubIssueNumber}
                        </a>
                      )}
                      <button
                        type="button"
                        onClick={(e) => handleVoteSticky(w, e)}
                        className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full transition cursor-pointer ${
                          (w.style.votes ?? 0) > 0
                            ? "bg-slate-900/15 font-bold opacity-100"
                            : "opacity-0 group-hover:opacity-100 hover:bg-slate-900/10"
                        }`}
                      >
                        <ThumbsUp className="w-2.5 h-2.5" />
                        <span>{w.style.votes ?? 0}</span>
                      </button>
                    </div>
                  </div>

                  {/* Mind Map Collapse/Expand (+/-) Pill Badge */}
                  {Boolean(w.style.mindMapNode) &&
                    (collapsedMindMapInfo.descendantCountByNodeId.get(w.id) ?? 0) >
                      0 && (
                      <button
                        type="button"
                        onPointerDown={(e) => e.stopPropagation()}
                        onClick={(e) => {
                          e.stopPropagation();
                          void handleToggleMindMapCollapse(w.id);
                        }}
                        title={
                          w.style.mindMapNode?.collapsed
                            ? "Expand hidden child branches"
                            : "Collapse child branches"
                        }
                        className={`absolute top-1/2 -translate-y-1/2 z-30 h-5 min-w-5 px-1.5 rounded-full text-[10px] font-bold shadow-sm border flex items-center justify-center transition cursor-pointer ${
                          w.style.mindMapNode?.direction === "left"
                            ? "-left-3"
                            : "-right-3"
                        } ${
                          w.style.mindMapNode?.collapsed
                            ? "bg-[#4262ff] text-white border-[#4262ff]"
                            : "bg-white text-slate-600 border-slate-300 opacity-85 hover:opacity-100 hover:border-[#4262ff] hover:text-[#4262ff]"
                        }`}
                      >
                        {w.style.mindMapNode?.collapsed
                          ? `+${collapsedMindMapInfo.descendantCountByNodeId.get(w.id)}`
                          : "−"}
                      </button>
                    )}

                  {/* Visual Diff Highlight Pill (when comparing snapshots) */}
                  {diffHighlights?.map[w.id] && (
                    <span
                      className={`absolute -top-2.5 left-2 z-30 px-1.5 py-0.5 rounded-full text-[9px] font-extrabold uppercase tracking-wider text-white shadow-xs pointer-events-none ${
                        diffHighlights.map[w.id] === "added"
                          ? "bg-emerald-600"
                          : "bg-amber-500"
                      }`}
                    >
                      {diffHighlights.map[w.id]}
                    </span>
                  )}

                  {activeTool === "connector" && <AnchorDots widget={w} />}
                  {isSelected && canEdit && !w.is_locked && (
                    <ResizeHandle
                      onPointerDown={(e) => handleResizePointerDown(e, w)}
                    />
                  )}
                </motion.div>
              );
            }

            if (w.type === "shape") {
              const variant = w.style.variant || "rounded";
              const fill = w.style.fill || "#e8ecff";
              const stroke = w.style.stroke || "#4262ff";
              const sw = w.style.strokeWidth ?? 2;

              return (
                <motion.div
                  key={w.id}
                  initial={{ opacity: 0, scale: 0.88 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ type: "spring", stiffness: 460, damping: 28, mass: 0.7 }}
                  onPointerDown={(e) => handleWidgetPointerDown(e, w)}
                  onDoubleClick={(e) => handleWidgetNativeDoubleClick(e, w)}
                  style={{
                    left: w.x,
                    top: w.y,
                    width: w.width,
                    height: w.height,
                    clipPath: childClip.clipPath,
                    opacity: w.style.opacity ?? 1,
                    filter:
                      w.style.shadow === "lg"
                        ? "drop-shadow(0 16px 24px rgba(15,23,42,0.22))"
                        : w.style.shadow === "md"
                          ? "drop-shadow(0 8px 14px rgba(15,23,42,0.14))"
                          : w.style.shadow === "sm"
                            ? "drop-shadow(0 2px 6px rgba(15,23,42,0.10))"
                            : undefined,
                    outline: isSelected
                      ? "2px solid #4262ff"
                      : peerSel
                        ? `2px solid ${peerSel.color}`
                        : undefined,
                    outlineOffset: 4,
                  }}
                  className="absolute flex items-center justify-center"
                >
                  {/* SVG Backing for crisp Circle / Diamond / Rect / Pill */}
                  <svg
                    width={w.width}
                    height={w.height}
                    className="absolute inset-0 pointer-events-none"
                  >
                    {variant === "circle" ? (
                      <ellipse
                        cx={w.width / 2}
                        cy={w.height / 2}
                        rx={Math.max(4, w.width / 2 - sw)}
                        ry={Math.max(4, w.height / 2 - sw)}
                        fill={fill}
                        stroke={stroke}
                        strokeWidth={sw}
                      />
                    ) : variant === "diamond" ? (
                      <polygon
                        points={`${w.width / 2},${sw} ${w.width - sw},${w.height / 2} ${w.width / 2},${w.height - sw} ${sw},${w.height / 2}`}
                        fill={fill}
                        stroke={stroke}
                        strokeWidth={sw}
                        strokeLinejoin="round"
                      />
                    ) : (
                      <rect
                        x={sw / 2}
                        y={sw / 2}
                        width={Math.max(4, w.width - sw)}
                        height={Math.max(4, w.height - sw)}
                        rx={
                          variant === "pill"
                            ? Math.min(w.width, w.height) / 2
                            : variant === "rounded"
                              ? 16
                              : 4
                        }
                        fill={fill}
                        stroke={stroke}
                        strokeWidth={sw}
                      />
                    )}
                  </svg>

                  {(w.style.storyPoints ||
                    w.style.githubIssueNumber ||
                    w.style.syncedBlockId ||
                    (w.style.backlinks && w.style.backlinks.length > 0)) && (
                    <div className="absolute -top-2.5 right-2 z-20 flex items-center gap-1">
                      {w.style.syncedBlockId && (
                        <span
                          title="Bi-Directional Synced Block"
                          className="px-1.5 py-0.5 rounded-full bg-emerald-600 text-white font-bold text-[9px] shadow-xs inline-flex items-center"
                        >
                          <RefreshCw className="w-2 h-2" />
                        </span>
                      )}
                      {(w.style.backlinks ?? []).slice(0, 1).map((bl) => (
                        <button
                          key={`${bl.boardId}-${bl.widgetId ?? "b"}`}
                          type="button"
                          onPointerDown={(e) => e.stopPropagation()}
                          onClick={(e) => {
                            e.stopPropagation();
                            const qs = bl.widgetId
                              ? `?widget=${encodeURIComponent(bl.widgetId)}`
                              : "";
                            router.push(`/board/${bl.boardId}${qs}`);
                          }}
                          className="px-1.5 py-0.5 rounded-full bg-white border border-slate-300 text-[#3859ff] font-bold text-[9px] shadow-xs max-w-[90px] truncate cursor-pointer"
                        >
                          [[{bl.boardTitle}]]
                        </button>
                      ))}
                      {w.style.storyPoints && (
                        <span className="px-1.5 py-0.5 rounded-full bg-[#3859ff] text-white font-bold text-[9.5px] shadow-xs">
                          {w.style.storyPoints} pt
                        </span>
                      )}
                      {w.style.githubIssueNumber && (
                        <a
                          href={w.style.githubIssueUrl || "#"}
                          target="_blank"
                          rel="noreferrer"
                          onPointerDown={(e) => e.stopPropagation()}
                          onClick={(e) => e.stopPropagation()}
                          className="px-1.5 py-0.5 rounded-full bg-[#1c1c1e] text-white font-bold text-[9.5px] shadow-xs hover:bg-[#3859ff] transition"
                        >
                          #{w.style.githubIssueNumber}
                        </a>
                      )}
                    </div>
                  )}

                  <div
                    className="relative z-10 w-full px-5 py-3 font-medium leading-relaxed"
                    style={{
                      color: w.style.textColor || "#1c1c1e",
                      fontSize: w.style.fontSize || 15,
                      fontFamily: resolveWidgetFontFamily(w.style.fontFamily),
                      textAlign: w.style.textAlign || "center",
                    }}
                  >
                    {isEditing ? (
                      <div className="grid w-full">
                        <div
                          aria-hidden="true"
                          className="[grid-area:1/1/2/2] invisible whitespace-pre-wrap break-words pointer-events-none"
                        >
                          {(w.content || "Label...") + "\n"}
                        </div>
                        <textarea
                          ref={(el) => {
                            activeEditorRef.current = el;
                          }}
                          autoFocus
                          value={w.content}
                          style={{ textAlign: w.style.textAlign || "center" }}
                          onPointerDown={(e) => e.stopPropagation()}
                          onMouseDown={(e) => e.stopPropagation()}
                          onClick={(e) => e.stopPropagation()}
                          onDoubleClick={(e) => e.stopPropagation()}
                          onChange={(e) =>
                            handleWidgetTextChange(
                              w.id,
                              e.target.value,
                              e.currentTarget.scrollHeight
                            )
                          }
                          onBlur={(e) => handleWidgetTextBlur(w.id, e)}
                          onKeyDown={(e) => {
                            e.stopPropagation();
                            if (e.key === "Escape") {
                              handleWidgetTextCommit(w.id);
                              return;
                            }
                            if (w.style.mindMapNode && e.key === "Tab") {
                              e.preventDefault();
                              handleWidgetTextCommit(w.id);
                              void handleAddMindMapNode(w, "child");
                              return;
                            }
                            if (
                              w.style.mindMapNode &&
                              e.key === "Enter" &&
                              !e.shiftKey
                            ) {
                              e.preventDefault();
                              handleWidgetTextCommit(w.id);
                              void handleAddMindMapNode(w, "sibling");
                            }
                          }}
                          placeholder="Label..."
                          className="[grid-area:1/1/2/2] w-full h-full overflow-hidden bg-transparent p-0 m-0 font-[inherit] leading-[inherit] resize-none focus:outline-none select-text cursor-text"
                        />
                      </div>
                    ) : (
                      <div className="whitespace-pre-wrap break-words">
                        {w.content}
                      </div>
                    )}
                  </div>

                  {/* Mind Map Collapse/Expand (+/-) Pill Badge */}
                  {Boolean(w.style.mindMapNode) &&
                    (collapsedMindMapInfo.descendantCountByNodeId.get(w.id) ?? 0) >
                      0 && (
                      <button
                        type="button"
                        onPointerDown={(e) => e.stopPropagation()}
                        onClick={(e) => {
                          e.stopPropagation();
                          void handleToggleMindMapCollapse(w.id);
                        }}
                        title={
                          w.style.mindMapNode?.collapsed
                            ? "Expand hidden child branches"
                            : "Collapse child branches"
                        }
                        className={`absolute top-1/2 -translate-y-1/2 z-30 h-5 min-w-5 px-1.5 rounded-full text-[10px] font-bold shadow-sm border flex items-center justify-center transition cursor-pointer ${
                          w.style.mindMapNode?.direction === "left"
                            ? "-left-3"
                            : "-right-3"
                        } ${
                          w.style.mindMapNode?.collapsed
                            ? "bg-[#4262ff] text-white border-[#4262ff]"
                            : "bg-white text-slate-600 border-slate-300 opacity-85 hover:opacity-100 hover:border-[#4262ff] hover:text-[#4262ff]"
                        }`}
                      >
                        {w.style.mindMapNode?.collapsed
                          ? `+${collapsedMindMapInfo.descendantCountByNodeId.get(w.id)}`
                          : "−"}
                      </button>
                    )}

                  {/* Visual Diff Highlight Pill (when comparing snapshots) */}
                  {diffHighlights?.map[w.id] && (
                    <span
                      className={`absolute -top-2.5 left-2 z-30 px-1.5 py-0.5 rounded-full text-[9px] font-extrabold uppercase tracking-wider text-white shadow-xs pointer-events-none ${
                        diffHighlights.map[w.id] === "added"
                          ? "bg-emerald-600"
                          : "bg-amber-500"
                      }`}
                    >
                      {diffHighlights.map[w.id]}
                    </span>
                  )}

                  {activeTool === "connector" && <AnchorDots widget={w} />}
                  {isSelected && canEdit && !w.is_locked && (
                    <ResizeHandle
                      onPointerDown={(e) => handleResizePointerDown(e, w)}
                    />
                  )}
                </motion.div>
              );
            }

            if (w.type === "text") {
              return (
                <motion.div
                  key={w.id}
                  initial={{ opacity: 0, scale: 0.92 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ type: "spring", stiffness: 460, damping: 28, mass: 0.7 }}
                  onPointerDown={(e) => handleWidgetPointerDown(e, w)}
                  onDoubleClick={(e) => handleWidgetNativeDoubleClick(e, w)}
                  style={{
                    left: w.x,
                    top: w.y,
                    width: w.width,
                    minHeight: 36,
                    color: w.style.textColor || "#1c1c1e",
                    fontSize: w.style.fontSize || 22,
                    fontFamily: resolveWidgetFontFamily(w.style.fontFamily),
                    clipPath: childClip.clipPath,
                    outline: isSelected
                      ? "1.5px solid #4262ff"
                      : peerSel
                        ? `1.5px solid ${peerSel.color}`
                        : undefined,
                  }}
                  className="absolute p-1.5 rounded-[4px] font-semibold leading-relaxed"
                >
                  {isEditing ? (
                    <div className="grid w-full min-h-[32px]">
                      <div
                        aria-hidden="true"
                        className="[grid-area:1/1/2/2] invisible whitespace-pre-wrap break-words pointer-events-none"
                      >
                        {(w.content || "Type text...") + "\n"}
                      </div>
                      <textarea
                        ref={(el) => {
                          activeEditorRef.current = el;
                        }}
                        autoFocus
                        value={w.content}
                        onPointerDown={(e) => e.stopPropagation()}
                        onMouseDown={(e) => e.stopPropagation()}
                        onClick={(e) => e.stopPropagation()}
                        onDoubleClick={(e) => e.stopPropagation()}
                        onChange={(e) =>
                          handleWidgetTextChange(
                            w.id,
                            e.target.value,
                            e.currentTarget.scrollHeight
                          )
                        }
                        onBlur={(e) => handleWidgetTextBlur(w.id, e)}
                        onKeyDown={(e) => {
                          e.stopPropagation();
                          if (e.key === "Escape") handleWidgetTextCommit(w.id);
                        }}
                        placeholder="Type text..."
                        className="[grid-area:1/1/2/2] w-full h-full overflow-hidden bg-transparent p-0 m-0 font-[inherit] leading-[inherit] resize-none focus:outline-none select-text cursor-text"
                      />
                    </div>
                  ) : (
                    <div className="whitespace-pre-wrap break-words min-h-[32px]">
                      {w.content || (
                        <span className="opacity-40 font-normal">
                          Double-click to type text...
                        </span>
                      )}
                    </div>
                  )}
                  {isSelected && canEdit && !w.is_locked && (
                    <ResizeHandle
                      onPointerDown={(e) => handleResizePointerDown(e, w)}
                    />
                  )}
                </motion.div>
              );
            }

            if (w.type === "image") {
              const imgRadius = w.style.imageBorderRadius ?? 12;
              const imgRadiusCss =
                imgRadius >= 999 ? "9999px" : `${imgRadius}px`;
              const hasShadow = w.style.imageShadow ?? true;
              const isVectorSticker = Boolean(
                w.style.imageUrl?.startsWith("data:image/svg+xml")
              );
              return (
                <motion.div
                  key={w.id}
                  initial={{ opacity: 0, scale: 0.9 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ type: "spring", stiffness: 440, damping: 28, mass: 0.75 }}
                  onPointerDown={(e) => handleWidgetPointerDown(e, w)}
                  onDoubleClick={(e) => handleWidgetNativeDoubleClick(e, w)}
                  style={{
                    left: w.x,
                    top: w.y,
                    width: w.width,
                    height: w.height,
                    borderRadius: imgRadiusCss,
                    clipPath: childClip.clipPath,
                    outline: isSelected
                      ? "2.5px solid #4f46e5"
                      : peerSel
                        ? `2.5px solid ${peerSel.color}`
                        : hasShadow
                          ? "1px solid rgba(15,23,42,0.1)"
                          : "none",
                  }}
                  className={`absolute overflow-visible group ${
                    hasShadow ? "shadow-md" : ""
                  }`}
                >
                  <div
                    style={{ borderRadius: imgRadiusCss }}
                    className={`relative w-full h-full overflow-hidden ${
                      w.style.imageUrl ? "bg-transparent" : "bg-slate-100"
                    }`}
                  >
                    {w.style.imageUrl ? (
                      /* eslint-disable-next-line @next/next/no-img-element */
                      <img
                        src={w.style.imageUrl}
                        alt={w.content || "Board image"}
                        draggable={false}
                        className={`w-full h-full select-none pointer-events-none ${
                          isVectorSticker ? "object-contain" : "object-cover"
                        }`}
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-xs text-slate-400">
                        Image unavailable
                      </div>
                    )}

                    {w.style.uploading && (
                      <div className="absolute top-2 right-2 px-2.5 py-1 rounded-full bg-slate-900/80 text-white text-[10px] font-semibold flex items-center gap-1.5 backdrop-blur-xs">
                        <Loader2 className="w-3 h-3 animate-spin text-indigo-300" />
                        <span>Saving...</span>
                      </div>
                    )}

                    {w.is_locked && (
                      <div className="absolute top-2 left-2 p-1 rounded-lg bg-amber-100/90 text-amber-800 shadow-2xs">
                        <Lock className="w-3 h-3" />
                      </div>
                    )}

                    {(isEditing || Boolean(w.content)) && (
                      <div className="absolute inset-x-0 bottom-0 bg-slate-950/75 backdrop-blur-xs px-2.5 py-1.5 text-white">
                        {isEditing ? (
                          <input
                            ref={(el) => {
                              activeEditorRef.current = el;
                            }}
                            type="text"
                            autoFocus
                            value={w.content}
                            onPointerDown={(e) => e.stopPropagation()}
                            onMouseDown={(e) => e.stopPropagation()}
                            onClick={(e) => e.stopPropagation()}
                            onDoubleClick={(e) => e.stopPropagation()}
                            onChange={(e) =>
                              handleWidgetTextChange(w.id, e.target.value)
                            }
                            onBlur={(e) => handleWidgetTextBlur(w.id, e)}
                            onKeyDown={(e) => {
                              e.stopPropagation();
                              if (e.key === "Enter" || e.key === "Escape") {
                                handleWidgetTextCommit(w.id);
                              }
                            }}
                            placeholder="Add image caption..."
                            className="w-full bg-transparent text-xs font-medium text-white placeholder:text-slate-300 focus:outline-none select-text cursor-text"
                          />
                        ) : (
                          <p className="text-xs font-medium truncate">
                            {w.content}
                          </p>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Mind Map Collapse/Expand (+/-) Pill Badge */}
                  {Boolean(w.style.mindMapNode) &&
                    (collapsedMindMapInfo.descendantCountByNodeId.get(w.id) ?? 0) >
                      0 && (
                      <button
                        type="button"
                        onPointerDown={(e) => e.stopPropagation()}
                        onClick={(e) => {
                          e.stopPropagation();
                          void handleToggleMindMapCollapse(w.id);
                        }}
                        title={
                          w.style.mindMapNode?.collapsed
                            ? "Expand hidden child branches"
                            : "Collapse child branches"
                        }
                        className={`absolute top-1/2 -translate-y-1/2 z-30 h-5 min-w-5 px-1.5 rounded-full text-[10px] font-bold shadow-sm border flex items-center justify-center transition cursor-pointer ${
                          w.style.mindMapNode?.direction === "left"
                            ? "-left-3"
                            : "-right-3"
                        } ${
                          w.style.mindMapNode?.collapsed
                            ? "bg-[#4262ff] text-white border-[#4262ff]"
                            : "bg-white text-slate-600 border-slate-300 opacity-85 hover:opacity-100 hover:border-[#4262ff] hover:text-[#4262ff]"
                        }`}
                      >
                        {w.style.mindMapNode?.collapsed
                          ? `+${collapsedMindMapInfo.descendantCountByNodeId.get(w.id)}`
                          : "−"}
                      </button>
                    )}

                  {/* Visual Diff Highlight Pill (when comparing snapshots) */}
                  {diffHighlights?.map[w.id] && (
                    <span
                      className={`absolute -top-2.5 left-2 z-30 px-1.5 py-0.5 rounded-full text-[9px] font-extrabold uppercase tracking-wider text-white shadow-xs pointer-events-none ${
                        diffHighlights.map[w.id] === "added"
                          ? "bg-emerald-600"
                          : "bg-amber-500"
                      }`}
                    >
                      {diffHighlights.map[w.id]}
                    </span>
                  )}

                  {activeTool === "connector" && <AnchorDots widget={w} />}
                  {isSelected && canEdit && !w.is_locked && (
                    <ResizeHandle
                      onPointerDown={(e) => handleResizePointerDown(e, w)}
                    />
                  )}
                </motion.div>
              );
            }

            if (w.type === "sticker") {
              const st = w.style.stickerData;
              const emoji = st?.emoji || w.content || "👍";
              const bg = st?.badgeColor || "#ffffff";
              return (
                <motion.div
                  key={w.id}
                  initial={{ opacity: 0, scale: 0.4, rotate: -12 }}
                  animate={{ opacity: 1, scale: 1, rotate: 0 }}
                  transition={{ type: "spring", stiffness: 520, damping: 24 }}
                  onPointerDown={(e) => handleWidgetPointerDown(e, w)}
                  title={`${st?.label || "Sticker"} oleh ${w.author_name}`}
                  style={{
                    left: w.x,
                    top: w.y,
                    width: w.width,
                    height: w.height,
                    backgroundColor: bg,
                    clipPath: childClip.clipPath,
                    outline: isSelected
                      ? "2.5px solid #4262ff"
                      : peerSel
                        ? `2.5px solid ${peerSel.color}`
                        : "2px solid #ffffff",
                  }}
                  className="absolute rounded-full shadow-[0_6px_16px_rgba(5,0,56,0.16)] flex items-center justify-center select-none cursor-grab active:cursor-grabbing hover:scale-108 transition-transform"
                >
                  <span
                    style={{
                      fontSize: Math.max(18, Math.round(Math.min(w.width, w.height) * 0.54)),
                    }}
                    className="leading-none pointer-events-none"
                  >
                    {emoji}
                  </span>
                  {isSelected && canEdit && !w.is_locked && (
                    <ResizeHandle
                      onPointerDown={(e) => handleResizePointerDown(e, w)}
                    />
                  )}
                </motion.div>
              );
            }

            // Structured Miro Formats (table, kanban, doc, prototype, timeline, matrix, journey, engage, talktrack, flow)
            return (
              <motion.div
                key={w.id}
                initial={{ opacity: 0, scale: 0.92 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ type: "spring", stiffness: 440, damping: 30, mass: 0.75 }}
                style={{
                  transformOrigin: `${w.x + w.width / 2}px ${w.y + w.height / 2}px`,
                  clipPath: childClip.clipPath,
                }}
              >
                <FormatWidgetRenderer
                  widget={w}
                  allWidgets={pageWidgets}
                  canEdit={canEdit}
                  isSelected={isSelected}
                  peerSelectionColor={peerSel?.color}
                  isPlayingTalktrack={playingTalktrackId === w.id}
                  onPointerDownHeader={handleWidgetPointerDown}
                  onUpdateWidget={handleInlineFormatPatch}
                  onRunFlowNode={(fw, runPipeline) =>
                    void handleRunFlowNode(fw, runPipeline ?? true)
                  }
                  onChainFlowStep={(fw) => void handleChainFlowStep(fw)}
                  onJumpToWidget={handleJumpToWidget}
                  onTogglePlayTalktrack={handleTogglePlayTalktrack}
                  onCreateLinkedChart={(tw) =>
                    void handleCreateLinkedChartFromTable(tw)
                  }
                  onConvertGanttToKanban={(gw) =>
                    void handleConvertGanttToKanban(gw)
                  }
                  onOpenSchemaExport={() => setShowSchemaExport(true)}
                  onOpenPrototypePlayer={(pw) => {
                    setPrototypeTargetId(pw.id);
                    setShowPrototypePlayer(true);
                  }}
                  onOpenDocFocus={(dw) => setFocusedDocId(dw.id)}
                  onOpenDiagramFocus={(dId, launchMode) => {
                    setSelectedIds([dId]);
                    setEditingWidgetId(null);
                    setContextMenu(null);
                    setFloatingPopover(null);
                    if (launchMode === "connect_ai") {
                      setShowMcpModal(true);
                    } else if (launchMode === "ai") {
                      setFocusedDiagram({ widgetId: dId, mode: launchMode });
                      openAiSidekickExpanded();
                    } else {
                      setFocusedDiagram({ widgetId: dId, mode: launchMode });
                    }
                  }}
                  onGenerateErdFromCode={handleGenerateErdFromCode}
                  onAskAiForArtifact={(aw) => {
                    setSelectedIds([aw.id]);
                    openAiSidekickExpanded();
                  }}
                  renderAnchors={() =>
                    activeTool === "connector" ? <AnchorDots widget={w} /> : null
                  }
                  renderResizeHandle={() =>
                    isSelected && canEdit && !w.is_locked ? (
                      <ResizeHandle
                        onPointerDown={(e) => handleResizePointerDown(e, w)}
                      />
                    ) : null
                  }
                />
              </motion.div>
            );
          })}

          {/* B. VECTOR OVERLAY LAYER: SMART CONNECTORS & FREEHAND PEN STROKES */}
          <svg
            style={{
              left: vectorLayerBounds.x,
              top: vectorLayerBounds.y,
            }}
            width={vectorLayerBounds.width}
            height={vectorLayerBounds.height}
            viewBox={`${vectorLayerBounds.x} ${vectorLayerBounds.y} ${vectorLayerBounds.width} ${vectorLayerBounds.height}`}
            className="absolute pointer-events-none"
          >
            <defs>
              <marker
                id="canvas-arrowhead"
                viewBox="0 0 10 10"
                refX="8"
                refY="5"
                markerWidth="6"
                markerHeight="6"
                orient="auto-start-reverse"
              >
                <path d="M 0 1 L 10 5 L 0 9 z" fill="context-stroke" />
              </marker>
              <marker
                id="canvas-diamond"
                viewBox="0 0 12 12"
                refX="10"
                refY="6"
                markerWidth="7"
                markerHeight="7"
                orient="auto-start-reverse"
              >
                <path
                  d="M 1 6 L 6 2 L 11 6 L 6 10 z"
                  fill="context-stroke"
                />
              </marker>
              <marker
                id="canvas-circle"
                viewBox="0 0 10 10"
                refX="5"
                refY="5"
                markerWidth="5.5"
                markerHeight="5.5"
                orient="auto-start-reverse"
              >
                <circle cx="5" cy="5" r="3.5" fill="context-stroke" />
              </marker>
              <marker
                id="canvas-crowfoot"
                viewBox="0 0 14 14"
                refX="12"
                refY="7"
                markerWidth="8.5"
                markerHeight="8.5"
                orient="auto-start-reverse"
              >
                <path
                  d="M 1 7 L 13 2 M 1 7 L 13 7 M 1 7 L 13 12 M 4 2 L 4 12"
                  fill="none"
                  stroke="context-stroke"
                  strokeWidth="1.6"
                  strokeLinecap="round"
                />
              </marker>
              <marker
                id="prototype-flow-arrowhead"
                viewBox="0 0 12 12"
                refX="9.5"
                refY="6"
                markerWidth="6.5"
                markerHeight="6.5"
                orient="auto"
              >
                <path
                  d="M 1 1.5 L 11 6 L 1 10.5 z"
                  fill="#0d99ff"
                />
              </marker>
              <marker
                id="prototype-hotspot-arrowhead"
                viewBox="0 0 12 12"
                refX="9.5"
                refY="6"
                markerWidth="6.5"
                markerHeight="6.5"
                orient="auto"
              >
                <path
                  d="M 1 1.5 L 11 6 L 1 10.5 z"
                  fill="#7c3aed"
                />
              </marker>
            </defs>

            {culledWidgets.map((w) => {
              const isSelected = selectedIds.includes(w.id);

              if (w.type === "connector") {
                const { start, end } = resolveConnectorEndpoints(w, widgetMap);
                const { path, midX, midY } = buildConnectorSvgPath(
                  start,
                  end,
                  w.style.routing || "curved"
                );
                const stroke = isSelected
                  ? "#4f46e5"
                  : w.style.stroke || "#475569";

                return (
                  <motion.g
                    key={w.id}
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    transition={{ duration: 0.24, ease: "easeOut" }}
                    className="pointer-events-auto cursor-pointer"
                  >
                    {/* Invisible wider hit-target path */}
                    <path
                      d={path}
                      fill="none"
                      stroke="transparent"
                      strokeWidth={16}
                      onPointerDown={(e) => handleWidgetPointerDown(e, w)}
                      onContextMenu={(e) => handleOpenContextMenu(e, w)}
                      onDoubleClick={(e) => {
                        e.stopPropagation();
                        if (canEdit && !w.is_locked) startEditingWidget(w.id);
                      }}
                    />
                    <motion.path
                      d={path}
                      initial={{ pathLength: 0, opacity: 0 }}
                      animate={{ pathLength: 1, opacity: 1 }}
                      transition={{ duration: 0.32, ease: [0.22, 1, 0.36, 1] }}
                      fill="none"
                      stroke={stroke}
                      strokeWidth={
                        isSelected
                          ? (w.style.strokeWidth || 2.5) + 1
                          : w.style.strokeWidth || 2.5
                      }
                      strokeDasharray={
                        w.style.lineStyle === "dashed"
                          ? "8 5"
                          : w.style.lineStyle === "dotted"
                            ? "2.5 4.5"
                            : undefined
                      }
                      strokeLinecap="round"
                      markerStart={(() => {
                        const cap =
                          w.style.startArrowStyle ??
                          (w.style.startArrow ? "arrow" : "none");
                        if (cap === "arrow") return "url(#canvas-arrowhead)";
                        if (cap === "diamond") return "url(#canvas-diamond)";
                        if (cap === "circle") return "url(#canvas-circle)";
                        if (cap === "crowfoot") return "url(#canvas-crowfoot)";
                        return undefined;
                      })()}
                      markerEnd={(() => {
                        const cap =
                          w.style.endArrowStyle ??
                          (w.style.endArrow === false ? "none" : "arrow");
                        if (cap === "arrow") return "url(#canvas-arrowhead)";
                        if (cap === "diamond") return "url(#canvas-diamond)";
                        if (cap === "circle") return "url(#canvas-circle)";
                        if (cap === "crowfoot") return "url(#canvas-crowfoot)";
                        return undefined;
                      })()}
                      className="pointer-events-none"
                    />
                    {(w.content || editingWidgetId === w.id) && (
                      <foreignObject
                        x={midX - 65}
                        y={midY - 16}
                        width={130}
                        height={32}
                      >
                        <div className="w-full h-full flex items-center justify-center">
                          {editingWidgetId === w.id ? (
                            <input
                              ref={(el) => {
                                activeEditorRef.current = el;
                              }}
                              type="text"
                              autoFocus
                              value={w.content}
                              onPointerDown={(e) => e.stopPropagation()}
                              onMouseDown={(e) => e.stopPropagation()}
                              onClick={(e) => e.stopPropagation()}
                              onDoubleClick={(e) => e.stopPropagation()}
                              onChange={(e) =>
                                handleWidgetTextChange(w.id, e.target.value)
                              }
                              onBlur={(e) => handleWidgetTextBlur(w.id, e)}
                              onKeyDown={(e) => {
                                e.stopPropagation();
                                if (e.key === "Enter" || e.key === "Escape") {
                                  handleWidgetTextCommit(w.id);
                                }
                              }}
                              className="w-28 px-2 py-0.5 text-[11px] text-center bg-white border border-indigo-500 rounded-md shadow-xs focus:outline-none select-text cursor-text"
                            />
                          ) : (
                            <span
                              onDoubleClick={(e) => {
                                e.stopPropagation();
                                if (canEdit && !w.is_locked) {
                                  startEditingWidget(w.id);
                                }
                              }}
                              title={
                                canEdit && !w.is_locked
                                  ? "Double-click to edit label"
                                  : undefined
                              }
                              className="px-2 py-0.5 rounded-full bg-white border border-slate-300 hover:border-[#4262ff] text-[11px] font-semibold text-slate-700 shadow-2xs pointer-events-auto cursor-text"
                            >
                              {w.content}
                            </span>
                          )}
                        </div>
                      </foreignObject>
                    )}
                  </motion.g>
                );
              }

              if (
                w.type === "pen" &&
                w.style.points &&
                w.style.points.length > 0
              ) {
                const absPoints: Array<[number, number]> = w.style.points.map(
                  ([px, py]) => [w.x + px, w.y + py]
                );
                const useVariablePressure =
                  w.style.penVariableWidth === true && absPoints.length >= 2;
                const d = useVariablePressure
                  ? buildPressureStrokeSvgPath(
                      absPoints,
                      w.style.penPressures,
                      w.style.strokeWidth || 3.5
                    )
                  : w.style.penSmooth === false
                    ? absPoints
                        .map(
                          (pt, idx) =>
                            `${idx === 0 ? "M" : "L"} ${pt[0]} ${pt[1]}`
                        )
                        .join(" ")
                    : buildSmoothSvgPath(absPoints);
                const strokeCol = isSelected
                  ? "#4f46e5"
                  : w.style.stroke || "#0f172a";
                return (
                  <g
                    key={w.id}
                    opacity={w.style.opacity ?? 1}
                    className="pointer-events-auto cursor-pointer"
                  >
                    <path
                      d={d}
                      fill={useVariablePressure ? "transparent" : "none"}
                      stroke="transparent"
                      strokeWidth={14}
                      onPointerDown={(e) => handleWidgetPointerDown(e, w)}
                      onContextMenu={(e) => handleOpenContextMenu(e, w)}
                    />
                    {useVariablePressure ? (
                      <path
                        d={d}
                        fill={strokeCol}
                        stroke="none"
                        className="pointer-events-none"
                      />
                    ) : (
                      <path
                        d={d}
                        fill="none"
                        stroke={strokeCol}
                        strokeWidth={w.style.strokeWidth || 3}
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        className="pointer-events-none"
                      />
                    )}
                  </g>
                );
              }

              return null;
            })}

            {/* FIGMA-PROTOTYPE PRESENTATION FLOW ARROWS BETWEEN FRAMES */}
            {showFlowArrows &&
              frameFlowGraph.edges.map((edge) => {
                // Hide existing outgoing arrow of the frame currently being re-dragged so it doesn't double-render
                if (activeFrameFlowDrag?.fromFrameId === edge.fromFrame.id) {
                  return null;
                }
                const { path, start, midX, midY } = buildFrameFlowSvgPath(
                  edge.fromFrame,
                  edge.toFrame,
                  edge.fromFrame.style.flowFromSide
                );
                const isEndpointSelected =
                  selectedIds.includes(edge.fromFrame.id) ||
                  selectedIds.includes(edge.toFrame.id);

                return (
                  <g
                    key={`frame-flow-${edge.fromFrame.id}-${edge.toFrame.id}`}
                    className="pointer-events-none"
                  >
                    {/* Crisp white contrast halo behind blue prototype flow noodle */}
                    <path
                      d={path}
                      fill="none"
                      stroke="#ffffff"
                      strokeWidth={isEndpointSelected ? 7 : 5.5}
                      strokeLinecap="round"
                      opacity={0.86}
                    />
                    <path
                      d={path}
                      fill="none"
                      stroke="#0d99ff"
                      strokeWidth={isEndpointSelected ? 3.2 : 2.6}
                      strokeLinecap="round"
                      strokeDasharray={edge.isLoopBack ? "8 5" : undefined}
                      markerEnd="url(#prototype-flow-arrowhead)"
                    />
                    <circle
                      cx={start.x}
                      cy={start.y}
                      r={5}
                      fill="#ffffff"
                      stroke="#0d99ff"
                      strokeWidth={2.5}
                    />
                    <foreignObject
                      x={midX - 82}
                      y={midY - 15}
                      width={164}
                      height={30}
                      className="pointer-events-none"
                    >
                      <div className="w-full h-full flex items-center justify-center pointer-events-none">
                        <div className="pointer-events-auto inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#0d99ff] text-white border border-white/90 text-[10.5px] font-bold shadow-md">
                          <span
                            onClick={(e) => {
                              e.stopPropagation();
                              setSelectedIds([edge.toFrame.id]);
                            }}
                            title={`Arah Presentasi: Slide ${edge.fromOrder} → Slide ${edge.toOrder}`}
                            className="cursor-pointer select-none whitespace-nowrap"
                          >
                            {edge.isLoopBack ? "↻ " : ""}
                            {edge.fromOrder} → {edge.toOrder}
                          </span>
                          {canEdit &&
                            !edge.fromFrame.is_locked &&
                            !embedViewOnly && (
                              <>
                                <button
                                  type="button"
                                  onPointerDown={(e) => e.stopPropagation()}
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleCycleFlowTransition(
                                      edge.fromFrame.id,
                                      false
                                    );
                                  }}
                                  title="Click to cycle slide transition (Slide / Fade / Zoom / Instant)"
                                  className="px-1.5 py-0.2 rounded-full bg-white/20 hover:bg-white/30 text-[9.5px] font-semibold cursor-pointer"
                                >
                                  {edge.transition === "dissolve"
                                    ? "Fade"
                                    : edge.transition === "zoom"
                                      ? "Zoom"
                                      : edge.transition === "instant"
                                        ? "Inst"
                                        : "Slide"}
                                </button>
                                <button
                                  type="button"
                                  onPointerDown={(e) => e.stopPropagation()}
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleSetFrameFlowTarget(
                                      edge.fromFrame.id,
                                      null
                                    );
                                  }}
                                  title="Remove this presentation flow arrow"
                                  className="w-3.5 h-3.5 rounded-full hover:bg-white/25 flex items-center justify-center cursor-pointer"
                                >
                                  <X className="w-2.5 h-2.5 stroke-[2.8]" />
                                </button>
                              </>
                            )}
                        </div>
                      </div>
                    </foreignObject>
                  </g>
                );
              })}

            {/* INTERACTIVE HOTSPOT ARROWS (CHILD WIDGET INSIDE SLIDE -> TARGET SLIDE) */}
            {showFlowArrows &&
              frameFlowGraph.hotspotEdges.map((hEdge) => {
                if (activeFrameFlowDrag?.fromFrameId === hEdge.fromWidget.id) {
                  return null;
                }
                const { path, start, midX, midY } = buildFrameFlowSvgPath(
                  hEdge.fromWidget,
                  hEdge.toFrame,
                  hEdge.fromWidget.style.prototypeFromSide
                );
                const toNum = frameFlowGraph.flowOrderByFrameId.get(
                  hEdge.toFrame.id
                );
                const targetTag = toNum
                  ? `#${toNum}`
                  : (hEdge.toFrame.content || "Slide").slice(0, 12);

                return (
                  <g
                    key={`hotspot-flow-${hEdge.fromWidget.id}-${hEdge.toFrame.id}`}
                    className="pointer-events-none"
                  >
                    <path
                      d={path}
                      fill="none"
                      stroke="#ffffff"
                      strokeWidth={5.2}
                      strokeLinecap="round"
                      opacity={0.85}
                    />
                    <path
                      d={path}
                      fill="none"
                      stroke="#7c3aed"
                      strokeWidth={2.5}
                      strokeLinecap="round"
                      strokeDasharray="6 4"
                      markerEnd="url(#prototype-hotspot-arrowhead)"
                    />
                    <circle
                      cx={start.x}
                      cy={start.y}
                      r={4.5}
                      fill="#ffffff"
                      stroke="#7c3aed"
                      strokeWidth={2.4}
                    />
                    <foreignObject
                      x={midX - 86}
                      y={midY - 15}
                      width={172}
                      height={30}
                      className="pointer-events-none"
                    >
                      <div className="w-full h-full flex items-center justify-center pointer-events-none">
                        <div className="pointer-events-auto inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#7c3aed] text-white border border-white/90 text-[10px] font-bold shadow-md">
                          <span
                            onClick={(e) => {
                              e.stopPropagation();
                              setSelectedIds([hEdge.toFrame.id]);
                            }}
                            title={`Interactive Hotspot → ${getWidgetDisplayLayerName(hEdge.toFrame)}`}
                            className="cursor-pointer select-none whitespace-nowrap"
                          >
                            ⚡ → {targetTag}
                          </span>
                          {canEdit &&
                            !hEdge.fromWidget.is_locked &&
                            !embedViewOnly && (
                              <>
                                <button
                                  type="button"
                                  onPointerDown={(e) => e.stopPropagation()}
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleCycleFlowTransition(
                                      hEdge.fromWidget.id,
                                      true
                                    );
                                  }}
                                  title="Click to cycle hotspot transition"
                                  className="px-1.5 py-0.2 rounded-full bg-white/20 hover:bg-white/30 text-[9.5px] font-semibold cursor-pointer"
                                >
                                  {hEdge.transition === "slide"
                                    ? "Slide"
                                    : hEdge.transition === "zoom"
                                      ? "Zoom"
                                      : hEdge.transition === "instant"
                                        ? "Inst"
                                        : "Fade"}
                                </button>
                                <button
                                  type="button"
                                  onPointerDown={(e) => e.stopPropagation()}
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleSetWidgetHotspotTarget(
                                      hEdge.fromWidget.id,
                                      null
                                    );
                                  }}
                                  title="Remove Interactive Hotspot"
                                  className="w-3.5 h-3.5 rounded-full hover:bg-white/25 flex items-center justify-center cursor-pointer"
                                >
                                  <X className="w-2.5 h-2.5 stroke-[2.8]" />
                                </button>
                              </>
                            )}
                        </div>
                      </div>
                    </foreignObject>
                  </g>
                );
              })}

            {/* LIVE RUBBER-BAND PROTOTYPE / HOTSPOT ARROW WHILE DRAGGING */}
            {activeFrameFlowDrag &&
              (() => {
                const sourceWidget = widgetMap.get(
                  activeFrameFlowDrag.fromFrameId
                );
                if (!sourceWidget) return null;
                const isHotspotDrag = Boolean(activeFrameFlowDrag.isHotspot);
                const strokeColor = isHotspotDrag ? "#7c3aed" : "#0d99ff";
                const snappedTarget = activeFrameFlowDrag.hoveredTargetFrameId
                  ? widgetMap.get(activeFrameFlowDrag.hoveredTargetFrameId) ??
                    null
                  : null;
                const preview = buildFrameFlowPreviewPath(
                  sourceWidget,
                  activeFrameFlowDrag.fromSide,
                  {
                    x: activeFrameFlowDrag.currentX,
                    y: activeFrameFlowDrag.currentY,
                  },
                  snappedTarget && snappedTarget.type === "frame"
                    ? snappedTarget
                    : null
                );

                return (
                  <g className="pointer-events-none">
                    <path
                      d={preview.path}
                      fill="none"
                      stroke="#ffffff"
                      strokeWidth={6.5}
                      strokeLinecap="round"
                      opacity={0.9}
                    />
                    <path
                      d={preview.path}
                      fill="none"
                      stroke={strokeColor}
                      strokeWidth={3}
                      strokeLinecap="round"
                      strokeDasharray={snappedTarget ? undefined : "7 5"}
                      markerEnd={
                        isHotspotDrag
                          ? "url(#prototype-hotspot-arrowhead)"
                          : "url(#prototype-flow-arrowhead)"
                      }
                    />
                    <circle
                      cx={preview.start.x}
                      cy={preview.start.y}
                      r={5.5}
                      fill={strokeColor}
                      stroke="#ffffff"
                      strokeWidth={2}
                    />
                  </g>
                );
              })()}
          </svg>

          {/* EPHEMERAL MULTIPLAYER LASER POINTER TRAILS */}
          <LaserTrailsOverlay
            strokes={laserStrokes}
            onPruneExpired={handlePruneLaserStrokes}
          />

          {/* DISCUSSION & VOTE HEATMAP OVERLAY */}
          {showHeatmapOverlay && (
            <div className="pointer-events-none absolute inset-0 z-30">
              {widgets
                .filter(
                  (w) =>
                    !w.style.hidden &&
                    w.type === "sticky" &&
                    (w.style.votes ?? 0) > 0
                )
                .map((w) => {
                  const intensity = Math.min(1, (w.style.votes ?? 1) / 6);
                  const size = Math.round(
                    Math.max(w.width, w.height) * (1.35 + intensity * 0.6)
                  );
                  return (
                    <div
                      key={`heat-w-${w.id}`}
                      style={{
                        left: w.x + w.width / 2 - size / 2,
                        top: w.y + w.height / 2 - size / 2,
                        width: size,
                        height: size,
                        background: `radial-gradient(circle, rgba(239,68,68,${0.26 + intensity * 0.3}) 0%, rgba(249,115,22,${0.18 + intensity * 0.18}) 42%, rgba(250,204,21,0) 74%)`,
                      }}
                      className="absolute rounded-full"
                    />
                  );
                })}
              {comments
                .filter((c) => !c.parent_id)
                .map((c) => {
                  const replyCount = comments.filter(
                    (r) => r.parent_id === c.id
                  ).length;
                  const size = 220 + Math.min(200, replyCount * 48);
                  return (
                    <div
                      key={`heat-c-${c.id}`}
                      style={{
                        left: c.x - size / 2,
                        top: c.y - size / 2,
                        width: size,
                        height: size,
                        background:
                          "radial-gradient(circle, rgba(234,88,12,0.34) 0%, rgba(251,146,60,0.18) 45%, rgba(251,146,60,0) 75%)",
                      }}
                      className="absolute rounded-full"
                    />
                  );
                })}
            </div>
          )}

          {/* INTERACTIVE PROTOTYPE HOTSPOT HANDLE ON SELECTED CHILD WIDGET */}
          {canEdit &&
            !embedViewOnly &&
            selectedIds.length === 1 &&
            primarySelected &&
            !primarySelected.is_locked &&
            primarySelected.type !== "frame" &&
            primarySelected.type !== "connector" &&
            primarySelected.type !== "pen" &&
            frames.length > 0 && (
              <button
                type="button"
                onPointerDown={(e) =>
                  handleStartFrameFlowDrag(e, primarySelected, "right", true)
                }
                onClick={(e) => e.stopPropagation()}
                title="Hotspot Prototype: Tarik ke Slide/Frame tujuan agar tombol/objek ini bisa diklik saat Presentasi"
                style={{
                  left: primarySelected.x + primarySelected.width + 2,
                  top: primarySelected.y + primarySelected.height / 2,
                }}
                className={`absolute -translate-y-1/2 w-6 h-6 rounded-full border-2 shadow-md flex items-center justify-center transition-transform hover:scale-115 cursor-crosshair z-40 ${
                  primarySelected.style.prototypeTargetFrameId
                    ? "bg-[#7c3aed] border-white text-white"
                    : "bg-white border-[#7c3aed] text-[#7c3aed] hover:bg-[#7c3aed] hover:text-white"
                }`}
              >
                <MousePointerClick className="w-3.5 h-3.5" />
              </button>
            )}

          {/* B2. REAL-TIME SMART ALIGNMENT GUIDES (Miro Snap-to-Object Pink Guides) */}
          {smartGuides.map((g, idx) => (
            <div
              key={`${g.axis}-${g.position}-${idx}`}
              style={{
                left: g.axis === "vertical" ? g.position : g.start,
                top: g.axis === "vertical" ? g.start : g.position,
                width:
                  g.axis === "vertical" ? 0 : Math.max(1, g.end - g.start),
                height:
                  g.axis === "vertical" ? Math.max(1, g.end - g.start) : 0,
                borderLeftWidth:
                  g.axis === "vertical"
                    ? 1.5 / Math.max(0.25, camera.zoom)
                    : 0,
                borderTopWidth:
                  g.axis === "horizontal"
                    ? 1.5 / Math.max(0.25, camera.zoom)
                    : 0,
                borderColor: "#ff007a",
              }}
              className="absolute border-dashed pointer-events-none z-50"
            />
          ))}

          {/* C. COORDINATE-PINNED COMMENT THREAD PINS */}
          {draftCommentPin && canComment && (
            <div
              style={{ left: draftCommentPin.x, top: draftCommentPin.y }}
              onPointerDown={(e) => e.stopPropagation()}
              className="absolute -translate-x-1/2 -translate-y-full z-30"
            >
              <div
                style={{ backgroundColor: persona.color }}
                className="w-7 h-7 rounded-full rounded-bl-xs text-white text-xs font-bold shadow-md ring-2 ring-white flex items-center justify-center"
              >
                +
              </div>
              <form
                onSubmit={(e) => void handleSubmitDraftComment(e)}
                onKeyDown={(e) => {
                  e.stopPropagation();
                  if (e.key === "Escape") {
                    setDraftCommentPin(null);
                    setDraftCommentText("");
                  }
                }}
                className="absolute left-9 top-0 w-72 rounded-xl bg-white border border-[#e4e4e0] shadow-[0_14px_36px_rgba(0,0,0,0.16)] p-3 space-y-2.5 z-40"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span
                      style={{ backgroundColor: persona.color }}
                      className="w-2.5 h-2.5 rounded-full shrink-0"
                    />
                    <span className="text-[11.5px] font-semibold text-[#1c1c1e] truncate">
                      New comment
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setDraftCommentPin(null);
                      setDraftCommentText("");
                    }}
                    className="w-5 h-5 rounded hover:bg-[#f2f2ef] text-[#656871] flex items-center justify-center cursor-pointer"
                    title="Cancel"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
                <textarea
                  autoFocus
                  rows={2}
                  value={draftCommentText}
                  onChange={(e) => setDraftCommentText(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !e.shiftKey) {
                      e.preventDefault();
                      void handleSubmitDraftComment(e);
                    }
                  }}
                  placeholder="Write a comment... (use @name to mention)"
                  className="w-full px-2.5 py-2 rounded-lg border border-[#e4e4e0] bg-[#fafaf9] focus:bg-white focus:border-[#3859ff] focus:outline-none text-xs text-[#1c1c1e] resize-none select-text"
                />
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[10.5px] text-[#8e8e93]">
                    Enter to post · Esc to cancel
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        setDraftCommentPin(null);
                        setDraftCommentText("");
                      }}
                      className="h-7 px-2.5 rounded-lg text-[11px] font-medium text-[#656871] hover:bg-[#f2f2ef] transition cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={!draftCommentText.trim()}
                      className="h-7 px-3 rounded-lg bg-[#3859ff] hover:bg-[#2a47e5] disabled:opacity-45 text-white text-[11px] font-semibold transition cursor-pointer"
                    >
                      Post
                    </button>
                  </div>
                </div>
              </form>
            </div>
          )}

          {rootComments.map((comment, idx) => {
            const isOpen = activeCommentId === comment.id;
            const threadReplies = comments.filter(
              (c) => c.parent_id === comment.id
            );
            return (
              <div
                key={comment.id}
                style={{ left: comment.x, top: comment.y }}
                onPointerDown={(e) => e.stopPropagation()}
                className="absolute -translate-x-1/2 -translate-y-full z-20"
              >
                <button
                  type="button"
                  onClick={() =>
                    setActiveCommentId(isOpen ? null : comment.id)
                  }
                  style={{ backgroundColor: comment.author_color }}
                  className="w-7 h-7 rounded-full rounded-bl-xs text-white text-xs font-bold shadow-md ring-2 ring-white flex items-center justify-center hover:scale-110 transition cursor-pointer"
                >
                  {idx + 1}
                </button>

                {isOpen && (
                  <CommentPinPopover
                    comment={comment}
                    replies={threadReplies}
                    canComment={canComment}
                    collaborators={knownCollaborators}
                    currentUserId={persona.userId}
                    reactions={commentReactions[comment.id] ?? {}}
                    replyText={replyText}
                    onReplyTextChange={setReplyText}
                    onSubmitReply={(c, e) => void handleAddCommentReply(c, e)}
                    onToggleResolve={(c) => void handleToggleResolveComment(c)}
                    onToggleReaction={(cId, emoji) => {
                      setCommentReactions((prev) => {
                        const cur = prev[cId] ?? {};
                        return {
                          ...prev,
                          [cId]: {
                            ...cur,
                            [emoji]: (cur[emoji] || 0) + 1,
                          },
                        };
                      });
                      sendRealtimeBroadcast("comment_reaction", {
                        clientId: persona.clientId,
                        commentId: cId,
                        emoji,
                      });
                    }}
                    onCopyCommentLink={(cId) => {
                      const link = `${window.location.origin}/board/${board.id}?comment=${cId}`;
                      void copyTextSafe(link);
                      showClipboardFeedback("Comment deep link copied ✓");
                    }}
                    onClose={() => setActiveCommentId(null)}
                  />
                )}
              </div>
            );
          })}

          {/* D. LASSO MULTI-SELECTION BOX */}
          {lassoRect && (
            <div
              style={{
                left: lassoRect.x,
                top: lassoRect.y,
                width: lassoRect.width,
                height: lassoRect.height,
              }}
              className="absolute border border-indigo-500 bg-indigo-500/10 rounded-sm pointer-events-none"
            />
          )}

          {/* E. LIVE MULTIPLAYER CURSORS */}
          {peerList.map((peer) => {
            if (peer.cursorX === null || peer.cursorY === null) return null;
            return (
              <div
                key={peer.clientId}
                style={{
                  transform: `translate3d(${peer.cursorX}px, ${peer.cursorY}px, 0) scale(${1 / camera.zoom})`,
                  transformOrigin: "0 0",
                }}
                className="absolute left-0 top-0 pointer-events-none transition-transform duration-75 z-30"
              >
                <MousePointer2
                  className="w-4 h-4 -rotate-12 drop-shadow-xs"
                  style={{ color: peer.color, fill: peer.color }}
                />
                <span
                  style={{ backgroundColor: peer.color }}
                  className="ml-3 -mt-1 inline-flex items-center gap-1.5 pl-1 pr-2 py-0.5 rounded-full text-white text-[10px] font-bold whitespace-nowrap shadow"
                >
                  {peer.avatarUrl ? (
                    /* eslint-disable-next-line @next/next/no-img-element */
                    <img
                      src={peer.avatarUrl}
                      alt={peer.name}
                      referrerPolicy="no-referrer"
                      className="w-4 h-4 rounded-full object-cover ring-1 ring-white/70 shrink-0"
                    />
                  ) : (
                    <span className="w-4 h-4 rounded-full bg-black/20 flex items-center justify-center text-[9px] shrink-0">
                      {peer.name[0]?.toUpperCase()}
                    </span>
                  )}
                  <span>
                    {peer.name}
                    {peer.isVisitor ? " (Visitor)" : ""}
                  </span>
                </span>
                {peer.cursorChat && (
                  <div
                    style={{ backgroundColor: peer.color }}
                    className="ml-3 mt-1 px-3 py-1.5 rounded-2xl rounded-tl-[4px] text-white text-xs font-semibold max-w-[240px] break-words shadow-lg ring-2 ring-white/80"
                  >
                    {peer.cursorChat}
                  </div>
                )}
              </div>
            );
          })}

          {/* F. LIVE MIRO AI SIDEKICK CURSOR (✦ Generating... -> ✦ Done!) */}
          <AnimatePresence>
            {aiCursor && (
              <motion.div
                key="memo-ai-board-cursor"
                initial={{
                  opacity: 0,
                  x: aiCursor.x,
                  y: aiCursor.y,
                  scale: 0.75 / camera.zoom,
                }}
                animate={{
                  opacity: 1,
                  x: aiCursor.x,
                  y: aiCursor.y,
                  scale: 1 / camera.zoom,
                }}
                exit={{
                  opacity: 0,
                  scale: 0.8 / camera.zoom,
                }}
                transition={{
                  x: { type: "spring", stiffness: 320, damping: 28 },
                  y: { type: "spring", stiffness: 320, damping: 28 },
                  opacity: { duration: 0.18 },
                  scale: { type: "spring", stiffness: 420, damping: 26 },
                }}
                style={{ transformOrigin: "0 0" }}
                className="absolute left-0 top-0 pointer-events-none z-40"
              >
                {/* Crisp Black Miro Cursor Pointer Arrow */}
                <svg
                  width="15"
                  height="15"
                  viewBox="0 0 16 16"
                  fill="none"
                  className="drop-shadow-[0_1px_2px_rgba(0,0,0,0.22)]"
                >
                  <path
                    d="M2.2 1.8L13.8 6.5L8.4 8.6L6.3 14L2.2 1.8Z"
                    fill="#1c1c1e"
                    stroke="#ffffff"
                    strokeWidth="1.2"
                    strokeLinejoin="round"
                  />
                </svg>

                {/* Signature Yellow Miro AI Badge ("✦ Generating..." / "✦ Done!") */}
                <div className="ml-3 -mt-0.5 inline-flex items-center gap-1.5 px-2.5 py-[3px] rounded-full bg-[#ffd633] border border-[#e5be1f] text-[#1c1c1e] text-[12px] font-semibold whitespace-nowrap shadow-[0_3px_10px_rgba(0,0,0,0.14)]">
                  <svg
                    width="11"
                    height="11"
                    viewBox="0 0 16 16"
                    fill="none"
                    className={
                      aiCursor.status !== "done" ? "animate-spin" : ""
                    }
                  >
                    <path
                      d="M8 1C8.5 5.2 10.8 7.5 15 8C10.8 8.5 8.5 10.8 8 15C7.5 10.8 5.2 8.5 1 8C5.2 7.5 7.5 5.2 8 1Z"
                      fill="#1c1c1e"
                    />
                  </svg>
                  <span>{aiCursor.label}</span>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>

      {/* ========================================================================
          6. BOTTOM-RIGHT NAVIGATION HUD: FRAMES, COMMENTS, MINIMAP & ZOOM
         ======================================================================== */}
      <div className="absolute right-2 bottom-2 sm:right-3 sm:bottom-3 z-30 flex flex-col items-end gap-2">
        {/* Frames Quick-Jump Drawer */}
        {showFramesPanel && (
          <div className="w-[min(288px,calc(100vw-16px))] rounded-2xl bg-white/95 backdrop-blur-md border border-slate-200 shadow-xl p-3 space-y-2">
            <div className="flex items-center justify-between gap-1">
              <span className="text-xs font-bold text-slate-800 inline-flex items-center gap-1.5">
                <span>Frames ({frames.length})</span>
                {frameFlowGraph.hasFlowArrows && (
                  <span className="px-1.5 py-0.5 rounded-full bg-[#e0f2fe] text-[#0284c7] text-[9.5px] font-bold">
                    Flow Active
                  </span>
                )}
              </span>
              <button
                type="button"
                onClick={() => setShowFramesPanel(false)}
                className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
            {canEdit && frames.length >= 2 && (
              <div className="flex items-center gap-1.5 pb-1 border-b border-slate-100">
                <button
                  type="button"
                  onClick={handleAutoConnectFramesFlow}
                  className="flex-1 py-1 px-2 rounded-lg bg-[#f0f9ff] hover:bg-[#e0f2fe] border border-[#bae6fd] text-[#0284c7] text-[10.5px] font-bold inline-flex items-center justify-center gap-1 transition cursor-pointer"
                >
                  <Workflow className="w-3 h-3" />
                  Auto-Connect 1→{frames.length}
                </button>
                {frameFlowGraph.hasFlowArrows && (
                  <button
                    type="button"
                    onClick={() => setShowFlowArrows((v) => !v)}
                    title={
                      showFlowArrows
                        ? "Hide presentation flow arrows on canvas"
                        : "Show presentation flow arrows on canvas"
                    }
                    className="py-1 px-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-[10.5px] font-semibold transition cursor-pointer"
                  >
                    {showFlowArrows ? "Hide Arrow" : "Show Arrow"}
                  </button>
                )}
              </div>
            )}
            {frames.length === 0 ? (
              <p className="text-[11px] text-[#6e6e73] py-2">
                Press F to create a frame or slide.
              </p>
            ) : (
              <div className="max-h-52 overflow-y-auto space-y-1">
                {frames.map((f, i) => {
                  const chain = frameFlowGraph.flowChainByFrameId.get(f.id);
                  const stepInChain = frameFlowGraph.flowOrderByFrameId.get(
                    f.id
                  );
                  const nextStepInChain =
                    chain && f.style.nextFrameId
                      ? chain.frames.findIndex(
                          (cand) => cand.id === f.style.nextFrameId
                        ) + 1
                      : 0;
                  const isStart = Boolean(chain && chain.startFrameId === f.id);
                  return (
                    <div
                      key={f.id}
                      className="flex items-center justify-between gap-1 px-2 py-1.5 rounded-xl hover:bg-indigo-50 text-xs font-medium text-slate-700"
                    >
                      <button
                        type="button"
                        onClick={() => focusWidgetOnMount(f.id)}
                        className="flex-1 text-left truncate cursor-pointer inline-flex items-center gap-1 min-w-0"
                      >
                        {isStart && chain ? (
                          <span className="px-1 py-0.2 rounded bg-[#0d99ff] text-white text-[9px] font-bold shrink-0">
                            {frameFlowGraph.flows.length > 1
                              ? `F${chain.flowIndex}`
                              : "Start"}
                          </span>
                        ) : null}
                        <span className="truncate">
                          {chain && stepInChain ? stepInChain : i + 1}.{" "}
                          {f.content || "Untitled Frame"}
                        </span>
                        {nextStepInChain > 0 && (
                          <span className="text-[10px] font-bold text-[#0284c7] shrink-0">
                            →{nextStepInChain}
                          </span>
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleStartPresentation(f.id)}
                        title="Presentasikan mulai dari Slide ini"
                        className="px-2 py-0.5 rounded-lg bg-indigo-100 hover:bg-indigo-600 text-indigo-700 hover:text-white text-[10px] font-bold inline-flex items-center gap-1 transition cursor-pointer shrink-0"
                      >
                        <Play className="w-2.5 h-2.5 fill-current" />
                        Present
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* Comments List Drawer (Open / Resolved / Deep-Link Jump) */}
        {showCommentsPanel && (
          <CommentsDrawer
            allComments={comments}
            canComment={canComment}
            onFocusComment={(c) => {
              const el = viewportRef.current;
              if (el) {
                setCamera((prev) => ({
                  ...prev,
                  x: el.clientWidth / 2 - c.x * prev.zoom,
                  y: el.clientHeight / 2 - c.y * prev.zoom,
                }));
              }
              setActiveCommentId(c.id);
            }}
            onToggleResolve={(c) => void handleToggleResolveComment(c)}
            onClose={() => setShowCommentsPanel(false)}
          />
        )}

        {/* Interactive Minimap & Live Collaborator Radar (Toggled from Miro Bottom-Right Overview Bar) */}
        {!embedViewOnly && showSavedViews && (
          <SavedViewsPopover
            boardId={board.id}
            views={savedCameraViews}
            canEdit={canEdit}
            onJumpToView={handleJumpToCameraView}
            onSaveCurrentView={handleSaveCurrentCameraView}
            onDeleteView={handleDeleteCameraView}
            onClose={() => setShowSavedViews(false)}
          />
        )}

        {!embedViewOnly && showMinimap && (
          pageWidgets.length > 0 || peerList.length > 0 ? (
            <Minimap
              widgets={pageWidgets}
              peers={peerList}
              camera={camera}
              viewportSize={viewportSize}
              onJump={(worldX, worldY) =>
                setCamera((prev) => ({
                  ...prev,
                  x: viewportSize.width / 2 - worldX * prev.zoom,
                  y: viewportSize.height / 2 - worldY * prev.zoom,
                }))
              }
            />
          ) : (
            <div className="w-52 rounded-[12px] bg-white border border-[#e4e4e0] shadow-[0_12px_32px_rgba(15,23,42,0.12)] px-3.5 py-3 text-center">
              <p className="text-[11.5px] font-semibold text-[#1c1c1e]">
                Board overview
              </p>
              <p className="text-[11px] text-[#8e8e93] mt-0.5">
                Add items on the canvas to preview the minimap.
              </p>
            </div>
          )
        )}

        {/* Bottom-Right Miro Zoom & Overview Island */}
        <div className="miro-island rounded-[10px] h-9 sm:h-10 px-1 sm:px-1.5 flex items-center gap-0.5 text-xs">
          {!embedViewOnly && (
            <>
              <button
                type="button"
                onClick={() => {
                  setShowMinimap(false);
                  setShowFramesPanel(false);
                  setShowCommentsPanel(false);
                  setShowInsightsDrawer(false);
                  setShowSavedViews((o) => !o);
                }}
                title="Saved camera views & deep-link bookmarks"
                className={`h-8 px-1.5 sm:px-2 rounded-[7px] font-medium inline-flex items-center gap-1 transition cursor-pointer ${
                  showSavedViews
                    ? "bg-[#e8ecff] text-[#4262ff] font-semibold"
                    : "text-[#1c1c1e] hover:bg-[#f2f2f3]"
                }`}
              >
                <Bookmark className="w-3.5 h-3.5" />
                {savedCameraViews.length > 0 && (
                  <span className="text-[11px] tabular-nums">
                    {savedCameraViews.length}
                  </span>
                )}
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowSavedViews(false);
                  setShowFramesPanel(false);
                  setShowCommentsPanel(false);
                  setShowInsightsDrawer(false);
                  setShowMinimap((o) => !o);
                }}
                title="Board overview / Minimap"
                className={`hidden sm:flex w-8 h-8 rounded-[7px] items-center justify-center transition cursor-pointer ${
                  showMinimap
                    ? "bg-[#e8ecff] text-[#4262ff]"
                    : "text-[#1c1c1e] hover:bg-[#f2f2f3]"
                }`}
              >
                <MapOverviewIcon className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowMinimap(false);
                  setShowCommentsPanel(false);
                  setShowInsightsDrawer(false);
                  setShowFramesPanel((o) => !o);
                }}
                title="Frames & Slides"
                className={`h-8 px-2 sm:px-2.5 rounded-[7px] font-medium inline-flex items-center gap-1 transition cursor-pointer ${
                  showFramesPanel
                    ? "bg-[#e8ecff] text-[#4262ff] font-semibold"
                    : "text-[#1c1c1e] hover:bg-[#f2f2f3]"
                }`}
              >
                <FrameIcon className="w-3.5 h-3.5 sm:hidden" />
                <span className="hidden sm:inline">Frames ({frames.length})</span>
                <span className="sm:hidden">{frames.length}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowMinimap(false);
                  setShowFramesPanel(false);
                  setShowInsightsDrawer(false);
                  setShowCommentsPanel((o) => !o);
                }}
                title="Comments"
                className={`h-8 px-2 rounded-[7px] font-medium inline-flex items-center gap-1 transition cursor-pointer ${
                  showCommentsPanel
                    ? "bg-[#e8ecff] text-[#4262ff] font-semibold"
                    : "text-[#1c1c1e] hover:bg-[#f2f2f3]"
                }`}
              >
                <MessageCircleMore className="w-4 h-4" />
                <span>{rootComments.length}</span>
              </button>
              <button
                type="button"
                onClick={() => setZenMode((v) => !v)}
                title="Zen Focus Mode (\) — hide toolbars"
                className="hidden md:flex w-8 h-8 rounded-[7px] items-center justify-center text-[#1c1c1e] hover:bg-[#f2f2f3] transition cursor-pointer"
              >
                <EyeOff className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setShowShortcutsModal(true)}
                title="Keyboard Shortcuts (?)"
                className="hidden sm:flex w-8 h-8 rounded-[7px] items-center justify-center text-[#1c1c1e] hover:bg-[#f2f2f3] transition cursor-pointer"
              >
                <Keyboard className="w-3.5 h-3.5" />
              </button>
              <div className="h-4 w-px bg-[#e6e6e6] mx-0.5 sm:mx-1" />
            </>
          )}

          <button
            type="button"
            onClick={() =>
              setCamera((c) => ({ ...c, zoom: Math.max(0.15, c.zoom / 1.2) }))
            }
            title="Zoom out"
            className="hidden min-[400px]:flex w-8 h-8 rounded-[7px] items-center justify-center hover:bg-[#f2f2f3] text-[#1c1c1e] cursor-pointer"
          >
            <Minus className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setCamera((c) => ({ ...c, zoom: 1 }))}
            title="Reset Zoom 100%"
            className="h-8 px-1.5 sm:px-2 rounded-[7px] hover:bg-[#f2f2f3] font-semibold text-[11.5px] sm:text-[12px] text-[#1c1c1e] min-w-[42px] sm:min-w-[48px] text-center cursor-pointer"
          >
            {Math.round(camera.zoom * 100)}%
          </button>
          <button
            type="button"
            onClick={() =>
              setCamera((c) => ({ ...c, zoom: Math.min(3.5, c.zoom * 1.2) }))
            }
            title="Zoom in"
            className="hidden min-[400px]:flex w-8 h-8 rounded-[7px] items-center justify-center hover:bg-[#f2f2f3] text-[#1c1c1e] cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={handleFitToScreen}
            title="Fit to screen"
            className="w-8 h-8 rounded-[7px] flex items-center justify-center hover:bg-[#f2f2f3] text-[#1c1c1e] cursor-pointer"
          >
            <Maximize2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Full-Screen Miro Diagram Focus Mode Editor (`Back to canvas`) */}
      {focusedDiagram &&
        presentingIndex === null &&
        (() => {
          const diagWidget = widgetMap.get(focusedDiagram.widgetId);
          if (!diagWidget || diagWidget.type !== "diagram") return null;
          return (
            <MiroDiagramFocusOverlay
              widget={diagWidget}
              editable={canEdit && !diagWidget.is_locked}
              initialMode={focusedDiagram.mode}
              isAiPanelOpen={diagramAiDrawerOpen && showSidekickPanel}
              onUpdateWidget={handleInlineFormatPatch}
              onOpenAiSidekickForDiagram={() => {
                setSelectedIds([diagWidget.id]);
                if (!showSidekickPanel || !diagramAiDrawerOpen) {
                  openAiSidekickExpanded();
                } else {
                  setSidekickCollapseTick((t) => t + 1);
                }
              }}
              onBackToCanvas={() => {
                setFocusedDiagram(null);
                setSidekickCollapseTick((t) => t + 1);
              }}
            />
          );
        })()}

      {/* Miro AI Sidekick Chat & Prompt Dock */}
      {showSidekickPanel && !embedViewOnly && presentingIndex === null && (
        <AiSidekickPanel
          boardId={board.id}
          boardTitle={board.title}
          userName={persona.name}
          allWidgets={widgets}
          selectedIds={selectedIds}
          canEdit={canEdit}
          inDiagramFocusMode={Boolean(
            focusedDiagram && presentingIndex === null
          )}
          mobileOpen={mobileAiOpen}
          onCloseMobile={() => setMobileAiOpen(false)}
          onExpandedChange={setDiagramAiDrawerOpen}
          forceExpandTick={sidekickExpandTick}
          forceCollapseTick={sidekickCollapseTick}
          externalPromptRequest={sidekickExternalRequest}
          onConsumeExternalRequest={() => setSidekickExternalRequest(null)}
          onAiGenerationStart={handleAiGenerationStart}
          onAiGenerationEnd={handleAiGenerationEnd}
          onDropArtifactToCanvas={handleDropSidekickArtifactToCanvas}
          onFocusWidgets={handleFocusSidekickWidgets}
          onClose={() => setShowSidekickPanel(false)}
        />
      )}

      {/* Right-Click Board & Widget Context Menu */}
      <AnimatePresence>
        {contextMenu && presentingIndex === null && (
          <BoardContextMenu
            screenX={contextMenu.screenX}
            screenY={contextMenu.screenY}
            worldX={contextMenu.worldX}
            worldY={contextMenu.worldY}
            targetWidget={
              contextMenu.targetWidgetId
                ? widgetMap.get(contextMenu.targetWidgetId) ?? null
                : null
            }
            selectedCount={selectedIds.length}
            totalWidgetsCount={widgets.length}
            framesCount={frames.length}
            canEdit={canEdit}
            canComment={canComment}
            isVisitor={persona.isVisitor}
            hasCopiedItems={hasCopiedItems}
            backgroundStyle={board.background_style}
            onClose={() => setContextMenu(null)}
            onPasteAt={(wx, wy) => void handleContextPasteAt(wx, wy)}
            onCreateStickyAt={handleQuickCreateStickyAt}
            onCreateTextAt={handleQuickCreateTextAt}
            onCreateShapeAt={handleQuickCreateShapeAt}
            onCreateSlideFrameAt={handleQuickCreateSlideFrameAt}
            onUploadImageAt={(wx, wy) => {
              pendingUploadWorldRef.current = { x: wx, y: wy };
              imageInputRef.current?.click();
            }}
            onCreateFormatAt={(cat, preset, wx, wy) =>
              void handleQuickCreateFormatAt(cat, preset, wx, wy)
            }
            onCreateCommentAt={(wx, wy) => void handleCreateCommentPin(wx, wy)}
            onEditWidget={(wId) => startEditingWidget(wId)}
            onQuickColorChange={(fill) =>
              mutateSelectedWidgets("Change Color", (w) => ({
                ...w,
                style: { ...w.style, fill },
              }))
            }
            onVoteSticky={(w) => handleVoteSticky(w)}
            onFitImageRatio={() =>
              mutateSelectedWidgets("Reset Image Ratio", (w) => {
                const nw = w.style.naturalWidth || w.width;
                const nh = w.style.naturalHeight || w.height;
                return {
                  ...w,
                  height: Math.max(48, Math.round(w.width * (nh / nw))),
                };
              })
            }
            onPresentFrame={(frameId) => handleStartPresentation(frameId)}
            onTogglePlayTalktrack={handleTogglePlayTalktrack}
            onRunFlowNode={(fw) => void handleRunFlowNode(fw)}
            onCopy={handleCopySelected}
            onCut={handleCutSelected}
            onDuplicate={handleDuplicateSelected}
            onCopyWidgetLink={handleCopyWidgetLink}
            onCopyEmbedSnippet={(wId, kind) =>
              void handleCopyEmbedSnippet(wId, kind)
            }
            onBringToFront={handleBringSelectedToFront}
            onSendToBack={handleSendSelectedToBack}
            onToggleLock={() =>
              mutateSelectedWidgets("Toggle Lock", (w) => ({
                ...w,
                is_locked: !w.is_locked,
              }))
            }
            onDelete={handleDeleteSelected}
            onOpenAiSidekick={() => {
              openAiSidekickExpanded();
            }}
            onSelectAll={() =>
              setSelectedIds(
                widgetsRef.current
                  .filter((w) => !w.style.hidden)
                  .map((w) => w.id)
              )
            }
            onFitToScreen={handleFitToScreen}
            onResetZoom100={() => setCamera((c) => ({ ...c, zoom: 1 }))}
            onCycleBackground={handleCycleBackground}
            onExportPng={handleExportPng}
            onExportPdf={() => void handleExportPdf()}
            onExportSingleFrame={(f, fmt) =>
              void handleExportSingleFrame(f, fmt)
            }
            onCreateMindMapAt={(wx, wy) =>
              void handleCreateMindMap({ x: wx, y: wy })
            }
            onOpenEmbedModal={() => setShowEmbedModal(true)}
            onTidyUpSelected={() => handleMultiAlign("tidy-smart")}
            onGroupSelected={handleGroupSelected}
            onUngroupSelected={handleUngroupSelected}
            hasGroupedInSelection={hasGroupedInSelection}
            onWrapInFrame={handleWrapSelectionInFrame}
            onCreateCustomFrameAt={handleCreateCustomFrameAt}
            onUpdateFrameStyle={handleUpdateFrameStyle}
            onUnframeSelected={handleUngroupSelected}
            onOpenLayersPanel={() => {
              setShowSpaceSidebar(false);
              setShowLayersPanel(true);
            }}
            hasFlowArrows={frameFlowGraph.hasFlowArrows}
            showFlowArrows={showFlowArrows}
            isFrameFlowStart={Boolean(
              contextMenu.targetWidgetId &&
                (widgetMap.get(contextMenu.targetWidgetId)?.style.isFlowStart ||
                  (frameFlowGraph.hasFlowArrows &&
                    frameFlowGraph.startFrameId === contextMenu.targetWidgetId))
            )}
            onToggleFrameFlowStart={handleToggleFrameFlowStart}
            onDisconnectFrameFlow={(fId) => handleSetFrameFlowTarget(fId, null)}
            onAutoConnectFramesFlow={handleAutoConnectFramesFlow}
            onClearAllFrameFlows={handleClearAllFrameFlows}
            onToggleShowFlowArrows={() => setShowFlowArrows((v) => !v)}
            onCopyPresentationLink={(fId) =>
              void handleCopyPresentationLink(fId)
            }
            onDisconnectWidgetHotspot={(wId) =>
              handleSetWidgetHotspotTarget(wId, null)
            }
            onOpenCommandPalette={() => setShowCommandPalette(true)}
            onOpenFindReplace={() => setShowFindReplace(true)}
            onClusterStickies={() => void handleClusterStickies()}
            stickiesCount={
              widgets.filter((w) => w.type === "sticky" && !w.style.hidden)
                .length
            }
            onOpenCursorChat={() => setCursorChatOpen(true)}
            onImportCsvAt={(wx, wy) => {
              pendingCsvWorldRef.current = { x: wx, y: wy };
              csvInputRef.current?.click();
            }}
            onExportWidgetCsv={handleExportWidgetCsv}
            onConvertTableKanban={handleConvertTableKanban}
          />
        )}
      </AnimatePresence>

      {/* Hidden CSV File Picker */}
      <input
        ref={csvInputRef}
        type="file"
        accept=".csv,.tsv,text/csv,text/tab-separated-values"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          const pt = pendingCsvWorldRef.current ?? undefined;
          pendingCsvWorldRef.current = null;
          e.target.value = "";
          if (file) {
            void handleImportCsvFileAt(file, pt);
          }
        }}
      />

      {/* Ctrl+K Command Palette & Board Search */}
      <AnimatePresence>
        {showCommandPalette && presentingIndex === null && (
          <BoardCommandPalette
            boardTitle={board.title}
            widgets={widgets}
            comments={comments}
            actions={
              [
                ...(frames.length > 0
                  ? [
                      {
                        id: "present",
                        label: "Start presentation",
                        subtitle: `${frames.length} slides on this board`,
                        icon: "present" as const,
                        onRun: () => handleStartPresentation(),
                      },
                      {
                        id: "copy-present-link",
                        label: "Copy presentation player link",
                        subtitle: `/present/${board.id}`,
                        icon: "link" as const,
                        onRun: () => void handleCopyPresentationLink(),
                      },
                    ]
                  : []),
                ...(canEdit && frames.length >= 2
                  ? [
                      {
                        id: "auto-flow",
                        label: "Auto-connect presentation flow",
                        subtitle: "Link slides sequentially by canvas position",
                        icon: "flow" as const,
                        onRun: handleAutoConnectFramesFlow,
                      },
                    ]
                  : []),
                ...(canEdit
                  ? [
                      {
                        id: "import-csv",
                        label: "Import CSV as table",
                        subtitle: "Convert a spreadsheet file into an editable table",
                        icon: "csv" as const,
                        onRun: () => {
                          pendingCsvWorldRef.current = null;
                          csvInputRef.current?.click();
                        },
                      },
                      {
                        id: "new-frame",
                        label: "New frame",
                        shortcut: "F",
                        icon: "frame" as const,
                        onRun: () => {
                          const el = viewportRef.current;
                          const c = el
                            ? screenToWorld(
                                el.clientWidth / 2,
                                el.clientHeight / 2,
                                0,
                                0,
                                cameraRef.current
                              )
                            : { x: 240, y: 180 };
                          handleQuickCreateSlideFrameAt(c.x, c.y);
                        },
                      },
                      {
                        id: "new-sticky",
                        label: "New sticky note",
                        shortcut: "N",
                        icon: "sticky" as const,
                        onRun: () => {
                          const el = viewportRef.current;
                          const c = el
                            ? screenToWorld(
                                el.clientWidth / 2,
                                el.clientHeight / 2,
                                0,
                                0,
                                cameraRef.current
                              )
                            : { x: 240, y: 180 };
                          handleQuickCreateStickyAt(c.x, c.y);
                        },
                      },
                    ]
                  : []),
                {
                  id: "find-replace",
                  label: "Find & replace",
                  subtitle: "Search and replace text across all board objects",
                  shortcut: "Ctrl+H",
                  icon: "table" as const,
                  onRun: () => setShowFindReplace(true),
                },
                ...(canEdit &&
                widgets.filter((w) => w.type === "sticky" && !w.style.hidden)
                  .length >= 2
                  ? [
                      {
                        id: "cluster-stickies",
                        label: "Cluster stickies by topic",
                        subtitle: "Group sticky notes into auto-sized topic frames",
                        icon: "ai" as const,
                        onRun: handleClusterStickies,
                      },
                    ]
                  : []),
                ...(canEdit
                  ? [
                      {
                        id: "insert-code-erd",
                        label: "Insert code block & SQL → ERD",
                        subtitle: "Syntax-highlighted code or visual ERD from SQL/Prisma",
                        icon: "flow" as const,
                        onRun: () =>
                          void handleInsertFormatPreset("code", "sql"),
                      },
                    ]
                  : []),
                {
                  id: "open-sidekick",
                  label: "Open AI Sidekick",
                  shortcut: "Ctrl+J",
                  icon: "ai" as const,
                  onRun: () => {
                    openAiSidekickExpanded();
                  },
                },
                {
                  id: "open-layers",
                  label: "Toggle Layers panel",
                  shortcut: "Alt+1",
                  icon: "layers" as const,
                  onRun: () => {
                    setShowSpaceSidebar(false);
                    setShowLayersPanel((v) => !v);
                  },
                },
                {
                  id: "fit-screen",
                  label: "Fit board to screen",
                  icon: "fit" as const,
                  onRun: handleFitToScreen,
                },
                {
                  id: "export-png",
                  label: "Export board as PNG",
                  icon: "export" as const,
                  onRun: handleExportPng,
                },
              ] satisfies CommandPaletteAction[]
            }
            onFocusWidget={(wId) => {
              focusWidgetOnMount(wId);
              setSelectedIds([wId]);
            }}
            onFocusComment={(c) => {
              const el = viewportRef.current;
              if (el) {
                setCamera((prev) => ({
                  ...prev,
                  x: el.clientWidth / 2 - c.x * prev.zoom,
                  y: el.clientHeight / 2 - c.y * prev.zoom,
                }));
              }
              setActiveCommentId(c.id);
            }}
            onClose={() => setShowCommandPalette(false)}
          />
        )}
      </AnimatePresence>

      {/* Dedicated Full-Screen Miro Slide Presentation Page Overlay */}
      <AnimatePresence>
        {presentingIndex !== null && (
          <SlidePresentationOverlay
            boardId={board.id}
            boardTitle={board.title}
            frames={activePresentationFrames}
            allWidgets={widgets}
            initialIndex={presentingIndex}
            flowIndex={
              activePresentationFrames[0]
                ? (frameFlowGraph.flowChainByFrameId.get(
                    activePresentationFrames[0].id
                  )?.flowIndex ?? null)
                : null
            }
            liveReactions={liveSlideReactions}
            onSendReaction={handleSendSlideReaction}
            privateModeActive={board.private_mode_active}
            currentPersonaName={persona.name}
            currentUserId={persona.userId}
            canInteract={canEdit}
            isLiveBroadcastingToTeam={isLiveSlideBroadcasting}
            onToggleLiveBroadcast={() => {
              if (!isLiveSlideBroadcasting) {
                const sid = `${persona.clientId}-${Date.now()}`;
                liveSlideSessionIdRef.current = sid;
                setFollowingSlidePresenterId(null);
                setIsLiveSlideBroadcasting(true);
                sendRealtimeBroadcast("team_slide_present", {
                  active: true,
                  clientId: persona.clientId,
                  presenterName: persona.name,
                  slideIndex: presentingIndex,
                  frameIds: activePresentationFrames.map((f) => f.id),
                  sessionId: sid,
                });
                showClipboardFeedback(
                  "Presentasi Live ke Tim dimulai! Rekan di board dapat langsung bergabung."
                );
              } else {
                setIsLiveSlideBroadcasting(false);
                sendRealtimeBroadcast("team_slide_present", {
                  active: false,
                  clientId: persona.clientId,
                  sessionId: liveSlideSessionIdRef.current,
                });
                liveSlideSessionIdRef.current = null;
                showClipboardFeedback("Presentasi Live ke Tim dihentikan.");
              }
            }}
            onSlideIndexChanged={(nextIdx) => {
              setPresentingIndex(nextIdx);
              if (isLiveSlideBroadcasting) {
                sendRealtimeBroadcast("team_slide_present", {
                  active: true,
                  clientId: persona.clientId,
                  presenterName: persona.name,
                  slideIndex: nextIdx,
                  frameIds: activePresentationFrames.map((f) => f.id),
                  sessionId:
                    liveSlideSessionIdRef.current || `${persona.clientId}-live`,
                });
              }
            }}
            onBroadcastLaserPoint={(lx, ly) => {
              if (!isLiveSlideBroadcasting) return;
              sendRealtimeBroadcast("team_slide_laser", {
                clientId: persona.clientId,
                x: lx,
                y: ly,
              });
            }}
            followingPresenterName={
              followingSlidePresenterId &&
              remoteLiveSlide?.presenterClientId === followingSlidePresenterId
                ? remoteLiveSlide.presenterName
                : null
            }
            syncedSlideIndex={
              followingSlidePresenterId &&
              remoteLiveSlide?.presenterClientId === followingSlidePresenterId
                ? remoteLiveSlide.slideIndex
                : null
            }
            remoteLaserPoint={
              followingSlidePresenterId &&
              remoteLiveSlide?.presenterClientId === followingSlidePresenterId
                ? remoteLaserPoint
                : null
            }
            onStopFollowingPresenter={() => {
              setFollowingSlidePresenterId(null);
              setRemoteLaserPoint(null);
            }}
            onRequestStartScreenShare={() => {
              setScreenShareStartTick((t) => t + 1);
            }}
            onUpdateWidget={handleInlineFormatPatch}
            onVoteSticky={handleVoteSticky}
            onClose={() => {
              if (isLiveSlideBroadcasting) {
                setIsLiveSlideBroadcasting(false);
                sendRealtimeBroadcast("team_slide_present", {
                  active: false,
                  clientId: persona.clientId,
                  sessionId: liveSlideSessionIdRef.current,
                });
                liveSlideSessionIdRef.current = null;
              }
              setFollowingSlidePresenterId(null);
              setRemoteLaserPoint(null);
              setPresentingFrameIds(null);
              setPresentingIndex(null);
            }}
          />
        )}
      </AnimatePresence>

      {/* Share & Permissions Modal */}
      <AnimatePresence>
        {showShareModal && (
          <ShareModal
            board={board}
            isOwnerOrAdmin={isOwnerOrAdmin}
            actorId={persona.userId}
            actorName={persona.name}
            members={members}
            accessRequests={accessRequests}
            onClose={() => setShowShareModal(false)}
            onBoardAccessChanged={(patch) => void handlePatchBoard(patch)}
            onMembersChanged={setMembers}
            onRequestsChanged={setAccessRequests}
          />
        )}
      </AnimatePresence>

      {/* Rich Media & PDF Embed Modal (YouTube, Figma, Loom, Google Maps, PDF) */}
      <AnimatePresence>
        {showEmbedModal && canEdit && (
          <EmbedInsertModal
            boardId={board.id}
            onInsertEmbed={(parsed) => void handleInsertEmbed(parsed)}
            onClose={() => setShowEmbedModal(false)}
          />
        )}
      </AnimatePresence>

      {/* Board Version History, Visual Diff & Cherry-Pick Modal */}
      <AnimatePresence>
        {showVersionHistoryModal && (
          <VersionHistoryModal
            boardId={board.id}
            liveWidgets={widgets}
            userId={persona.userId}
            authorName={persona.name}
            canEdit={canEdit}
            isOwnerOrAdmin={isOwnerOrAdmin}
            onRestoreSnapshot={handleRestoreVersionSnapshot}
            onCherryPickWidget={handleCherryPickVersionWidget}
            onHighlightDiffOnCanvas={(map, label) =>
              setDiffHighlights({ label, map })
            }
            onClose={() => setShowVersionHistoryModal(false)}
          />
        )}
      </AnimatePresence>

      {/* Public Form-to-Board Collector Builder Modal */}
      <AnimatePresence>
        {showFormBuilderModal && (
          <FormBuilderModal
            boardId={board.id}
            boardTitle={board.title}
            userId={persona.userId}
            canEdit={canEdit}
            widgets={widgets}
            onClose={() => setShowFormBuilderModal(false)}
          />
        )}
      </AnimatePresence>

      {/* Visual Diff Active Canvas Banner */}
      <AnimatePresence>
        {diffHighlights && (
          <motion.div
            initial={{ opacity: 0, y: -12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="fixed top-16 left-1/2 -translate-x-1/2 z-40 px-3.5 py-2 rounded-full bg-[#1c1c1e] text-white text-xs font-medium shadow-lg flex items-center gap-2.5 max-w-[92vw]"
          >
            <span className="w-2 h-2 rounded-full bg-amber-400 shrink-0" />
            <span className="truncate">
              Visual Diff vs &ldquo;{diffHighlights.label}&rdquo;
            </span>
            <button
              type="button"
              onClick={() => setDiffHighlights(null)}
              className="px-2 py-0.5 rounded-full bg-white/15 hover:bg-white/25 text-[11px] font-semibold cursor-pointer shrink-0"
            >
              Clear
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Mobile & Desktop Offline Queue / Sync Status Floating Pill */}
      <AnimatePresence>
        {canEdit && (syncStatus === "offline" || pendingOutboxCount > 0) && (
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 10 }}
            className="fixed bottom-16 sm:bottom-5 left-1/2 -translate-x-1/2 z-40 px-3.5 py-2 rounded-full bg-[#1c1c1e] text-white text-xs font-medium shadow-xl border border-white/10 flex items-center gap-2.5 max-w-[92vw]"
          >
            <WifiOff className="w-3.5 h-3.5 text-amber-400 shrink-0" />
            <span className="truncate">
              {syncStatus === "offline"
                ? pendingOutboxCount > 0
                  ? `Offline · ${pendingOutboxCount} changes saved locally`
                  : "Offline mode · Edits saved locally"
                : `${pendingOutboxCount} queued changes pending sync`}
            </span>
            <button
              type="button"
              disabled={manualSyncingOutbox}
              onClick={() => void handleManualFlushOutbox()}
              className="px-2.5 py-0.5 rounded-full bg-[#4262ff] hover:bg-[#3353ef] disabled:opacity-60 text-white text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer shrink-0"
            >
              {manualSyncingOutbox && (
                <Loader2 className="w-3 h-3 animate-spin" />
              )}
              <span>Sync Now</span>
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Publish & Export Board as Community Template Modal */}
      <AnimatePresence>
        {showPublishTemplateModal && currentProfile && (
          <PublishTemplateModal
            board={board}
            liveWidgets={widgets}
            userId={currentProfile.id}
            creatorName={
              currentProfile.full_name || currentProfile.email || persona.name
            }
            onPublished={(saved) => {
              setCommunityTemplates((prev) => {
                const exists = prev.some((t) => t.id === saved.id);
                return exists
                  ? prev.map((t) => (t.id === saved.id ? saved : t))
                  : [saved, ...prev];
              });
              showClipboardFeedback(
                `Template "${saved.title}" berhasil dipublikasikan ✓`
              );
            }}
            onClose={() => setShowPublishTemplateModal(false)}
          />
        )}
      </AnimatePresence>

      {/* MCP Server & External AI Coding Agents (Antigravity, Cursor, Claude Code, Codex) */}
      <McpAgentsModal
        open={showMcpModal}
        onClose={() => setShowMcpModal(false)}
        boardId={board.id}
        boardTitle={board.title}
      />

      {/* GitHub Issues & PRs Live Kanban / Table Sync Modal */}
      <GitHubSyncModal
        open={showGitHubSyncModal}
        initialRepo={githubSyncTargetWidget?.style.githubRepo || "Virgarakha/memo"}
        lockedFormat={
          githubSyncTargetWidget?.type === "kanban"
            ? "kanban"
            : githubSyncTargetWidget?.type === "table"
              ? "table"
              : null
        }
        onSynced={({ repo, format, items }) => {
          const before = widgetsRef.current;
          if (
            githubSyncTargetWidget &&
            (githubSyncTargetWidget.type === "kanban" ||
              githubSyncTargetWidget.type === "table")
          ) {
            const updated: CanvasWidget = {
              ...githubSyncTargetWidget,
              content: `GitHub · ${repo}`,
              style: {
                ...githubSyncTargetWidget.style,
                githubRepo: repo,
                ...(githubSyncTargetWidget.type === "kanban"
                  ? { kanbanData: buildKanbanFromGitHubItems(items) }
                  : { tableData: buildTableFromGitHubItems(items) }),
              },
            };
            const after = before.map((w) =>
              w.id === updated.id ? updated : w
            );
            setWidgets(after);
            pushHistory(`Sync GitHub ${repo}`, before, after);
            broadcastWidgetsUpsert([updated], true);
            void persistWidgetsUpsert([updated]);
            showClipboardFeedback(
              `Synced ${items.length} GitHub issues & PRs from ${repo} ✓`
            );
            return;
          }

          const cam = cameraRef.current;
          const centerWorld = {
            x: (viewportSize.width / 2 - cam.x) / Math.max(0.15, cam.zoom),
            y: (viewportSize.height / 2 - cam.y) / Math.max(0.15, cam.zoom),
          };
          const baseZ = before.reduce((m, w) => Math.max(m, w.z_index), 0);
          const isKanban = format === "kanban";
          const wWidth = isKanban ? 820 : 760;
          const wHeight = isKanban ? 410 : 380;
          const created: CanvasWidget = {
            id: generateUuid(),
            board_id: board.id,
            parent_frame_id: null,
            type: format,
            x: Math.round(centerWorld.x - wWidth / 2),
            y: Math.round(centerWorld.y - wHeight / 2),
            width: wWidth,
            height: wHeight,
            rotation: 0,
            z_index: baseZ + 1,
            content: `GitHub · ${repo}`,
            style: {
              fill: "#ffffff",
              githubRepo: repo,
              ...(isKanban
                ? { kanbanData: buildKanbanFromGitHubItems(items) }
                : {
                    stroke: "#16a34a",
                    tableData: buildTableFromGitHubItems(items),
                  }),
            },
            is_locked: false,
            created_by: persona.userId,
            author_name: persona.name,
          };
          const after = [...before, created];
          setWidgets(after);
          setSelectedIds([created.id]);
          pushHistory(`Import GitHub ${repo}`, before, after);
          broadcastWidgetsUpsert([created], true);
          void persistWidgetsUpsert([created]);
          showClipboardFeedback(
            `Imported ${items.length} GitHub issues & PRs from ${repo} ✓`
          );
        }}
        onClose={() => {
          setShowGitHubSyncModal(false);
          setGithubSyncTargetWidget(null);
        }}
      />

      {/* Interactive Prototype Device Player (?mode=prototype) */}
      {showPrototypePlayer && (
        <PrototypePlayerOverlay
          key={prototypeTargetId ?? "board-proto"}
          open={showPrototypePlayer}
          boardId={board.id}
          boardTitle={board.title}
          widgets={widgets}
          initialTargetWidgetId={prototypeTargetId}
          onClose={() => setShowPrototypePlayer(false)}
        />
      )}

      {/* Miro Docs Focus Drawer (Slash `/` Commands & Markdown Export/Import) */}
      <AnimatePresence>
        {focusedDocId &&
          (() => {
            const docW = widgetMap.get(focusedDocId);
            if (!docW || docW.type !== "doc") return null;
            return (
              <DocFocusDrawer
                key={docW.id}
                widget={docW}
                canEdit={canEdit}
                onUpdateWidget={handleInlineFormatPatch}
                onClose={() => setFocusedDocId(null)}
              />
            );
          })()}
      </AnimatePresence>

      {/* AI Illustration & Transparent Vector Sticker Generator */}
      <AiIllustrationModal
        open={showIllustrationModal}
        onInsertIllustration={({ dataUrl, title, width, height }) => {
          const before = widgetsRef.current;
          const cam = cameraRef.current;
          const cx =
            (viewportSize.width / 2 - cam.x) / Math.max(0.15, cam.zoom);
          const cy =
            (viewportSize.height / 2 - cam.y) / Math.max(0.15, cam.zoom);
          const baseZ = before.reduce((m, w) => Math.max(m, w.z_index), 0);
          const created: CanvasWidget = {
            id: generateUuid(),
            board_id: board.id,
            parent_frame_id: null,
            type: "image",
            x: Math.round(cx - width / 2),
            y: Math.round(cy - height / 2),
            width,
            height,
            rotation: 0,
            z_index: baseZ + 1,
            content: "",
            style: {
              imageUrl: dataUrl,
              naturalWidth: width,
              naturalHeight: height,
              imageBorderRadius: 0,
              imageShadow: false,
            },
            is_locked: false,
            created_by: persona.userId,
            author_name: persona.name,
          };
          const after = [...before, created];
          setWidgets(after);
          setSelectedIds([created.id]);
          pushHistory(`Insert AI Illustration: ${title}`, before, after);
          broadcastWidgetsUpsert([created], true);
          void persistWidgetsUpsert([created]);
          showClipboardFeedback(`Inserted "${title}" onto canvas ✓`);
        }}
        onClose={() => setShowIllustrationModal(false)}
      />

      {/* Built-in Image Crop, Corner Radius & White Background Eraser Modal */}
      <AnimatePresence>
        {editingImageWidgetId &&
          (() => {
            const imgW = widgetMap.get(editingImageWidgetId);
            if (!imgW || imgW.type !== "image") return null;
            return (
              <ImageEditorModal
                key={imgW.id}
                widget={imgW}
                onApply={(patch) => {
                  const before = widgetsRef.current;
                  let updated: CanvasWidget | null = null;
                  const after = before.map((w) => {
                    if (w.id !== imgW.id) return w;
                    updated = {
                      ...w,
                      ...(patch.width !== undefined
                        ? { width: patch.width }
                        : {}),
                      ...(patch.height !== undefined
                        ? { height: patch.height }
                        : {}),
                      style: {
                        ...w.style,
                        ...(patch.imageUrl !== undefined
                          ? { imageUrl: patch.imageUrl }
                          : {}),
                        ...(patch.naturalWidth !== undefined
                          ? { naturalWidth: patch.naturalWidth }
                          : {}),
                        ...(patch.naturalHeight !== undefined
                          ? { naturalHeight: patch.naturalHeight }
                          : {}),
                        imageBorderRadius: patch.imageBorderRadius,
                        imageShadow: patch.imageShadow,
                      },
                    };
                    return updated;
                  });
                  if (!updated) return;
                  setWidgets(after);
                  pushHistory("Edit Image", before, after);
                  broadcastWidgetsUpsert([updated], true);
                  void persistWidgetsUpsert([updated]);
                  showClipboardFeedback("Image updated ✓");
                }}
                onClose={() => setEditingImageWidgetId(null)}
              />
            );
          })()}
      </AnimatePresence>

      {/* Board Activity Feed, Heatmap Insights & Embed Showcase Drawer */}
      <AnimatePresence>
        {showInsightsDrawer && (
          <BoardInsightsDrawer
            boardId={board.id}
            boardTitle={board.title}
            widgets={widgets}
            comments={comments}
            recentHistory={undoStack}
            heatmapEnabled={showHeatmapOverlay}
            onToggleHeatmap={() => setShowHeatmapOverlay((v) => !v)}
            onFocusWidget={(wId) => {
              focusWidgetOnMount(wId);
              setSelectedIds([wId]);
            }}
            onFocusComment={(c) => {
              const el = viewportRef.current;
              if (el) {
                setCamera((prev) => ({
                  ...prev,
                  x: el.clientWidth / 2 - c.x * prev.zoom,
                  y: el.clientHeight / 2 - c.y * prev.zoom,
                }));
              }
              setActiveCommentId(c.parent_id || c.id);
            }}
            onClose={() => setShowInsightsDrawer(false)}
          />
        )}
      </AnimatePresence>

      {/* Feature 3: Realtime Blind Dot-Voting & Agile Planning Poker Workshop Suite */}
      {!embedViewOnly && (
        <WorkshopSuiteModal
          open={showWorkshopModal}
          boardId={board.id}
          persona={{
            clientId: persona.clientId,
            name: persona.name,
            color: persona.color,
          }}
          widgets={pageWidgets}
          canEdit={canEdit}
          onFocusWidget={(wId) => {
            focusWidgetOnMount(wId);
            setSelectedIds([wId]);
          }}
          onApplyVotesToCanvas={(map) => void handleApplyWorkshopVotes(map)}
          onSaveStoryPointsToWidget={(wId, pts) =>
            void handleSaveStoryPointsToWidget(wId, pts)
          }
          onActiveBadgeChange={setWorkshopLiveBadge}
          onClose={() => setShowWorkshopModal(false)}
        />
      )}

      {/* Feature 4: Reusable Component Library & Cloud/UI Icon Kits Drawer */}
      <AnimatePresence>
        {showComponentLibrary && canEdit && (
          <ComponentLibraryDrawer
            open={showComponentLibrary}
            teamId={board.team_id}
            boardId={board.id}
            activePageId={resolvedActivePageId}
            userId={persona.userId}
            authorName={persona.name}
            selectedWidgets={selectedWidgetsList}
            canEdit={canEdit}
            onInsertWidgets={(items, label) =>
              void insertWidgetsAtViewportCenter(items, label)
            }
            onClose={() => setShowComponentLibrary(false)}
          />
        )}
      </AnimatePresence>

      {/* Feature 5: AI Meeting-to-Board Live Recorder & Transcript Synthesizer */}
      {!embedViewOnly && canEdit && (
        <MeetingToBoardModal
          open={showMeetingModal}
          boardId={board.id}
          activePageId={resolvedActivePageId}
          userId={persona.userId}
          authorName={persona.name}
          onDropWidgets={(items, label) =>
            void insertWidgetsAtViewportCenter(items, label)
          }
          onClose={() => setShowMeetingModal(false)}
        />
      )}

      {/* Feature 6: Two-Way GitHub Issue Creation & Outgoing Board Webhooks */}
      {!embedViewOnly && !persona.isVisitor && showWebhooksModal && (
        <BoardWebhooksModal
          key={webhooksInitialTab}
          open={showWebhooksModal}
          initialTab={webhooksInitialTab}
          boardId={board.id}
          boardTitle={board.title}
          userId={persona.userId}
          actorName={persona.name}
          selectedWidgets={selectedWidgetsList}
          onStampGitHubIssues={(created, repo) =>
            void handleStampGitHubIssues(created, repo)
          }
          onNotify={(msg) => showClipboardFeedback(msg)}
          onClose={() => setShowWebhooksModal(false)}
        />
      )}

      {/* Feature 2: Global Workspace Search, [[Backlinks]] & Synced Blocks */}
      {!embedViewOnly && !persona.isVisitor && showGlobalSearchModal && (
        <GlobalSearchAndBacklinksModal
          key={globalSearchTab}
          open={showGlobalSearchModal}
          initialTab={globalSearchTab}
          teamId={board.team_id}
          currentBoardId={board.id}
          activePageId={resolvedActivePageId}
          userId={persona.userId}
          authorName={persona.name}
          widgets={widgets}
          selectedWidget={primarySelected}
          canEdit={canEdit}
          onFocusLocalWidget={(wId, pageId) => {
            if (pageId && pageId !== resolvedActivePageId) {
              setActivePageId(pageId);
            }
            focusWidgetOnMount(wId);
            setSelectedIds([wId]);
          }}
          onAttachBacklink={(wId, bl) => void handleAttachBacklink(wId, bl)}
          onRemoveBacklink={(wId, bId) => void handleRemoveBacklink(wId, bId)}
          onLinkWidgetToSyncedBlock={(wId, blk) =>
            void handleLinkWidgetToSyncedBlock(wId, blk)
          }
          onDropSyncedBlockWidget={(w, lbl) =>
            void insertWidgetsAtViewportCenter([w], lbl)
          }
          onNotify={(msg) => showClipboardFeedback(msg)}
          onClose={() => setShowGlobalSearchModal(false)}
        />
      )}

      {/* Feature 6A: Loom-Style Talktrack Picture-in-Picture Camera Bubble */}
      <AnimatePresence>
        {isRecordingTalktrack && talktrackCameraStream && (
          <TalktrackCameraOverlay
            mode="recording"
            liveStream={talktrackCameraStream}
            elapsedSec={talktrackElapsedSec}
            speakerName={persona.name}
            onStop={() => void handleFinishTalktrackRecording(true)}
          />
        )}
        {!isRecordingTalktrack &&
          playingTalktrackId &&
          (() => {
            const activeTt = widgets.find((w) => w.id === playingTalktrackId);
            const vUrl = activeTt?.style.talktrackData?.videoDataUrl;
            if (!activeTt || !vUrl) return null;
            return (
              <TalktrackCameraOverlay
                mode="playing"
                videoUrl={vUrl}
                speakerName={
                  activeTt.style.talktrackData?.recordedBy || persona.name
                }
                onStop={() => handleTogglePlayTalktrack(activeTt)}
              />
            );
          })()}
      </AnimatePresence>

      {/* Feature 6B: Time-Travel Board Timelapse Replay & .WebM Video Export */}
      <AnimatePresence>
        {showTimelapseModal && (
          <BoardTimelapseModal
            open={showTimelapseModal}
            boardId={board.id}
            boardTitle={board.title}
            widgets={pageWidgets}
            onClose={() => setShowTimelapseModal(false)}
          />
        )}
      </AnimatePresence>

      {/* Feature 7: Open Canvas Plugin SDK Drawer (postMessage Bridge) */}
      <AnimatePresence>
        {showPluginSdkDrawer && !persona.isVisitor && (
          <PluginSdkDrawer
            open={showPluginSdkDrawer}
            teamId={board.team_id}
            boardId={board.id}
            boardTitle={board.title}
            activePageId={resolvedActivePageId}
            userId={persona.userId}
            authorName={persona.name}
            widgets={pageWidgets}
            selectedWidgets={selectedWidgetsList}
            canEdit={canEdit}
            onInsertWidgets={(items, label) =>
              void insertWidgetsAtViewportCenter(items, label)
            }
            onUpdateSelectionStyle={handleUpdateSelectionStyleFromPlugin}
            onNotify={(msg) => showClipboardFeedback(msg)}
            onClose={() => setShowPluginSdkDrawer(false)}
          />
        )}
      </AnimatePresence>

      {/* Feature 2: Multi-Target Export Studio (.PPTX, React/TSX, PRD .md) */}
      <AnimatePresence>
        {showExportStudio && (
          <ExportStudioModal
            open={showExportStudio}
            boardTitle={board.title}
            pages={boardPages}
            allWidgets={widgets}
            pageWidgets={pageWidgets}
            selectedWidgets={selectedWidgetsList}
            onExported={(fmt) => {
              showClipboardFeedback(`Exported ${fmt.toUpperCase()} ✓`);
              recordBoardAudit(
                `export.${fmt}`,
                "board",
                `Exported board "${board.title}" as .${fmt}`
              );
            }}
            onClose={() => setShowExportStudio(false)}
          />
        )}
      </AnimatePresence>

      {/* Feature 4: 2-Way Visual Database Designer (SQL / Prisma / Drizzle) */}
      <AnimatePresence>
        {showSchemaExport && (
          <SchemaExportModal
            open={showSchemaExport}
            boardId={board.id}
            activePageId={resolvedActivePageId}
            userId={persona.userId}
            authorName={persona.name}
            widgets={pageWidgets}
            canEdit={canEdit}
            onImportDbWidgets={(items, label) => {
              void insertWidgetsAtViewportCenter(items, label);
              recordBoardAudit("schema.imported", "db_table", label);
            }}
            onClose={() => setShowSchemaExport(false)}
          />
        )}
      </AnimatePresence>

      {/* Feature 6: Facilitator Icebreaker Kit (Spin-the-Wheel, Team Split & Focus Audio) */}
      <AnimatePresence>
        {showFacilitatorKit && (
          <FacilitatorKitModal
            open={showFacilitatorKit}
            boardId={board.id}
            activePageId={resolvedActivePageId}
            userId={persona.userId}
            authorName={persona.name}
            peerNames={peerList.map((p) => p.name)}
            selectedStickies={selectedWidgetsList.filter(
              (w) => w.type === "sticky" || w.type === "shape"
            )}
            canEdit={canEdit}
            onStartBoardTimer={handleStartTimer}
            onHighlightWidget={(wId) => {
              focusWidgetOnMount(wId);
              setSelectedIds([wId]);
            }}
            onDropTeamGroups={(items, label) => {
              void insertWidgetsAtViewportCenter(items, label);
              recordBoardAudit("facilitator.split", "frame", label);
            }}
            onClose={() => setShowFacilitatorKit(false)}
          />
        )}
      </AnimatePresence>

      {/* Feature 7: Board Audit Log Trail Drawer */}
      <AnimatePresence>
        {showAuditLogDrawer && (
          <BoardAuditLogDrawer
            open={showAuditLogDrawer}
            boardId={board.id}
            boardTitle={board.title}
            onClose={() => setShowAuditLogDrawer(false)}
          />
        )}
      </AnimatePresence>

      {/* Keyboard Shortcuts Cheatsheet (?) */}
      <AnimatePresence>
        {showShortcutsModal && (
          <KeyboardShortcutsModal
            onClose={() => setShowShortcutsModal(false)}
          />
        )}
      </AnimatePresence>

      {/* Account, Profile & Canvas Preferences Modal */}
      <AnimatePresence>
        {showProfileSettings && liveProfile && (
          <ProfileSettingsModal
            profile={liveProfile}
            onClose={() => setShowProfileSettings(false)}
            onProfileUpdated={(updated) => {
              setLiveProfile(updated);
              showClipboardFeedback("Profile updated");
            }}
            onPreferencesUpdated={(nextPrefs) => {
              setUserPrefs(nextPrefs);
            }}
          />
        )}
      </AnimatePresence>
    </div>
  );
}

// ============================================================================
// Sub-Components: ToolButton, ResizeHandle, AnchorDots, Minimap
// ============================================================================

function ToolButton({
  active,
  onClick,
  label,
  children,
}: {
  active: boolean;
  onClick: () => void;
  label: string;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      title={label}
      className={`relative w-8 h-8 sm:w-9 sm:h-9 rounded-[7px] sm:rounded-[8px] flex items-center justify-center transition cursor-pointer ${
        active
          ? "bg-[#e8ecff] text-[#4262ff]"
          : "text-[#1c1c1e] hover:bg-[#f2f2f3]"
      }`}
    >
      {children}
    </button>
  );
}

function ResizeHandle({
  onPointerDown,
}: {
  onPointerDown: (e: React.PointerEvent) => void;
}) {
  return (
    <div
      onPointerDown={onPointerDown}
      className="absolute -right-1.5 -bottom-1.5 w-3.5 h-3.5 rounded-[3px] bg-white border-2 border-[#4262ff] shadow-xs cursor-nwse-resize z-20"
    />
  );
}

function AnchorDots({ widget }: { widget: CanvasWidget }) {
  const anchors = getWidgetAnchors({ ...widget, x: 0, y: 0 });
  return (
    <>
      {anchors.map((a) => (
        <span
          key={a.side}
          style={{ left: a.x, top: a.y }}
          className="absolute -translate-x-1/2 -translate-y-1/2 w-2.5 h-2.5 rounded-full bg-[#4262ff] ring-2 ring-white pointer-events-none"
        />
      ))}
    </>
  );
}

function Minimap({
  widgets,
  peers,
  camera,
  viewportSize,
  onJump,
}: {
  widgets: CanvasWidget[];
  peers: LivePresenceUser[];
  camera: Camera;
  viewportSize: { width: number; height: number };
  onJump: (worldX: number, worldY: number) => void;
}) {
  const mapW = 192;
  const mapH = 114;

  const bounds = useMemo(() => {
    let minX = -200;
    let minY = -200;
    let maxX = 1400;
    let maxY = 900;
    for (const w of widgets) {
      if (w.type === "connector") continue;
      minX = Math.min(minX, w.x - 120);
      minY = Math.min(minY, w.y - 120);
      maxX = Math.max(maxX, w.x + w.width + 120);
      maxY = Math.max(maxY, w.y + w.height + 120);
    }
    for (const p of peers) {
      if (p.cursorX !== null && p.cursorY !== null) {
        minX = Math.min(minX, p.cursorX - 180);
        minY = Math.min(minY, p.cursorY - 180);
        maxX = Math.max(maxX, p.cursorX + 180);
        maxY = Math.max(maxY, p.cursorY + 180);
      } else if (p.camera) {
        const cx = (-p.camera.x + viewportSize.width / 2) / Math.max(0.15, p.camera.zoom);
        const cy = (-p.camera.y + viewportSize.height / 2) / Math.max(0.15, p.camera.zoom);
        minX = Math.min(minX, cx - 220);
        minY = Math.min(minY, cy - 220);
        maxX = Math.max(maxX, cx + 220);
        maxY = Math.max(maxY, cy + 220);
      }
    }
    return {
      minX,
      minY,
      width: Math.max(800, maxX - minX),
      height: Math.max(500, maxY - minY),
    };
  }, [peers, viewportSize.height, viewportSize.width, widgets]);

  const scale = Math.min(mapW / bounds.width, mapH / bounds.height);
  const viewX = (-camera.x / camera.zoom - bounds.minX) * scale;
  const viewY = (-camera.y / camera.zoom - bounds.minY) * scale;
  const viewW = (viewportSize.width / camera.zoom) * scale;
  const viewH = (viewportSize.height / camera.zoom) * scale;

  return (
    <div className="hidden sm:flex flex-col rounded-xl bg-white/95 backdrop-blur-md border border-[#e4e4e0] shadow-md overflow-hidden">
      {/* Collaborator Radar Header */}
      <div className="px-2.5 py-1 border-b border-[#ecece9] flex items-center justify-between gap-2 bg-[#fafaf9]">
        <span className="text-[10.5px] font-semibold text-[#555861] flex items-center gap-1.5">
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
          <span>Radar</span>
        </span>
        <div className="flex items-center gap-1">
          {peers.slice(0, 4).map((p) => {
            const targetX =
              p.cursorX ??
              (p.camera
                ? (-p.camera.x + viewportSize.width / 2) /
                  Math.max(0.15, p.camera.zoom)
                : 0);
            const targetY =
              p.cursorY ??
              (p.camera
                ? (-p.camera.y + viewportSize.height / 2) /
                  Math.max(0.15, p.camera.zoom)
                : 0);
            return (
              <button
                key={p.clientId}
                type="button"
                onClick={() => onJump(targetX, targetY)}
                title={`Jump to ${p.name}`}
                style={{ backgroundColor: p.color }}
                className="w-4 h-4 rounded-full text-[9px] font-bold text-white flex items-center justify-center ring-1 ring-white hover:scale-110 transition cursor-pointer"
              >
                {p.name[0]?.toUpperCase()}
              </button>
            );
          })}
          {peers.length === 0 && (
            <span className="text-[10px] text-[#8e8e93]">Solo</span>
          )}
        </div>
      </div>

      {/* Minimap World Surface */}
      <div
        onClick={(e) => {
          const r = e.currentTarget.getBoundingClientRect();
          const wx = bounds.minX + (e.clientX - r.left) / scale;
          const wy = bounds.minY + (e.clientY - r.top) / scale;
          onJump(wx, wy);
        }}
        style={{ width: mapW, height: mapH }}
        className="relative overflow-hidden cursor-pointer"
      >
        {widgets
          .filter((w) => w.type !== "connector" && w.type !== "pen")
          .slice(0, 140)
          .map((w) => (
            <div
              key={w.id}
              style={{
                left: (w.x - bounds.minX) * scale,
                top: (w.y - bounds.minY) * scale,
                width: Math.max(3, w.width * scale),
                height: Math.max(3, w.height * scale),
                backgroundColor:
                  w.type === "frame"
                    ? "rgba(148,163,184,0.22)"
                    : w.type === "image"
                      ? "#38bdf8"
                      : w.style.fill || "#6366f1",
              }}
              className="absolute rounded-[2px] border border-black/10"
            />
          ))}

        {/* Remote Collaborators' Viewports & Live Radar Cursor Beacons */}
        {peers.map((p) => {
          const hasCam = Boolean(p.camera);
          const pZoom = Math.max(0.15, p.camera?.zoom ?? 1);
          const pViewX = hasCam
            ? (-(p.camera!.x) / pZoom - bounds.minX) * scale
            : null;
          const pViewY = hasCam
            ? (-(p.camera!.y) / pZoom - bounds.minY) * scale
            : null;
          const pViewW = hasCam ? (viewportSize.width / pZoom) * scale : 0;
          const pViewH = hasCam ? (viewportSize.height / pZoom) * scale : 0;

          const beaconWorldX =
            p.cursorX ??
            (hasCam
              ? (-(p.camera!.x) + viewportSize.width / 2) / pZoom
              : null);
          const beaconWorldY =
            p.cursorY ??
            (hasCam
              ? (-(p.camera!.y) + viewportSize.height / 2) / pZoom
              : null);

          return (
            <div key={p.clientId}>
              {pViewX !== null && pViewY !== null && (
                <div
                  style={{
                    left: pViewX,
                    top: pViewY,
                    width: Math.max(10, pViewW),
                    height: Math.max(8, pViewH),
                    borderColor: p.color,
                  }}
                  className="absolute border border-dashed rounded-[2px] opacity-65 pointer-events-none"
                />
              )}
              {beaconWorldX !== null && beaconWorldY !== null && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onJump(beaconWorldX, beaconWorldY);
                  }}
                  title={`Jump to ${p.name}`}
                  style={{
                    left: (beaconWorldX - bounds.minX) * scale,
                    top: (beaconWorldY - bounds.minY) * scale,
                    backgroundColor: p.color,
                  }}
                  className="absolute -translate-x-1/2 -translate-y-1/2 w-2.5 h-2.5 rounded-full ring-2 ring-white shadow-xs cursor-pointer z-10"
                />
              )}
            </div>
          );
        })}

        {/* Local User Active Viewport */}
        <div
          style={{
            left: viewX,
            top: viewY,
            width: Math.max(10, viewW),
            height: Math.max(8, viewH),
          }}
          className="absolute border-2 border-[#3859ff] bg-[#3859ff]/10 rounded-[3px] pointer-events-none"
        />
      </div>
    </div>
  );
}

function slugify(input: string): string {
  return (
    input
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "") || "memo-board"
  );
}

function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 500);
}
