"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { motion } from "motion/react";
import type { BoardComment, CanvasWidget } from "@/types/memo";
import {
  Columns3,
  CornerDownLeft,
  Download,
  FileSpreadsheet,
  FileText,
  Frame as FrameIcon,
  Layers,
  Link2,
  Maximize2,
  MessageCircleMore,
  Play,
  Search,
  Sparkles,
  Square,
  StickyNote,
  Table2,
  Type as TypeIcon,
  Workflow,
  X,
} from "lucide-react";

export interface CommandPaletteAction {
  id: string;
  label: string;
  subtitle?: string;
  shortcut?: string;
  icon:
    | "present"
    | "link"
    | "flow"
    | "frame"
    | "sticky"
    | "table"
    | "kanban"
    | "csv"
    | "ai"
    | "fit"
    | "layers"
    | "export";
  onRun: () => void;
}

interface BoardCommandPaletteProps {
  boardTitle: string;
  widgets: CanvasWidget[];
  comments: BoardComment[];
  actions: CommandPaletteAction[];
  onFocusWidget: (widgetId: string) => void;
  onFocusComment: (comment: BoardComment) => void;
  onClose: () => void;
}

interface PaletteResultItem {
  key: string;
  category: "Actions" | "Canvas objects" | "Comments";
  title: string;
  subtitle: string;
  shortcut?: string;
  kind: string;
  onSelect: () => void;
}

function extractSearchableText(w: CanvasWidget): string {
  const parts: string[] = [];
  if (w.content) parts.push(w.content);
  if (w.style.layerName) parts.push(w.style.layerName);
  if (w.style.speakerNotes) parts.push(w.style.speakerNotes);
  if (w.style.docData) {
    if (w.style.docData.subtitle) parts.push(w.style.docData.subtitle);
    for (const b of w.style.docData.blocks) {
      if (b.text) parts.push(b.text);
    }
  }
  if (w.style.tableData) {
    for (const c of w.style.tableData.columns) parts.push(c.name);
    for (const r of w.style.tableData.rows) {
      for (const val of Object.values(r)) {
        if (val && val !== r.id) parts.push(val);
      }
    }
  }
  if (w.style.kanbanData) {
    for (const col of w.style.kanbanData.columns) {
      parts.push(col.title);
      for (const card of col.cards) parts.push(card.text);
    }
  }
  if (w.style.prototypeData) {
    parts.push(w.style.prototypeData.appName);
    for (const sc of w.style.prototypeData.screens) {
      parts.push(sc.title, sc.hero);
    }
  }
  return parts.join(" · ").replace(/\s+/g, " ").trim();
}

function renderKindIcon(kind: string) {
  const cls = "w-3.5 h-3.5 text-[#555861]";
  switch (kind) {
    case "present":
      return <Play className="w-3.5 h-3.5 text-[#4262ff]" />;
    case "link":
      return <Link2 className={cls} />;
    case "flow":
      return <Workflow className={cls} />;
    case "frame":
      return <FrameIcon className={cls} />;
    case "sticky":
      return <StickyNote className={cls} />;
    case "shape":
      return <Square className={cls} />;
    case "text":
      return <TypeIcon className={cls} />;
    case "table":
      return <Table2 className={cls} />;
    case "kanban":
      return <Columns3 className={cls} />;
    case "doc":
      return <FileText className={cls} />;
    case "csv":
      return <FileSpreadsheet className={cls} />;
    case "ai":
      return <Sparkles className="w-3.5 h-3.5 text-[#4262ff]" />;
    case "fit":
      return <Maximize2 className={cls} />;
    case "layers":
      return <Layers className={cls} />;
    case "export":
      return <Download className={cls} />;
    case "comment":
      return <MessageCircleMore className={cls} />;
    default:
      return <Layers className={cls} />;
  }
}

