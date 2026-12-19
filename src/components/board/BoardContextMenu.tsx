"use client";

import { useLayoutEffect, useRef, useState } from "react";
import { motion } from "motion/react";
import type { FormatCategoryKey } from "@/lib/miro-formats";
import type { CanvasWidget } from "@/types/memo";
import {
  ArrowDownToLine,
  ArrowUpToLine,
  CheckSquare,
  ChevronRight,
  ClipboardPaste,
  Code2,
  Columns3,
  Copy,
  Download,
  ExternalLink,
  FileSpreadsheet,
  FileText,
  Frame as FrameIcon,
  GitCompareArrows,
  Grid2x2,
  Grid3x3,
  Group,
  ImagePlus,
  LayoutGrid,
  Link2,
  Lock,
  Map as MapIcon,
  Maximize2,
  MessageSquarePlus,
  MousePointerClick,
  Network,
  Pencil,
  Play,
  Presentation,
  Scissors,
  Search,
  Smartphone,
  Sparkles,
  Square,
  StickyNote,
  Table2,
  ThumbsUp,
  Trash2,
  Type as TypeIcon,
  Ungroup,
  Unlink,
  Unlock,
  Vote,
  Workflow,
  X,
  ZoomIn,
} from "lucide-react";

const QUICK_STICKY_COLORS = [
  "#fff9b1",
  "#f5d128",
  "#d5f692",
  "#a6ccf5",
  "#ffcee0",
  "#dfd8fd",
];

const QUICK_SHAPE_COLORS = [
  "#e8ecff",
  "#dcfce7",
  "#fff9b1",
  "#fae8ff",
  "#fee2e2",
  "#e0f2fe",
];

const QUICK_FORMATS: Array<{
  category: FormatCategoryKey;
  preset: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  colorClass: string;
}> = [
  {
    category: "artifact",
    preset: "dashboard",
    label: "Live UI Sandbox",
    icon: Play,
    colorClass: "text-[#3859ff]",
  },
  {
    category: "chart",
    preset: "linked_bundle",
    label: "Formula Table + Live Chart",
    icon: Grid2x2,
    colorClass: "text-emerald-600",
  },
  {
    category: "gantt",
    preset: "sprint",
    label: "Gantt Roadmap",
    icon: GitCompareArrows,
    colorClass: "text-[#3859ff]",
  },
  {
    category: "db_table",
    preset: "users_projects",
    label: "DB Schema Tables",
    icon: Code2,
    colorClass: "text-[#3859ff]",
  },
  {
    category: "table",
    preset: "simple",
    label: "Table",
    icon: Table2,
    colorClass: "text-[#555861]",
  },
  {
    category: "code",
    preset: "sql",
    label: "Code & SQL → ERD",
    icon: Code2,
    colorClass: "text-[#555861]",
  },
  {
    category: "kanban",
    preset: "kanban_default",
    label: "Kanban",
    icon: Columns3,
    colorClass: "text-[#555861]",
  },
  {
    category: "doc",
    preset: "default",
    label: "Document",
    icon: FileText,
    colorClass: "text-[#555861]",
  },
  {
    category: "prototype",
    preset: "mobile_app",
    label: "Prototype",
    icon: Smartphone,
    colorClass: "text-[#555861]",
  },
  {
    category: "timeline",
    preset: "roadmap_q",
    label: "Timeline",
    icon: GitCompareArrows,
    colorClass: "text-[#555861]",
  },
  {
    category: "matrix",
    preset: "impact_effort",
    label: "2x2 Matrix",
    icon: Grid2x2,
    colorClass: "text-[#555861]",
  },
  {
    category: "journey",
    preset: "default",
    label: "Journey map",
    icon: MapIcon,
    colorClass: "text-[#555861]",
  },
  {
    category: "engage",
    preset: "default",
    label: "Voting poll",
    icon: Vote,
    colorClass: "text-[#555861]",
  },
];

function formatWidgetTypeName(type: CanvasWidget["type"]): string {
  switch (type) {
    case "sticky":
      return "Sticky note";
    case "shape":
      return "Shape";
    case "text":
      return "Text";
    case "frame":
      return "Frame";
    case "image":
      return "Image";
    case "connector":
      return "Connector";
    case "pen":
      return "Stroke";
    case "table":
      return "Table";
    case "kanban":
      return "Kanban";
    case "doc":
      return "Document";
    case "prototype":
      return "Prototype";
    case "timeline":
      return "Timeline";
    case "matrix":
      return "Matrix";
    case "journey":
      return "Journey map";
    case "engage":
      return "Voting poll";
    case "talktrack":
      return "Talktrack";
    case "flow":
      return "AI flow";
    case "diagram":
      return "Diagram";
    case "code":
      return "Code block";
    case "artifact":
      return "Live UI Sandbox";
    case "chart":
      return "Live Chart";
    case "gantt":
      return "Gantt Roadmap";
    case "db_table":
      return "DB Table";
    case "sticker":
      return "Reaction";
    case "embed":
      return "Embed";
    default:
      return "Object";
  }
}

export interface BoardContextMenuProps {
  screenX: number;
  screenY: number;
  worldX: number;
  worldY: number;
  targetWidget: CanvasWidget | null;
  selectedCount: number;
  totalWidgetsCount: number;
  framesCount: number;
  canEdit: boolean;
  canComment: boolean;
  isVisitor: boolean;
  hasCopiedItems: boolean;
  backgroundStyle: string;
  onClose: () => void;
  // Clipboard & Quick Creation at (worldX, worldY)
  onPasteAt: (worldX: number, worldY: number) => void;
  onCreateStickyAt: (worldX: number, worldY: number) => void;
  onCreateTextAt: (worldX: number, worldY: number) => void;
  onCreateShapeAt: (worldX: number, worldY: number) => void;
  onCreateSlideFrameAt: (worldX: number, worldY: number) => void;
  onUploadImageAt: (worldX: number, worldY: number) => void;
  onCreateFormatAt: (
    category: FormatCategoryKey,
    preset: string,
    worldX: number,
    worldY: number
  ) => void;
  onCreateCommentAt: (worldX: number, worldY: number) => void;
  // Selection / Widget Actions
  onEditWidget: (widgetId: string) => void;
  onQuickColorChange: (fill: string) => void;
  onVoteSticky: (widget: CanvasWidget) => void;
  onFitImageRatio: () => void;
  onPresentFrame: (frameId?: string) => void;
  onTogglePlayTalktrack: (widget: CanvasWidget) => void;
  onRunFlowNode: (widget: CanvasWidget) => void;
  onCopy: () => void;
  onCut: () => void;
  onDuplicate: () => void;
  onCopyWidgetLink: (widgetId: string) => void;
  onCopyEmbedSnippet?: (widgetId: string, kind: "frame" | "widget") => void;
  onBringToFront: () => void;
  onSendToBack: () => void;
  onToggleLock: () => void;
  onDelete: () => void;
  // Board / Viewport Actions
  onOpenAiSidekick: () => void;
  onSelectAll: () => void;
  onFitToScreen: () => void;
  onResetZoom100: () => void;
  onCycleBackground: () => void;
  onExportPng: () => void;
  onExportPdf?: () => void;
  onExportSingleFrame?: (frame: CanvasWidget, format: "pdf" | "png") => void;
  onCreateMindMapAt?: (worldX: number, worldY: number) => void;
  onOpenEmbedModal?: () => void;
  onTidyUpSelected?: () => void;
  onGroupSelected?: () => void;
  onUngroupSelected?: () => void;
  hasGroupedInSelection?: boolean;
  onWrapInFrame?: (padding: number, borderRadius: number) => void;
  onCreateCustomFrameAt?: (
    worldX: number,
    worldY: number,
    padding: number,
    borderRadius: number
  ) => void;
  onUpdateFrameStyle?: (
    frameId: string,
    patch: {
      padding?: number;
      borderRadius?: number;
      autoHug?: boolean;
      clipContent?: boolean;
    }
  ) => void;
  onUnframeSelected?: () => void;
  onOpenLayersPanel?: () => void;
  // Prototype Presentation Flow Arrow actions
  hasFlowArrows?: boolean;
  showFlowArrows?: boolean;
  isFrameFlowStart?: boolean;
  onToggleFrameFlowStart?: (frameId: string) => void;
  onDisconnectFrameFlow?: (frameId: string) => void;
  onAutoConnectFramesFlow?: () => void;
  onClearAllFrameFlows?: () => void;
  onToggleShowFlowArrows?: () => void;
  // Interactive Hotspot, Presentation Link, Command Palette & CSV actions
  onCopyPresentationLink?: (frameId?: string) => void;
  onDisconnectWidgetHotspot?: (widgetId: string) => void;
  onOpenCommandPalette?: () => void;
  onOpenFindReplace?: () => void;
  onClusterStickies?: () => void;
  stickiesCount?: number;
  onOpenCursorChat?: () => void;
  onImportCsvAt?: (worldX: number, worldY: number) => void;
  onExportWidgetCsv?: (widget: CanvasWidget) => void;
  onConvertTableKanban?: (widget: CanvasWidget) => void;
}

