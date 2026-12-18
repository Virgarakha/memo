"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { createClient } from "@/lib/supabase/client";
import { copyTextSafe } from "@/lib/id";
import {
  downloadPortableTemplateJson,
  generateBoardThumbnailSnapshot,
  processCustomThumbnailFile,
  serializeWidgetsForTemplate,
  TEMPLATE_CATEGORIES,
  uploadTemplateThumbnailToStorage,
} from "@/lib/plans-and-templates";
import type { Json } from "@/types/database";
import type {
  Board,
  CanvasWidget,
  MarketplaceTemplate,
} from "@/types/memo";
import {
  Camera,
  Check,
  Copy,
  Download,
  ImagePlus,
  Loader2,
  X,
} from "lucide-react";

const ACCENT_SWATCHES = [
  "#fafaf9",
  "#fff6b3",
  "#e8ecff",
  "#dcfce7",
  "#f3e8ff",
  "#ffe4e6",
];

interface PublishTemplateModalProps {
  board: Pick<
    Board,
    "id" | "title" | "description" | "background_style" | "thumbnail_accent"
  >;
  liveWidgets?: CanvasWidget[];
  userId: string;
  creatorName: string;
  existingTemplate?: MarketplaceTemplate | null;
  onPublished?: (saved: MarketplaceTemplate) => void;
  onClose: () => void;
}

