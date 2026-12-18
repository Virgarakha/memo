"use client";

import { useEffect, useMemo, useState } from "react";
import { motion } from "motion/react";
import { createClient } from "@/lib/supabase/client";
import { generateUuid } from "@/lib/id";
import {
  cloneTemplateWidgetsForBoard,
  serializeWidgetsForTemplate,
} from "@/lib/plans-and-templates";
import type { Json } from "@/types/database";
import type { BoardVersion, CanvasWidget } from "@/types/memo";
import { Loader2, RotateCcw, Trash2, X } from "lucide-react";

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
  onClose,
}: VersionHistoryModalProps) {
  const supabase = useMemo(() => createClient(), []);
  const [versions, setVersions] = useState<BoardVersion[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [restoringId, setRestoringId] = useState<string | null>(null);
  const [labelInput, setLabelInput] = useState("");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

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

  async function handleDeleteVersion(verId: string) {
    setVersions((prev) => prev.filter((v) => v.id !== verId));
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
      className="fixed inset-0 z-50 bg-black/35 flex items-center justify-center p-4 select-text"
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.97, y: 8 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.98, y: 6 }}
        transition={{ duration: 0.15 }}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-[500px] max-h-[calc(100vh-32px)] flex flex-col rounded-[12px] bg-white border border-[#e4e4e0] shadow-[0_16px_48px_rgba(15,23,42,0.16)] overflow-hidden"
      >
        <div className="px-5 py-3.5 border-b border-[#ecece9] flex items-center justify-between gap-3">
          <h3 className="text-[15px] font-semibold text-[#1c1c1e]">
            Version history
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="w-7 h-7 rounded-[6px] hover:bg-[#f3f3f1] flex items-center justify-center text-[#656871] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {canEdit && userId && (
          <form
            onSubmit={(e) => void handleSaveVersion(e)}
            className="px-5 py-3 bg-[#fafaf9] border-b border-[#ecece9] flex items-center gap-2"
          >
            <input
              type="text"
              value={labelInput}
              onChange={(e) => setLabelInput(e.target.value)}
              onKeyDown={(e) => e.stopPropagation()}
              placeholder="Checkpoint label (optional)..."
              className="flex-1 h-8 px-2.5 rounded-[7px] border border-[#dcdcd8] bg-white text-xs text-[#1c1c1e] focus:outline-none focus:border-[#4262ff]"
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

        <div className="flex-1 overflow-y-auto px-5 py-2 divide-y divide-[#f1f1ee]">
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
                Save a snapshot above to create a restore point.
              </p>
            </div>
          ) : (
            versions.map((ver, idx) => (
              <div
                key={ver.id}
                className="py-2.5 flex items-center justify-between gap-3"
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
      </motion.div>
    </motion.div>
  );
}
