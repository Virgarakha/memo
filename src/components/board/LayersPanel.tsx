"use client";

import { useMemo, useState } from "react";
import { motion } from "motion/react";
import type { BoardPageDef, CanvasWidget } from "@/types/memo";
import {
  ArrowDown,
  ArrowUp,
  ArrowUpRight,
  Check,
  ChevronDown,
  ChevronRight,
  Code2,
  Columns3,
  Copy,
  Eye,
  EyeOff,
  FileText,
  Folder,
  Frame as FrameIcon,
  GitCompareArrows,
  GitFork,
  Grid2x2,
  Group,
  Hash,
  Image as ImageIcon,
  Layers,
  Lock,
  Map as MapIcon,
  Pencil,
  PenTool,
  Play,
  Plus,
  Search,
  Shapes,
  Smartphone,
  Sparkles,
  StickyNote,
  Table2,
  Trash2,
  Type as TypeIcon,
  Ungroup,
  Unlock,
  Video,
  Vote,
  X,
} from "lucide-react";

interface LayersPanelProps {
  widgets: CanvasWidget[];
  selectedIds: string[];
  canEdit: boolean;
  pages?: BoardPageDef[];
  activePageId?: string;
  widgetCountByPage?: Record<string, number>;
  onSelectPage?: (pageId: string) => void;
  onAddPage?: () => void;
  onRenamePage?: (pageId: string, name: string) => void;
  onDuplicatePage?: (pageId: string) => void;
  onDeletePage?: (pageId: string) => void;
  onSelectLayerIds: (ids: string[], focusCamera?: boolean) => void;
  onRenameLayer: (widgetId: string, newName: string) => void;
  onRenameGroup: (groupId: string, newName: string) => void;
  onToggleHidden: (widgetIds: string[], nextHidden: boolean) => void;
  onToggleLock: (widgetIds: string[], nextLocked: boolean) => void;
  onReorderLayerStep: (widgetId: string, direction: "up" | "down") => void;
  onReparentLayersToFrame: (
    widgetIds: string[],
    targetFrameId: string | null
  ) => void;
  onWrapSelectionInFrame: () => void;
  onGroupSelected: () => void;
  onUngroupOrUnframeSelected: () => void;
  onClose: () => void;
}

function LayerTypeIcon({ type }: { type: CanvasWidget["type"] }) {
  const cls = "w-3.5 h-3.5 text-[#656871] shrink-0";
  switch (type) {
    case "frame":
      return <Hash className="w-3.5 h-3.5 text-[#4262ff] shrink-0" />;
    case "text":
      return <TypeIcon className={cls} />;
    case "shape":
      return <Shapes className={cls} />;
    case "sticky":
      return <StickyNote className={cls} />;
    case "image":
      return <ImageIcon className={cls} />;
    case "connector":
      return <ArrowUpRight className={cls} />;
    case "pen":
      return <PenTool className={cls} />;
    case "embed":
      return <Code2 className={cls} />;
    case "table":
      return <Table2 className={cls} />;
    case "kanban":
      return <Columns3 className={cls} />;
    case "doc":
      return <FileText className={cls} />;
    case "prototype":
      return <Smartphone className={cls} />;
    case "timeline":
      return <GitCompareArrows className={cls} />;
    case "matrix":
      return <Grid2x2 className={cls} />;
    case "journey":
      return <MapIcon className={cls} />;
    case "engage":
      return <Vote className={cls} />;
    case "talktrack":
      return <Video className={cls} />;
    case "flow":
      return <Sparkles className={cls} />;
    case "diagram":
      return <GitFork className={cls} />;
    case "code":
      return <Code2 className={cls} />;
    case "artifact":
      return <Play className="w-3.5 h-3.5 text-[#3859ff] shrink-0" />;
    case "chart":
      return <Grid2x2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />;
    case "gantt":
      return <GitCompareArrows className="w-3.5 h-3.5 text-[#3859ff] shrink-0" />;
    case "db_table":
      return <Table2 className="w-3.5 h-3.5 text-[#3859ff] shrink-0" />;
    case "sticker":
      return <Sparkles className={cls} />;
    default:
      return <Layers className={cls} />;
  }
}

