"use client";

import { useMemo, useState } from "react";
import { motion } from "motion/react";
import {
  buildEditablePptxBlob,
  generatePrdMarkdownFromBoard,
  generateReactTsxFromWidgets,
} from "@/lib/export-studio";
import { copyTextSafe } from "@/lib/id";
import type { BoardPageDef, CanvasWidget } from "@/types/memo";
import {
  Check,
  Code2,
  Copy,
  Download,
  FileText,
  Presentation,
  X,
} from "lucide-react";

interface ExportStudioModalProps {
  open: boolean;
  boardTitle: string;
  pages: BoardPageDef[];
  allWidgets: CanvasWidget[];
  pageWidgets: CanvasWidget[];
  selectedWidgets: CanvasWidget[];
  onExported?: (format: "pptx" | "tsx" | "md") => void;
  onClose: () => void;
}

function slugifyFile(name: string): string {
  return (
    name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "") || "memo-board"
  );
}

export default function ExportStudioModal({
  open,
  boardTitle,
  pages,
  allWidgets,
  pageWidgets,
  selectedWidgets,
  onExported,
  onClose,
}: ExportStudioModalProps) {
  const [tab, setTab] = useState<"pptx" | "tsx" | "md">("pptx");
  const [useSelectionOnly, setUseSelectionOnly] = useState(
    selectedWidgets.length > 0
  );
  const [copied, setCopied] = useState(false);

  const frames = useMemo(
    () =>
      pageWidgets
        .filter((w) => w.type === "frame" && !w.style.hidden)
        .sort((a, b) => a.x - b.x || a.y - b.y),
    [pageWidgets]
  );

  const targetWidgets =
    useSelectionOnly && selectedWidgets.length > 0
      ? selectedWidgets
      : pageWidgets;

  const tsxPreview = useMemo(
    () => generateReactTsxFromWidgets(boardTitle, targetWidgets),
    [boardTitle, targetWidgets]
  );

  const mdPreview = useMemo(
    () => generatePrdMarkdownFromBoard(boardTitle, pages, allWidgets),
    [boardTitle, pages, allWidgets]
  );

  function triggerDownload(blob: Blob, filename: string, fmt: "pptx" | "tsx" | "md") {
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 800);
    onExported?.(fmt);
  }

  function handleDownloadPptx() {
    const blob = buildEditablePptxBlob(boardTitle, frames, pageWidgets);
    triggerDownload(blob, `${slugifyFile(boardTitle)}.pptx`, "pptx");
  }

  function handleDownloadTsx() {
    const blob = new Blob([tsxPreview], { type: "text/plain;charset=utf-8" });
    triggerDownload(blob, `${slugifyFile(boardTitle)}.tsx`, "tsx");
  }

  function handleDownloadMd() {
    const blob = new Blob([mdPreview], { type: "text/markdown;charset=utf-8" });
    triggerDownload(blob, `${slugifyFile(boardTitle)}-prd.md`, "md");
  }

  function handleCopyCode() {
    const text = tab === "tsx" ? tsxPreview : mdPreview;
    void copyTextSafe(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 1600);
  }

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6">
      <div
        onClick={onClose}
        className="absolute inset-0 bg-[#191812]/50 backdrop-blur-xs"
      />
      <motion.div
        initial={{ opacity: 0, scale: 0.96, y: 10 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.96, y: 10 }}
        className="relative z-10 w-full max-w-3xl max-h-[88dvh] rounded-2xl bg-white border border-[#e4e4e0] shadow-2xl overflow-hidden flex flex-col"
      >
        {/* Header */}
        <div className="px-5 py-3.5 border-b border-[#ecece9] bg-[#fafaf9] flex items-center justify-between gap-3">
          <div>
            <h3 className="text-[15px] font-bold text-[#1c1c1e]">
              Multi-Target Export Studio
            </h3>
            <p className="text-[11.5px] text-[#6d7078]">
              Export editable PowerPoint slides, React/Tailwind components, or a
              structured PRD document.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="w-8 h-8 rounded-lg hover:bg-[#ecece9] flex items-center justify-center text-[#555861] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Tabs */}
        <div className="px-5 pt-3 pb-2 border-b border-[#f0f0ec] flex items-center justify-between gap-2 flex-wrap">
          <div className="inline-flex p-1 rounded-[10px] bg-[#efefec]">
            {(
              [
                { id: "pptx", label: "Editable .PPTX", Icon: Presentation },
                { id: "tsx", label: "React / Tailwind", Icon: Code2 },
                { id: "md", label: "PRD Markdown", Icon: FileText },
              ] as const
            ).map(({ id, label, Icon }) => (
              <button
                key={id}
                type="button"
                onClick={() => setTab(id)}
                className={`h-7.5 px-3 rounded-[7px] text-[12px] font-semibold inline-flex items-center gap-1.5 transition cursor-pointer ${
                  tab === id
                    ? "bg-white text-[#1c1c1e] shadow-2xs"
                    : "text-[#63656e] hover:text-[#1c1c1e]"
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{label}</span>
              </button>
            ))}
          </div>

          {tab === "tsx" && selectedWidgets.length > 0 && (
            <label className="inline-flex items-center gap-1.5 text-[12px] text-[#555861] cursor-pointer">
              <input
                type="checkbox"
                checked={useSelectionOnly}
                onChange={(e) => setUseSelectionOnly(e.target.checked)}
                className="accent-[#3859ff]"
              />
              <span>Selected only ({selectedWidgets.length})</span>
            </label>
          )}
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5">
          {tab === "pptx" && (
            <div className="space-y-4">
              <div className="rounded-xl border border-[#e4e4e0] bg-[#fafaf9] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-1">
                  <p className="text-[13.5px] font-bold text-[#1c1c1e]">
                    Native 16:9 PowerPoint / Google Slides Deck (.pptx)
                  </p>
                  <p className="text-[12px] text-[#63656e]">
                    {frames.length > 0
                      ? `Converts all ${frames.length} Frame(s) on the current page into editable slides with native text boxes and shapes.`
                      : `No Frames found — exports the entire current page (${pageWidgets.length} items) as a single editable 16:9 slide.`}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleDownloadPptx}
                  className="h-9 px-4 rounded-xl bg-[#3859ff] hover:bg-[#314cd9] text-white text-[12.5px] font-semibold inline-flex items-center justify-center gap-1.5 shrink-0 cursor-pointer"
                >
                  <Download className="w-4 h-4" />
                  <span>Download .PPTX</span>
                </button>
              </div>

              {/* Slide Breakdown Preview */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {(frames.length > 0
                  ? frames
                  : [
                      {
                        id: "full",
                        content: boardTitle || "Full Canvas",
                        style: { fill: "#f8f8f6" },
                      },
                    ]
                ).map((f, idx) => (
                  <div
                    key={f.id}
                    className="rounded-xl border border-[#e6e6e2] p-3 flex items-center gap-3 bg-white"
                  >
                    <span
                      style={{ backgroundColor: f.style.fill || "#f4f4f1" }}
                      className="w-14 h-9 rounded-md border border-black/10 flex items-center justify-center text-[11px] font-bold text-[#1c1c1e] shrink-0"
                    >
                      #{idx + 1}
                    </span>
                    <div className="min-w-0">
                      <p className="text-[12.5px] font-semibold text-[#1c1c1e] truncate">
                        {f.content || `Slide ${idx + 1}`}
                      </p>
                      <p className="text-[11px] text-[#7c7f88]">
                        16:9 editable shapes &amp; typography
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {(tab === "tsx" || tab === "md") && (
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[12px] font-semibold text-[#555861]">
                  {tab === "tsx"
                    ? `${slugifyFile(boardTitle)}.tsx · Clean Next.js + Tailwind`
                    : `${slugifyFile(boardTitle)}-prd.md · ${pages.length} page(s)`}
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={handleCopyCode}
                    className="h-8 px-3 rounded-lg border border-[#dededc] hover:bg-[#f4f4f1] text-[12px] font-semibold text-[#1c1c1e] inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    {copied ? (
                      <Check className="w-3.5 h-3.5 text-emerald-600" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                    <span>{copied ? "Copied" : "Copy"}</span>
                  </button>
                  <button
                    type="button"
                    onClick={tab === "tsx" ? handleDownloadTsx : handleDownloadMd}
                    className="h-8 px-3 rounded-lg bg-[#3859ff] hover:bg-[#314cd9] text-white text-[12px] font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Download .{tab}</span>
                  </button>
                </div>
              </div>

              <pre className="p-4 rounded-xl bg-[#18191e] text-[#e8eaed] text-[11.5px] leading-relaxed font-mono overflow-x-auto max-h-[52dvh] select-text">
                {tab === "tsx" ? tsxPreview : mdPreview}
              </pre>
            </div>
          )}
        </div>
      </motion.div>
    </div>
  );
}
