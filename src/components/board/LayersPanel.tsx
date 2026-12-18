"use client";

import { useMemo, useState } from "react";
import { motion } from "motion/react";
import type { CanvasWidget } from "@/types/memo";
import {
  ArrowDown,
  ArrowUp,
  ArrowUpRight,
  ChevronDown,
  ChevronRight,
  Code2,
  Columns3,
  Eye,
  EyeOff,
  FileText,
  Folder,
  Frame as FrameIcon,
  GitCompareArrows,
  Grid2x2,
  Group,
  Hash,
  Image as ImageIcon,
  Layers,
  Lock,
  Map as MapIcon,
  PenTool,
  Search,
  Shapes,
  Smartphone,
  Sparkles,
  StickyNote,
  Table2,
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
  switch (type) {
    case "frame":
      return <Hash className="w-3.5 h-3.5 text-[#4262ff] shrink-0" />;
    case "text":
      return <TypeIcon className="w-3.5 h-3.5 text-slate-700 shrink-0" />;
    case "shape":
      return <Shapes className="w-3.5 h-3.5 text-indigo-600 shrink-0" />;
    case "sticky":
      return <StickyNote className="w-3.5 h-3.5 text-amber-500 shrink-0" />;
    case "image":
      return <ImageIcon className="w-3.5 h-3.5 text-sky-600 shrink-0" />;
    case "connector":
      return <ArrowUpRight className="w-3.5 h-3.5 text-slate-500 shrink-0" />;
    case "pen":
      return <PenTool className="w-3.5 h-3.5 text-slate-600 shrink-0" />;
    case "embed":
      return <Code2 className="w-3.5 h-3.5 text-rose-600 shrink-0" />;
    case "table":
      return <Table2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />;
    case "kanban":
      return <Columns3 className="w-3.5 h-3.5 text-sky-600 shrink-0" />;
    case "doc":
      return <FileText className="w-3.5 h-3.5 text-blue-600 shrink-0" />;
    case "prototype":
      return <Smartphone className="w-3.5 h-3.5 text-violet-600 shrink-0" />;
    case "timeline":
      return <GitCompareArrows className="w-3.5 h-3.5 text-teal-600 shrink-0" />;
    case "matrix":
      return <Grid2x2 className="w-3.5 h-3.5 text-amber-600 shrink-0" />;
    case "journey":
      return <MapIcon className="w-3.5 h-3.5 text-indigo-600 shrink-0" />;
    case "engage":
      return <Vote className="w-3.5 h-3.5 text-rose-600 shrink-0" />;
    case "talktrack":
      return <Video className="w-3.5 h-3.5 text-teal-600 shrink-0" />;
    case "flow":
      return <Sparkles className="w-3.5 h-3.5 text-purple-600 shrink-0" />;
    default:
      return <Layers className="w-3.5 h-3.5 text-slate-500 shrink-0" />;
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
              title="Turunkan urutan layer"
              className="p-0.5 rounded hover:bg-black/8 text-slate-500 cursor-pointer"
            >
              <ArrowDown className="w-3 h-3" />
            </button>
            <button
              type="button"
              onClick={() => onToggleHidden([w.id], !isHidden)}
              title={isHidden ? "Tampilkan Layer" : "Sembunyikan Layer"}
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
                title={allHidden ? "Tampilkan Group" : "Sembunyikan Group"}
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
      className="absolute left-3 top-17 bottom-16 w-68 z-30 rounded-[16px] miro-popover flex flex-col overflow-hidden select-none"
    >
      {/* Top Figma Layers Header */}
      <div className="px-3.5 py-2.5 border-b border-[#ecece8] flex items-center justify-between gap-2 bg-[#fafbfe]">
        <div className="flex items-center gap-2">
          <Layers className="w-4 h-4 text-[#4262ff]" />
          <span className="text-xs font-bold text-[#050038]">Layers</span>
          <span className="px-1.5 py-0.2 rounded-full bg-[#eef2ff] text-[#4262ff] text-[10px] font-bold">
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
                title="Add Frame dari pilihan (Ctrl+Alt+G)"
                className="p-1.5 rounded-lg hover:bg-[#eef2ff] text-[#4262ff] disabled:opacity-30 cursor-pointer"
              >
                <FrameIcon className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                disabled={selectedIds.length < 2}
                onClick={onGroupSelected}
                title="Group pilihan (Ctrl+G)"
                className="p-1.5 rounded-lg hover:bg-violet-50 text-violet-600 disabled:opacity-30 cursor-pointer"
              >
                <Group className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                disabled={selectedIds.length === 0}
                onClick={onUngroupOrUnframeSelected}
                title="Unframe / Ungroup (Ctrl+Shift+G)"
                className="p-1.5 rounded-lg hover:bg-amber-50 text-amber-700 disabled:opacity-30 cursor-pointer"
              >
                <Ungroup className="w-3.5 h-3.5" />
              </button>
            </>
          )}
          <button
            type="button"
            onClick={onClose}
            title="Tutup Layers Panel"
            className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-400 hover:text-slate-700 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Layer Search Bar */}
      <div className="p-2 border-b border-[#ecece8]">
        <div className="relative">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={(e) => e.stopPropagation()}
            placeholder="Filter frame, group, layer..."
            className="w-full pl-8 pr-3 py-1.5 rounded-lg bg-[#f4f5f8] border border-transparent focus:bg-white focus:border-[#4262ff] text-xs text-[#1c1c1e] focus:outline-none select-text"
          />
        </div>
      </div>

      {/* Hierarchical Tree Body */}
      <div className="flex-1 overflow-y-auto p-2 space-y-1">
        {widgets.length === 0 ? (
          <div className="py-10 px-4 text-center text-xs text-slate-400">
            Kanvas masih kosong. Buat Frame, Shape, Text, atau Sticky Note untuk melihat hierarki layer ala Figma.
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
                            isHidden ? "Tampilkan Frame" : "Sembunyikan Frame"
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

      {/* Footer Hint */}
      <div className="px-3 py-2 border-t border-[#ecece8] bg-[#fafbfe] text-[10.5px] text-[#656b81] flex items-center justify-between">
        <span>Klik 2x layer di kanvas untuk masuk Frame</span>
        <span className="font-mono text-[10px] text-[#4262ff]">Alt+1</span>
      </div>
    </motion.aside>
  );
}
