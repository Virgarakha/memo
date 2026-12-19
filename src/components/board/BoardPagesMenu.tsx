"use client";

import { useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import type { BoardPageDef } from "@/types/memo";
import {
  Check,
  ChevronDown,
  Copy,
  FileStack,
  Pencil,
  Plus,
  Trash2,
} from "lucide-react";

interface BoardPagesMenuProps {
  pages: BoardPageDef[];
  activePageId: string;
  widgetCountByPage: Record<string, number>;
  canEdit: boolean;
  onSelectPage: (pageId: string) => void;
  onAddPage: (name?: string) => void;
  onRenamePage: (pageId: string, name: string) => void;
  onDuplicatePage: (pageId: string) => void;
  onDeletePage: (pageId: string) => void;
}

export default function BoardPagesMenu({
  pages,
  activePageId,
  widgetCountByPage,
  canEdit,
  onSelectPage,
  onAddPage,
  onRenamePage,
  onDuplicatePage,
  onDeletePage,
}: BoardPagesMenuProps) {
  const [open, setOpen] = useState(false);
  const [editingPageId, setEditingPageId] = useState<string | null>(null);
  const [draftName, setDraftName] = useState("");

  const activePage =
    pages.find((p) => p.id === activePageId) ??
    pages[0] ?? { id: "main", name: "Page 1" };

  function commitRename() {
    if (editingPageId && draftName.trim()) {
      onRenamePage(editingPageId, draftName.trim());
    }
    setEditingPageId(null);
    setDraftName("");
  }

  return (
    <div className="relative hidden md:flex items-center shrink-0">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        title="Board Pages (Multi-page Figma tabs)"
        className={`h-8 px-2 rounded-[7px] inline-flex items-center gap-1 text-[11.5px] font-semibold transition cursor-pointer ${
          open
            ? "bg-[#eef2ff] text-[#3859ff]"
            : "bg-[#f4f4f2] hover:bg-[#eaeae7] text-[#1c1c1e]"
        }`}
      >
        <FileStack className="w-3.5 h-3.5 text-[#555861] shrink-0" />
        <span className="max-w-[92px] truncate">{activePage.name}</span>
        {pages.length > 1 && (
          <span className="text-[10px] font-mono text-[#656871]">
            ({pages.length})
          </span>
        )}
        <ChevronDown className="w-3 h-3 text-[#656871] shrink-0" />
      </button>

      <AnimatePresence>
        {open && (
          <>
            <div
              onPointerDown={(e) => {
                e.stopPropagation();
                setOpen(false);
              }}
              className="fixed inset-0 z-30"
            />
            <motion.div
              initial={{ opacity: 0, y: -6, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -4, scale: 0.97 }}
              transition={{ duration: 0.14 }}
              onPointerDown={(e) => e.stopPropagation()}
              className="absolute left-0 top-10 z-40 w-64 rounded-[12px] bg-white border border-[#e4e4e0] shadow-[0_14px_36px_rgba(15,23,42,0.14)] p-1.5 text-xs space-y-1"
            >
              <div className="px-2 py-1 flex items-center justify-between">
                <span className="text-[10.5px] font-semibold uppercase tracking-wider text-[#8e8e93]">
                  Pages ({pages.length})
                </span>
                {canEdit && (
                  <button
                    type="button"
                    onClick={() => {
                      onAddPage();
                    }}
                    className="h-6 px-2 rounded-[6px] bg-[#eef2ff] hover:bg-[#dfe6ff] text-[#3859ff] text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Plus className="w-3 h-3" />
                    <span>New page</span>
                  </button>
                )}
              </div>

              <div className="max-h-60 overflow-y-auto space-y-0.5">
                {pages.map((p) => {
                  const isActive = p.id === activePage.id;
                  const count = widgetCountByPage[p.id] ?? 0;
                  const isEditing = editingPageId === p.id;

                  return (
                    <div
                      key={p.id}
                      className={`group flex items-center justify-between gap-1 px-2 py-1.5 rounded-[8px] transition ${
                        isActive
                          ? "bg-[#eef2ff] text-[#1c1c1e] font-semibold"
                          : "hover:bg-[#f4f4f2] text-[#3a3d45]"
                      }`}
                    >
                      {isEditing ? (
                        <input
                          type="text"
                          autoFocus
                          value={draftName}
                          onChange={(e) => setDraftName(e.target.value)}
                          onBlur={commitRename}
                          onKeyDown={(e) => {
                            e.stopPropagation();
                            if (e.key === "Enter") commitRename();
                            if (e.key === "Escape") setEditingPageId(null);
                          }}
                          className="flex-1 min-w-0 px-1.5 py-0.5 rounded bg-white border border-[#3859ff] text-xs focus:outline-none select-text"
                        />
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            onSelectPage(p.id);
                            setOpen(false);
                          }}
                          className="flex items-center gap-1.5 min-w-0 flex-1 text-left cursor-pointer"
                        >
                          {isActive ? (
                            <Check className="w-3.5 h-3.5 text-[#3859ff] shrink-0" />
                          ) : (
                            <span className="w-3.5 shrink-0" />
                          )}
                          <span className="truncate">{p.name}</span>
                          <span className="text-[10px] text-[#8e8e93] tabular-nums shrink-0">
                            {count}
                          </span>
                        </button>
                      )}

                      {canEdit && !isEditing && (
                        <div className="flex items-center gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity shrink-0">
                          <button
                            type="button"
                            title="Rename page"
                            onClick={(e) => {
                              e.stopPropagation();
                              setEditingPageId(p.id);
                              setDraftName(p.name);
                            }}
                            className="w-5.5 h-5.5 rounded hover:bg-black/8 text-[#656871] flex items-center justify-center cursor-pointer"
                          >
                            <Pencil className="w-3 h-3" />
                          </button>
                          <button
                            type="button"
                            title="Duplicate page"
                            onClick={(e) => {
                              e.stopPropagation();
                              onDuplicatePage(p.id);
                            }}
                            className="w-5.5 h-5.5 rounded hover:bg-black/8 text-[#656871] flex items-center justify-center cursor-pointer"
                          >
                            <Copy className="w-3 h-3" />
                          </button>
                          {pages.length > 1 && (
                            <button
                              type="button"
                              title="Delete page"
                              onClick={(e) => {
                                e.stopPropagation();
                                onDeletePage(p.id);
                              }}
                              className="w-5.5 h-5.5 rounded hover:bg-rose-50 text-[#656871] hover:text-rose-600 flex items-center justify-center cursor-pointer"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </div>
  );
}
