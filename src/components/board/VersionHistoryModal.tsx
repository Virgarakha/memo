"use client";

import { useEffect, useMemo, useState } from "react";
import { motion } from "motion/react";
import { createClient } from "@/lib/supabase/client";
import { generateUuid } from "@/lib/id";
import {
  cloneTemplateWidgetsForBoard,
  serializeWidgetsForTemplate,
} from "@/lib/plans-and-templates";
import {
  buildCherryPickedWidget,
  computeBoardVisualDiff,
  type BoardDiffEntry,
  type DiffStatus,
} from "@/lib/board-diff";
import type { Json } from "@/types/database";
import type { BoardVersion, CanvasWidget } from "@/types/memo";
import {
  ArrowLeft,
  Check,
  Eye,
  GitCompareArrows,
  Loader2,
  RotateCcw,
  Trash2,
  X,
} from "lucide-react";

interface VersionHistoryModalProps {
  boardId: string;
  liveWidgets: CanvasWidget[];
  userId: string | null;
  authorName: string;
  canEdit: boolean;
  isOwnerOrAdmin: boolean;
  onRestoreSnapshot: (
    restoredWidgets: CanvasWidget[],
    label: string
  ) => Promise<void>;
  onCherryPickWidget?: (widget: CanvasWidget, label: string) => Promise<void>;
  onHighlightDiffOnCanvas?: (
    highlights: Record<string, DiffStatus>,
    snapshotLabel: string
  ) => void;
  onClose: () => void;
}

