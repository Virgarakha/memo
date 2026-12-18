"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { createClient } from "@/lib/supabase/client";
import { copyTextSafe } from "@/lib/id";
import {
  canUsePlanFeature,
  downloadPortableTemplateJson,
  formatRupiah,
  generateBoardThumbnailSnapshot,
  processCustomThumbnailFile,
  serializeWidgetsForTemplate,
  TEMPLATE_CATEGORIES,
  TEMPLATE_PRICE_PRESETS,
  uploadTemplateThumbnailToStorage,
} from "@/lib/plans-and-templates";
import type { Json } from "@/types/database";
import type {
  Board,
  CanvasWidget,
  MarketplaceTemplate,
  PlanTier,
} from "@/types/memo";
import {
  Camera,
  Check,
  Copy,
  Crown,
  Download,
  Globe,
  ImagePlus,
  Loader2,
  Sparkles,
  Tag,
  X,
} from "lucide-react";

const ACCENT_SWATCHES = [
  "#f4f5f8",
  "#fef08a",
  "#dbeafe",
  "#dcfce7",
  "#fae8ff",
  "#ffe4e6",
];

interface PublishTemplateModalProps {
  board: Pick<
    Board,
    "id" | "title" | "description" | "background_style" | "thumbnail_accent"
  >;
  /** Optional live widgets when opened directly inside CanvasWorkspace */
  liveWidgets?: CanvasWidget[];
  userId: string;
  creatorName: string;
  teamPlan: PlanTier;
  existingTemplate?: MarketplaceTemplate | null;
  onPublished?: (saved: MarketplaceTemplate) => void;
  onOpenUpgrade?: () => void;
  onClose: () => void;
}