export function getWidgetDisplayLayerName(w: CanvasWidget): string {
  if (w.style.layerName?.trim()) return w.style.layerName.trim();
  const firstLine = (w.content || "")
    .split("\n")
    .map((ln) => ln.trim())
    .find(Boolean);
  if (firstLine) {
    return firstLine.length > 34 ? `${firstLine.slice(0, 34)}…` : firstLine;
  }
  switch (w.type) {
    case "frame":
      return "Frame";
    case "text":
      return "Text";
    case "shape":
      return `Shape (${w.style.variant || "rounded"})`;
    case "sticky":
      return "Sticky Note";
    case "image":
      return "Image";
    case "connector":
      return "Connector";
    case "pen":
      return "Vector Stroke";
    case "embed":
      return `Embed (${w.style.embedData?.provider || "media"})`;
    default:
      return w.type.charAt(0).toUpperCase() + w.type.slice(1);
  }
}

type GroupOrLeafEntry =
  | {
      kind: "group";
      groupId: string;
      groupName: string;
      maxZ: number;
      members: CanvasWidget[];
    }
  | {
      kind: "leaf";
      widget: CanvasWidget;
      maxZ: number;
    };

function buildGroupedEntries(items: CanvasWidget[]): GroupOrLeafEntry[] {
  const byGroup = new Map<string, CanvasWidget[]>();
  const ungrouped: CanvasWidget[] = [];

  for (const w of items) {
    const gid = w.style.groupId;
    if (gid) {
      const list = byGroup.get(gid) ?? [];
      list.push(w);
      byGroup.set(gid, list);
    } else {
      ungrouped.push(w);
    }
  }

  const entries: GroupOrLeafEntry[] = [];

  byGroup.forEach((members, groupId) => {
    const sortedMembers = [...members].sort((a, b) => b.z_index - a.z_index);
    const maxZ = sortedMembers.reduce((m, w) => Math.max(m, w.z_index), 0);
    const customName =
      sortedMembers.find((m) => m.style.groupName?.trim())?.style.groupName ||
      "Group";
    entries.push({
      kind: "group",
      groupId,
      groupName: customName,
      maxZ,
      members: sortedMembers,
    });
  });

  for (const w of ungrouped) {
    entries.push({
      kind: "leaf",
      widget: w,
      maxZ: w.z_index,
    });
  }

  // Figma Layers order: topmost z_index appears at the TOP of the Layers tree
  return entries.sort((a, b) => b.maxZ - a.maxZ);
}