export default function VersionHistoryModal({
  boardId,
  liveWidgets,
  userId,
  authorName,
  canEdit,
  isOwnerOrAdmin,
  onRestoreSnapshot,
  onCherryPickWidget,
  onHighlightDiffOnCanvas,
  onClose,
}: VersionHistoryModalProps) {
  const supabase = useMemo(() => createClient(), []);
  const [versions, setVersions] = useState<BoardVersion[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [restoringId, setRestoringId] = useState<string | null>(null);
  const [labelInput, setLabelInput] = useState("");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Visual Diff state
  const [diffVersion, setDiffVersion] = useState<BoardVersion | null>(null);
  const [diffFilter, setDiffFilter] = useState<"all" | "added" | "modified" | "removed">("all");
  const [pickedKeys, setPickedKeys] = useState<Record<string, boolean>>({});

  useEffect(() => {
    let cancelled = false;
    async function loadVersions() {
      const { data, error } = await supabase
        .from("board_versions")
        .select("*")
        .eq("board_id", boardId)
        .order("created_at", { ascending: false })
        .limit(35);

      if (!cancelled) {
        if (!error && data) {
          setVersions(data);
        }
        setLoading(false);
      }
    }
    void loadVersions();
    return () => {
      cancelled = true;
    };
  }, [boardId, supabase]);

  const diffSummary = useMemo(() => {
    if (!diffVersion) return null;
    return computeBoardVisualDiff(diffVersion.widgets_snapshot, liveWidgets);
  }, [diffVersion, liveWidgets]);

  const filteredEntries = useMemo(() => {
    if (!diffSummary) return [];
    if (diffFilter === "all") return diffSummary.entries;
    return diffSummary.entries.filter((e) => e.status === diffFilter);
  }, [diffSummary, diffFilter]);

  const miniMapData = useMemo(() => {
    if (!diffSummary) return null;
    const boxes: Array<{
      key: string;
      x: number;
      y: number;
      w: number;
      h: number;
      status: DiffStatus;
    }> = [];
    for (const entry of diffSummary.entries) {
      const ref = entry.liveWidget ?? entry.snapshotWidget;
      if (!ref || ref.type === "connector") continue;
      boxes.push({
        key: entry.key,
        x: ref.x,
        y: ref.y,
        w: Math.max(40, ref.width),
        h: Math.max(30, ref.height),
        status: entry.status,
      });
    }
    if (boxes.length === 0) return null;
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    for (const b of boxes) {
      minX = Math.min(minX, b.x);
      minY = Math.min(minY, b.y);
      maxX = Math.max(maxX, b.x + b.w);
      maxY = Math.max(maxY, b.y + b.h);
    }
    const pad = 60;
    const vbX = minX - pad;
    const vbY = minY - pad;
    const vbW = Math.max(300, maxX - minX + pad * 2);
    const vbH = Math.max(180, maxY - minY + pad * 2);
    return { boxes, viewBox: `${vbX} ${vbY} ${vbW} ${vbH}` };
  }, [diffSummary]);

  async function handleSaveVersion(e: React.FormEvent) {
    e.preventDefault();
    if (!canEdit || !userId || saving) return;

    setSaving(true);
    setErrorMsg(null);
    try {
      const snapshot = serializeWidgetsForTemplate(liveWidgets);
      const cleanLabel =
        labelInput.trim() ||
        `Checkpoint (${new Date().toLocaleTimeString("en-US", {
          hour: "2-digit",
          minute: "2-digit",
        })})`;

      const { data, error } = await supabase
        .from("board_versions")
        .insert({
          board_id: boardId,
          created_by: userId,
          author_name: authorName,
          label: cleanLabel,
          widget_count: snapshot.length,
          widgets_snapshot: snapshot as unknown as NonNullable<Json>,
        })
        .select("*")
        .single();

      if (error || !data) {
        throw new Error(error?.message || "Failed to save version snapshot.");
      }

      setVersions((prev) => [data, ...prev]);
      setLabelInput("");
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Failed to save version history."
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleRestore(ver: BoardVersion) {
    if (!canEdit || restoringId) return;
    setRestoringId(ver.id);
    setErrorMsg(null);

    try {
      if (userId && liveWidgets.length > 0) {
        const currentSnap = serializeWidgetsForTemplate(liveWidgets);
        const { data: backupRow } = await supabase
          .from("board_versions")
          .insert({
            board_id: boardId,
            created_by: userId,
            author_name: authorName,
            label: `Backup before "${ver.label}"`,
            widget_count: currentSnap.length,
            widgets_snapshot: currentSnap as unknown as NonNullable<Json>,
          })
          .select("*")
          .single();
        if (backupRow) {
          setVersions((prev) => [backupRow, ...prev]);
        }
      }

      const { framesInsert, restInsert } = cloneTemplateWidgetsForBoard(
        ver.widgets_snapshot,
        boardId,
        userId,
        authorName
      );

      const rebuilt: CanvasWidget[] = [...framesInsert, ...restInsert].map(
        (item, idx) => ({
          id: item.id ?? generateUuid(),
          board_id: boardId,
          parent_frame_id: item.parent_frame_id ?? null,
          type: item.type as CanvasWidget["type"],
          x: item.x ?? 0,
          y: item.y ?? 0,
          width: item.width ?? 200,
          height: item.height ?? 180,
          rotation: item.rotation ?? 0,
          z_index: typeof item.z_index === "number" ? item.z_index : idx + 1,
          content: item.content ?? "",
          style: (item.style ?? {}) as CanvasWidget["style"],
          is_locked: Boolean(item.is_locked),
          created_by: userId,
          author_name: authorName,
        })
      );

      await onRestoreSnapshot(rebuilt, ver.label);
      onClose();
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Failed to restore board version."
      );
      setRestoringId(null);
    }
  }

  async function handleCherryPick(entry: BoardDiffEntry) {
    if (!canEdit || !onCherryPickWidget || !diffVersion) return;
    const maxZ = liveWidgets.reduce((m, w) => Math.max(m, w.z_index), 0);
    const widget = buildCherryPickedWidget(
      entry,
      boardId,
      userId,
      authorName,
      maxZ
    );
    if (!widget) return;
    await onCherryPickWidget(widget, `${entry.label} (${diffVersion.label})`);
    setPickedKeys((prev) => ({ ...prev, [entry.key]: true }));
  }

  async function handleDeleteVersion(verId: string) {
    setVersions((prev) => prev.filter((v) => v.id !== verId));
    if (diffVersion?.id === verId) setDiffVersion(null);
    await supabase.from("board_versions").delete().eq("id", verId);
  }

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.14 }}
      onPointerDown={(e) => {
        e.stopPropagation();
        if (e.target === e.currentTarget) onClose();
      }}
      onWheel={(e) => e.stopPropagation()}
      className="fixed inset-0 z-[95] bg-black/35 flex items-center justify-center p-3 sm:p-4 select-text"
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.97, y: 8 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.98, y: 6 }}
        transition={{ duration: 0.15 }}
        onClick={(e) => e.stopPropagation()}
        className={`w-full ${diffVersion ? "max-w-[660px]" : "max-w-[540px]"} max-h-[90dvh] flex flex-col rounded-[14px] bg-white border border-[#e4e4e0] shadow-[0_16px_48px_rgba(15,23,42,0.18)] overflow-hidden transition-[max-width] duration-150`}
      >
        {/* Header */}
        <div className="px-4 sm:px-5 py-3.5 border-b border-[#ecece9] flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            {diffVersion && (
              <button
                type="button"
                onClick={() => setDiffVersion(null)}
                className="w-7 h-7 rounded-[6px] hover:bg-[#f3f3f1] flex items-center justify-center text-[#555861] cursor-pointer shrink-0"
              >
                <ArrowLeft className="w-4 h-4" />
              </button>
            )}
            <div className="min-w-0">
              <h3 className="text-[15px] font-semibold text-[#1c1c1e] truncate">
                {diffVersion
                  ? `Visual Diff · "${diffVersion.label}" vs Live`
                  : "Version History & Visual Diff"}
              </h3>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close version history"
            className="w-7 h-7 rounded-[6px] hover:bg-[#f3f3f1] flex items-center justify-center text-[#656871] cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* DIFF VIEW */}
        {diffVersion && diffSummary ? (
          <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
            {/* Summary + Canvas Overlay Bar */}
            <div className="px-4 sm:px-5 py-3 bg-[#fafaf9] border-b border-[#ecece9] flex flex-wrap items-center justify-between gap-2 shrink-0">
              <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-semibold">
                <button
                  type="button"
                  onClick={() => setDiffFilter("all")}
                  className={`px-2 py-1 rounded-[6px] cursor-pointer ${
                    diffFilter === "all"
                      ? "bg-[#1c1c1e] text-white"
                      : "bg-white border border-[#e4e4e0] text-[#555861]"
                  }`}
                >
                  All ({diffSummary.entries.length})
                </button>
                <button
                  type="button"
                  onClick={() => setDiffFilter("added")}
                  className={`px-2 py-1 rounded-[6px] cursor-pointer ${
                    diffFilter === "added"
                      ? "bg-emerald-600 text-white"
                      : "bg-emerald-50 text-emerald-700 border border-emerald-200"
                  }`}
                >
                  +{diffSummary.addedCount} Added
                </button>
                <button
                  type="button"
                  onClick={() => setDiffFilter("modified")}
                  className={`px-2 py-1 rounded-[6px] cursor-pointer ${
                    diffFilter === "modified"
                      ? "bg-amber-500 text-white"
                      : "bg-amber-50 text-amber-800 border border-amber-200"
                  }`}
                >
                  ~{diffSummary.modifiedCount} Modified
                </button>
                <button
                  type="button"
                  onClick={() => setDiffFilter("removed")}
                  className={`px-2 py-1 rounded-[6px] cursor-pointer ${
                    diffFilter === "removed"
                      ? "bg-rose-600 text-white"
                      : "bg-rose-50 text-rose-700 border border-rose-200"
                  }`}
                >
                  -{diffSummary.removedCount} Removed
                </button>
              </div>

              {onHighlightDiffOnCanvas && (
                <button
                  type="button"
                  onClick={() => {
                    onHighlightDiffOnCanvas(
                      diffSummary.highlightByLiveId,
                      diffVersion.label
                    );
                    onClose();
                  }}
                  className="h-7 px-2.5 rounded-[7px] bg-[#4262ff] hover:bg-[#3353ef] text-white text-[11.5px] font-medium inline-flex items-center gap-1 cursor-pointer"
                >
                  <Eye className="w-3.5 h-3.5" />
                  <span>Overlay on Canvas</span>
                </button>
              )}
            </div>

            {/* Visual Mini-Map Preview */}
            {miniMapData && (
              <div className="px-4 sm:px-5 pt-3 shrink-0">
                <div className="rounded-[10px] border border-[#e4e4e0] bg-[#fcfcfb] p-2">
                  <svg
                    viewBox={miniMapData.viewBox}
                    className="w-full h-28"
                    preserveAspectRatio="xMidYMid meet"
                  >
                    {miniMapData.boxes.map((b) => {
                      const fill =
                        b.status === "added"
                          ? "rgba(16,185,129,0.22)"
                          : b.status === "modified"
                            ? "rgba(245,158,11,0.24)"
                            : "rgba(244,63,94,0.22)";
                      const stroke =
                        b.status === "added"
                          ? "#10b981"
                          : b.status === "modified"
                            ? "#f59e0b"
                            : "#f43f5e";
                      return (
                        <rect
                          key={b.key}
                          x={b.x}
                          y={b.y}
                          width={b.w}
                          height={b.h}
                          rx={8}
                          fill={fill}
                          stroke={stroke}
                          strokeWidth={4}
                          strokeDasharray={b.status === "removed" ? "10 6" : undefined}
                        />
                      );
                    })}
                  </svg>
                </div>
              </div>
            )}

            {/* Diff Entries + Cherry-Pick */}
            <div className="flex-1 overflow-y-auto px-4 sm:px-5 py-3 space-y-2">
              {filteredEntries.length === 0 ? (
                <div className="py-10 text-center text-xs text-[#6e6e73]">
                  No differences in this category. Board matches snapshot!
                </div>
              ) : (
                filteredEntries.map((entry) => {
                  const badgeCls =
                    entry.status === "added"
                      ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                      : entry.status === "modified"
                        ? "bg-amber-50 text-amber-800 border-amber-200"
                        : "bg-rose-50 text-rose-700 border-rose-200";
                  const picked = Boolean(pickedKeys[entry.key]);

                  return (
                    <div
                      key={entry.key}
                      className="p-2.5 rounded-[9px] border border-[#ecece9] bg-white flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                    >
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span
                            className={`px-1.5 py-0.5 rounded-[5px] border text-[10px] font-bold uppercase ${badgeCls}`}
                          >
                            {entry.status}
                          </span>
                          <span className="text-[10.5px] font-mono text-[#8e8e93] uppercase">
                            {entry.type}
                          </span>
                          <span className="font-semibold text-[#1c1c1e] truncate">
                            {entry.label}
                          </span>
                        </div>
                        <p className="text-[11px] text-[#656871]">
                          {entry.changes.join(" · ")}
                        </p>
                      </div>

                      {canEdit &&
                        onCherryPickWidget &&
                        (entry.status === "removed" || entry.status === "modified") && (
                          <button
                            type="button"
                            disabled={picked}
                            onClick={() => void handleCherryPick(entry)}
                            className={`h-7.5 px-2.5 rounded-[7px] text-[11.5px] font-semibold inline-flex items-center gap-1 shrink-0 cursor-pointer transition ${
                              picked
                                ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                                : "border border-[#dcdcd8] hover:border-[#4262ff] hover:text-[#4262ff] text-[#1c1c1e] bg-white"
                            }`}
                          >
                            {picked ? (
                              <>
                                <Check className="w-3.5 h-3.5" />
                                <span>Restored</span>
                              </>
                            ) : (
                              <>
                                <RotateCcw className="w-3 h-3" />
                                <span>
                                  {entry.status === "removed"
                                    ? "Cherry-pick"
                                    : "Revert item"}
                                </span>
                              </>
                            )}
                          </button>
                        )}
                    </div>
                  );
                })
              )}
            </div>
          </div>
        ) : (
          <>
            {canEdit && userId && (
              <form
                onSubmit={(e) => void handleSaveVersion(e)}
                className="px-4 sm:px-5 py-3 bg-[#fafaf9] border-b border-[#ecece9] flex items-center gap-2 shrink-0"
              >
                <input
                  type="text"
                  value={labelInput}
                  onChange={(e) => setLabelInput(e.target.value)}
                  onKeyDown={(e) => e.stopPropagation()}
                  placeholder="Checkpoint label (optional)..."
                  className="flex-1 min-w-0 h-8 px-2.5 rounded-[7px] border border-[#dcdcd8] bg-white text-xs text-[#1c1c1e] focus:outline-none focus:border-[#4262ff]"
                />
                <button
                  type="submit"
                  disabled={saving}
                  className="h-8 px-3.5 rounded-[7px] bg-[#4262ff] hover:bg-[#3353ef] disabled:opacity-60 text-white text-xs font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer shrink-0"
                >
                  {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>Save snapshot</span>
                </button>
              </form>
            )}

            {errorMsg && (
              <div className="mx-5 mt-3 p-2.5 rounded-[7px] bg-rose-50 border border-rose-200 text-rose-700 text-xs">
                {errorMsg}
              </div>
            )}

            <div className="flex-1 overflow-y-auto px-4 sm:px-5 py-2 divide-y divide-[#f1f1ee]">
              {loading ? (
                <div className="py-10 flex items-center justify-center gap-2 text-xs text-[#6e6e73]">
                  <Loader2 className="w-4 h-4 animate-spin text-[#4262ff]" />
                  <span>Loading versions...</span>
                </div>
              ) : versions.length === 0 ? (
                <div className="py-10 text-center space-y-1">
                  <p className="text-[13px] font-medium text-[#1c1c1e]">
                    No snapshots yet
                  </p>
                  <p className="text-xs text-[#6e6e73]">
                    Save a snapshot above to create a restore point & compare visual diffs.
                  </p>
                </div>
              ) : (
                versions.map((ver, idx) => (
                  <div
                    key={ver.id}
                    className="py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 sm:gap-3"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span className="text-[13px] font-medium text-[#1c1c1e] truncate">
                          {ver.label}
                        </span>
                        {idx === 0 && (
                          <span className="px-1.5 py-0.5 rounded-[4px] bg-[#f3f3f1] text-[#555861] text-[10px] font-medium shrink-0">
                            Latest
                          </span>
                        )}
                      </div>
                      <p className="mt-0.5 text-[11px] text-[#6e6e73] tabular-nums">
                        {ver.author_name} ·{" "}
                        {new Date(ver.created_at).toLocaleString("en-US", {
                          day: "numeric",
                          month: "short",
                          hour: "2-digit",
                          minute: "2-digit",
                        })}{" "}
                        · {ver.widget_count} items
                      </p>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          setDiffVersion(ver);
                          setDiffFilter("all");
                          setPickedKeys({});
                        }}
                        title="Visual Diff & Cherry-Pick"
                        className="h-7 px-2.5 rounded-[6px] border border-[#e4e4e0] hover:border-[#4262ff] hover:text-[#4262ff] text-[#1c1c1e] text-xs font-medium inline-flex items-center gap-1 transition cursor-pointer"
                      >
                        <GitCompareArrows className="w-3.5 h-3.5" />
                        <span>Diff</span>
                      </button>

                      {canEdit && (
                        <button
                          type="button"
                          disabled={Boolean(restoringId)}
                          onClick={() => void handleRestore(ver)}
                          className="h-7 px-2.5 rounded-[6px] border border-[#e4e4e0] hover:bg-[#f5f5f3] text-[#1c1c1e] text-xs font-medium inline-flex items-center gap-1 transition cursor-pointer"
                        >
                          {restoringId === ver.id ? (
                            <Loader2 className="w-3 h-3 animate-spin" />
                          ) : (
                            <RotateCcw className="w-3 h-3 text-[#656871]" />
                          )}
                          <span>Restore</span>
                        </button>
                      )}
                      {(isOwnerOrAdmin || ver.created_by === userId) && (
                        <button
                          type="button"
                          onClick={() => void handleDeleteVersion(ver.id)}
                          title="Delete snapshot"
                          className="w-7 h-7 rounded-[6px] flex items-center justify-center text-[#8e8e93] hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
          </>
        )}
      </motion.div>
    </motion.div>
  );
}
