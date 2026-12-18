"use client";

import { useMemo, useState } from "react";
import { motion } from "motion/react";
import {
  findMatchesAcrossBoard,
  replaceTextInWidget,
} from "@/lib/board-find-replace";
import type { CanvasWidget } from "@/types/memo";
import {
  CaseSensitive,
  ChevronDown,
  ChevronUp,
  Replace,
  Search,
  X,
} from "lucide-react";

interface BoardFindReplaceBarProps {
  widgets: CanvasWidget[];
  canEdit: boolean;
  onFocusWidget: (widgetId: string) => void;
  onApplyWidgetReplacements: (
    updatedWidgets: CanvasWidget[],
    summaryLabel: string
  ) => void;
  onClose: () => void;
}

export default function BoardFindReplaceBar({
  widgets,
  canEdit,
  onFocusWidget,
  onApplyWidgetReplacements,
  onClose,
}: BoardFindReplaceBarProps) {
  const [query, setQuery] = useState("");
  const [replacement, setReplacement] = useState("");
  const [caseSensitive, setCaseSensitive] = useState(false);
  const [activeMatchIdx, setActiveMatchIdx] = useState(0);

  const { matches, totalOccurrences } = useMemo(
    () => findMatchesAcrossBoard(widgets, query.trim(), caseSensitive),
    [widgets, query, caseSensitive]
  );

  const safeIdx =
    matches.length > 0 ? Math.min(activeMatchIdx, matches.length - 1) : 0;
  const activeMatch = matches[safeIdx] ?? null;

  function stepMatch(delta: number) {
    if (matches.length === 0) return;
    const nextIdx = (safeIdx + delta + matches.length) % matches.length;
    setActiveMatchIdx(nextIdx);
    const target = matches[nextIdx];
    if (target) {
      onFocusWidget(target.widgetId);
    }
  }

  function handleReplaceCurrent() {
    if (!canEdit || !activeMatch || !query.trim()) return;
    const targetWidget = widgets.find((w) => w.id === activeMatch.widgetId);
    if (!targetWidget) return;
    const { updated, changed } = replaceTextInWidget(
      targetWidget,
      query.trim(),
      replacement,
      caseSensitive
    );
    if (changed) {
      onApplyWidgetReplacements(
        [updated],
        `Replace "${query.trim()}" → "${replacement}"`
      );
    }
  }

  function handleReplaceAll() {
    if (!canEdit || matches.length === 0 || !query.trim()) return;
    const cleanQuery = query.trim();
    const updatedBatch: CanvasWidget[] = [];
    for (const m of matches) {
      const w = widgets.find((item) => item.id === m.widgetId);
      if (!w) continue;
      const { updated, changed } = replaceTextInWidget(
        w,
        cleanQuery,
        replacement,
        caseSensitive
      );
      if (changed) {
        updatedBatch.push(updated);
      }
    }
    if (updatedBatch.length > 0) {
      onApplyWidgetReplacements(
        updatedBatch,
        `Replace all "${cleanQuery}" (${updatedBatch.length} items)`
      );
    }
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: -8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -6 }}
      transition={{ duration: 0.14 }}
      onPointerDown={(e) => e.stopPropagation()}
      onWheel={(e) => e.stopPropagation()}
      className="fixed top-15 right-4 z-40 w-[min(372px,calc(100vw-24px))] rounded-[10px] bg-white border border-[#e4e4e0] shadow-[0_10px_28px_rgba(15,23,42,0.12)] p-2.5 space-y-2 text-xs select-text"
    >
      <div className="flex items-center gap-1">
        <div className="relative flex-1 flex items-center">
          <Search className="w-3.5 h-3.5 text-[#8e8e93] absolute left-2.5 pointer-events-none" />
          <input
            type="text"
            autoFocus
            value={query}
            onChange={(e) => {
              const val = e.target.value;
              setQuery(val);
              setActiveMatchIdx(0);
              if (val.trim()) {
                const res = findMatchesAcrossBoard(
                  widgets,
                  val.trim(),
                  caseSensitive
                );
                if (res.matches[0]) {
                  onFocusWidget(res.matches[0].widgetId);
                }
              }
            }}
            onKeyDown={(e) => {
              e.stopPropagation();
              if (e.key === "Enter") {
                e.preventDefault();
                stepMatch(e.shiftKey ? -1 : 1);
              } else if (e.key === "Escape") {
                onClose();
              }
            }}
            placeholder="Find on board..."
            className="w-full h-7.5 pl-8 pr-14 rounded-[6px] border border-[#dcdcd8] bg-white text-xs text-[#1c1c1e] focus:outline-none focus:border-[#4262ff]"
          />
          <span className="absolute right-2 text-[10.5px] font-mono text-[#6e6e73] pointer-events-none tabular-nums">
            {query.trim()
              ? matches.length > 0
                ? `${safeIdx + 1}/${matches.length}`
                : "0/0"
              : ""}
          </span>
        </div>

        <button
          type="button"
          onClick={() => setCaseSensitive((v) => !v)}
          title="Match case"
          className={`w-7.5 h-7.5 rounded-[6px] border flex items-center justify-center transition cursor-pointer shrink-0 ${
            caseSensitive
              ? "bg-[#eef2ff] border-[#4262ff] text-[#4262ff]"
              : "border-[#e4e4e0] text-[#656871] hover:bg-[#f3f3f1]"
          }`}
        >
          <CaseSensitive className="w-3.5 h-3.5" />
        </button>

        <button
          type="button"
          disabled={matches.length === 0}
          onClick={() => stepMatch(-1)}
          title="Previous match (Shift+Enter)"
          className="w-7 h-7.5 rounded-[6px] hover:bg-[#f3f3f1] disabled:opacity-30 flex items-center justify-center text-[#1c1c1e] cursor-pointer shrink-0"
        >
          <ChevronUp className="w-3.5 h-3.5" />
        </button>

        <button
          type="button"
          disabled={matches.length === 0}
          onClick={() => stepMatch(1)}
          title="Next match (Enter)"
          className="w-7 h-7.5 rounded-[6px] hover:bg-[#f3f3f1] disabled:opacity-30 flex items-center justify-center text-[#1c1c1e] cursor-pointer shrink-0"
        >
          <ChevronDown className="w-3.5 h-3.5" />
        </button>

        <button
          type="button"
          onClick={onClose}
          title="Close (Esc)"
          className="w-7 h-7.5 rounded-[6px] hover:bg-[#f3f3f1] flex items-center justify-center text-[#656871] cursor-pointer shrink-0"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>

      {canEdit && (
        <div className="flex items-center gap-1">
          <div className="relative flex-1 flex items-center">
            <Replace className="w-3.5 h-3.5 text-[#8e8e93] absolute left-2.5 pointer-events-none" />
            <input
              type="text"
              value={replacement}
              onChange={(e) => setReplacement(e.target.value)}
              onKeyDown={(e) => {
                e.stopPropagation();
                if (e.key === "Enter") {
                  e.preventDefault();
                  handleReplaceCurrent();
                } else if (e.key === "Escape") {
                  onClose();
                }
              }}
              placeholder="Replace with..."
              className="w-full h-7.5 pl-8 pr-2.5 rounded-[6px] border border-[#dcdcd8] bg-white text-xs text-[#1c1c1e] focus:outline-none focus:border-[#4262ff]"
            />
          </div>

          <button
            type="button"
            disabled={!activeMatch || !query.trim()}
            onClick={handleReplaceCurrent}
            className="h-7.5 px-2.5 rounded-[6px] border border-[#dcdcd8] bg-white hover:bg-[#f5f5f3] disabled:opacity-40 text-[11.5px] font-medium text-[#1c1c1e] cursor-pointer shrink-0"
          >
            Replace
          </button>

          <button
            type="button"
            disabled={matches.length === 0 || !query.trim()}
            onClick={handleReplaceAll}
            className="h-7.5 px-2.5 rounded-[6px] bg-[#4262ff] hover:bg-[#3353ef] disabled:opacity-40 text-white text-[11.5px] font-medium cursor-pointer shrink-0 tabular-nums"
          >
            All ({totalOccurrences})
          </button>
        </div>
      )}

      {activeMatch && (
        <div className="px-0.5 flex items-center justify-between text-[11px] text-[#6e6e73]">
          <span className="truncate">
            <span className="font-medium text-[#1c1c1e] capitalize">
              {activeMatch.widgetType}
            </span>
            : {activeMatch.preview}
          </span>
          <span className="shrink-0 ml-2 tabular-nums">
            {activeMatch.occurrences} in item
          </span>
        </div>
      )}
    </motion.div>
  );
}