export default function BoardCommandPalette({
  boardTitle,
  widgets,
  comments,
  actions,
  onFocusWidget,
  onFocusComment,
  onClose,
}: BoardCommandPaletteProps) {
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const id = window.requestAnimationFrame(() => {
      inputRef.current?.focus();
    });
    return () => window.cancelAnimationFrame(id);
  }, []);

  const results = useMemo<PaletteResultItem[]>(() => {
    const q = query.trim().toLowerCase();
    const list: PaletteResultItem[] = [];

    for (const act of actions) {
      const hay = `${act.label} ${act.subtitle ?? ""}`.toLowerCase();
      if (!q || hay.includes(q)) {
        list.push({
          key: `act-${act.id}`,
          category: "Actions",
          title: act.label,
          subtitle: act.subtitle || boardTitle,
          shortcut: act.shortcut,
          kind: act.icon,
          onSelect: () => {
            onClose();
            act.onRun();
          },
        });
      }
    }

    const visibleWidgets = widgets.filter(
      (w) => !w.style.hidden && w.type !== "pen" && w.type !== "connector"
    );
    const sortedWidgets = [...visibleWidgets].sort((a, b) => {
      if (a.type === "frame" && b.type !== "frame") return -1;
      if (a.type !== "frame" && b.type === "frame") return 1;
      return b.z_index - a.z_index;
    });

    let widgetMatches = 0;
    for (const w of sortedWidgets) {
      if (widgetMatches >= (q ? 28 : 12)) break;
      const fullText = extractSearchableText(w);
      const typeLabel =
        w.type.charAt(0).toUpperCase() + w.type.slice(1);
      if (
        !q ||
        fullText.toLowerCase().includes(q) ||
        typeLabel.toLowerCase().includes(q)
      ) {
        const displayTitle =
          (w.content || w.style.layerName || "").trim().slice(0, 72) ||
          `${typeLabel} (${Math.round(w.x)}, ${Math.round(w.y)})`;
        const snippet =
          fullText.length > displayTitle.length
            ? fullText.slice(0, 96)
            : `${typeLabel} · Focus on canvas`;
        list.push({
          key: `w-${w.id}`,
          category: "Canvas objects",
          title: displayTitle,
          subtitle: snippet,
          kind: w.type,
          onSelect: () => {
            onClose();
            onFocusWidget(w.id);
          },
        });
        widgetMatches++;
      }
    }

    const rootComments = comments.filter((c) => !c.parent_id && !c.resolved);
    for (const c of rootComments) {
      const hay = `${c.content} ${c.author_name}`.toLowerCase();
      if (!q || hay.includes(q)) {
        list.push({
          key: `c-${c.id}`,
          category: "Comments",
          title: c.content.slice(0, 72),
          subtitle: `Comment by ${c.author_name}`,
          kind: "comment",
          onSelect: () => {
            onClose();
            onFocusComment(c);
          },
        });
      }
    }

    return list;
  }, [
    actions,
    boardTitle,
    comments,
    onClose,
    onFocusComment,
    onFocusWidget,
    query,
    widgets,
  ]);

  const clampedIndex =
    results.length === 0 ? 0 : Math.min(activeIndex, results.length - 1);

  return (
    <div
      onPointerDown={onClose}
      className="fixed inset-0 z-50 bg-black/35 flex items-start justify-center pt-[12vh] px-4"
    >
      <motion.div
        initial={{ opacity: 0, y: -8, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: -6, scale: 0.98 }}
        transition={{ duration: 0.14 }}
        onPointerDown={(e) => e.stopPropagation()}
        className="w-full max-w-[520px] rounded-[12px] bg-white border border-[#e4e4e0] shadow-[0_16px_48px_rgba(15,23,42,0.18)] overflow-hidden"
      >
        <div className="px-3.5 h-11 border-b border-[#ecece9] flex items-center gap-2.5">
          <Search className="w-4 h-4 text-[#8e8e93] shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setActiveIndex(0);
            }}
            onKeyDown={(e) => {
              e.stopPropagation();
              if (e.key === "Escape") {
                e.preventDefault();
                onClose();
                return;
              }
              if (e.key === "ArrowDown") {
                e.preventDefault();
                setActiveIndex((prev) =>
                  results.length === 0 ? 0 : (prev + 1) % results.length
                );
                return;
              }
              if (e.key === "ArrowUp") {
                e.preventDefault();
                setActiveIndex((prev) =>
                  results.length === 0
                    ? 0
                    : (prev - 1 + results.length) % results.length
                );
                return;
              }
              if (e.key === "Enter" && results[clampedIndex]) {
                e.preventDefault();
                results[clampedIndex].onSelect();
              }
            }}
            placeholder="Search objects or run a command..."
            className="flex-1 bg-transparent text-[13.5px] text-[#1c1c1e] placeholder:text-[#8e8e93] focus:outline-none"
          />
          {query && (
            <button
              type="button"
              onClick={() => {
                setQuery("");
                setActiveIndex(0);
                inputRef.current?.focus();
              }}
              className="w-6 h-6 rounded-[5px] hover:bg-[#f3f3f1] flex items-center justify-center text-[#8e8e93] cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
          <kbd className="px-1.5 py-0.5 rounded-[4px] bg-[#f3f3f1] border border-[#e4e4e0] text-[10px] font-mono text-[#6e6e73]">
            ESC
          </kbd>
        </div>

        <div className="max-h-[54vh] overflow-y-auto p-1.5 space-y-0.5">
          {results.length === 0 ? (
            <div className="py-10 text-center text-xs text-[#6e6e73]">
              No matches for <strong className="text-[#1c1c1e]">&ldquo;{query}&rdquo;</strong>
            </div>
          ) : (
            results.map((item, idx) => {
              const prevCategory = idx > 0 ? results[idx - 1].category : null;
              const isSelected = idx === clampedIndex;
              return (
                <div key={item.key}>
                  {item.category !== prevCategory && (
                    <p className="px-2.5 pt-2 pb-1 text-[11px] text-[#8e8e93]">
                      {item.category}
                    </p>
                  )}
                  <button
                    type="button"
                    onMouseEnter={() => setActiveIndex(idx)}
                    onClick={item.onSelect}
                    className={`w-full px-2.5 py-1.5 rounded-[7px] flex items-center justify-between gap-3 text-left transition cursor-pointer ${
                      isSelected
                        ? "bg-[#f3f3f1] text-[#1c1c1e]"
                        : "hover:bg-[#f7f7f5] text-[#1c1c1e]"
                    }`}
                  >
                    <span className="flex items-center gap-2.5 min-w-0">
                      <span className="w-6 h-6 rounded-[5px] bg-white border border-[#e4e4e0] flex items-center justify-center shrink-0">
                        {renderKindIcon(item.kind)}
                      </span>
                      <span className="min-w-0">
                        <span className="block text-[12.5px] font-medium truncate">
                          {item.title}
                        </span>
                        <span className="block text-[11px] text-[#6e6e73] truncate">
                          {item.subtitle}
                        </span>
                      </span>
                    </span>

                    <span className="flex items-center gap-1.5 shrink-0">
                      {item.shortcut && (
                        <kbd className="px-1.5 py-0.5 rounded-[4px] bg-white border border-[#e4e4e0] text-[10px] font-mono text-[#6e6e73]">
                          {item.shortcut}
                        </kbd>
                      )}
                      {isSelected && (
                        <CornerDownLeft className="w-3.5 h-3.5 text-[#4262ff]" />
                      )}
                    </span>
                  </button>
                </div>
              );
            })
          )}
        </div>

        <div className="px-3.5 py-2 bg-[#fafaf9] border-t border-[#ecece9] flex items-center justify-between text-[11px] text-[#6e6e73]">
          <span>↑↓ Navigate · Enter Select</span>
          <span className="tabular-nums">
            {widgets.filter((w) => !w.style.hidden).length} items
          </span>
        </div>
      </motion.div>
    </div>
  );
}
