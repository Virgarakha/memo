"use client";

import { useState } from "react";
import { Bookmark, Check, Link2, Plus, Trash2, X } from "lucide-react";
import { copyTextSafe } from "@/lib/id";
import type { CameraViewBookmark } from "@/types/memo";

interface SavedViewsPopoverProps {
  boardId: string;
  views: CameraViewBookmark[];
  canEdit: boolean;
  onJumpToView: (view: CameraViewBookmark) => void;
  onSaveCurrentView: (name: string) => void;
  onDeleteView: (viewId: string) => void;
  onClose: () => void;
}

export default function SavedViewsPopover({
  boardId,
  views,
  canEdit,
  onJumpToView,
  onSaveCurrentView,
  onDeleteView,
  onClose,
}: SavedViewsPopoverProps) {
  const [newName, setNewName] = useState("");
  const [copiedId, setCopiedId] = useState<string | null>(null);

  function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    const clean = newName.trim();
    if (!clean) return;
    onSaveCurrentView(clean);
    setNewName("");
  }

  async function handleCopyLink(viewId: string) {
    const origin =
      typeof window !== "undefined" ? window.location.origin : "";
    const url = `${origin}/board/${boardId}?view=${encodeURIComponent(viewId)}`;
    await copyTextSafe(url);
    setCopiedId(viewId);
    window.setTimeout(() => {
      setCopiedId((cur) => (cur === viewId ? null : cur));
    }, 1800);
  }

  return (
    <div className="miro-popover w-[276px] max-w-[calc(100vw-24px)] rounded-[14px] p-3 text-[12px] text-[#1c1c1e] shadow-xl">
      <div className="flex items-center justify-between gap-2 pb-2 border-b border-[#ecece9]">
        <div className="flex items-center gap-1.5">
          <Bookmark className="w-3.5 h-3.5 text-[#3859ff]" />
          <span className="font-semibold text-[12.5px]">Saved Views</span>
          <span className="text-[10.5px] text-[#6d7078] tabular-nums">
            ({views.length})
          </span>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="w-6 h-6 rounded-md hover:bg-[#f2f2f3] flex items-center justify-center text-[#555861] cursor-pointer"
          aria-label="Close saved views"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>

      {canEdit && (
        <form onSubmit={handleAdd} className="mt-2.5 flex items-center gap-1.5">
          <input
            type="text"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            maxLength={42}
            placeholder="Name current viewport..."
            className="flex-1 min-w-0 h-8 px-2.5 rounded-lg border border-[#dcdcd8] bg-white text-[12px] text-[#1c1c1e] focus:outline-none focus:border-[#3859ff]"
          />
          <button
            type="submit"
            disabled={!newName.trim()}
            className="h-8 px-2.5 rounded-lg bg-[#3859ff] hover:bg-[#2a47e5] disabled:opacity-45 text-white text-[11.5px] font-semibold flex items-center gap-1 cursor-pointer shrink-0"
            title="Save current camera position"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Save</span>
          </button>
        </form>
      )}

      <div className="mt-2.5 max-h-[240px] overflow-y-auto space-y-1">
        {views.length === 0 ? (
          <p className="py-5 text-center text-[11.5px] text-[#6d7078] leading-relaxed">
            No camera bookmarks yet. Pan to an important section and save it for
            1-click navigation or deep-linking.
          </p>
        ) : (
          views.map((v) => (
            <div
              key={v.id}
              className="group flex items-center gap-1 rounded-lg px-2 py-1.5 hover:bg-[#f4f4f1] transition"
            >
              <button
                type="button"
                onClick={() => {
                  onJumpToView(v);
                  onClose();
                }}
                className="flex-1 min-w-0 text-left cursor-pointer"
              >
                <p className="text-[12px] font-medium text-[#1c1c1e] truncate">
                  {v.name}
                </p>
                <p className="text-[10.5px] text-[#6d7078] tabular-nums">
                  {Math.round(v.zoom * 100)}% zoom
                  {v.createdByName ? ` · ${v.createdByName}` : ""}
                </p>
              </button>

              <button
                type="button"
                onClick={() => void handleCopyLink(v.id)}
                title="Copy deep-link to this view"
                className="w-7 h-7 rounded-md hover:bg-black/5 flex items-center justify-center text-[#555861] cursor-pointer shrink-0"
              >
                {copiedId === v.id ? (
                  <Check className="w-3.5 h-3.5 text-emerald-600" />
                ) : (
                  <Link2 className="w-3.5 h-3.5" />
                )}
              </button>

              {canEdit && (
                <button
                  type="button"
                  onClick={() => onDeleteView(v.id)}
                  title="Delete saved view"
                  className="w-7 h-7 rounded-md hover:bg-rose-50 hover:text-rose-600 flex items-center justify-center text-[#8a8d96] cursor-pointer shrink-0"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          ))
        )}
      </div>
    </div>
  );
}
