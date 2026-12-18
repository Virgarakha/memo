"use client";

import { useMemo, useRef, useState } from "react";
import { motion } from "motion/react";
import { createClient } from "@/lib/supabase/client";
import {
  parseRichEmbedUrl,
  uploadPdfForBoardEmbed,
  type ParsedRichEmbed,
} from "@/lib/embed-utils";
import { Loader2, Upload, X } from "lucide-react";

interface EmbedInsertModalProps {
  boardId: string;
  onInsertEmbed: (embed: ParsedRichEmbed) => void;
  onClose: () => void;
}

export default function EmbedInsertModal({
  boardId,
  onInsertEmbed,
  onClose,
}: EmbedInsertModalProps) {
  const supabase = useMemo(() => createClient(), []);
  const pdfInputRef = useRef<HTMLInputElement | null>(null);
  const [urlInput, setUrlInput] = useState("");
  const [uploadingPdf, setUploadingPdf] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  function handleSubmitUrl(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg(null);
    const parsed = parseRichEmbedUrl(urlInput);
    if (!parsed) {
      setErrorMsg(
        "Enter a valid URL (YouTube, Figma, Loom, Google Docs/Maps, or PDF)."
      );
      return;
    }
    onInsertEmbed(parsed);
    onClose();
  }

  async function handlePdfFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (
      file.type !== "application/pdf" &&
      !file.name.toLowerCase().endsWith(".pdf")
    ) {
      setErrorMsg("Select a .pdf file.");
      return;
    }

    setUploadingPdf(true);
    setErrorMsg(null);
    try {
      const uploaded = await uploadPdfForBoardEmbed(supabase, boardId, file);
      onInsertEmbed(uploaded);
      onClose();
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Failed to upload PDF document."
      );
    } finally {
      setUploadingPdf(false);
    }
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
      className="fixed inset-0 z-50 bg-black/35 flex items-center justify-center p-4 select-text"
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.97, y: 8 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.98, y: 6 }}
        transition={{ duration: 0.15 }}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-[440px] rounded-[12px] bg-white border border-[#e4e4e0] shadow-[0_16px_48px_rgba(15,23,42,0.16)] overflow-hidden"
      >
        <div className="px-5 py-3.5 border-b border-[#ecece9] flex items-center justify-between gap-3">
          <h3 className="text-[15px] font-semibold text-[#1c1c1e]">
            Embed media or PDF
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="w-7 h-7 rounded-[6px] hover:bg-[#f3f3f1] flex items-center justify-center text-[#656871] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmitUrl} className="p-5 space-y-3.5">
          {errorMsg && (
            <div className="p-2.5 rounded-[7px] bg-rose-50 border border-rose-200 text-rose-700 text-xs">
              {errorMsg}
            </div>
          )}

          <div>
            <label className="block text-[12px] font-medium text-[#3a3a3c] mb-1">
              URL
            </label>
            <input
              type="url"
              autoFocus
              value={urlInput}
              onChange={(e) => setUrlInput(e.target.value)}
              onKeyDown={(e) => e.stopPropagation()}
              placeholder="https://figma.com/file/... or https://youtube.com/..."
              className="w-full h-8.5 px-3 rounded-[7px] border border-[#dcdcd8] text-xs text-[#1c1c1e] focus:outline-none focus:border-[#4262ff]"
            />
            <p className="text-[11px] text-[#6e6e73] mt-1">
              Supports Figma, YouTube, Loom, Google Docs, Google Maps, and PDF links.
            </p>
          </div>

          <input
            ref={pdfInputRef}
            type="file"
            accept="application/pdf,.pdf"
            className="hidden"
            onChange={(e) => void handlePdfFileChange(e)}
          />

          <div className="pt-2 border-t border-[#ecece9] flex items-center justify-between gap-2">
            <button
              type="button"
              disabled={uploadingPdf}
              onClick={() => pdfInputRef.current?.click()}
              className="h-8 px-3 rounded-[7px] border border-[#dcdcd8] bg-white hover:bg-[#f5f5f3] text-xs font-medium text-[#1c1c1e] inline-flex items-center gap-1.5 cursor-pointer"
            >
              {uploadingPdf ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin text-[#4262ff]" />
              ) : (
                <Upload className="w-3.5 h-3.5 text-[#656871]" />
              )}
              <span>Upload PDF</span>
            </button>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={onClose}
                className="h-8 px-3 rounded-[7px] text-xs font-medium text-[#555861] hover:bg-[#f3f3f1] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={!urlInput.trim() || uploadingPdf}
                className="h-8 px-3.5 rounded-[7px] bg-[#4262ff] hover:bg-[#3353ef] disabled:opacity-50 text-white text-xs font-medium cursor-pointer"
              >
                Insert
              </button>
            </div>
          </div>
        </form>
      </motion.div>
    </motion.div>
  );
}
