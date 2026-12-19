"use client";

import { useMemo, useState } from "react";
import { motion } from "motion/react";
import { Keyboard, Search, X } from "lucide-react";

interface KeyboardShortcutsModalProps {
  onClose: () => void;
}

const SHORTCUT_GROUPS: Array<{
  title: string;
  items: Array<{ label: string; keys: string[] }>;
}> = [
  {
    title: "Tools",
    items: [
      { label: "Select tool", keys: ["V"] },
      { label: "Hand / Pan tool", keys: ["H"] },
      { label: "Sticky note", keys: ["N"] },
      { label: "Text", keys: ["T"] },
      { label: "Shape", keys: ["S"] },
      { label: "Connector arrow", keys: ["L"] },
      { label: "Pen (with optional Auto-Shape)", keys: ["P"] },
      { label: "Frame / Slide", keys: ["F"] },
      { label: "Comment pin", keys: ["C"] },
      { label: "Temporary pan", keys: ["Space", "Drag"] },
    ],
  },
  {
    title: "Canvas & View",
    items: [
      { label: "Toggle Zen Focus Mode (hide UI)", keys: ["\\"] },
      { label: "Show Keyboard Shortcuts", keys: ["?"] },
      { label: "Command Palette", keys: ["Ctrl", "K"] },
      { label: "Find & Replace on board", keys: ["Ctrl", "F"] },
      { label: "Zoom in / out", keys: ["Ctrl", "+ / -"] },
      { label: "Fit all content to screen", keys: ["Shift", "1"] },
      { label: "Reset zoom to 100%", keys: ["Ctrl", "0"] },
    ],
  },
  {
    title: "Selection & Editing",
    items: [
      { label: "Undo / Redo", keys: ["Ctrl", "Z / Y"] },
      { label: "Duplicate selected", keys: ["Ctrl", "D"] },
      { label: "Copy / Smart Paste (URL, Mermaid, SQL, MD, CSV)", keys: ["Ctrl", "C / V"] },
      { label: "Group / Ungroup selection", keys: ["Ctrl", "G"] },
      { label: "Edit connector label inline", keys: ["Double-Click"] },
      { label: "Delete selected", keys: ["Del"] },
    ],
  },
  {
    title: "Collaboration & AI",
    items: [
      { label: "Open Memo AI Sidekick", keys: ["Ctrl", "J"] },
      { label: "Cursor chat bubble", keys: ["/"] },
      { label: "Layers panel", keys: ["Alt", "1"] },
      { label: "Exit modal / cancel tool", keys: ["Esc"] },
    ],
  },
];

export default function KeyboardShortcutsModal({
  onClose,
}: KeyboardShortcutsModalProps) {
  const [query, setQuery] = useState("");

  const filteredGroups = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return SHORTCUT_GROUPS;
    return SHORTCUT_GROUPS.map((g) => ({
      ...g,
      items: g.items.filter(
        (i) =>
          i.label.toLowerCase().includes(q) ||
          i.keys.some((k) => k.toLowerCase().includes(q))
      ),
    })).filter((g) => g.items.length > 0);
  }, [query]);

  return (
    <div
      className="fixed inset-0 z-[110] bg-black/50 backdrop-blur-[2px] flex items-center justify-center p-3 sm:p-4"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.96, y: 8 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.96, y: 8 }}
        transition={{ duration: 0.14 }}
        className="w-full max-w-[660px] max-h-[86vh] rounded-2xl bg-white border border-[#e5e5e2] shadow-2xl overflow-hidden flex flex-col text-[#1c1c1e]"
      >
        <div className="px-5 py-3.5 border-b border-[#ecece9] flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Keyboard className="w-4 h-4 text-[#3859ff]" />
            <h2 className="text-[15px] font-semibold">Keyboard Shortcuts</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-lg hover:bg-[#f2f2f3] flex items-center justify-center text-[#555861] cursor-pointer"
            aria-label="Close shortcuts"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="px-5 py-3 border-b border-[#ecece9] bg-[#fbfaf7]">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-[#8e8e93] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              autoFocus
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search shortcuts (e.g. zen, paste, group, undo)..."
              className="w-full h-9 pl-8.5 pr-3 rounded-lg border border-[#dcdcd8] bg-white text-[13px] focus:outline-none focus:border-[#3859ff]"
            />
          </div>
        </div>

        <div className="p-5 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 gap-6">
          {filteredGroups.length === 0 ? (
            <p className="col-span-full py-10 text-center text-[13px] text-[#6d7078]">
              No matching shortcuts found.
            </p>
          ) : (
            filteredGroups.map((group) => (
              <div key={group.title} className="space-y-2.5">
                <h3 className="text-[11px] font-semibold uppercase tracking-wider text-[#6d7078]">
                  {group.title}
                </h3>
                <div className="space-y-1.5">
                  {group.items.map((item) => (
                    <div
                      key={item.label}
                      className="flex items-center justify-between gap-2 py-1 border-b border-[#f4f4f1] last:border-b-0"
                    >
                      <span className="text-[12.5px] text-[#2c2c2e]">
                        {item.label}
                      </span>
                      <div className="flex items-center gap-1 shrink-0">
                        {item.keys.map((k) => (
                          <kbd
                            key={k}
                            className="px-1.5 py-0.5 rounded-md bg-[#f4f4f1] border border-[#dcdcd8] font-mono text-[11px] font-semibold text-[#1c1c1e]"
                          >
                            {k}
                          </kbd>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ))
          )}
        </div>
      </motion.div>
    </div>
  );
}
