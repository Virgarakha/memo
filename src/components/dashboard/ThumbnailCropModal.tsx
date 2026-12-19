"use client";

import { useEffect, useRef, useState } from "react";
import { motion } from "motion/react";
import { Check, Loader2, Move, RotateCcw, X, ZoomIn, ZoomOut } from "lucide-react";

interface ThumbnailCropModalProps {
  file: File;
  boardTitle: string;
  saving?: boolean;
  onConfirm: (cropped: { blob: Blob; dataUrl: string }) => Promise<void> | void;
  onCancel: () => void;
}

const OUTPUT_WIDTH = 960;
const OUTPUT_HEIGHT = 540; // Clean 16:9 widescreen card thumbnail ratio

export default function ThumbnailCropModal({
  file,
  boardTitle,
  saving = false,
  onConfirm,
  onCancel,
}: ThumbnailCropModalProps) {
  const frameRef = useRef<HTMLDivElement | null>(null);
  const imgRef = useRef<HTMLImageElement | null>(null);
  const dragRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    origOffsetX: number;
    origOffsetY: number;
  } | null>(null);

  const [objectUrl, setObjectUrl] = useState<string>("");
  const [naturalSize, setNaturalSize] = useState<{ w: number; h: number }>({
    w: 0,
    h: 0,
  });
  const [frameSize, setFrameSize] = useState<{ w: number; h: number }>({
    w: 440,
    h: 248,
  });
  const [zoom, setZoom] = useState<number>(1);
  const [offset, setOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const [exporting, setExporting] = useState(false);

  useEffect(() => {
    let active = true;
    const reader = new FileReader();
    reader.onload = () => {
      if (active && typeof reader.result === "string") {
        setObjectUrl(reader.result);
      }
    };
    reader.readAsDataURL(file);
    return () => {
      active = false;
      reader.abort();
    };
  }, [file]);

  useEffect(() => {
    const el = frameRef.current;
    if (!el) return;
    const measure = () => {
      setFrameSize({
        w: Math.max(200, el.clientWidth),
        h: Math.max(112, el.clientHeight),
      });
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Compute minimum scale so image always covers the entire 16:9 crop viewport
  const coverScale =
    naturalSize.w > 0 && naturalSize.h > 0
      ? Math.max(frameSize.w / naturalSize.w, frameSize.h / naturalSize.h)
      : 1;
  const renderedW = naturalSize.w * coverScale * zoom;
  const renderedH = naturalSize.h * coverScale * zoom;

  function clampOffset(nextX: number, nextY: number, z = zoom) {
    const rw = naturalSize.w * coverScale * z;
    const rh = naturalSize.h * coverScale * z;
    const maxX = Math.max(0, (rw - frameSize.w) / 2);
    const maxY = Math.max(0, (rh - frameSize.h) / 2);
    return {
      x: Math.max(-maxX, Math.min(maxX, nextX)),
      y: Math.max(-maxY, Math.min(maxY, nextY)),
    };
  }

  function handlePointerDown(e: React.PointerEvent<HTMLDivElement>) {
    e.preventDefault();
    e.stopPropagation();
    dragRef.current = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      origOffsetX: offset.x,
      origOffsetY: offset.y,
    };
    setIsDragging(true);
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Ignore capture errors
    }
  }

  function handlePointerMove(e: React.PointerEvent<HTMLDivElement>) {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;
    const dx = e.clientX - drag.startX;
    const dy = e.clientY - drag.startY;
    setOffset(clampOffset(drag.origOffsetX + dx, drag.origOffsetY + dy));
  }

  function handlePointerUp(e: React.PointerEvent<HTMLDivElement>) {
    if (dragRef.current?.pointerId === e.pointerId) {
      dragRef.current = null;
      setIsDragging(false);
    }
  }

  function handleZoomChange(nextZoom: number) {
    const clamped = Math.max(1, Math.min(3, Math.round(nextZoom * 100) / 100));
    setZoom(clamped);
    setOffset((prev) => clampOffset(prev.x, prev.y, clamped));
  }

  async function handleApplyCrop() {
    const img = imgRef.current;
    if (!img || naturalSize.w <= 0 || naturalSize.h <= 0 || exporting || saving) {
      return;
    }
    setExporting(true);
    try {
      const clamped = clampOffset(offset.x, offset.y, zoom);
      const totalScale = coverScale * zoom;
      const rw = naturalSize.w * totalScale;
      const rh = naturalSize.h * totalScale;

      // Top-left of image in frame coordinates
      const imgLeft = frameSize.w / 2 - rw / 2 + clamped.x;
      const imgTop = frameSize.h / 2 - rh / 2 + clamped.y;

      // Source crop rectangle in original image pixels
      const sx = Math.max(0, -imgLeft / totalScale);
      const sy = Math.max(0, -imgTop / totalScale);
      const sw = Math.min(naturalSize.w - sx, frameSize.w / totalScale);
      const sh = Math.min(naturalSize.h - sy, frameSize.h / totalScale);

      const canvas = document.createElement("canvas");
      canvas.width = OUTPUT_WIDTH;
      canvas.height = OUTPUT_HEIGHT;
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("Canvas context unavailable");

      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = "high";
      ctx.drawImage(img, sx, sy, sw, sh, 0, 0, OUTPUT_WIDTH, OUTPUT_HEIGHT);

      const dataUrl = canvas.toDataURL("image/jpeg", 0.88);
      const blob = await new Promise<Blob>((resolve) => {
        canvas.toBlob((b) => resolve(b ?? file), "image/webp", 0.88);
      });

      await onConfirm({ blob, dataUrl });
    } finally {
      setExporting(false);
    }
  }

  const busy = exporting || saving;

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.14 }}
      onClick={busy ? undefined : onCancel}
      className="fixed inset-0 z-[95] bg-black/45 flex items-center justify-center p-3 sm:p-4 select-none"
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.97, y: 10 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.98, y: 6 }}
        transition={{ duration: 0.15 }}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-[500px] rounded-[14px] bg-white border border-[#e4e4e0] shadow-[0_20px_56px_rgba(15,23,42,0.22)] overflow-hidden"
      >
        {/* Header */}
        <div className="px-4 sm:px-5 py-3.5 border-b border-[#ecece9] flex items-center justify-between gap-2">
          <div className="min-w-0">
            <h3 className="text-[15px] font-semibold text-[#1c1c1e] truncate">
              Crop board thumbnail
            </h3>
            <p className="text-[11.5px] text-[#6e6e73] truncate">
              {boardTitle} · Drag to reposition, slide to zoom
            </p>
          </div>
          <button
            type="button"
            disabled={busy}
            onClick={onCancel}
            aria-label="Cancel crop"
            className="w-7 h-7 rounded-[6px] hover:bg-[#f3f3f1] flex items-center justify-center text-[#656871] cursor-pointer shrink-0 disabled:opacity-40"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Interactive 16:9 Crop Frame */}
        <div className="p-4 sm:p-5 space-y-4">
          <div
            ref={frameRef}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            className={`relative w-full aspect-[16/9] rounded-[10px] overflow-hidden bg-[#141416] border border-[#dcdcd8] touch-none ${
              isDragging ? "cursor-grabbing" : "cursor-grab"
            }`}
          >
            {objectUrl && (
              /* eslint-disable-next-line @next/next/no-img-element */
              <img
                ref={imgRef}
                src={objectUrl}
                alt="Thumbnail crop preview"
                draggable={false}
                onLoad={(e) => {
                  const el = e.currentTarget;
                  setNaturalSize({
                    w: el.naturalWidth || 960,
                    h: el.naturalHeight || 540,
                  });
                  setZoom(1);
                  setOffset({ x: 0, y: 0 });
                }}
                style={{
                  width: renderedW || "100%",
                  height: renderedH || "100%",
                  left: "50%",
                  top: "50%",
                  transform: `translate(calc(-50% + ${offset.x}px), calc(-50% + ${offset.y}px))`,
                }}
                className="absolute max-w-none pointer-events-none select-none"
              />
            )}

            {/* Rule-of-thirds subtle framing guide */}
            <div
              aria-hidden="true"
              className={`pointer-events-none absolute inset-0 transition-opacity duration-150 ${
                isDragging ? "opacity-90" : "opacity-35"
              }`}
            >
              <div className="absolute inset-y-0 left-1/3 w-px bg-white/50" />
              <div className="absolute inset-y-0 left-2/3 w-px bg-white/50" />
              <div className="absolute inset-x-0 top-1/3 h-px bg-white/50" />
              <div className="absolute inset-x-0 top-2/3 h-px bg-white/50" />
            </div>

            <div className="pointer-events-none absolute bottom-2 left-2 px-2 py-0.5 rounded-md bg-black/60 text-white text-[10.5px] font-medium inline-flex items-center gap-1">
              <Move className="w-3 h-3" />
              <span>Drag to adjust</span>
            </div>
          </div>

          {/* Zoom Slider Controls */}
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => handleZoomChange(zoom - 0.15)}
              disabled={zoom <= 1}
              aria-label="Zoom out"
              className="w-8 h-8 rounded-[7px] border border-[#e4e4e0] hover:bg-[#f4f4f2] disabled:opacity-35 flex items-center justify-center text-[#1c1c1e] cursor-pointer shrink-0"
            >
              <ZoomOut className="w-3.5 h-3.5" />
            </button>

            <input
              type="range"
              min={1}
              max={3}
              step={0.02}
              value={zoom}
              onChange={(e) => handleZoomChange(Number(e.target.value))}
              aria-label="Zoom thumbnail"
              className="flex-1 accent-[#4262ff] cursor-pointer"
            />

            <button
              type="button"
              onClick={() => handleZoomChange(zoom + 0.15)}
              disabled={zoom >= 3}
              aria-label="Zoom in"
              className="w-8 h-8 rounded-[7px] border border-[#e4e4e0] hover:bg-[#f4f4f2] disabled:opacity-35 flex items-center justify-center text-[#1c1c1e] cursor-pointer shrink-0"
            >
              <ZoomIn className="w-3.5 h-3.5" />
            </button>

            <span className="w-10 text-right text-[11.5px] font-mono text-[#656871] tabular-nums shrink-0">
              {zoom.toFixed(1)}×
            </span>

            <button
              type="button"
              onClick={() => {
                setZoom(1);
                setOffset({ x: 0, y: 0 });
              }}
              title="Reset crop"
              className="w-8 h-8 rounded-[7px] border border-[#e4e4e0] hover:bg-[#f4f4f2] flex items-center justify-center text-[#656871] cursor-pointer shrink-0"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Footer */}
        <div className="px-4 sm:px-5 py-3 border-t border-[#ecece9] bg-[#fafaf9] flex items-center justify-end gap-2">
          <button
            type="button"
            disabled={busy}
            onClick={onCancel}
            className="h-9 px-3.5 rounded-[8px] border border-[#dcdcd8] bg-white hover:bg-[#f4f4f2] text-xs font-medium text-[#1c1c1e] cursor-pointer disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={busy || naturalSize.w === 0}
            onClick={() => void handleApplyCrop()}
            className="h-9 px-4 rounded-[8px] bg-[#4262ff] hover:bg-[#3353ef] disabled:opacity-50 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            {busy ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Check className="w-3.5 h-3.5" />
            )}
            <span>{busy ? "Saving..." : "Save thumbnail"}</span>
          </button>
        </div>
      </motion.div>
    </motion.div>
  );
}
