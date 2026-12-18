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
import {
  BookmarkPlus,
  Clock,
  History,
  Layers,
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
  onRestoreSnapshot: (restoredWidgets: CanvasWidget[], label: string) => Promise<void>;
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
        `Checkpoint (${new Date().toLocaleTimeString("id-ID", {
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
        throw new Error(error?.message || "Gagal menyimpan snapshot versi.");
      }

      setVersions((prev) => [data, ...prev]);
      setLabelInput("");
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Gagal menyimpan riwayat versi."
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
      // 1. Auto-save a safety backup of current board before restoring
      if (userId && liveWidgets.length > 0) {
        const currentSnap = serializeWidgetsForTemplate(liveWidgets);
        const { data: backupRow } = await supabase
          .from("board_versions")
          .insert({
            board_id: boardId,
            created_by: userId,
            author_name: authorName,
            label: `Auto-Backup sebelum restore "${ver.label}"`,
            widget_count: currentSnap.length,
            widgets_snapshot: currentSnap as unknown as NonNullable<Json>,
          })
          .select("*")
          .single();
        if (backupRow) {
          setVersions((prev) => [backupRow, ...prev]);
        }
      }

      // 2. Clone widgets from version snapshot with fresh UUIDs & preserved Frame/Connector links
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
        err instanceof Error ? err.message : "Gagal memulihkan versi board."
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
      transition={{ duration: 0.16 }}
      onPointerDown={(e) => {
        e.stopPropagation();
        if (e.target === e.currentTarget) onClose();
      }}
      onWheel={(e) => e.stopPropagation()}
      className="fixed inset-0 z-50 bg-[#050038]/40 backdrop-blur-[2px] flex items-center justify-center p-4 select-text"
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.94, y: 12 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.96, y: 8 }}
        transition={{ type: "spring", stiffness: 460, damping: 30 }}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-[580px] max-h-[calc(100vh-32px)] flex flex-col rounded-[22px] bg-white border border-[#e6e6e2] shadow-[0_24px_64px_rgba(5,0,56,0.24)] overflow-hidden"
      >
        {/* Header */}
        <div className="px-6 py-4 border-b border-[#ecece8] flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#eef2ff] text-[#4262ff] flex items-center justify-center">
              <History className="w-4.5 h-4.5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-[#050038]">
                Board Version History
              </h3>
              <p className="text-xs text-[#656b81]">
                Simpan titik checkpoint & pulihkan kondisi board kapan saja.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full hover:bg-[#f2f2f0] flex items-center justify-center text-[#4a4d57] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Save New Checkpoint Form */}
        {canEdit && userId && (
          <form
            onSubmit={(e) => void handleSaveVersion(e)}
            className="px-6 py-3.5 bg-[#fafbfe] border-b border-[#ecece8] flex flex-col sm:flex-row items-stretch sm:items-center gap-2"
          >
            <input
              type="text"
              value={labelInput}
              onChange={(e) => setLabelInput(e.target.value)}
              onKeyDown={(e) => e.stopPropagation()}
              placeholder="Nama versi (contoh: Selesai Flowchart Sprint 14)..."
              className="flex-1 px-3 py-2 rounded-xl border border-[#dce0ea] bg-white text-xs text-[#1c1c1e] focus:outline-none focus:border-[#4262ff]"
            />
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 rounded-xl bg-[#4262ff] hover:bg-[#3353ef] disabled:opacity-60 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer shrink-0"
            >
              {saving ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <BookmarkPlus className="w-3.5 h-3.5" />
              )}
              <span>Simpan Versi ({liveWidgets.length} objek)</span>
            </button>
          </form>
        )}

        {errorMsg && (
          <div className="mx-6 mt-3 p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs">
            {errorMsg}
          </div>
        )}

        {/* Versions List */}
        <div className="flex-1 overflow-y-auto p-6 space-y-2.5">
          {loading ? (
            <div className="py-10 flex items-center justify-center gap-2 text-xs text-[#656b81]">
              <Loader2 className="w-4 h-4 animate-spin text-[#4262ff]" />
              <span>Memuat riwayat versi...</span>
            </div>
          ) : versions.length === 0 ? (
            <div className="py-10 text-center space-y-1.5">
              <Clock className="w-8 h-8 text-slate-300 mx-auto" />
              <p className="text-sm font-semibold text-[#050038]">
                Belum ada snapshot versi tersimpan
              </p>
              <p className="text-xs text-[#656b81] max-w-xs mx-auto">
                Klik tombol <strong>Simpan Versi</strong> di atas untuk membuat titik pemulihan pertama board ini.
              </p>
            </div>
          ) : (
            versions.map((ver, idx) => (
              <div
                key={ver.id}
                className="rounded-2xl border border-[#e6e6e2] hover:border-[#c7d4ff] bg-white p-3.5 flex items-center justify-between gap-3 transition"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold text-[#050038] truncate">
                      {ver.label}
                    </span>
                    {idx === 0 && (
                      <span className="px-2 py-0.2 rounded-full bg-emerald-50 text-emerald-700 text-[10px] font-bold shrink-0">
                        Terbaru
                      </span>
                    )}
                  </div>
                  <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px] text-[#656b81]">
                    <span>oleh {ver.author_name}</span>
                    <span>•</span>
                    <span>
                      {new Date(ver.created_at).toLocaleString("id-ID", {
                        day: "numeric",
                        month: "short",
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </span>
                    <span>•</span>
                    <span className="inline-flex items-center gap-1">
                      <Layers className="w-3 h-3" />
                      {ver.widget_count} komponen
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  {canEdit && (
                    <button
                      type="button"
                      disabled={Boolean(restoringId)}
                      onClick={() => void handleRestore(ver)}
                      className="px-3 py-1.5 rounded-xl bg-[#eef2ff] hover:bg-[#4262ff] text-[#4262ff] hover:text-white text-xs font-bold inline-flex items-center gap-1 transition cursor-pointer"
                    >
                      {restoringId === ver.id ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <RotateCcw className="w-3.5 h-3.5" />
                      )}
                      <span>Restore</span>
                    </button>
                  )}
                  {(isOwnerOrAdmin || ver.created_by === userId) && (
                    <button
                      type="button"
                      onClick={() => void handleDeleteVersion(ver.id)}
                      title="Hapus snapshot ini"
                      className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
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