export default function PublishTemplateModal({
  board,
  liveWidgets,
  userId,
  creatorName,
  existingTemplate,
  onPublished,
  onClose,
}: PublishTemplateModalProps) {
  const supabase = useMemo(() => createClient(), []);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [title, setTitle] = useState(
    existingTemplate?.title || `${board.title}`
  );
  const [description, setDescription] = useState(
    existingTemplate?.description ||
      board.description ||
      "Reusable canvas layout with frames, notes, and diagrams."
  );
  const [category, setCategory] = useState<string>(
    existingTemplate?.category || TEMPLATE_CATEGORIES[0]
  );
  const [accent, setAccent] = useState<string>(
    existingTemplate?.thumbnail_accent || board.thumbnail_accent || "#fafaf9"
  );

  const [sourceWidgets, setSourceWidgets] = useState<CanvasWidget[]>(
    () => liveWidgets ?? []
  );
  const [loadingWidgets, setLoadingWidgets] = useState(!liveWidgets);

  const [thumbnailPreviewUrl, setThumbnailPreviewUrl] = useState<string | null>(
    existingTemplate?.thumbnail_url ?? null
  );
  const [thumbnailBlob, setThumbnailBlob] = useState<Blob | null>(null);
  const [thumbnailMode, setThumbnailMode] = useState<"auto" | "custom">(
    existingTemplate?.thumbnail_url ? "custom" : "auto"
  );

  const [publishing, setPublishing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [publishedTemplate, setPublishedTemplate] =
    useState<MarketplaceTemplate | null>(null);
  const [copiedShareUrl, setCopiedShareUrl] = useState(false);

  useEffect(() => {
    if (liveWidgets) return;
    let cancelled = false;
    async function fetchWidgets() {
      setLoadingWidgets(true);
      const { data } = await supabase
        .from("board_widgets")
        .select("*")
        .eq("board_id", board.id)
        .order("z_index", { ascending: true });

      if (!cancelled) {
        const mapped: CanvasWidget[] = (data ?? []).map((row) => ({
          id: row.id,
          board_id: row.board_id,
          parent_frame_id: row.parent_frame_id,
          type: row.type as CanvasWidget["type"],
          x: row.x,
          y: row.y,
          width: row.width,
          height: row.height,
          rotation: row.rotation,
          z_index: row.z_index,
          content: row.content,
          style: (row.style ?? {}) as CanvasWidget["style"],
          is_locked: row.is_locked,
          created_by: row.created_by,
          author_name: row.author_name,
        }));
        setSourceWidgets(mapped);
        setLoadingWidgets(false);
      }
    }
    void fetchWidgets();
    return () => {
      cancelled = true;
    };
  }, [board.id, liveWidgets, supabase]);

  useEffect(() => {
    if (thumbnailMode !== "auto" || loadingWidgets) return;
    let cancelled = false;
    async function capture() {
      const snap = await generateBoardThumbnailSnapshot(
        title || board.title,
        sourceWidgets,
        accent
      );
      if (!cancelled && snap) {
        setThumbnailBlob(snap.blob);
        setThumbnailPreviewUrl(snap.dataUrl);
      }
    }
    void capture();
    return () => {
      cancelled = true;
    };
  }, [thumbnailMode, loadingWidgets, sourceWidgets, accent, title, board.title]);

  async function handleCustomThumbnailUpload(file: File) {
    setErrorMsg(null);
    try {
      const processed = await processCustomThumbnailFile(file);
      setThumbnailMode("custom");
      setThumbnailBlob(processed.blob);
      setThumbnailPreviewUrl(processed.dataUrl);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Failed to process thumbnail image."
      );
    }
  }

  function handleExportJsonFile() {
    const normalizedWidgets = serializeWidgetsForTemplate(sourceWidgets);
    downloadPortableTemplateJson({
      format: "memo-template-v1",
      exportedAt: new Date().toISOString(),
      title: title.trim() || `${board.title} Template`,
      description: description.trim(),
      category,
      isPaid: false,
      priceIdr: 0,
      creatorName,
      backgroundStyle:
        board.background_style === "dots" || board.background_style === "blank"
          ? board.background_style
          : "grid",
      thumbnailAccent: accent,
      thumbnailDataUrl: thumbnailPreviewUrl,
      widgets: normalizedWidgets,
    });
  }

  async function handlePublishToMarketplace(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim() || publishing) return;

    setPublishing(true);
    setErrorMsg(null);
    try {
      let finalThumbnailUrl = existingTemplate?.thumbnail_url ?? null;
      if (thumbnailBlob) {
        finalThumbnailUrl = await uploadTemplateThumbnailToStorage(
          supabase,
          userId,
          thumbnailBlob
        );
      }

      const normalizedWidgets = serializeWidgetsForTemplate(sourceWidgets);

      const payload = {
        creator_id: userId,
        creator_name: creatorName || "Creator",
        source_board_id: board.id,
        title: title.trim(),
        description: description.trim(),
        category,
        is_paid: false,
        price_idr: 0,
        thumbnail_url: finalThumbnailUrl,
        thumbnail_accent: accent,
        background_style:
          board.background_style === "dots" || board.background_style === "blank"
            ? board.background_style
            : "grid",
        widgets_payload: normalizedWidgets as unknown as NonNullable<Json>,
        widget_count: normalizedWidgets.length,
        is_published: true,
      };

      const query = existingTemplate
        ? supabase
            .from("marketplace_templates")
            .update(payload)
            .eq("id", existingTemplate.id)
            .select("*")
            .single()
        : supabase
            .from("marketplace_templates")
            .insert(payload)
            .select("*")
            .single();

      const { data: saved, error } = await query;
      if (error || !saved) {
        throw new Error(error?.message || "Failed to save template.");
      }

      setPublishedTemplate(saved);
      onPublished?.(saved);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Failed to publish template."
      );
    } finally {
      setPublishing(false);
    }
  }

  const shareUrl =
    publishedTemplate && typeof window !== "undefined"
      ? `${window.location.origin}/dashboard?template=${publishedTemplate.id}`
      : "";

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
      onWheel={(e) => e.stopPropagation()}
      className="fixed inset-0 z-50 bg-black/35 flex items-center justify-center p-4 select-text"
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.97, y: 8 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.98, y: 6 }}
        transition={{ duration: 0.15 }}
        onClick={(e) => e.stopPropagation()}
        className="relative w-full max-w-[680px] max-h-[calc(100vh-32px)] overflow-y-auto rounded-[12px] bg-white border border-[#e4e4e0] shadow-[0_16px_48px_rgba(15,23,42,0.16)]"
      >
        <div className="px-5 py-3.5 border-b border-[#ecece9] flex items-center justify-between gap-4">
          <h2 className="text-[15px] font-semibold text-[#1c1c1e] truncate">
            {existingTemplate ? "Edit template" : `Publish "${board.title}" as template`}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="w-7 h-7 rounded-[6px] hover:bg-[#f3f3f1] flex items-center justify-center text-[#656871] cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          <AnimatePresence>
            {publishedTemplate && (
              <motion.div
                initial={{ opacity: 0, y: -4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                className="p-3 rounded-[8px] bg-[#fafaf9] border border-[#e4e4e0] space-y-2"
              >
                <p className="text-xs font-medium text-[#1c1c1e] flex items-center gap-1.5">
                  <Check className="w-3.5 h-3.5 text-[#4262ff]" />
                  Published &ldquo;{publishedTemplate.title}&rdquo;
                </p>
                <div className="flex items-center gap-1.5">
                  <input
                    type="text"
                    readOnly
                    value={shareUrl}
                    className="flex-1 h-8 px-2.5 rounded-[7px] bg-white border border-[#e4e4e0] text-xs text-[#1c1c1e] font-mono"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      void copyTextSafe(shareUrl);
                      setCopiedShareUrl(true);
                      setTimeout(() => setCopiedShareUrl(false), 1800);
                    }}
                    className="h-8 px-3 rounded-[7px] bg-[#1c1c1e] text-white text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer shrink-0"
                  >
                    {copiedShareUrl ? (
                      <>
                        <Check className="w-3.5 h-3.5" />
                        <span>Copied</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        <span>Copy link</span>
                      </>
                    )}
                  </button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {errorMsg && (
            <div className="p-2.5 rounded-[8px] bg-rose-50 border border-rose-200 text-rose-700 text-xs">
              {errorMsg}
            </div>
          )}

          <form
            onSubmit={(e) => void handlePublishToMarketplace(e)}
            className="grid grid-cols-1 md:grid-cols-12 gap-5"
          >
            {/* Thumbnail Column */}
            <div className="md:col-span-5 space-y-2.5">
              <label className="block text-[12px] font-medium text-[#3a3a3c]">
                Preview
              </label>

              <div
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault();
                  const f = e.dataTransfer.files?.[0];
                  if (f && f.type.startsWith("image/")) {
                    void handleCustomThumbnailUpload(f);
                  }
                }}
                style={{ backgroundColor: accent }}
                className="relative aspect-16/10 w-full rounded-[8px] border border-[#e4e4e0] overflow-hidden flex items-center justify-center"
              >
                {loadingWidgets ? (
                  <Loader2 className="w-4 h-4 animate-spin text-[#4262ff]" />
                ) : thumbnailPreviewUrl ? (
                  /* eslint-disable-next-line @next/next/no-img-element */
                  <img
                    src={thumbnailPreviewUrl}
                    alt="Template preview"
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <span className="text-xs text-[#6e6e73]">Preview</span>
                )}

                <div className="absolute bottom-2 left-2 px-1.5 py-0.5 rounded-[4px] bg-white/90 text-[10.5px] font-medium text-[#555861] tabular-nums">
                  {sourceWidgets.length} items
                </div>
              </div>

              <input
                ref={fileInputRef}
                type="file"
                accept="image/png,image/jpeg,image/webp,image/gif"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) void handleCustomThumbnailUpload(file);
                  e.target.value = "";
                }}
              />

              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="h-8 px-2.5 rounded-[7px] border border-[#dcdcd8] bg-white hover:bg-[#f5f5f3] text-xs font-medium text-[#1c1c1e] inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <ImagePlus className="w-3.5 h-3.5 text-[#656871]" />
                  <span>Upload</span>
                </button>
                <button
                  type="button"
                  onClick={() => setThumbnailMode("auto")}
                  className={`h-8 px-2.5 rounded-[7px] border text-xs font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer ${
                    thumbnailMode === "auto"
                      ? "border-[#4262ff] bg-[#eef2ff] text-[#4262ff]"
                      : "border-[#dcdcd8] bg-white hover:bg-[#f5f5f3] text-[#1c1c1e]"
                  }`}
                >
                  <Camera className="w-3.5 h-3.5" />
                  <span>Auto snapshot</span>
                </button>
              </div>

              <div className="flex items-center gap-1.5 pt-0.5">
                {ACCENT_SWATCHES.map((sw) => (
                  <button
                    key={sw}
                    type="button"
                    onClick={() => {
                      setAccent(sw);
                      setThumbnailMode("auto");
                    }}
                    style={{ backgroundColor: sw }}
                    className={`w-5 h-5 rounded-full border transition cursor-pointer ${
                      accent === sw
                        ? "ring-2 ring-[#4262ff] border-white"
                        : "border-black/15"
                    }`}
                  />
                ))}
              </div>
            </div>

            {/* Metadata Column */}
            <div className="md:col-span-7 space-y-3.5">
              <div>
                <label className="block text-[12px] font-medium text-[#3a3a3c] mb-1">
                  Title
                </label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  onKeyDown={(e) => e.stopPropagation()}
                  placeholder="Product Launch & Architecture"
                  className="w-full h-8.5 px-3 rounded-[7px] border border-[#dcdcd8] text-[13px] text-[#1c1c1e] focus:outline-none focus:border-[#4262ff]"
                />
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-[12px] font-medium text-[#3a3a3c] mb-1">
                    Category
                  </label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="w-full h-8.5 px-2.5 rounded-[7px] border border-[#dcdcd8] bg-white text-xs font-medium text-[#1c1c1e] focus:outline-none focus:border-[#4262ff]"
                  >
                    {TEMPLATE_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[12px] font-medium text-[#3a3a3c] mb-1">
                    Author
                  </label>
                  <div className="h-8.5 px-3 rounded-[7px] border border-[#ecece9] bg-[#fafaf9] text-xs text-[#555861] flex items-center truncate">
                    {creatorName}
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-[12px] font-medium text-[#3a3a3c] mb-1">
                  Description
                </label>
                <textarea
                  rows={3}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  onKeyDown={(e) => e.stopPropagation()}
                  placeholder="How teams can use this layout..."
                  className="w-full px-3 py-2 rounded-[7px] border border-[#dcdcd8] text-xs text-[#1c1c1e] focus:outline-none focus:border-[#4262ff]"
                />
              </div>

              <div className="pt-2 border-t border-[#ecece9] flex items-center justify-between gap-2">
                <button
                  type="button"
                  disabled={loadingWidgets}
                  onClick={handleExportJsonFile}
                  className="h-8.5 px-3 rounded-[7px] border border-[#dcdcd8] bg-white hover:bg-[#f5f5f3] text-xs font-medium text-[#1c1c1e] inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5 text-[#656871]" />
                  <span>Export .json</span>
                </button>

                <button
                  type="submit"
                  disabled={publishing || loadingWidgets || !title.trim()}
                  className="h-8.5 px-4 rounded-[7px] bg-[#4262ff] hover:bg-[#3353ef] disabled:opacity-60 text-white text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
                >
                  {publishing && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>{existingTemplate ? "Save changes" : "Publish"}</span>
                </button>
              </div>
            </div>
          </form>
        </div>
      </motion.div>
    </motion.div>
  );
}