export default function BoardContextMenu({
  screenX,
  screenY,
  worldX,
  worldY,
  targetWidget,
  selectedCount,
  totalWidgetsCount,
  framesCount,
  canEdit,
  canComment,
  isVisitor,
  hasCopiedItems,
  backgroundStyle,
  onClose,
  onPasteAt,
  onCreateStickyAt,
  onCreateTextAt,
  onCreateShapeAt,
  onCreateSlideFrameAt,
  onUploadImageAt,
  onCreateFormatAt,
  onCreateCommentAt,
  onEditWidget,
  onQuickColorChange,
  onVoteSticky,
  onFitImageRatio,
  onPresentFrame,
  onTogglePlayTalktrack,
  onRunFlowNode,
  onCopy,
  onCut,
  onDuplicate,
  onCopyWidgetLink,
  onCopyEmbedSnippet,
  onBringToFront,
  onSendToBack,
  onToggleLock,
  onDelete,
  onOpenAiSidekick,
  onSelectAll,
  onFitToScreen,
  onResetZoom100,
  onCycleBackground,
  onExportPng,
  onExportPdf,
  onExportSingleFrame,
  onCreateMindMapAt,
  onOpenEmbedModal,
  onTidyUpSelected,
  onGroupSelected,
  onUngroupSelected,
  hasGroupedInSelection = false,
  onWrapInFrame,
  onCreateCustomFrameAt,
  onUpdateFrameStyle,
  onUnframeSelected,
  onOpenLayersPanel,
  hasFlowArrows = false,
  showFlowArrows = true,
  isFrameFlowStart = false,
  onToggleFrameFlowStart,
  onDisconnectFrameFlow,
  onAutoConnectFramesFlow,
  onClearAllFrameFlows,
  onToggleShowFlowArrows,
  onCopyPresentationLink,
  onDisconnectWidgetHotspot,
  onOpenCommandPalette,
  onOpenFindReplace,
  onClusterStickies,
  stickiesCount = 0,
  onOpenCursorChat,
  onImportCsvAt,
  onExportWidgetCsv,
  onConvertTableKanban,
}: BoardContextMenuProps) {
  const menuRef = useRef<HTMLDivElement | null>(null);
  const [pos, setPos] = useState<{
    left: number;
    top: number;
    flipSubmenuLeft: boolean;
    isMobile: boolean;
  }>(() => ({
    left: screenX,
    top: screenY,
    flipSubmenuLeft: false,
    isMobile: typeof window !== "undefined" ? window.innerWidth < 640 : false,
  }));
  const [openSubmenu, setOpenSubmenu] = useState<
    "formats" | "slide_add" | "add_frame" | "frame_style" | null
  >(null);
  const [draftFramePadding, setDraftFramePadding] = useState<number>(
    () => targetWidget?.style.framePadding ?? 32
  );
  const [draftFrameRadius, setDraftFrameRadius] = useState<number>(
    () => targetWidget?.style.borderRadius ?? 16
  );

  useLayoutEffect(() => {
    const el = menuRef.current;
    if (!el || typeof window === "undefined") return;
    const rect = el.getBoundingClientRect();
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const isMobile = vw < 640;
    const clampedLeft = isMobile
      ? 8
      : Math.max(12, Math.min(screenX, vw - rect.width - 12));
    const clampedTop = isMobile
      ? 8
      : Math.max(12, Math.min(screenY, vh - rect.height - 12));
    const flipSubmenuLeft = isMobile
      ? false
      : clampedLeft + rect.width + 220 > vw;
    setPos((prev) =>
      prev.left === clampedLeft &&
      prev.top === clampedTop &&
      prev.flipSubmenuLeft === flipSubmenuLeft &&
      prev.isMobile === isMobile
        ? prev
        : {
            left: clampedLeft,
            top: clampedTop,
            flipSubmenuLeft,
            isMobile,
          }
    );
  }, [screenX, screenY, targetWidget]);

  function runAndClose(fn: () => void) {
    fn();
    onClose();
  }

  const isLocked = Boolean(targetWidget?.is_locked);
  const canMutateTarget = canEdit && !isLocked;

  return (
    <>
      {pos.isMobile && (
        <div
          onPointerDown={(e) => {
            e.stopPropagation();
            onClose();
          }}
          className="fixed inset-0 z-40 bg-black/25"
        />
      )}
      <motion.div
        ref={menuRef}
        initial={pos.isMobile ? { opacity: 0, y: 24 } : { opacity: 0, scale: 0.94, y: 4 }}
        animate={pos.isMobile ? { opacity: 1, y: 0 } : { opacity: 1, scale: 1, y: 0 }}
        exit={pos.isMobile ? { opacity: 0, y: 18 } : { opacity: 0, scale: 0.96 }}
        transition={{ type: "spring", stiffness: 520, damping: 34 }}
        style={
          pos.isMobile
            ? undefined
            : { left: pos.left, top: pos.top, transformOrigin: "top left" }
        }
        onPointerDown={(e) => e.stopPropagation()}
        onClick={(e) => e.stopPropagation()}
        onWheel={(e) => e.stopPropagation()}
        onContextMenu={(e) => {
          e.preventDefault();
          e.stopPropagation();
        }}
        className={
          pos.isMobile
            ? "fixed inset-x-2 bottom-2 z-50 max-h-[72dvh] overflow-y-auto rounded-[18px] bg-white border border-[#e4e4e0] shadow-[0_16px_48px_rgba(0,0,0,0.22)] pb-2 text-[13.5px] text-[#1c1c1e] select-none"
            : "fixed z-50 w-56 rounded-[10px] bg-white border border-[#e4e4e0] shadow-[0_12px_32px_rgba(15,23,42,0.14)] py-1 text-[12.5px] text-[#1c1c1e] select-none"
        }
      >
      {pos.isMobile && (
        <div className="sticky top-0 z-10 bg-white/95 backdrop-blur-xs pt-2 pb-1.5 px-3 border-b border-[#ecece9] flex flex-col gap-1.5">
          <div className="w-10 h-1 rounded-full bg-[#dcdcd8] mx-auto" />
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-[#1c1c1e] truncate">
              {targetWidget
                ? selectedCount > 1
                  ? `${selectedCount} selected`
                  : formatWidgetTypeName(targetWidget.type)
                : "Board actions"}
            </span>
            <button
              type="button"
              onClick={onClose}
              title="Close"
              className="w-7 h-7 rounded-full hover:bg-[#f2f2f0] flex items-center justify-center text-[#656871] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}
      {targetWidget ? (
        <>
          {!pos.isMobile && (
          <div className="px-3 py-1 flex items-center justify-between border-b border-[#ecece9]">
            <span className="text-[11px] font-medium text-[#6e6e73] truncate">
              {selectedCount > 1
                ? `${selectedCount} selected`
                : formatWidgetTypeName(targetWidget.type)}
            </span>
            {isLocked && (
              <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-[4px] bg-[#f3f3f1] text-[#555861] text-[10px] font-medium">
                <Lock className="w-2.5 h-2.5" />
                Locked
              </span>
            )}
          </div>
          )}

          {/* Quick + Custom Color Swatches for Sticky / Shape / Frame */}
          {canMutateTarget &&
            (targetWidget.type === "sticky" ||
              targetWidget.type === "shape" ||
              targetWidget.type === "frame") && (
              <div className="px-3 py-2 border-b border-slate-100 flex items-center justify-between gap-1">
                {(targetWidget.type === "sticky"
                  ? QUICK_STICKY_COLORS
                  : QUICK_SHAPE_COLORS
                ).map((color) => (
                  <button
                    key={color}
                    type="button"
                    onClick={() =>
                      runAndClose(() => onQuickColorChange(color))
                    }
                    title={`Color ${color}`}
                    className={`w-5 h-5 rounded-full border transition hover:scale-115 cursor-pointer ${
                      targetWidget.style.fill === color
                        ? "ring-2 ring-indigo-600 border-white"
                        : "border-slate-300"
                    }`}
                    style={{ backgroundColor: color }}
                  />
                ))}
                {/* Custom Color Wheel Picker */}
                <label
                  title="Pick a custom color"
                  style={{
                    background:
                      "conic-gradient(#ef4444, #f59e0b, #eab308, #22c55e, #06b6d4, #3b82f6, #8b5cf6, #ec4899, #ef4444)",
                  }}
                  className="relative w-5 h-5 rounded-full p-[2px] cursor-pointer hover:scale-115 transition shadow-2xs shrink-0"
                >
                  <span
                    className="block w-full h-full rounded-full border border-white"
                    style={{
                      backgroundColor: targetWidget.style.fill || "#ffffff",
                    }}
                  />
                  <input
                    type="color"
                    value={
                      /^#[0-9a-fA-F]{6}$/.test(targetWidget.style.fill || "")
                        ? targetWidget.style.fill!
                        : "#ffffff"
                    }
                    onChange={(e) => onQuickColorChange(e.target.value)}
                    className="sr-only"
                  />
                </label>
              </div>
            )}

          {/* Frame / Slide Special Section */}
          {targetWidget.type === "frame" && (
            <div className="py-1 border-b border-slate-100">
              <MenuRow
                icon={<Play className="w-3.5 h-3.5 text-indigo-600 fill-indigo-600" />}
                label="Present"
                accent
                onClick={() =>
                  runAndClose(() => onPresentFrame(targetWidget.id))
                }
              />

              {onCopyPresentationLink && (
                <MenuRow
                  icon={<Link2 className="w-3.5 h-3.5 text-[#555861]" />}
                  label="Copy presentation link"
                  onClick={() =>
                    runAndClose(() => onCopyPresentationLink(targetWidget.id))
                  }
                />
              )}

              {onCopyEmbedSnippet && (
                <MenuRow
                  icon={<Code2 className="w-3.5 h-3.5 text-[#555861]" />}
                  label="Embed this frame only"
                  onClick={() =>
                    runAndClose(() =>
                      onCopyEmbedSnippet(targetWidget.id, "frame")
                    )
                  }
                />
              )}

              {canEdit && !isLocked && onToggleFrameFlowStart && (
                <MenuRow
                  icon={<Workflow className="w-3.5 h-3.5 text-[#555861]" />}
                  label={
                    isFrameFlowStart ? "Flow start ✓" : "Set as flow start"
                  }
                  accent={isFrameFlowStart}
                  onClick={() =>
                    runAndClose(() => onToggleFrameFlowStart(targetWidget.id))
                  }
                />
              )}

              {canEdit &&
                !isLocked &&
                Boolean(targetWidget.style.nextFrameId) &&
                onDisconnectFrameFlow && (
                  <MenuRow
                    icon={<Unlink className="w-3.5 h-3.5 text-[#555861]" />}
                    label="Disconnect flow arrow"
                    onClick={() =>
                      runAndClose(() => onDisconnectFrameFlow(targetWidget.id))
                    }
                  />
                )}

              {canEdit && framesCount >= 2 && onAutoConnectFramesFlow && (
                <MenuRow
                  icon={<Workflow className="w-3.5 h-3.5 text-[#555861]" />}
                  label="Auto-connect slides"
                  onClick={() => runAndClose(onAutoConnectFramesFlow)}
                />
              )}

              {onExportSingleFrame && (
                <>
                  <MenuRow
                    icon={<FileText className="w-3.5 h-3.5 text-rose-600" />}
                    label="Export PDF"
                    onClick={() =>
                      runAndClose(() => onExportSingleFrame(targetWidget, "pdf"))
                    }
                  />
                  <MenuRow
                    icon={<Download className="w-3.5 h-3.5 text-emerald-600" />}
                    label="Export PNG"
                    onClick={() =>
                      runAndClose(() => onExportSingleFrame(targetWidget, "png"))
                    }
                  />
                </>
              )}

              {canEdit && (
                <>
                  {/* Live Frame Padding & Rounded Corner Settings Submenu */}
                  {!isLocked && onUpdateFrameStyle && (
                    <div
                      className="relative"
                      onMouseEnter={() => {
                        if (!pos.isMobile) setOpenSubmenu("frame_style");
                      }}
                      onMouseLeave={() => {
                        if (!pos.isMobile) setOpenSubmenu(null);
                      }}
                    >
                      <button
                        type="button"
                        onClick={() =>
                          setOpenSubmenu((s) =>
                            s === "frame_style" ? null : "frame_style"
                          )
                        }
                        className="w-full px-3 py-2.5 sm:py-1.5 flex items-center justify-between hover:bg-slate-100 font-medium text-slate-700 cursor-pointer"
                      >
                        <span className="flex items-center gap-2.5">
                          <FrameIcon className="w-3.5 h-3.5 text-[#4262ff]" />
                          <span>Frame Style</span>
                        </span>
                        <span className="flex items-center gap-1 text-[11px] text-slate-400">
                          <span>
                            {targetWidget.style.framePadding ?? 32} • R
                            {targetWidget.style.borderRadius ?? 8}
                          </span>
                          <ChevronRight
                            className={`w-3.5 h-3.5 transition-transform ${
                              pos.isMobile && openSubmenu === "frame_style"
                                ? "rotate-90"
                                : ""
                            }`}
                          />
                        </span>
                      </button>

                      {openSubmenu === "frame_style" && (
                        <div
                          className={
                            pos.isMobile
                              ? "mx-2 my-1 rounded-[12px] bg-[#fafaf9] border border-[#ecece9] p-3 space-y-3"
                              : `absolute top-0 w-60 rounded-2xl bg-white border border-slate-200 shadow-2xl p-3 z-50 space-y-3 ${
                                  pos.flipSubmenuLeft
                                    ? "right-full mr-1.5"
                                    : "left-full ml-1.5"
                                }`
                          }
                        >
                          <div className="space-y-1.5">
                            <div className="flex items-center justify-between text-[11px] font-bold text-slate-700">
                              <span>Frame Padding</span>
                              <span className="text-[#4262ff] font-mono">
                                {targetWidget.style.framePadding ?? 32}px
                              </span>
                            </div>
                            <div className="grid grid-cols-5 gap-1">
                              {[0, 16, 32, 48, 64].map((pVal) => (
                                <button
                                  key={pVal}
                                  type="button"
                                  onClick={() =>
                                    onUpdateFrameStyle(targetWidget.id, {
                                      padding: pVal,
                                    })
                                  }
                                  className={`py-1 rounded-lg text-[11px] font-semibold border transition cursor-pointer ${
                                    (targetWidget.style.framePadding ?? 32) ===
                                    pVal
                                      ? "bg-[#eef2ff] border-[#4262ff] text-[#4262ff]"
                                      : "bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100"
                                  }`}
                                >
                                  {pVal}
                                </button>
                              ))}
                            </div>
                            <input
                              type="range"
                              min={0}
                              max={96}
                              step={4}
                              value={targetWidget.style.framePadding ?? 32}
                              onChange={(e) =>
                                onUpdateFrameStyle(targetWidget.id, {
                                  padding: Number(e.target.value),
                                })
                              }
                              className="w-full accent-[#4262ff] cursor-pointer"
                            />
                          </div>

                          <div className="space-y-1.5 pt-2 border-t border-slate-100">
                            <div className="flex items-center justify-between text-[11px] font-bold text-slate-700">
                              <span>Rounded (Radius)</span>
                              <span className="text-[#4262ff] font-mono">
                                {targetWidget.style.borderRadius ?? 8}px
                              </span>
                            </div>
                            <div className="grid grid-cols-5 gap-1">
                              {[0, 8, 16, 24, 36].map((rVal) => (
                                <button
                                  key={rVal}
                                  type="button"
                                  onClick={() =>
                                    onUpdateFrameStyle(targetWidget.id, {
                                      borderRadius: rVal,
                                    })
                                  }
                                  className={`py-1 rounded-lg text-[11px] font-semibold border transition cursor-pointer ${
                                    (targetWidget.style.borderRadius ?? 8) ===
                                    rVal
                                      ? "bg-[#eef2ff] border-[#4262ff] text-[#4262ff]"
                                      : "bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100"
                                  }`}
                                >
                                  {rVal}
                                </button>
                              ))}
                            </div>
                            <input
                              type="range"
                              min={0}
                              max={48}
                              step={2}
                              value={targetWidget.style.borderRadius ?? 8}
                              onChange={(e) =>
                                onUpdateFrameStyle(targetWidget.id, {
                                  borderRadius: Number(e.target.value),
                                })
                              }
                              className="w-full accent-[#4262ff] cursor-pointer"
                            />
                          </div>

                          <div className="pt-2 border-t border-slate-100 space-y-1.5 text-[11px]">
                            <label className="flex items-center justify-between cursor-pointer">
                              <span className="font-semibold text-slate-700">
                                Auto-hug content
                              </span>
                              <input
                                type="checkbox"
                                checked={Boolean(targetWidget.style.autoHug)}
                                onChange={(e) =>
                                  onUpdateFrameStyle(targetWidget.id, {
                                    autoHug: e.target.checked,
                                  })
                                }
                                className="accent-[#4262ff] cursor-pointer"
                              />
                            </label>
                            <label className="flex items-center justify-between cursor-pointer">
                              <span className="font-semibold text-slate-700">
                                Clip Content
                              </span>
                              <input
                                type="checkbox"
                                checked={Boolean(
                                  targetWidget.style.clipContent
                                )}
                                onChange={(e) =>
                                  onUpdateFrameStyle(targetWidget.id, {
                                    clipContent: e.target.checked,
                                  })
                                }
                                className="accent-[#4262ff] cursor-pointer"
                              />
                            </label>
                          </div>
                        </div>
                      )}
                    </div>
                  )}

                  {!isLocked && onUnframeSelected && (
                    <MenuRow
                      icon={<Ungroup className="w-3.5 h-3.5 text-amber-600" />}
                      label="Unframe"
                      shortcut="Ctrl+⇧+G"
                      onClick={() => runAndClose(onUnframeSelected)}
                    />
                  )}

                  <MenuRow
                    icon={<ClipboardPaste className="w-3.5 h-3.5 text-slate-500" />}
                    label="Paste"
                    shortcut="Ctrl+V"
                    onClick={() =>
                      runAndClose(() => onPasteAt(worldX, worldY))
                    }
                  />

                  <div
                    className="relative"
                    onMouseEnter={() => {
                      if (!pos.isMobile) setOpenSubmenu("slide_add");
                    }}
                    onMouseLeave={() => {
                      if (!pos.isMobile) setOpenSubmenu(null);
                    }}
                  >
                    <button
                      type="button"
                      onClick={() =>
                        setOpenSubmenu((s) =>
                          s === "slide_add" ? null : "slide_add"
                        )
                      }
                      className="w-full px-3 py-2.5 sm:py-1.5 flex items-center justify-between hover:bg-slate-100 font-medium text-slate-700 cursor-pointer"
                    >
                      <span className="flex items-center gap-2.5">
                        <StickyNote className="w-3.5 h-3.5 text-amber-500" />
                        <span>Insert</span>
                      </span>
                      <ChevronRight
                        className={`w-3.5 h-3.5 text-slate-400 transition-transform ${
                          pos.isMobile && openSubmenu === "slide_add"
                            ? "rotate-90"
                            : ""
                        }`}
                      />
                    </button>

                    {openSubmenu === "slide_add" && (
                      <div
                        className={
                          pos.isMobile
                            ? "mx-2 my-1 rounded-[12px] bg-[#fafaf9] border border-[#ecece9] py-1"
                            : `absolute top-0 w-52 rounded-2xl bg-white border border-slate-200 shadow-2xl py-1.5 z-50 ${
                                pos.flipSubmenuLeft
                                  ? "right-full mr-1.5"
                                  : "left-full ml-1.5"
                              }`
                        }
                      >
                        <MenuRow
                          icon={<StickyNote className="w-3.5 h-3.5 text-amber-500" />}
                          label="Sticky Note"
                          onClick={() =>
                            runAndClose(() => onCreateStickyAt(worldX, worldY))
                          }
                        />
                        <MenuRow
                          icon={<TypeIcon className="w-3.5 h-3.5 text-slate-600" />}
                          label="Text"
                          onClick={() =>
                            runAndClose(() => onCreateTextAt(worldX, worldY))
                          }
                        />
                        <MenuRow
                          icon={<Square className="w-3.5 h-3.5 text-indigo-600" />}
                          label="Shape"
                          onClick={() =>
                            runAndClose(() => onCreateShapeAt(worldX, worldY))
                          }
                        />
                        <MenuRow
                          icon={<ImagePlus className="w-3.5 h-3.5 text-sky-600" />}
                          label="Upload image..."
                          onClick={() =>
                            runAndClose(() => onUploadImageAt(worldX, worldY))
                          }
                        />
                        <div className="my-1 border-t border-slate-100" />
                        {QUICK_FORMATS.slice(0, 4).map((fmt) => {
                          const Icon = fmt.icon;
                          return (
                            <MenuRow
                              key={fmt.category}
                              icon={<Icon className={`w-3.5 h-3.5 ${fmt.colorClass}`} />}
                              label={fmt.label}
                              onClick={() =>
                                runAndClose(() =>
                                  onCreateFormatAt(
                                    fmt.category,
                                    fmt.preset,
                                    worldX,
                                    worldY
                                  )
                                )
                              }
                            />
                          );
                        })}
                      </div>
                    )}
                  </div>
                </>
              )}
            </div>
          )}

          {/* Multi-Select Tidy Up & Group / Ungroup */}
          {canEdit && (selectedCount >= 2 || hasGroupedInSelection) && (
            <div className="py-1 border-b border-slate-100">
              {selectedCount >= 2 && onTidyUpSelected && (
                <MenuRow
                  icon={<LayoutGrid className="w-3.5 h-3.5 text-[#4262ff]" />}
                  label="Tidy up"
                  accent
                  onClick={() => runAndClose(onTidyUpSelected)}
                />
              )}
              {onClusterStickies && stickiesCount >= 2 && (
                <MenuRow
                  icon={<Sparkles className="w-3.5 h-3.5 text-[#7c3aed]" />}
                  label="Cluster Stickies by Topic"
                  accent
                  onClick={() => runAndClose(onClusterStickies)}
                />
              )}
              {selectedCount >= 2 && onGroupSelected && (
                <MenuRow
                  icon={<Group className="w-3.5 h-3.5 text-slate-700" />}
                  label="Group"
                  shortcut="Ctrl+G"
                  onClick={() => runAndClose(onGroupSelected)}
                />
              )}
              {hasGroupedInSelection && onUngroupSelected && (
                <MenuRow
                  icon={<Ungroup className="w-3.5 h-3.5 text-slate-700" />}
                  label="Ungroup"
                  shortcut="Ctrl+⇧+G"
                  onClick={() => runAndClose(onUngroupSelected)}
                />
              )}
            </div>
          )}

          {/* Widget-Specific Edit Actions */}
          <div className="py-1 border-b border-slate-100">
            {/* Add Frame (Wrap Selection in Frame with Padding & Rounded Controls) */}
            {canEdit && targetWidget.type !== "frame" && onWrapInFrame && (
              <div
                className="relative"
                onMouseEnter={() => {
                  if (!pos.isMobile) setOpenSubmenu("add_frame");
                }}
                onMouseLeave={() => {
                  if (!pos.isMobile) setOpenSubmenu(null);
                }}
              >
                <button
                  type="button"
                  onClick={() => {
                    if (pos.isMobile) {
                      setOpenSubmenu((s) =>
                        s === "add_frame" ? null : "add_frame"
                      );
                      return;
                    }
                    runAndClose(() =>
                      onWrapInFrame(draftFramePadding, draftFrameRadius)
                    );
                  }}
                  className="w-full px-3 py-2.5 sm:py-1.5 flex items-center justify-between hover:bg-[#eef2ff]/60 font-semibold text-[#1c1c1e] cursor-pointer"
                >
                  <span className="flex items-center gap-2.5">
                    <FrameIcon className="w-3.5 h-3.5 text-[#4262ff]" />
                    <span>Add Frame</span>
                  </span>
                  <span className="flex items-center gap-1 text-[11px] text-slate-400 font-normal">
                    <span className="hidden sm:inline">Ctrl+Alt+G</span>
                    <ChevronRight
                      className={`w-3.5 h-3.5 transition-transform ${
                        pos.isMobile && openSubmenu === "add_frame"
                          ? "rotate-90"
                          : ""
                      }`}
                    />
                  </span>
                </button>

                {openSubmenu === "add_frame" && (
                  <div
                    className={
                      pos.isMobile
                        ? "mx-2 my-1 rounded-[12px] bg-[#fafaf9] border border-[#ecece9] p-3 space-y-3"
                        : `absolute top-0 w-60 rounded-2xl bg-white border border-slate-200 shadow-2xl p-3 z-50 space-y-3 ${
                            pos.flipSubmenuLeft
                              ? "right-full mr-1.5"
                              : "left-full ml-1.5"
                          }`
                    }
                  >
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between text-[11px] font-bold text-slate-700">
                        <span>Frame Padding</span>
                        <span className="text-[#4262ff] font-mono">
                          {draftFramePadding}px
                        </span>
                      </div>
                      <div className="grid grid-cols-5 gap-1">
                        {[0, 16, 32, 48, 64].map((pVal) => (
                          <button
                            key={pVal}
                            type="button"
                            onClick={() => setDraftFramePadding(pVal)}
                            className={`py-1 rounded-lg text-[11px] font-semibold border transition cursor-pointer ${
                              draftFramePadding === pVal
                                ? "bg-[#eef2ff] border-[#4262ff] text-[#4262ff]"
                                : "bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100"
                            }`}
                          >
                            {pVal}
                          </button>
                        ))}
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={96}
                        step={4}
                        value={draftFramePadding}
                        onChange={(e) =>
                          setDraftFramePadding(Number(e.target.value))
                        }
                        className="w-full accent-[#4262ff] cursor-pointer"
                      />
                    </div>

                    <div className="space-y-1.5 pt-2 border-t border-slate-100">
                      <div className="flex items-center justify-between text-[11px] font-bold text-slate-700">
                        <span>Rounded (Radius)</span>
                        <span className="text-[#4262ff] font-mono">
                          {draftFrameRadius}px
                        </span>
                      </div>
                      <div className="grid grid-cols-5 gap-1">
                        {[0, 8, 16, 24, 36].map((rVal) => (
                          <button
                            key={rVal}
                            type="button"
                            onClick={() => setDraftFrameRadius(rVal)}
                            className={`py-1 rounded-lg text-[11px] font-semibold border transition cursor-pointer ${
                              draftFrameRadius === rVal
                                ? "bg-[#eef2ff] border-[#4262ff] text-[#4262ff]"
                                : "bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100"
                            }`}
                          >
                            {rVal}
                          </button>
                        ))}
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={48}
                        step={2}
                        value={draftFrameRadius}
                        onChange={(e) =>
                          setDraftFrameRadius(Number(e.target.value))
                        }
                        className="w-full accent-[#4262ff] cursor-pointer"
                      />
                    </div>

                    <button
                      type="button"
                      onClick={() =>
                        runAndClose(() =>
                          onWrapInFrame(draftFramePadding, draftFrameRadius)
                        )
                      }
                      className="w-full py-1.5 rounded-xl bg-[#4262ff] hover:bg-[#3353ef] text-white text-xs font-bold cursor-pointer"
                    >
                      Add Frame ({draftFramePadding}px • R{draftFrameRadius})
                    </button>
                  </div>
                )}
              </div>
            )}

            {onOpenLayersPanel && (
              <MenuRow
                icon={<LayoutGrid className="w-3.5 h-3.5 text-[#4262ff]" />}
                label="Layers"
                shortcut="Alt+1"
                onClick={() => runAndClose(onOpenLayersPanel)}
              />
            )}
            <MenuRow
              icon={<Sparkles className="w-3.5 h-3.5 text-[#7c3aed]" />}
              label="Sidekick AI"
              shortcut="Ctrl+J"
              accent
              onClick={() => runAndClose(onOpenAiSidekick)}
            />

            {canMutateTarget &&
              selectedCount === 1 &&
              (targetWidget.type === "sticky" ||
                targetWidget.type === "shape" ||
                targetWidget.type === "text" ||
                targetWidget.type === "frame" ||
                targetWidget.type === "connector" ||
                targetWidget.type === "image") && (
                <MenuRow
                  icon={<Pencil className="w-3.5 h-3.5 text-indigo-600" />}
                  label={targetWidget.type === "frame" ? "Rename" : "Edit"}
                  shortcut="Enter"
                  onClick={() =>
                    runAndClose(() => onEditWidget(targetWidget.id))
                  }
                />
              )}

            {targetWidget.type === "image" && (
              <>
                {canMutateTarget &&
                  Boolean(targetWidget.style.naturalWidth) &&
                  Boolean(targetWidget.style.naturalHeight) && (
                    <MenuRow
                      icon={<Maximize2 className="w-3.5 h-3.5 text-slate-500" />}
                      label="Fit ratio"
                      onClick={() => runAndClose(onFitImageRatio)}
                    />
                  )}
                {targetWidget.style.imageUrl && (
                  <MenuRow
                    icon={<ExternalLink className="w-3.5 h-3.5 text-slate-500" />}
                    label="Open image"
                    onClick={() =>
                      runAndClose(() => {
                        window.open(
                          targetWidget.style.imageUrl,
                          "_blank",
                          "noopener,noreferrer"
                        );
                      })
                    }
                  />
                )}
              </>
            )}

            {canMutateTarget &&
              Boolean(targetWidget.style.prototypeTargetFrameId) &&
              onDisconnectWidgetHotspot && (
                <MenuRow
                  icon={<MousePointerClick className="w-3.5 h-3.5 text-[#555861]" />}
                  label="Disconnect hotspot"
                  onClick={() =>
                    runAndClose(() =>
                      onDisconnectWidgetHotspot(targetWidget.id)
                    )
                  }
                />
              )}

            {(targetWidget.type === "table" ||
              targetWidget.type === "kanban") && (
              <>
                {onExportWidgetCsv && (
                  <MenuRow
                    icon={<FileSpreadsheet className="w-3.5 h-3.5 text-[#555861]" />}
                    label="Export CSV"
                    onClick={() =>
                      runAndClose(() => onExportWidgetCsv(targetWidget))
                    }
                  />
                )}
                {canMutateTarget && onConvertTableKanban && (
                  <MenuRow
                    icon={
                      targetWidget.type === "table" ? (
                        <Columns3 className="w-3.5 h-3.5 text-[#555861]" />
                      ) : (
                        <Table2 className="w-3.5 h-3.5 text-[#555861]" />
                      )
                    }
                    label={
                      targetWidget.type === "table"
                        ? "Convert to Kanban"
                        : "Convert to table"
                    }
                    onClick={() =>
                      runAndClose(() => onConvertTableKanban(targetWidget))
                    }
                  />
                )}
              </>
            )}

            {canEdit && targetWidget.type === "sticky" && (
              <MenuRow
                icon={<ThumbsUp className="w-3.5 h-3.5 text-amber-600" />}
                label={`Vote (${(targetWidget.style.votes ?? 0) + 1})`}
                onClick={() => runAndClose(() => onVoteSticky(targetWidget))}
              />
            )}

            {targetWidget.type === "talktrack" && (
              <MenuRow
                icon={<Play className="w-3.5 h-3.5 text-teal-600" />}
                label="Play Talktrack"
                onClick={() =>
                  runAndClose(() => onTogglePlayTalktrack(targetWidget))
                }
              />
            )}

            {canMutateTarget && targetWidget.type === "flow" && (
              <MenuRow
                icon={<Sparkles className="w-3.5 h-3.5 text-purple-600" />}
                label="Run Flow"
                onClick={() => runAndClose(() => onRunFlowNode(targetWidget))}
              />
            )}

            {/* Clipboard & Link */}
            <MenuRow
              icon={<Copy className="w-3.5 h-3.5 text-slate-500" />}
              label="Copy"
              shortcut="Ctrl+C"
              onClick={() => runAndClose(onCopy)}
            />

            {canMutateTarget && (
              <MenuRow
                icon={<Scissors className="w-3.5 h-3.5 text-slate-500" />}
                label="Cut"
                shortcut="Ctrl+X"
                onClick={() => runAndClose(onCut)}
              />
            )}

            {canEdit && (
              <MenuRow
                icon={<Copy className="w-3.5 h-3.5 text-indigo-500" />}
                label="Duplicate"
                shortcut="Ctrl+D"
                onClick={() => runAndClose(onDuplicate)}
              />
            )}

            <MenuRow
              icon={<Link2 className="w-3.5 h-3.5 text-slate-500" />}
              label="Copy link"
              onClick={() =>
                runAndClose(() => onCopyWidgetLink(targetWidget.id))
              }
            />

            {onCopyEmbedSnippet && targetWidget.type !== "frame" && (
              <MenuRow
                icon={<Code2 className="w-3.5 h-3.5 text-slate-500" />}
                label="Copy embed code"
                onClick={() =>
                  runAndClose(() =>
                    onCopyEmbedSnippet(targetWidget.id, "widget")
                  )
                }
              />
            )}
          </div>

          {/* Z-Order Layering */}
          {canMutateTarget && targetWidget.type !== "frame" && (
            <div className="py-1 border-b border-slate-100">
              <MenuRow
                icon={<ArrowUpToLine className="w-3.5 h-3.5 text-slate-500" />}
                label="Bring to front"
                onClick={() => runAndClose(onBringToFront)}
              />
              <MenuRow
                icon={<ArrowDownToLine className="w-3.5 h-3.5 text-slate-500" />}
                label="Send to back"
                onClick={() => runAndClose(onSendToBack)}
              />
            </div>
          )}

          {/* Comment, Lock & Delete */}
          <div className="py-1">
            {canComment && (
              <MenuRow
                icon={<MessageSquarePlus className="w-3.5 h-3.5 text-slate-500" />}
                label="Comment"
                onClick={() =>
                  runAndClose(() => onCreateCommentAt(worldX, worldY))
                }
              />
            )}

            {canEdit && (
              <MenuRow
                icon={
                  isLocked ? (
                    <Unlock className="w-3.5 h-3.5 text-amber-600" />
                  ) : (
                    <Lock className="w-3.5 h-3.5 text-slate-500" />
                  )
                }
                label={isLocked ? "Unlock" : "Lock"}
                disabled={isLocked && isVisitor}
                onClick={() => runAndClose(onToggleLock)}
              />
            )}

            {canMutateTarget && (
              <MenuRow
                icon={<Trash2 className="w-3.5 h-3.5 text-rose-600" />}
                label="Delete"
                shortcut="Del"
                danger
                onClick={() => runAndClose(onDelete)}
              />
            )}
          </div>
        </>
      ) : (
        /* ===================================================================
           MODE B: RIGHT-CLICKED ON EMPTY BOARD CANVAS
           =================================================================== */
        <>
          <div className="py-1 border-b border-slate-100">
            <MenuRow
              icon={<Sparkles className="w-3.5 h-3.5 text-[#7c3aed]" />}
              label="Sidekick AI"
              shortcut="Ctrl+J"
              accent
              onClick={() => runAndClose(onOpenAiSidekick)}
            />
            {onOpenLayersPanel && (
              <MenuRow
                icon={<LayoutGrid className="w-3.5 h-3.5 text-[#4262ff]" />}
                label="Layers"
                shortcut="Alt+1"
                onClick={() => runAndClose(onOpenLayersPanel)}
              />
            )}
            {canEdit && (
              <MenuRow
                icon={
                  <ClipboardPaste
                    className={`w-3.5 h-3.5 ${
                      hasCopiedItems ? "text-[#4262ff]" : "text-slate-500"
                    }`}
                  />
                }
                label="Paste"
                shortcut="Ctrl+V"
                accent={hasCopiedItems}
                onClick={() => runAndClose(() => onPasteAt(worldX, worldY))}
              />
            )}
          </div>

          {canEdit && (
            <div className="py-1 border-b border-slate-100">
              <MenuRow
                icon={<StickyNote className="w-3.5 h-3.5 text-amber-500" />}
                label="Sticky Note"
                shortcut="N"
                onClick={() =>
                  runAndClose(() => onCreateStickyAt(worldX, worldY))
                }
              />
              <MenuRow
                icon={<TypeIcon className="w-3.5 h-3.5 text-slate-600" />}
                label="Text"
                shortcut="T"
                onClick={() =>
                  runAndClose(() => onCreateTextAt(worldX, worldY))
                }
              />
              <MenuRow
                icon={<Square className="w-3.5 h-3.5 text-indigo-600" />}
                label="Shape"
                shortcut="S"
                onClick={() =>
                  runAndClose(() => onCreateShapeAt(worldX, worldY))
                }
              />
              {/* Add Frame on Empty Canvas (with Padding & Rounded Submenu) */}
              <div
                className="relative"
                onMouseEnter={() => {
                  if (!pos.isMobile) setOpenSubmenu("add_frame");
                }}
                onMouseLeave={() => {
                  if (!pos.isMobile) setOpenSubmenu(null);
                }}
              >
                <button
                  type="button"
                  onClick={() => {
                    if (pos.isMobile) {
                      setOpenSubmenu((s) =>
                        s === "add_frame" ? null : "add_frame"
                      );
                      return;
                    }
                    runAndClose(() =>
                      onCreateCustomFrameAt
                        ? onCreateCustomFrameAt(
                            worldX,
                            worldY,
                            draftFramePadding,
                            draftFrameRadius
                          )
                        : onCreateSlideFrameAt(worldX, worldY)
                    );
                  }}
                  className="w-full px-3 py-2.5 sm:py-1.5 flex items-center justify-between hover:bg-slate-100 font-semibold text-slate-800 cursor-pointer"
                >
                  <span className="flex items-center gap-2.5">
                    <FrameIcon className="w-3.5 h-3.5 text-[#4262ff]" />
                    <span>Add Frame</span>
                  </span>
                  <span className="flex items-center gap-1 text-[11px] text-slate-400 font-normal">
                    <span className="hidden sm:inline">F</span>
                    <ChevronRight
                      className={`w-3.5 h-3.5 transition-transform ${
                        pos.isMobile && openSubmenu === "add_frame"
                          ? "rotate-90"
                          : ""
                      }`}
                    />
                  </span>
                </button>

                {openSubmenu === "add_frame" && (
                  <div
                    className={
                      pos.isMobile
                        ? "mx-2 my-1 rounded-[12px] bg-[#fafaf9] border border-[#ecece9] p-3 space-y-3"
                        : `absolute top-0 w-60 rounded-2xl bg-white border border-slate-200 shadow-2xl p-3 z-50 space-y-3 ${
                            pos.flipSubmenuLeft
                              ? "right-full mr-1.5"
                              : "left-full ml-1.5"
                          }`
                    }
                  >
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between text-[11px] font-bold text-slate-700">
                        <span>Frame Padding</span>
                        <span className="text-[#4262ff] font-mono">
                          {draftFramePadding}px
                        </span>
                      </div>
                      <div className="grid grid-cols-5 gap-1">
                        {[0, 16, 32, 48, 64].map((pVal) => (
                          <button
                            key={pVal}
                            type="button"
                            onClick={() => setDraftFramePadding(pVal)}
                            className={`py-1 rounded-lg text-[11px] font-semibold border transition cursor-pointer ${
                              draftFramePadding === pVal
                                ? "bg-[#eef2ff] border-[#4262ff] text-[#4262ff]"
                                : "bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100"
                            }`}
                          >
                            {pVal}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="space-y-1.5 pt-2 border-t border-slate-100">
                      <div className="flex items-center justify-between text-[11px] font-bold text-slate-700">
                        <span>Rounded (Radius)</span>
                        <span className="text-[#4262ff] font-mono">
                          {draftFrameRadius}px
                        </span>
                      </div>
                      <div className="grid grid-cols-5 gap-1">
                        {[0, 8, 16, 24, 36].map((rVal) => (
                          <button
                            key={rVal}
                            type="button"
                            onClick={() => setDraftFrameRadius(rVal)}
                            className={`py-1 rounded-lg text-[11px] font-semibold border transition cursor-pointer ${
                              draftFrameRadius === rVal
                                ? "bg-[#eef2ff] border-[#4262ff] text-[#4262ff]"
                                : "bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100"
                            }`}
                          >
                            {rVal}
                          </button>
                        ))}
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() =>
                        runAndClose(() =>
                          onCreateCustomFrameAt
                            ? onCreateCustomFrameAt(
                                worldX,
                                worldY,
                                draftFramePadding,
                                draftFrameRadius
                              )
                            : onCreateSlideFrameAt(worldX, worldY)
                        )
                      }
                      className="w-full py-1.5 rounded-xl bg-[#4262ff] hover:bg-[#3353ef] text-white text-xs font-bold cursor-pointer"
                    >
                      Create frame ({draftFramePadding}px · R{draftFrameRadius})
                    </button>
                  </div>
                )}
              </div>

              <MenuRow
                icon={<ImagePlus className="w-3.5 h-3.5 text-sky-600" />}
                label="Image..."
                onClick={() =>
                  runAndClose(() => onUploadImageAt(worldX, worldY))
                }
              />
              {onCreateMindMapAt && (
                <MenuRow
                  icon={<Network className="w-3.5 h-3.5 text-[#4262ff]" />}
                  label="Mind Map"
                  onClick={() =>
                    runAndClose(() => onCreateMindMapAt(worldX, worldY))
                  }
                />
              )}
              {onOpenEmbedModal && (
                <MenuRow
                  icon={<Code2 className="w-3.5 h-3.5 text-rose-500" />}
                  label="Embed..."
                  onClick={() => runAndClose(onOpenEmbedModal)}
                />
              )}

              {/* Submenu: Miro Structured Formats */}
              <div
                className="relative"
                onMouseEnter={() => {
                  if (!pos.isMobile) setOpenSubmenu("formats");
                }}
                onMouseLeave={() => {
                  if (!pos.isMobile) setOpenSubmenu(null);
                }}
              >
                <button
                  type="button"
                  onClick={() =>
                    setOpenSubmenu((s) => (s === "formats" ? null : "formats"))
                  }
                  className="w-full px-3 py-2.5 sm:py-1.5 flex items-center justify-between hover:bg-slate-100 font-medium text-slate-700 cursor-pointer"
                >
                  <span className="flex items-center gap-2.5">
                    <Table2 className="w-3.5 h-3.5 text-emerald-600" />
                    <span>Formats</span>
                  </span>
                  <ChevronRight
                    className={`w-3.5 h-3.5 text-slate-400 transition-transform ${
                      pos.isMobile && openSubmenu === "formats"
                        ? "rotate-90"
                        : ""
                    }`}
                  />
                </button>

                {openSubmenu === "formats" && (
                  <div
                    className={
                      pos.isMobile
                        ? "mx-2 my-1 rounded-[12px] bg-[#fafaf9] border border-[#ecece9] py-1"
                        : `absolute top-0 w-52 rounded-2xl bg-white border border-slate-200 shadow-2xl py-1.5 z-50 ${
                            pos.flipSubmenuLeft
                              ? "right-full mr-1.5"
                              : "left-full ml-1.5"
                          }`
                    }
                  >
                    {QUICK_FORMATS.map((fmt) => {
                      const Icon = fmt.icon;
                      return (
                        <MenuRow
                          key={fmt.category}
                          icon={
                            <Icon className={`w-3.5 h-3.5 ${fmt.colorClass}`} />
                          }
                          label={fmt.label}
                          onClick={() =>
                            runAndClose(() =>
                              onCreateFormatAt(
                                fmt.category,
                                fmt.preset,
                                worldX,
                                worldY
                              )
                            )
                          }
                        />
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          )}

          {canComment && (
            <div className="py-1 border-b border-slate-100">
              <MenuRow
                icon={<MessageSquarePlus className="w-3.5 h-3.5 text-indigo-600" />}
                label="Comment"
                shortcut="M"
                onClick={() =>
                  runAndClose(() => onCreateCommentAt(worldX, worldY))
                }
              />
            </div>
          )}

          {/* Board & View Controls */}
          <div className="py-1">
            {onOpenCommandPalette && (
              <MenuRow
                icon={<Search className="w-3.5 h-3.5 text-[#555861]" />}
                label="Command palette"
                shortcut="Ctrl+K"
                onClick={() => runAndClose(onOpenCommandPalette)}
              />
            )}

            {onOpenFindReplace && totalWidgetsCount > 0 && (
              <MenuRow
                icon={<Search className="w-3.5 h-3.5 text-[#555861]" />}
                label="Find & replace..."
                shortcut="Ctrl+H"
                onClick={() => runAndClose(onOpenFindReplace)}
              />
            )}

            {canEdit && onClusterStickies && stickiesCount >= 2 && (
              <MenuRow
                icon={<LayoutGrid className="w-3.5 h-3.5 text-[#555861]" />}
                label={`Cluster stickies (${stickiesCount})`}
                onClick={() => runAndClose(onClusterStickies)}
              />
            )}

            {onOpenCursorChat && (
              <MenuRow
                icon={<MessageSquarePlus className="w-3.5 h-3.5 text-[#555861]" />}
                label="Cursor chat"
                shortcut="/"
                onClick={() => runAndClose(onOpenCursorChat)}
              />
            )}

            {canEdit && onImportCsvAt && (
              <MenuRow
                icon={<FileSpreadsheet className="w-3.5 h-3.5 text-[#555861]" />}
                label="Import CSV"
                onClick={() =>
                  runAndClose(() => onImportCsvAt(worldX, worldY))
                }
              />
            )}

            {totalWidgetsCount > 0 && (
              <MenuRow
                icon={<CheckSquare className="w-3.5 h-3.5 text-[#555861]" />}
                label={`Select all (${totalWidgetsCount})`}
                shortcut="Ctrl+A"
                onClick={() => runAndClose(onSelectAll)}
              />
            )}

            {framesCount > 0 && (
              <MenuRow
                icon={<Presentation className="w-3.5 h-3.5 text-[#555861]" />}
                label={`Present (${framesCount})`}
                onClick={() => runAndClose(() => onPresentFrame())}
              />
            )}

            {framesCount > 0 && onCopyPresentationLink && (
              <MenuRow
                icon={<Link2 className="w-3.5 h-3.5 text-[#555861]" />}
                label="Copy presentation link"
                onClick={() => runAndClose(() => onCopyPresentationLink())}
              />
            )}

            {canEdit && framesCount >= 2 && onAutoConnectFramesFlow && (
              <MenuRow
                icon={<Workflow className="w-3.5 h-3.5 text-[#555861]" />}
                label="Auto-connect slides"
                onClick={() => runAndClose(onAutoConnectFramesFlow)}
              />
            )}

            {hasFlowArrows && onToggleShowFlowArrows && (
              <MenuRow
                icon={<Workflow className="w-3.5 h-3.5 text-[#555861]" />}
                label={
                  showFlowArrows ? "Hide flow arrows" : "Show flow arrows"
                }
                onClick={() => runAndClose(onToggleShowFlowArrows)}
              />
            )}

            {canEdit && hasFlowArrows && onClearAllFrameFlows && (
              <MenuRow
                icon={<Unlink className="w-3.5 h-3.5 text-[#555861]" />}
                label="Clear flow arrows"
                onClick={() => runAndClose(onClearAllFrameFlows)}
              />
            )}

            <MenuRow
              icon={<Maximize2 className="w-3.5 h-3.5 text-slate-500" />}
              label="Fit to screen"
              onClick={() => runAndClose(onFitToScreen)}
            />

            <MenuRow
              icon={<ZoomIn className="w-3.5 h-3.5 text-slate-500" />}
              label="Zoom 100%"
              onClick={() => runAndClose(onResetZoom100)}
            />

            {canEdit && (
              <MenuRow
                icon={<Grid3x3 className="w-3.5 h-3.5 text-slate-500" />}
                label={`Grid: ${backgroundStyle}`}
                onClick={() => runAndClose(onCycleBackground)}
              />
            )}

            {onExportPdf && (
              <MenuRow
                icon={<FileText className="w-3.5 h-3.5 text-rose-600" />}
                label="Export PDF"
                onClick={() => runAndClose(onExportPdf)}
              />
            )}

            <MenuRow
              icon={<Download className="w-3.5 h-3.5 text-slate-500" />}
              label="Export PNG"
              onClick={() => runAndClose(onExportPng)}
            />
          </div>
        </>
      )}
    </motion.div>
    </>
  );
}

function MenuRow({
  icon,
  label,
  shortcut,
  danger,
  accent,
  disabled,
  onClick,
}: {
  icon: React.ReactNode;
  label: string;
  shortcut?: string;
  danger?: boolean;
  accent?: boolean;
  disabled?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className={`w-full px-3 py-2.5 sm:py-1.5 flex items-center justify-between gap-3 transition cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
        danger
          ? "text-rose-600 hover:bg-rose-50 font-medium"
          : accent
            ? "text-[#4262ff] hover:bg-[#e8ecff] font-semibold"
            : "text-[#1c1c1e] hover:bg-[#f2f2f3] font-normal"
      }`}
    >
      <span className="flex items-center gap-2.5 min-w-0 truncate">
        <span className="shrink-0">{icon}</span>
        <span className="truncate">{label}</span>
      </span>
      {shortcut && (
        <span className="hidden sm:inline text-[10px] font-mono text-slate-400 shrink-0">
          {shortcut}
        </span>
      )}
    </button>
  );
}