export default function LayersPanel({
  widgets,
  selectedIds,
  canEdit,
  pages = [],
  activePageId = "main",
  widgetCountByPage = {},
  onSelectPage,
  onAddPage,
  onRenamePage,
  onDuplicatePage,
  onDeletePage,
  onSelectLayerIds,
  onRenameLayer,
  onRenameGroup,
  onToggleHidden,
  onToggleLock,
  onReorderLayerStep,
  onReparentLayersToFrame,
  onWrapSelectionInFrame,
  onGroupSelected,
  onUngroupOrUnframeSelected,
  onClose,
}: LayersPanelProps) {
  const [search, setSearch] = useState("");
  const [pagesExpanded, setPagesExpanded] = useState(true);
  const [renamingPageId, setRenamingPageId] = useState<string | null>(null);
  const [renamingPageDraft, setRenamingPageDraft] = useState("");
  const [collapsedIds, setCollapsedIds] = useState<Set<string>>(
    () => new Set()
  );
  const [renamingTarget, setRenamingTarget] = useState<{
    kind: "widget" | "group";
    id: string;
    draft: string;
  } | null>(null);
  const [dragOverFrameId, setDragOverFrameId] = useState<
    string | "ROOT" | null
  >(null);

  const selectedSet = useMemo(() => new Set(selectedIds), [selectedIds]);

  const { frameNodes, rootEntries } = useMemo(() => {
    const q = search.trim().toLowerCase();
    const allFrames = widgets
      .filter((w) => w.type === "frame")
      .sort((a, b) => b.z_index - a.z_index || a.y - b.y);
    const frameIdSet = new Set(allFrames.map((f) => f.id));

    const childrenByFrame = new Map<string, CanvasWidget[]>();
    allFrames.forEach((f) => childrenByFrame.set(f.id, []));

    const rootOrphans: CanvasWidget[] = [];

    for (const w of widgets) {
      if (w.type === "frame") continue;
      if (w.parent_frame_id && frameIdSet.has(w.parent_frame_id)) {
        childrenByFrame.get(w.parent_frame_id)!.push(w);
      } else {
        rootOrphans.push(w);
      }
    }

    const matchesSearch = (w: CanvasWidget) => {
      if (!q) return true;
      return (
        getWidgetDisplayLayerName(w).toLowerCase().includes(q) ||
        w.type.toLowerCase().includes(q) ||
        (w.content || "").toLowerCase().includes(q)
      );
    };

    const builtFrames = allFrames
      .map((frame) => {
        const rawChildren = childrenByFrame.get(frame.id) ?? [];
        const filteredChildren = q
          ? rawChildren.filter(matchesSearch)
          : rawChildren;
        const keepFrame = !q || matchesSearch(frame) || filteredChildren.length > 0;
        return {
          frame,
          childCount: rawChildren.length,
          entries: buildGroupedEntries(
            q && matchesSearch(frame) && filteredChildren.length === 0
              ? rawChildren
              : filteredChildren
          ),
          keep: keepFrame,
        };
      })
      .filter((f) => f.keep);

    const filteredOrphans = q ? rootOrphans.filter(matchesSearch) : rootOrphans;

    return {
      frameNodes: builtFrames,
      rootEntries: buildGroupedEntries(filteredOrphans),
    };
  }, [search, widgets]);

  function toggleCollapse(id: string) {
    setCollapsedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function commitRename() {
    if (!renamingTarget) return;
    const clean = renamingTarget.draft.trim();
    if (clean) {
      if (renamingTarget.kind === "widget") {
        onRenameLayer(renamingTarget.id, clean);
      } else {
        onRenameGroup(renamingTarget.id, clean);
      }
    }
    setRenamingTarget(null);
  }

  function handleRowClick(
    e: React.MouseEvent,
    targetIds: string[],
    focusCamera = false
  ) {
    if (e.shiftKey || e.metaKey || e.ctrlKey) {
      const allAlreadyIn = targetIds.every((id) => selectedSet.has(id));
      if (allAlreadyIn) {
        onSelectLayerIds(
          selectedIds.filter((id) => !targetIds.includes(id)),
          false
        );
      } else {
        onSelectLayerIds(
          Array.from(new Set([...selectedIds, ...targetIds])),
          false
        );
      }
      return;
    }
    onSelectLayerIds(targetIds, focusCamera);
  }

  function renderLeafRow(w: CanvasWidget, depthPx: number) {
    const isSelected = selectedSet.has(w.id);
    const isHidden = Boolean(w.style.hidden);
    const isRenaming =
      renamingTarget?.kind === "widget" && renamingTarget.id === w.id;

    return (
      <div
        key={w.id}
        draggable={canEdit && !w.is_locked && !isRenaming}
        onDragStart={(e) => {
          const dragIds = isSelected ? selectedIds : [w.id];
          e.dataTransfer.setData(
            "application/x-memo-layer-ids",
            JSON.stringify(dragIds)
          );
          e.dataTransfer.effectAllowed = "move";
        }}
        onClick={(e) => handleRowClick(e, [w.id])}
        onDoubleClick={(e) => {
          e.stopPropagation();
          if (!canEdit || w.is_locked) {
            onSelectLayerIds([w.id], true);
            return;
          }
          setRenamingTarget({
            kind: "widget",
            id: w.id,
            draft: getWidgetDisplayLayerName(w),
          });
        }}
        style={{ paddingLeft: depthPx }}
        className={`group flex items-center justify-between gap-1.5 pr-2 py-1.5 rounded-lg text-xs transition cursor-pointer ${
          isSelected
            ? "bg-[#e8ecff] text-[#050038] font-semibold"
            : "text-[#1c1c1e] hover:bg-[#f3f4f8]"
        } ${isHidden ? "opacity-45" : ""}`}
      >
        <div className="flex items-center gap-2 min-w-0 flex-1">
          <LayerTypeIcon type={w.type} />
          {isRenaming ? (
            <input
              type="text"
              autoFocus
              value={renamingTarget.draft}
              onClick={(e) => e.stopPropagation()}
              onChange={(e) =>
                setRenamingTarget({ ...renamingTarget, draft: e.target.value })
              }
              onBlur={commitRename}
              onKeyDown={(e) => {
                e.stopPropagation();
                if (e.key === "Enter") commitRename();
                if (e.key === "Escape") setRenamingTarget(null);
              }}
              className="w-full px-1.5 py-0.5 rounded bg-white border border-[#4262ff] text-xs font-medium focus:outline-none select-text"
            />
          ) : (
            <span className="truncate">{getWidgetDisplayLayerName(w)}</span>
          )}
        </div>

        {/* Layer Hover & Active Quick Controls (Reorder, Hide, Lock) */}
        {canEdit && !isRenaming && (
          <div
            onClick={(e) => e.stopPropagation()}
            className={`flex items-center gap-0.5 shrink-0 ${
              isHidden || w.is_locked
                ? "opacity-100"
                : "opacity-0 group-hover:opacity-100"
            } transition-opacity`}
          >
            <button
              type="button"
              onClick={() => onReorderLayerStep(w.id, "up")}
              title="Naikkan urutan layer"
              className="p-0.5 rounded hover:bg-black/8 text-slate-500 cursor-pointer"
            >
              <ArrowUp className="w-3 h-3" />
            </button>
            <button
              type="button"
              onClick={() => onReorderLayerStep(w.id, "down")}
              title="Move layer down"
              className="p-0.5 rounded hover:bg-black/8 text-slate-500 cursor-pointer"
            >
              <ArrowDown className="w-3 h-3" />
            </button>
            <button
              type="button"
              onClick={() => onToggleHidden([w.id], !isHidden)}
              title={isHidden ? "Show Layer" : "Hide Layer"}
              className="p-0.5 rounded hover:bg-black/8 text-slate-500 cursor-pointer"
            >
              {isHidden ? (
                <EyeOff className="w-3 h-3 text-rose-500" />
              ) : (
                <Eye className="w-3 h-3" />
              )}
            </button>
            <button
              type="button"
              onClick={() => onToggleLock([w.id], !w.is_locked)}
              title={w.is_locked ? "Unlock Layer" : "Lock Layer"}
              className="p-0.5 rounded hover:bg-black/8 text-slate-500 cursor-pointer"
            >
              {w.is_locked ? (
                <Lock className="w-3 h-3 text-amber-600" />
              ) : (
                <Unlock className="w-3 h-3" />
              )}
            </button>
          </div>
        )}
      </div>
    );
  }

  function renderEntry(entry: GroupOrLeafEntry, baseDepthPx: number) {
    if (entry.kind === "leaf") {
      return renderLeafRow(entry.widget, baseDepthPx);
    }

    const memberIds = entry.members.map((m) => m.id);
    const allSelected =
      memberIds.length > 0 && memberIds.every((id) => selectedSet.has(id));
    const someSelected = memberIds.some((id) => selectedSet.has(id));
    const allHidden = entry.members.every((m) => Boolean(m.style.hidden));
    const allLocked = entry.members.every((m) => m.is_locked);
    const isCollapsed = collapsedIds.has(`grp:${entry.groupId}`);
    const isRenaming =
      renamingTarget?.kind === "group" && renamingTarget.id === entry.groupId;

    return (
      <div key={`grp:${entry.groupId}`} className="space-y-0.5">
        <div
          draggable={canEdit && !allLocked && !isRenaming}
          onDragStart={(e) => {
            e.dataTransfer.setData(
              "application/x-memo-layer-ids",
              JSON.stringify(memberIds)
            );
            e.dataTransfer.effectAllowed = "move";
          }}
          onClick={(e) => handleRowClick(e, memberIds)}
          onDoubleClick={(e) => {
            e.stopPropagation();
            if (!canEdit) return;
            setRenamingTarget({
              kind: "group",
              id: entry.groupId,
              draft: entry.groupName,
            });
          }}
          style={{ paddingLeft: Math.max(4, baseDepthPx - 12) }}
          className={`group flex items-center justify-between gap-1.5 pr-2 py-1.5 rounded-lg text-xs transition cursor-pointer ${
            allSelected
              ? "bg-[#ede9fe] text-[#4c1d95] font-bold"
              : someSelected
                ? "bg-[#f5f3ff] text-[#5b21b6] font-semibold"
                : "text-[#1c1c1e] hover:bg-[#f3f4f8] font-medium"
          } ${allHidden ? "opacity-45" : ""}`}
        >
          <div className="flex items-center gap-1.5 min-w-0 flex-1">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                toggleCollapse(`grp:${entry.groupId}`);
              }}
              className="p-0.5 rounded hover:bg-black/8 text-slate-500 cursor-pointer"
            >
              {isCollapsed ? (
                <ChevronRight className="w-3 h-3" />
              ) : (
                <ChevronDown className="w-3 h-3" />
              )}
            </button>
            <Folder className="w-3.5 h-3.5 text-violet-600 shrink-0" />
            {isRenaming ? (
              <input
                type="text"
                autoFocus
                value={renamingTarget.draft}
                onClick={(e) => e.stopPropagation()}
                onChange={(e) =>
                  setRenamingTarget({
                    ...renamingTarget,
                    draft: e.target.value,
                  })
                }
                onBlur={commitRename}
                onKeyDown={(e) => {
                  e.stopPropagation();
                  if (e.key === "Enter") commitRename();
                  if (e.key === "Escape") setRenamingTarget(null);
                }}
                className="w-full px-1.5 py-0.5 rounded bg-white border border-violet-500 text-xs focus:outline-none select-text"
              />
            ) : (
              <span className="truncate">
                {entry.groupName}{" "}
                <span className="text-[10px] text-slate-400 font-normal">
                  ({entry.members.length})
                </span>
              </span>
            )}
          </div>

          {canEdit && !isRenaming && (
            <div
              onClick={(e) => e.stopPropagation()}
              className={`flex items-center gap-0.5 shrink-0 ${
                allHidden || allLocked
                  ? "opacity-100"
                  : "opacity-0 group-hover:opacity-100"
              } transition-opacity`}
            >
              <button
                type="button"
                onClick={() => onToggleHidden(memberIds, !allHidden)}
                title={allHidden ? "Show Group" : "Hide Group"}
                className="p-0.5 rounded hover:bg-black/8 text-slate-500 cursor-pointer"
              >
                {allHidden ? (
                  <EyeOff className="w-3 h-3 text-rose-500" />
                ) : (
                  <Eye className="w-3 h-3" />
                )}
              </button>
              <button
                type="button"
                onClick={() => onToggleLock(memberIds, !allLocked)}
                title={allLocked ? "Unlock Group" : "Lock Group"}
                className="p-0.5 rounded hover:bg-black/8 text-slate-500 cursor-pointer"
              >
                {allLocked ? (
                  <Lock className="w-3 h-3 text-amber-600" />
                ) : (
                  <Unlock className="w-3 h-3" />
                )}
              </button>
            </div>
          )}
        </div>

        {!isCollapsed && (
          <div className="border-l border-violet-200/80 ml-4 space-y-0.5">
            {entry.members.map((m) => renderLeafRow(m, baseDepthPx + 8))}
          </div>
        )}
      </div>
    );
  }

  return (
    <motion.aside
      initial={{ opacity: 0, x: -16 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: -14 }}
      transition={{ type: "spring", stiffness: 460, damping: 34 }}
      onPointerDown={(e) => e.stopPropagation()}
      onWheel={(e) => e.stopPropagation()}
      onContextMenu={(e) => e.stopPropagation()}
      className="absolute left-2 sm:left-3 top-14 sm:top-16 bottom-14 sm:bottom-16 w-[min(260px,calc(100vw-16px))] z-40 sm:z-30 rounded-[12px] bg-white border border-[#e4e4e0] shadow-[0_12px_32px_rgba(15,23,42,0.14)] flex flex-col overflow-hidden select-none"
    >
      <div className="px-3 h-10 border-b border-[#ecece9] flex items-center justify-between gap-2 bg-[#fafaf9]">
        <div className="flex items-center gap-1.5">
          <span className="text-xs font-semibold text-[#1c1c1e]">Layers</span>
          <span className="text-[11px] text-[#8e8e93] tabular-nums">
            {widgets.length}
          </span>
        </div>

        <div className="flex items-center gap-0.5">
          {canEdit && (
            <>
              <button
                type="button"
                disabled={selectedIds.length === 0}
                onClick={onWrapSelectionInFrame}
                title="Wrap selection in frame (Ctrl+Alt+G)"
                className="w-6.5 h-6.5 rounded-[5px] hover:bg-[#f2f2f0] flex items-center justify-center text-[#555861] disabled:opacity-30 cursor-pointer"
              >
                <FrameIcon className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                disabled={selectedIds.length < 2}
                onClick={onGroupSelected}
                title="Group selection (Ctrl+G)"
                className="w-6.5 h-6.5 rounded-[5px] hover:bg-[#f2f2f0] flex items-center justify-center text-[#555861] disabled:opacity-30 cursor-pointer"
              >
                <Group className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                disabled={selectedIds.length === 0}
                onClick={onUngroupOrUnframeSelected}
                title="Unframe / ungroup (Ctrl+Shift+G)"
                className="w-6.5 h-6.5 rounded-[5px] hover:bg-[#f2f2f0] flex items-center justify-center text-[#555861] disabled:opacity-30 cursor-pointer"
              >
                <Ungroup className="w-3.5 h-3.5" />
              </button>
            </>
          )}
          <button
            type="button"
            onClick={onClose}
            title="Close"
            className="w-6.5 h-6.5 rounded-[5px] hover:bg-[#f2f2f0] flex items-center justify-center text-[#8e8e93] hover:text-[#1c1c1e] cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {pages.length > 0 && onSelectPage && (
        <div className="border-b border-[#ecece9] bg-[#fcfcfb]">
          <div className="px-2.5 py-1.5 flex items-center justify-between">
            <button
              type="button"
              onClick={() => setPagesExpanded((v) => !v)}
              className="flex items-center gap-1 text-[10.5px] font-semibold uppercase tracking-wider text-[#656871] hover:text-[#1c1c1e] cursor-pointer"
            >
              {pagesExpanded ? (
                <ChevronDown className="w-3 h-3" />
              ) : (
                <ChevronRight className="w-3 h-3" />
              )}
              <span>Pages ({pages.length})</span>
            </button>
            {canEdit && onAddPage && (
              <button
                type="button"
                onClick={onAddPage}
                title="Add new page"
                className="w-5.5 h-5.5 rounded-[5px] hover:bg-[#eeeeeb] text-[#555861] hover:text-[#1c1c1e] flex items-center justify-center cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
          {pagesExpanded && (
            <div className="px-1.5 pb-1.5 max-h-36 overflow-y-auto space-y-0.5">
              {pages.map((pg) => {
                const isActive = pg.id === activePageId;
                const isRen = renamingPageId === pg.id;
                const count = widgetCountByPage[pg.id] ?? 0;
                return (
                  <div
                    key={pg.id}
                    className={`group flex items-center justify-between gap-1 px-2 py-1 rounded-[6px] text-xs transition ${
                      isActive
                        ? "bg-[#eef2ff] text-[#3859ff] font-semibold"
                        : "text-[#3a3d45] hover:bg-[#f2f2ef]"
                    }`}
                  >
                    {isRen ? (
                      <input
                        type="text"
                        autoFocus
                        value={renamingPageDraft}
                        onChange={(e) => setRenamingPageDraft(e.target.value)}
                        onBlur={() => {
                          if (renamingPageDraft.trim() && onRenamePage) {
                            onRenamePage(pg.id, renamingPageDraft.trim());
                          }
                          setRenamingPageId(null);
                        }}
                        onKeyDown={(e) => {
                          e.stopPropagation();
                          if (e.key === "Enter") {
                            if (renamingPageDraft.trim() && onRenamePage) {
                              onRenamePage(pg.id, renamingPageDraft.trim());
                            }
                            setRenamingPageId(null);
                          }
                          if (e.key === "Escape") setRenamingPageId(null);
                        }}
                        className="flex-1 min-w-0 px-1 py-0.2 rounded bg-white border border-[#3859ff] text-xs text-[#1c1c1e] focus:outline-none select-text"
                      />
                    ) : (
                      <button
                        type="button"
                        onClick={() => onSelectPage(pg.id)}
                        className="flex items-center gap-1.5 min-w-0 flex-1 text-left cursor-pointer"
                      >
                        {isActive ? (
                          <Check className="w-3 h-3 shrink-0" />
                        ) : (
                          <span className="w-3 shrink-0" />
                        )}
                        <span className="truncate">{pg.name}</span>
                        <span className="text-[10px] opacity-60 tabular-nums shrink-0">
                          {count}
                        </span>
                      </button>
                    )}

                    {canEdit && !isRen && (
                      <div className="flex items-center gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity shrink-0">
                        {onRenamePage && (
                          <button
                            type="button"
                            title="Rename page"
                            onClick={() => {
                              setRenamingPageId(pg.id);
                              setRenamingPageDraft(pg.name);
                            }}
                            className="p-0.5 rounded hover:bg-black/8 text-[#656871] cursor-pointer"
                          >
                            <Pencil className="w-2.5 h-2.5" />
                          </button>
                        )}
                        {onDuplicatePage && (
                          <button
                            type="button"
                            title="Duplicate page"
                            onClick={() => onDuplicatePage(pg.id)}
                            className="p-0.5 rounded hover:bg-black/8 text-[#656871] cursor-pointer"
                          >
                            <Copy className="w-2.5 h-2.5" />
                          </button>
                        )}
                        {onDeletePage && pages.length > 1 && (
                          <button
                            type="button"
                            title="Delete page"
                            onClick={() => onDeletePage(pg.id)}
                            className="p-0.5 rounded hover:bg-rose-50 text-[#656871] hover:text-rose-600 cursor-pointer"
                          >
                            <Trash2 className="w-2.5 h-2.5" />
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      <div className="p-2 border-b border-[#ecece9]">
        <div className="relative">
          <Search className="w-3.5 h-3.5 text-[#8e8e93] absolute left-2.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={(e) => e.stopPropagation()}
            placeholder="Filter layers..."
            className="w-full h-7.5 pl-8 pr-2.5 rounded-[6px] bg-[#f4f4f2] border border-transparent focus:bg-white focus:border-[#4262ff] text-xs text-[#1c1c1e] focus:outline-none select-text"
          />
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-1.5 space-y-0.5">
        {widgets.length === 0 ? (
          <div className="py-10 px-4 text-center text-xs text-[#8e8e93]">
            No layers on this board yet.
          </div>
        ) : (
          <>
            {/* 1. FRAME CONTAINERS (Figma Top-Level # Frames) */}
            {frameNodes.map(({ frame, childCount, entries }) => {
              const isSelected = selectedSet.has(frame.id);
              const isCollapsed = collapsedIds.has(frame.id);
              const isHidden = Boolean(frame.style.hidden);
              const isRenaming =
                renamingTarget?.kind === "widget" &&
                renamingTarget.id === frame.id;
              const isDropTarget = dragOverFrameId === frame.id;

              return (
                <div key={frame.id} className="space-y-0.5">
                  <div
                    onDragOver={(e) => {
                      if (!canEdit) return;
                      if (
                        Array.from(e.dataTransfer.types).includes(
                          "application/x-memo-layer-ids"
                        )
                      ) {
                        e.preventDefault();
                        setDragOverFrameId(frame.id);
                      }
                    }}
                    onDragLeave={() => {
                      if (dragOverFrameId === frame.id) {
                        setDragOverFrameId(null);
                      }
                    }}
                    onDrop={(e) => {
                      e.preventDefault();
                      setDragOverFrameId(null);
                      if (!canEdit) return;
                      try {
                        const raw = e.dataTransfer.getData(
                          "application/x-memo-layer-ids"
                        );
                        const ids = JSON.parse(raw) as string[];
                        if (Array.isArray(ids) && ids.length > 0) {
                          onReparentLayersToFrame(
                            ids.filter((id) => id !== frame.id),
                            frame.id
                          );
                        }
                      } catch {
                        // Ignore malformed drag payload
                      }
                    }}
                    onClick={(e) => handleRowClick(e, [frame.id])}
                    onDoubleClick={(e) => {
                      e.stopPropagation();
                      if (!canEdit || frame.is_locked) {
                        onSelectLayerIds([frame.id], true);
                        return;
                      }
                      setRenamingTarget({
                        kind: "widget",
                        id: frame.id,
                        draft: getWidgetDisplayLayerName(frame),
                      });
                    }}
                    className={`group flex items-center justify-between gap-1.5 px-2 py-1.5 rounded-lg text-xs transition cursor-pointer ${
                      isDropTarget
                        ? "ring-2 ring-[#4262ff] bg-[#eef2ff]"
                        : isSelected
                          ? "bg-[#4262ff] text-white font-bold"
                          : "text-[#050038] hover:bg-[#eef2ff]/60 font-bold"
                    } ${isHidden ? "opacity-45" : ""}`}
                  >
                    <div className="flex items-center gap-1.5 min-w-0 flex-1">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          toggleCollapse(frame.id);
                        }}
                        className={`p-0.5 rounded cursor-pointer ${
                          isSelected
                            ? "hover:bg-white/20 text-white"
                            : "hover:bg-black/8 text-slate-500"
                        }`}
                      >
                        {isCollapsed ? (
                          <ChevronRight className="w-3 h-3" />
                        ) : (
                          <ChevronDown className="w-3 h-3" />
                        )}
                      </button>
                      <Hash
                        className={`w-3.5 h-3.5 shrink-0 ${
                          isSelected ? "text-white" : "text-[#4262ff]"
                        }`}
                      />
                      {isRenaming ? (
                        <input
                          type="text"
                          autoFocus
                          value={renamingTarget.draft}
                          onClick={(e) => e.stopPropagation()}
                          onChange={(e) =>
                            setRenamingTarget({
                              ...renamingTarget,
                              draft: e.target.value,
                            })
                          }
                          onBlur={commitRename}
                          onKeyDown={(e) => {
                            e.stopPropagation();
                            if (e.key === "Enter") commitRename();
                            if (e.key === "Escape") setRenamingTarget(null);
                          }}
                          className="w-full px-1.5 py-0.5 rounded bg-white text-[#050038] border border-[#4262ff] text-xs font-semibold focus:outline-none select-text"
                        />
                      ) : (
                        <span className="truncate">
                          {getWidgetDisplayLayerName(frame)}{" "}
                          <span
                            className={`text-[10px] font-normal ${
                              isSelected ? "text-indigo-100" : "text-slate-400"
                            }`}
                          >
                            ({childCount})
                          </span>
                        </span>
                      )}
                    </div>

                    {canEdit && !isRenaming && (
                      <div
                        onClick={(e) => e.stopPropagation()}
                        className={`flex items-center gap-0.5 shrink-0 ${
                          isHidden || frame.is_locked
                            ? "opacity-100"
                            : "opacity-0 group-hover:opacity-100"
                        } transition-opacity`}
                      >
                        <button
                          type="button"
                          onClick={() => onToggleHidden([frame.id], !isHidden)}
                          title={
                            isHidden ? "Show Frame" : "Hide Frame"
                          }
                          className={`p-0.5 rounded cursor-pointer ${
                            isSelected
                              ? "hover:bg-white/20 text-white"
                              : "hover:bg-black/8 text-slate-500"
                          }`}
                        >
                          {isHidden ? (
                            <EyeOff className="w-3 h-3" />
                          ) : (
                            <Eye className="w-3 h-3" />
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            onToggleLock([frame.id], !frame.is_locked)
                          }
                          title={frame.is_locked ? "Unlock Frame" : "Lock Frame"}
                          className={`p-0.5 rounded cursor-pointer ${
                            isSelected
                              ? "hover:bg-white/20 text-white"
                              : "hover:bg-black/8 text-slate-500"
                          }`}
                        >
                          {frame.is_locked ? (
                            <Lock className="w-3 h-3" />
                          ) : (
                            <Unlock className="w-3 h-3" />
                          )}
                        </button>
                      </div>
                    )}
                  </div>

                  {!isCollapsed && entries.length > 0 && (
                    <div className="border-l border-[#dce2f5] ml-3.5 space-y-0.5 py-0.5">
                      {entries.map((entry) => renderEntry(entry, 14))}
                    </div>
                  )}
                </div>
              );
            })}

            {/* 2. ROOT CANVAS LAYERS (Outside Any Frame — Drop here to detach from Frame!) */}
            {(rootEntries.length > 0 || frameNodes.length > 0) && (
              <div
                onDragOver={(e) => {
                  if (!canEdit) return;
                  if (
                    Array.from(e.dataTransfer.types).includes(
                      "application/x-memo-layer-ids"
                    )
                  ) {
                    e.preventDefault();
                    setDragOverFrameId("ROOT");
                  }
                }}
                onDragLeave={() => {
                  if (dragOverFrameId === "ROOT") setDragOverFrameId(null);
                }}
                onDrop={(e) => {
                  e.preventDefault();
                  setDragOverFrameId(null);
                  if (!canEdit) return;
                  try {
                    const raw = e.dataTransfer.getData(
                      "application/x-memo-layer-ids"
                    );
                    const ids = JSON.parse(raw) as string[];
                    if (Array.isArray(ids) && ids.length > 0) {
                      onReparentLayersToFrame(ids, null);
                    }
                  } catch {
                    // Ignore malformed drag payload
                  }
                }}
                className={`pt-1.5 mt-1 border-t border-[#ecece8] rounded-lg transition ${
                  dragOverFrameId === "ROOT"
                    ? "bg-[#eef2ff]/60 ring-1 ring-dashed ring-[#4262ff]"
                    : ""
                }`}
              >
                {frameNodes.length > 0 && (
                  <p className="px-2 pb-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    Canvas Layers ({rootEntries.length})
                  </p>
                )}
                <div className="space-y-0.5">
                  {rootEntries.map((entry) => renderEntry(entry, 10))}
                </div>
              </div>
            )}
          </>
        )}
      </div>

      <div className="px-3 py-1.5 border-t border-[#ecece9] bg-[#fafaf9] text-[11px] text-[#6e6e73] flex items-center justify-between">
        <span>Double-click to rename</span>
        <span className="font-mono text-[10px] text-[#8e8e93]">Alt+1</span>
      </div>
    </motion.aside>
  );
}
