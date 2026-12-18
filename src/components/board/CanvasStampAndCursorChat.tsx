"use client";

import { useEffect, useRef } from "react";
import { AnimatePresence, motion } from "motion/react";
import { MessageCircle, X } from "lucide-react";

export interface StampPresetItem {
  emoji: string;
  label: string;
  bg: string;
  ring: string;
}

export const STAMP_PRESETS: StampPresetItem[] = [
  { emoji: "👍", label: "+1", bg: "#dbeafe", ring: "#3b82f6" },
  { emoji: "🔥", label: "Priority", bg: "#ffedd5", ring: "#f97316" },
  { emoji: "⭐", label: "Star", bg: "#fef9c3", ring: "#eab308" },
  { emoji: "❤️", label: "Like", bg: "#ffe4e6", ring: "#f43f5e" },
  { emoji: "✅", label: "Approved", bg: "#dcfce7", ring: "#22c55e" },
  { emoji: "❓", label: "Question", bg: "#f3e8ff", ring: "#a855f7" },
  { emoji: "🚀", label: "Ship", bg: "#e0e7ff", ring: "#6366f1" },
  { emoji: "👀", label: "Reviewing", bg: "#f1f5f9", ring: "#64748b" },
];

interface LiveCursorChatInputBubbleProps {
  open: boolean;
  screenX: number;
  screenY: number;
  color: string;
  text: string;
  onChangeText: (val: string) => void;
  onClose: () => void;
}

export function LiveCursorChatInputBubble({
  open,
  screenX,
  screenY,
  color,
  text,
  onChangeText,
  onClose,
}: LiveCursorChatInputBubbleProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (open) {
      const raf = window.requestAnimationFrame(() => {
        inputRef.current?.focus();
      });
      return () => window.cancelAnimationFrame(raf);
    }
  }, [open]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0, scale: 0.92, y: 4 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.94 }}
          transition={{ duration: 0.12 }}
          style={{
            left: Math.max(
              16,
              Math.min(
                screenX + 16,
                (typeof window !== "undefined" ? window.innerWidth : 1280) - 290
              )
            ),
            top: Math.max(
              58,
              Math.min(
                screenY + 14,
                (typeof window !== "undefined" ? window.innerHeight : 800) - 70
              )
            ),
            backgroundColor: color || "#1c1c1e",
          }}
          onPointerDown={(e) => e.stopPropagation()}
          className="fixed z-50 rounded-full rounded-tl-[3px] pl-3 pr-1.5 py-1.5 shadow-[0_8px_24px_rgba(15,23,42,0.2)] flex items-center gap-2 text-white min-w-[210px] max-w-[290px]"
        >
          <input
            ref={inputRef}
            type="text"
            maxLength={90}
            value={text}
            onChange={(e) => onChangeText(e.target.value)}
            onKeyDown={(e) => {
              e.stopPropagation();
              if (e.key === "Escape") {
                e.preventDefault();
                onChangeText("");
                onClose();
              } else if (e.key === "Enter") {
                e.preventDefault();
                onClose();
              }
            }}
            placeholder="Say something..."
            className="flex-1 bg-transparent text-white placeholder:text-white/70 text-xs font-medium focus:outline-none min-w-0"
          />
          <button
            type="button"
            onClick={() => {
              onChangeText("");
              onClose();
            }}
            title="Close (Esc)"
            className="w-5 h-5 rounded-full hover:bg-black/15 flex items-center justify-center cursor-pointer shrink-0"
          >
            <X className="w-3 h-3" />
          </button>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

interface StampWheelDockProps {
  open: boolean;
  activeEmoji: string;
  onSelectStamp: (emoji: string) => void;
  onOpenCursorChat: () => void;
  onClose: () => void;
}

export function StampWheelDock({
  open,
  activeEmoji,
  onSelectStamp,
  onOpenCursorChat,
  onClose,
}: StampWheelDockProps) {
  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0, x: -6 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: -4 }}
          transition={{ duration: 0.14 }}
          onPointerDown={(e) => e.stopPropagation()}
          className="absolute left-17 top-1/2 -translate-y-1/2 z-40 w-52 rounded-[12px] bg-white border border-[#e4e4e0] shadow-[0_12px_32px_rgba(15,23,42,0.12)] p-2.5 space-y-2 select-none"
        >
          <div className="flex items-center justify-between px-0.5">
            <span className="text-xs font-medium text-[#1c1c1e]">
              Reactions
            </span>
            <button
              type="button"
              onClick={onClose}
              className="w-5.5 h-5.5 rounded-[5px] hover:bg-[#f3f3f1] flex items-center justify-center text-[#8e8e93] cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="grid grid-cols-4 gap-1">
            {STAMP_PRESETS.map((st) => {
              const selected = activeEmoji === st.emoji;
              return (
                <button
                  key={st.emoji}
                  type="button"
                  onClick={() => onSelectStamp(st.emoji)}
                  title={st.label}
                  className={`h-10 rounded-[7px] border flex items-center justify-center transition cursor-pointer ${
                    selected
                      ? "border-[#4262ff] bg-[#eef2ff]"
                      : "border-[#ecece9] bg-[#fafaf9] hover:bg-white"
                  }`}
                >
                  <span className="text-lg leading-none">{st.emoji}</span>
                </button>
              );
            })}
          </div>

          <div className="pt-1.5 border-t border-[#ecece9]">
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenCursorChat();
              }}
              className="w-full h-8 px-2.5 rounded-[7px] hover:bg-[#f3f3f1] text-[#1c1c1e] text-xs font-medium flex items-center justify-between cursor-pointer transition"
            >
              <span className="flex items-center gap-1.5">
                <MessageCircle className="w-3.5 h-3.5 text-[#555861]" />
                <span>Cursor chat</span>
              </span>
              <kbd className="px-1.5 py-0.5 rounded-[4px] bg-[#f3f3f1] border border-[#e4e4e0] text-[10px] font-mono text-[#6e6e73]">
                /
              </kbd>
            </button>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
