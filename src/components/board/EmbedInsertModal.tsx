"use client";

import { useMemo, useRef, useState } from "react";
import { motion } from "motion/react";
import { createClient } from "@/lib/supabase/client";
import {
  parseRichEmbedUrl,
  uploadPdfForBoardEmbed,
  type ParsedRichEmbed,
} from "@/lib/embed-utils";
import {
  Code2,
  FileText,
  Globe,
  Layers,
  Loader2,
  Upload,
  Video,
  X,
} from "lucide-react";

interface EmbedInsertModalProps {
  boardId: string;
  onInsertEmbed: (embed: ParsedRichEmbed) => void;
  onClose: () => void;
}

const SAMPLE_EMBEDS = [
  {
    label: "YouTube Demo",
    url: "https://www.youtube.com/watch?v=M7lc1UVf-VE",
  },
  {
    label: "Google Maps Jakarta",
    url: "https://www.google.com/maps?q=Monas+Jakarta",
  },
];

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
        "Masukkan URL yang valid (contoh: https://youtube.com/watch?v=..., link Figma, Loom, Google Maps, atau PDF)."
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
    if (file.type !== "application/pdf" && !file.name.toLowerCase().endsWith(".pdf")) {
      setErrorMsg("Pilih file berformat .pdf.");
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
        err instanceof Error ? err.message : "Gagal mengunggah dokumen PDF."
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
      transition={{ duration: 0.16 }}
      onPointerDown={(e) => {
        e.stopPropagation();
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-50 bg-[#050038]/40 backdrop-blur-[2px] flex items-center justify-center p-4 select-text"
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.94, y: 12 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.96, y: 8 }}
        transition={{ type: "spring", stiffness: 460, damping: 30 }}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg rounded-[22px] bg-white border border-[#e6e6e2] shadow-[0_24px_64px_rgba(5,0,56,0.24)] p-6 space-y-4"
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#eef2ff] text-[#4262ff] text-[11px] font-bold mb-1">
              <Code2 className="w-3.5 h-3.5" />
              Rich Media & Document Embed
            </span>
            <h3 className="text-lg font-bold text-[#050038]">
              Sematkan YouTube, Figma, Maps, atau PDF
            </h3>
            <p className="text-xs text-[#656b81] mt-0.5">
              Putar video, interaksi dengan prototipe Figma, atau baca halaman PDF langsung di atas kanvas board.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full hover:bg-[#f2f2f0] flex items-center justify-center text-[#4a4d57] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Supported badges */}
        <div className="flex flex-wrap items-center gap-2 text-[11px] text-[#4a4d57]">
          <span className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-[#f6f6f4] font-medium">
            <Video className="w-3.5 h-3.5 text-rose-600" /> YouTube & Loom
          </span>
          <span className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-[#f6f6f4] font-medium">
            <Layers className="w-3.5 h-3.5 text-violet-600" /> Figma Design
          </span>
          <span className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-[#f6f6f4] font-medium">
            <FileText className="w-3.5 h-3.5 text-amber-600" /> PDF Multi-Halaman
          </span>
          <span className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-[#f6f6f4] font-medium">
            <Globe className="w-3.5 h-3.5 text-sky-600" /> Google Docs & Maps
          </span>
        </div>

        {errorMsg && (
          <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs">
            {errorMsg}
          </div>
        )}

        <form onSubmit={handleSubmitUrl} className="space-y-3">
          <div>
            <label className="block text-xs font-bold text-[#050038] mb-1">
              URL Media / Dokumen
            </label>
            <input
              type="url"
              autoFocus
              value={urlInput}
              onChange={(e) => setUrlInput(e.target.value)}
              onKeyDown={(e) => e.stopPropagation()}
              placeholder="https://www.youtube.com/watch?v=... atau https://www.figma.com/file/..."
              className="w-full px-3.5 py-2.5 rounded-xl border border-[#dce0ea] text-xs text-[#1c1c1e] focus:outline-none focus:border-[#4262ff]"
            />
          </div>

          <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
            <span className="text-[#787b86]">Coba contoh cepat:</span>
            {SAMPLE_EMBEDS.map((s) => (
              <button
                key={s.label}
                type="button"
                onClick={() => setUrlInput(s.url)}
                className="px-2 py-0.5 rounded-md bg-[#eef2ff] hover:bg-[#dfe7ff] text-[#4262ff] font-semibold cursor-pointer"
              >
                {s.label}
              </button>
            ))}
          </div>

          <input
            ref={pdfInputRef}
            type="file"
            accept="application/pdf,.pdf"
            className="hidden"
            onChange={(e) => void handlePdfFileChange(e)}
          />

          <div className="pt-2 border-t border-[#ecece8] flex flex-wrap items-center justify-between gap-2">
            <button
              type="button"
              disabled={uploadingPdf}
              onClick={() => pdfInputRef.current?.click()}
              className="py-2 px-3.5 rounded-xl border border-[#dce0ea] bg-white hover:bg-[#f5f6fa] text-xs font-semibold text-[#1c1c1e] inline-flex items-center gap-1.5 cursor-pointer"
            >
              {uploadingPdf ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin text-[#4262ff]" />
              ) : (
                <Upload className="w-3.5 h-3.5 text-[#4262ff]" />
              )}
              <span>Upload File PDF (.pdf)</span>
            </button>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="py-2 px-3.5 rounded-xl text-xs font-semibold text-[#656b81] hover:bg-[#f2f2f0] cursor-pointer"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={!urlInput.trim() || uploadingPdf}
                className="py-2 px-4 rounded-xl bg-[#4262ff] hover:bg-[#3353ef] disabled:opacity-50 text-white text-xs font-bold cursor-pointer"
              >
                Sematkan ke Kanvas →
              </button>
            </div>
          </div>
        </form>
      </motion.div>
    </motion.div>
  );
}
