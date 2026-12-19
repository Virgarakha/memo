"use client";

import React, { useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Loader2, Plus, Sparkles, Wand2, X } from "lucide-react";
import type { IllustrationStyle } from "@/app/api/ai/illustration/route";

interface AiIllustrationModalProps {
  open: boolean;
  onInsertIllustration: (payload: {
    dataUrl: string;
    title: string;
    width: number;
    height: number;
  }) => void;
  onClose: () => void;
}

const STYLE_OPTIONS: Array<{ id: IllustrationStyle; label: string }> = [
  { id: "flat", label: "Flat Vector" },
  { id: "sticker", label: "Sticker" },
  { id: "isometric", label: "Isometric" },
  { id: "line", label: "Line Art" },
];

const QUICK_PROMPTS = [
  "Product launch rocket badge",
  "Isometric cloud database cluster",
  "Mobile app checkout screen icon",
  "Team sprint trophy sticker",
];

export default function AiIllustrationModal({
  open,
  onInsertIllustration,
  onClose,
}: AiIllustrationModalProps) {
  const [prompt, setPrompt] = useState("");
  const [style, setStyle] = useState<IllustrationStyle>("sticker");
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [preview, setPreview] = useState<{
    dataUrl: string;
    title: string;
  } | null>(null);

  async function handleGenerate(overridePrompt?: string) {
    const clean = (overridePrompt ?? prompt).trim();
    if (!clean || busy) return;
    if (overridePrompt) setPrompt(overridePrompt);
    setBusy(true);
    setErrorMsg(null);
    try {
      const res = await fetch("/api/ai/illustration", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prompt: clean, style }),
      });
      const data = (await res.json()) as {
        dataUrl?: string;
        title?: string;
        error?: string;
      };
      if (!res.ok || !data.dataUrl) {
        setErrorMsg(data.error || "Could not generate vector asset.");
        return;
      }
      setPreview({
        dataUrl: data.dataUrl,
        title: data.title || clean,
      });
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Network error generating asset."
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          className="fixed inset-0 z-50 bg-black/45 backdrop-blur-[2px] flex items-center justify-center p-3 sm:p-4"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.97, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.98, y: 8 }}
            transition={{ type: "spring", stiffness: 460, damping: 34 }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[520px] rounded-2xl bg-white border border-[#e4e4e0] shadow-[0_24px_60px_rgba(15,23,42,0.22)] overflow-hidden"
          >
            <div className="px-5 py-4 border-b border-[#ecece9] flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <span className="w-8 h-8 rounded-lg bg-[#eef2ff] text-[#3859ff] flex items-center justify-center shrink-0">
                  <Wand2 className="w-4 h-4" />
                </span>
                <div>
                  <h3 className="text-[15px] font-semibold text-[#1c1c1e]">
                    AI Illustration &amp; Sticker Generator
                  </h3>
                  <p className="text-[11.5px] text-[#656871]">
                    Generate crisp transparent SVG illustrations &amp; stickers
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="w-7 h-7 rounded-lg hover:bg-[#f3f3f1] text-[#656871] flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4">
              {errorMsg && (
                <div className="px-3 py-2 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium">
                  {errorMsg}
                </div>
              )}

              {/* Style Selector */}
              <div className="grid grid-cols-4 gap-1.5">
                {STYLE_OPTIONS.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setStyle(opt.id)}
                    className={`h-8 rounded-lg border text-xs font-medium transition cursor-pointer ${
                      style === opt.id
                        ? "border-[#3859ff] bg-[#eef2ff] text-[#3859ff]"
                        : "border-[#e4e4e0] bg-white hover:bg-[#f5f5f3] text-[#1c1c1e]"
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>

              {/* Prompt Input */}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void handleGenerate();
                }}
                className="flex flex-col sm:flex-row gap-2"
              >
                <input
                  type="text"
                  value={prompt}
                  onChange={(e) => setPrompt(e.target.value)}
                  placeholder="Describe an illustration, icon, or sticker..."
                  className="flex-1 h-9.5 rounded-lg border border-[#dcdcd8] bg-white px-3 text-[16px] sm:text-[13px] text-[#1c1c1e] placeholder:text-[#8e8e93] focus:outline-none focus:border-[#3859ff]"
                />
                <button
                  type="submit"
                  disabled={busy || !prompt.trim()}
                  className="h-9.5 px-4 rounded-lg bg-[#1c1c1e] hover:bg-black disabled:opacity-60 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 shrink-0 cursor-pointer"
                >
                  {busy ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Sparkles className="w-3.5 h-3.5" />
                  )}
                  <span>Generate</span>
                </button>
              </form>

              {/* Quick Prompts */}
              <div className="flex flex-wrap gap-1.5">
                {QUICK_PROMPTS.map((qp) => (
                  <button
                    key={qp}
                    type="button"
                    onClick={() => void handleGenerate(qp)}
                    className="px-2.5 py-1 rounded-full border border-[#e4e4e0] bg-[#fafaf9] hover:bg-[#eef2ff] hover:border-[#c7d4ff] text-[11px] text-[#555861] hover:text-[#3859ff] transition cursor-pointer"
                  >
                    {qp}
                  </button>
                ))}
              </div>

              {/* Checkerboard Transparency Preview */}
              <div
                style={{
                  backgroundImage:
                    "linear-gradient(45deg, #f0f0ec 25%, transparent 25%), linear-gradient(-45deg, #f0f0ec 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #f0f0ec 75%), linear-gradient(-45deg, transparent 75%, #f0f0ec 75%)",
                  backgroundSize: "16px 16px",
                  backgroundPosition: "0 0, 0 8px, 8px -8px, -8px 0px",
                }}
                className="h-56 rounded-xl border border-[#e4e4e0] bg-white flex items-center justify-center p-4 overflow-hidden"
              >
                {busy ? (
                  <div className="flex flex-col items-center gap-2 text-xs text-[#656871]">
                    <Loader2 className="w-5 h-5 animate-spin text-[#3859ff]" />
                    <span>Drawing transparent vector asset…</span>
                  </div>
                ) : preview ? (
                  /* eslint-disable-next-line @next/next/no-img-element */
                  <img
                    src={preview.dataUrl}
                    alt={preview.title}
                    className="max-h-48 max-w-full object-contain drop-shadow-sm"
                  />
                ) : (
                  <p className="text-xs text-[#8e8e93] text-center max-w-xs">
                    Your generated SVG illustration will appear here with a
                    transparent background, ready to drop onto the canvas.
                  </p>
                )}
              </div>

              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="h-9 px-3.5 rounded-lg border border-[#e4e4e0] hover:bg-[#f5f5f3] text-xs font-medium text-[#555861] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={!preview}
                  onClick={() => {
                    if (!preview) return;
                    onInsertIllustration({
                      dataUrl: preview.dataUrl,
                      title: preview.title,
                      width: 240,
                      height: 240,
                    });
                    onClose();
                  }}
                  className="h-9 px-4 rounded-lg bg-[#3859ff] hover:bg-[#2948eb] disabled:opacity-50 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Insert on Canvas</span>
                </button>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