export default function PublishTemplateModal({
  board,
  liveWidgets,
  userId,
  creatorName,
  teamPlan,
  existingTemplate,
  onPublished,
  onOpenUpgrade,
  onClose,
}: PublishTemplateModalProps) {
  const supabase = useMemo(() => createClient(), []);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [title, setTitle] = useState(
    existingTemplate?.title || `${board.title} Template`
  );
  const [description, setDescription] = useState(
    existingTemplate?.description ||
      board.description ||
      "Template siap pakai lengkap dengan struktur frame, diagram, dan komponen kolaborasi."
  );
  const [category, setCategory] = useState<string>(
    existingTemplate?.category || TEMPLATE_CATEGORIES[0]
  );
  const [isPaid, setIsPaid] = useState<boolean>(
    existingTemplate?.is_paid ?? false
  );
  const [priceIdr, setPriceIdr] = useState<number>(
    existingTemplate?.price_idr && existingTemplate.price_idr > 0
      ? existingTemplate.price_idr
      : 49_000
  );
  const [accent, setAccent] = useState<string>(
    existingTemplate?.thumbnail_accent || board.thumbnail_accent || "#f4f5f8"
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

  // Fetch board widgets from Supabase if opened from Dashboard (where liveWidgets isn't in memory)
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

  // Auto-generate board snapshot thumbnail when in "auto" mode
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
        err instanceof Error ? err.message : "Gagal memproses gambar thumbnail."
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
      isPaid,
      priceIdr: isPaid ? Math.max(1000, priceIdr) : 0,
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
    if (isPaid && !canUsePlanFeature(teamPlan, "sell_paid_template")) {
      if (onOpenUpgrade) {
        onOpenUpgrade();
      } else {
        setErrorMsg(
          "Penjualan Template Berbayar tersedia mulai Paket Starter."
        );
      }
      return;
    }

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
      const effectivePrice = isPaid ? Math.max(1000, Math.round(priceIdr)) : 0;

      const payload = {
        creator_id: userId,
        creator_name: creatorName || "Creator",
        source_board_id: board.id,
        title: title.trim(),
        description: description.trim(),
        category,
        is_paid: isPaid,
        price_idr: effectivePrice,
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
        throw new Error(error?.message || "Gagal menyimpan template.");
      }

      setPublishedTemplate(saved);
      onPublished?.(saved);
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : "Terjadi kesalahan saat mempublikasikan template."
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
      transition={{ duration: 0.18 }}
      onPointerDown={(e) => {
        e.stopPropagation();
        if (e.target === e.currentTarget) onClose();
      }}
      onWheel={(e) => e.stopPropagation()}
      className="fixed inset-0 z-50 bg-[#050038]/45 backdrop-blur-[3px] flex items-center justify-center p-3 sm:p-5 select-text"
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.94, y: 16 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.96, y: 10 }}
        transition={{ type: "spring", stiffness: 440, damping: 30 }}
        onClick={(e) => e.stopPropagation()}
        className="relative w-full max-w-[820px] max-h-[calc(100vh-28px)] overflow-y-auto rounded-[24px] bg-white border border-[#e6e6e2] shadow-[0_28px_72px_rgba(5,0,56,0.25)] p-5 sm:p-7"
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-4 pb-4 border-b border-[#ecece8]">
          <div>
            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#eef2ff] text-[#4262ff] text-xs font-semibold mb-1.5">
              <Sparkles className="w-3.5 h-3.5" />
              <span>Export & Publikasi Template Memoverse</span>
            </div>
            <h2 className="font-miro-display text-xl sm:text-2xl font-bold text-[#050038]">
              Bagikan &ldquo;{board.title}&rdquo; sebagai Template
            </h2>
            <p className="text-xs text-[#656b81] mt-0.5">
              Atur thumbnail custom, tentukan lisensi Gratis atau Berbayar, lalu publikasikan agar dapat dipakai pengguna lain atau unduh file <code>.json</code>.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-9 h-9 rounded-full hover:bg-[#f2f2f0] flex items-center justify-center text-[#4a4d57] cursor-pointer shrink-0"
          >
            <X className="w-4.5 h-4.5" />
          </button>
        </div>

        {/* Success Published Banner */}
        <AnimatePresence>
          {publishedTemplate && (
            <motion.div
              initial={{ opacity: 0, y: -6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              className="mt-4 p-4 rounded-[16px] bg-emerald-50 border border-emerald-200 space-y-2.5"
            >
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <p className="text-xs font-bold text-emerald-900 flex items-center gap-1.5">
                  <Check className="w-4 h-4 text-emerald-600" />
                  Template &ldquo;{publishedTemplate.title}&rdquo; berhasil dipublikasikan ke Marketplace!
                </p>
                <span className="px-2.5 py-0.5 rounded-full bg-white border border-emerald-200 text-[11px] font-bold text-emerald-800">
                  {publishedTemplate.is_paid
                    ? formatRupiah(publishedTemplate.price_idr)
                    : "FREE"}
                </span>
              </div>
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                <input
                  type="text"
                  readOnly
                  value={shareUrl}
                  className="flex-1 px-3 py-1.5 rounded-lg bg-white border border-emerald-200 text-xs text-[#1c1c1e] font-mono"
                />
                <button
                  type="button"
                  onClick={() => {
                    void copyTextSafe(shareUrl);
                    setCopiedShareUrl(true);
                    setTimeout(() => setCopiedShareUrl(false), 1800);
                  }}
                  className="px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer shrink-0"
                >
                  {copiedShareUrl ? (
                    <>
                      <Check className="w-3.5 h-3.5" />
                      <span>Link Tersalin</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      <span>Salin Link Template</span>
                    </>
                  )}
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {errorMsg && (
          <div className="mt-4 p-3 rounded-[12px] bg-rose-50 border border-rose-200 text-rose-700 text-xs">
            {errorMsg}
          </div>
        )}

        <form
          onSubmit={(e) => void handlePublishToMarketplace(e)}
          className="mt-5 grid grid-cols-1 md:grid-cols-12 gap-6"
        >
          {/* LEFT COLUMN: Thumbnail Preview, Custom Upload & Auto-Capture */}
          <div className="md:col-span-5 space-y-3">
            <label className="block text-xs font-bold text-[#050038]">
              Thumbnail Template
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
              className="relative aspect-16/10 w-full rounded-[16px] border border-[#dfe2ec] overflow-hidden shadow-xs group flex items-center justify-center"
            >
              {loadingWidgets ? (
                <div className="flex flex-col items-center gap-2 text-xs text-[#656b81]">
                  <Loader2 className="w-5 h-5 animate-spin text-[#4262ff]" />
                  <span>Memuat isi board...</span>
                </div>
              ) : thumbnailPreviewUrl ? (
                /* eslint-disable-next-line @next/next/no-img-element */
                <img
                  src={thumbnailPreviewUrl}
                  alt="Preview thumbnail template"
                  className="w-full h-full object-cover"
                />
              ) : (
                <span className="text-xs text-[#656b81]">
                  Preview Thumbnail
                </span>
              )}

              {/* Live Price Badge Overlay on Thumbnail */}
              <div className="absolute top-2.5 right-2.5">
                {isPaid ? (
                  <span className="px-2.5 py-1 rounded-full bg-[#050038]/90 text-[#ffd02f] text-[11px] font-bold shadow-xs backdrop-blur-xs">
                    {formatRupiah(priceIdr)}
                  </span>
                ) : (
                  <span className="px-2.5 py-1 rounded-full bg-emerald-600/95 text-white text-[11px] font-bold shadow-xs">
                    FREE
                  </span>
                )}
              </div>

              <div className="absolute bottom-2.5 left-2.5 px-2 py-0.5 rounded-md bg-white/90 backdrop-blur-xs text-[10.5px] font-semibold text-[#1c1c1e]">
                {sourceWidgets.length} komponen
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

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="py-2 px-3 rounded-[10px] border border-[#dce0ea] bg-white hover:bg-[#f5f6fa] text-xs font-semibold text-[#1c1c1e] inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <ImagePlus className="w-3.5 h-3.5 text-[#4262ff]" />
                <span>Upload Gambar</span>
              </button>
              <button
                type="button"
                onClick={() => setThumbnailMode("auto")}
                className={`py-2 px-3 rounded-[10px] border text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer ${
                  thumbnailMode === "auto"
                    ? "border-[#4262ff] bg-[#eef2ff] text-[#4262ff]"
                    : "border-[#dce0ea] bg-white hover:bg-[#f5f6fa] text-[#1c1c1e]"
                }`}
              >
                <Camera className="w-3.5 h-3.5" />
                <span>Auto dari Board</span>
              </button>
            </div>

            {/* Background Accent Swatches (For Auto Snapshot) */}
            <div>
              <p className="text-[11px] font-medium text-[#656b81] mb-1.5">
                Warna Latar Cover:
              </p>
              <div className="flex items-center gap-2">
                {ACCENT_SWATCHES.map((sw) => (
                  <button
                    key={sw}
                    type="button"
                    onClick={() => {
                      setAccent(sw);
                      setThumbnailMode("auto");
                    }}
                    style={{ backgroundColor: sw }}
                    className={`w-6 h-6 rounded-full border transition cursor-pointer ${
                      accent === sw
                        ? "ring-2 ring-[#4262ff] border-white scale-110"
                        : "border-black/15"
                    }`}
                  />
                ))}
              </div>
            </div>
          </div>

          {/* RIGHT COLUMN: Metadata, Free vs Paid Pricing, and Actions */}
          <div className="md:col-span-7 space-y-4">
            <div>
              <label className="block text-xs font-bold text-[#050038] mb-1">
                Nama Template
              </label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                onKeyDown={(e) => e.stopPropagation()}
                placeholder="Contoh: SaaS Product Launch & Flowchart System"
                className="w-full px-3.5 py-2 rounded-[10px] border border-[#dce0ea] text-sm text-[#1c1c1e] focus:outline-none focus:border-[#4262ff]"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-[#050038] mb-1">
                  Kategori
                </label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="w-full px-3 py-2 rounded-[10px] border border-[#dce0ea] bg-white text-xs font-semibold text-[#1c1c1e] focus:outline-none focus:border-[#4262ff]"
                >
                  {TEMPLATE_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-[#050038] mb-1">
                  Pembuat (Creator)
                </label>
                <div className="px-3 py-2 rounded-[10px] border border-[#ecece8] bg-[#f8f9fb] text-xs font-semibold text-[#4a4d57] flex items-center justify-between">
                  <span className="truncate">{creatorName}</span>
                  {teamPlan === "business" && (
                    <span className="px-1.5 py-0.5 rounded bg-[#ffd02f] text-[#050038] text-[10px] font-bold">
                      Verified
                    </span>
                  )}
                </div>
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-[#050038] mb-1">
                Deskripsi & Cara Pakai Template
              </label>
              <textarea
                rows={2}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                onKeyDown={(e) => e.stopPropagation()}
                placeholder="Jelaskan manfaat template ini bagi pengguna lain..."
                className="w-full px-3.5 py-2 rounded-[10px] border border-[#dce0ea] text-xs text-[#1c1c1e] focus:outline-none focus:border-[#4262ff]"
              />
            </div>

            {/* Free vs Paid Pricing Selector */}
            <div className="rounded-[14px] border border-[#e5e7ef] bg-[#fafbfe] p-3.5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-[#050038] flex items-center gap-1.5">
                  <Tag className="w-3.5 h-3.5 text-[#4262ff]" />
                  <span>Tipe Akses Template</span>
                </span>
                <div className="inline-flex rounded-lg bg-[#eceef5] p-0.5 text-xs">
                  <button
                    type="button"
                    onClick={() => setIsPaid(false)}
                    className={`px-3 py-1 rounded-md font-semibold transition cursor-pointer ${
                      !isPaid
                        ? "bg-white text-emerald-700 shadow-2xs"
                        : "text-[#656b81]"
                    }`}
                  >
                    Gratis (Free)
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (!canUsePlanFeature(teamPlan, "sell_paid_template")) {
                        if (onOpenUpgrade) {
                          onOpenUpgrade();
                        } else {
                          setErrorMsg(
                            "Upgrade ke Paket Starter atau Business untuk menjual Template Berbayar."
                          );
                        }
                        return;
                      }
                      setIsPaid(true);
                    }}
                    className={`px-3 py-1 rounded-md font-semibold transition inline-flex items-center gap-1 cursor-pointer ${
                      isPaid
                        ? "bg-[#050038] text-[#ffd02f] shadow-2xs"
                        : "text-[#656b81]"
                    }`}
                  >
                    <span>Berbayar (Paid)</span>
                    {!canUsePlanFeature(teamPlan, "sell_paid_template") && (
                      <span className="inline-flex items-center gap-0.5 px-1 py-0.2 rounded bg-amber-100 text-amber-800 text-[9.5px] font-bold">
                        <Crown className="w-2.5 h-2.5" />
                        <span>PRO</span>
                      </span>
                    )}
                  </button>
                </div>
              </div>

              {isPaid ? (
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {TEMPLATE_PRICE_PRESETS.map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => setPriceIdr(preset)}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition cursor-pointer ${
                          priceIdr === preset
                            ? "border-[#4262ff] bg-[#eef2ff] text-[#4262ff]"
                            : "border-[#dce0ea] bg-white text-[#4a4d57]"
                        }`}
                      >
                        {formatRupiah(preset)}
                      </button>
                    ))}
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold text-[#656b81]">Rp</span>
                    <input
                      type="number"
                      min={1000}
                      step={1000}
                      value={priceIdr}
                      onChange={(e) =>
                        setPriceIdr(Math.max(0, Number(e.target.value) || 0))
                      }
                      onKeyDown={(e) => e.stopPropagation()}
                      className="w-40 px-3 py-1.5 rounded-lg border border-[#dce0ea] bg-white text-xs font-bold text-[#050038] focus:outline-none focus:border-[#4262ff]"
                    />
                    <span className="text-[11px] text-[#656b81]">
                      (Gratis otomatis bagi pelanggan Paket Business)
                    </span>
                  </div>
                </div>
              ) : (
                <p className="text-[11.5px] text-[#656b81]">
                  Semua pengguna Memo dapat langsung memakai template ini untuk membuat board baru secara gratis.
                </p>
              )}
            </div>

            {/* Footer Dual Action: Download Portable .json + Publish to Marketplace */}
            <div className="pt-2 flex flex-wrap items-center justify-between gap-2.5">
              <button
                type="button"
                disabled={loadingWidgets}
                onClick={handleExportJsonFile}
                className="py-2.5 px-4 rounded-xl border border-[#dce0ea] bg-white hover:bg-[#f5f6fa] text-xs font-semibold text-[#1c1c1e] inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5 text-[#4262ff]" />
                <span>Download File (.json)</span>
              </button>

              <button
                type="submit"
                disabled={publishing || loadingWidgets || !title.trim()}
                className="py-2.5 px-5 rounded-xl bg-[#4262ff] hover:bg-[#3353ef] disabled:opacity-60 text-white text-xs font-bold inline-flex items-center gap-2 shadow-xs cursor-pointer"
              >
                {publishing ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Globe className="w-4 h-4" />
                )}
                <span>
                  {existingTemplate
                    ? "Simpan Perubahan Template"
                    : "Publikasikan ke Marketplace"}
                </span>
              </button>
            </div>
          </div>
        </form>
      </motion.div>
    </motion.div>
  );
}
