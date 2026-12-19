"use client";

import React, { useState } from "react";
import { motion } from "motion/react";
import { Check, Crop, Eraser, Loader2, RotateCcw, X } from "lucide-react";
import type { CanvasWidget } from "@/types/memo";

interface ImageEditorModalProps {
  widget: CanvasWidget;
  onApply: (patch: {
    imageUrl?: string;
    width?: number;
    height?: number;
    naturalWidth?: number;
    naturalHeight?: number;
    imageBorderRadius: number;
    imageShadow: boolean;
  }) => void;
  onClose: () => void;
}

const RADIUS_PRESETS = [
  { label: "Sharp", value: 0 },
  { label: "Soft", value: 12 },
  { label: "Round", value: 24 },
  { label: "Circle", value: 999 },
];

export default function ImageEditorModal({
  widget,
  onApply,
  onClose,
}: ImageEditorModalProps) {
  const srcUrl = widget.style.imageUrl || "";
  const [cropTop, setCropTop] = useState(0);
  const [cropBottom, setCropBottom] = useState(0);
  const [cropLeft, setCropLeft] = useState(0);
  const [cropRight, setCropRight] = useState(0);
  const [removeBg, setRemoveBg] = useState(false);
  const [tolerance, setTolerance] = useState(34);
  const [borderRadius, setBorderRadius] = useState<number>(
    widget.style.imageBorderRadius ?? 12
  );
  const [imageShadow, setImageShadow] = useState<boolean>(
    widget.style.imageShadow ?? true
  );
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const needsPixelProcessing =
    removeBg || cropTop > 0 || cropBottom > 0 || cropLeft > 0 || cropRight > 0;

  function applyAspectPreset(ratio: number | null) {
    if (!ratio) {
      setCropTop(0);
      setCropBottom(0);
      setCropLeft(0);
      setCropRight(0);
      return;
    }
    const nw = widget.style.naturalWidth || widget.width || 400;
    const nh = widget.style.naturalHeight || widget.height || 300;
    const currentRatio = nw / Math.max(1, nh);
    if (currentRatio > ratio) {
      const keepW = (ratio / currentRatio) * 100;
      const trimEach = Math.max(0, Math.min(40, Math.round((100 - keepW) / 2)));
      setCropLeft(trimEach);
      setCropRight(trimEach);
      setCropTop(0);
      setCropBottom(0);
    } else {
      const keepH = (currentRatio / ratio) * 100;
      const trimEach = Math.max(0, Math.min(40, Math.round((100 - keepH) / 2)));
      setCropTop(trimEach);
      setCropBottom(trimEach);
      setCropLeft(0);
      setCropRight(0);
    }
  }

  async function handleSave() {
    if (!needsPixelProcessing) {
      onApply({
        imageBorderRadius: borderRadius,
        imageShadow,
      });
      onClose();
      return;
    }

    if (!srcUrl) return;
    setBusy(true);
    setErrorMsg(null);
    try {
      const img = await new Promise<HTMLImageElement>((resolve, reject) => {
        const el = new Image();
        el.crossOrigin = "anonymous";
        el.onload = () => resolve(el);
        el.onerror = () =>
          reject(
            new Error(
              "Could not load image pixels (external image CORS restriction)."
            )
          );
        el.src = srcUrl;
      });

      const nw = img.naturalWidth || img.width || 320;
      const nh = img.naturalHeight || img.height || 320;
      const sx = Math.round((cropLeft / 100) * nw);
      const sy = Math.round((cropTop / 100) * nh);
      const sw = Math.max(16, Math.round(((100 - cropLeft - cropRight) / 100) * nw));
      const sh = Math.max(16, Math.round(((100 - cropTop - cropBottom) / 100) * nh));

      const maxDim = 1400;
      const scale = Math.min(1, maxDim / Math.max(sw, sh));
      const outW = Math.max(16, Math.round(sw * scale));
      const outH = Math.max(16, Math.round(sh * scale));

      const canvas = document.createElement("canvas");
      canvas.width = outW;
      canvas.height = outH;
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("Canvas 2D context unavailable.");

      ctx.clearRect(0, 0, outW, outH);
      ctx.drawImage(img, sx, sy, sw, sh, 0, 0, outW, outH);

      if (removeBg) {
        const imgData = ctx.getImageData(0, 0, outW, outH);
        const px = imgData.data;
        const threshold = 255 - tolerance;
        const softBand = Math.max(12, Math.round(tolerance * 0.55));
        for (let i = 0; i < px.length; i += 4) {
          const r = px[i];
          const g = px[i + 1];
          const b = px[i + 2];
          const minCh = Math.min(r, g, b);
          const chroma = Math.max(r, g, b) - minCh;
          if (minCh >= threshold && chroma <= tolerance) {
            px[i + 3] = 0;
          } else if (minCh >= threshold - softBand && chroma <= tolerance + 14) {
            const factor = (threshold - minCh) / softBand;
            px[i + 3] = Math.round(px[i + 3] * Math.max(0, Math.min(1, factor)));
          }
        }
        ctx.putImageData(imgData, 0, 0);
      }

      const outDataUrl = canvas.toDataURL("image/png");
      const nextHeight = Math.max(
        48,
        Math.round(widget.width * (outH / Math.max(1, outW)))
      );

      onApply({
        imageUrl: outDataUrl,
        width: widget.width,
        height: nextHeight,
        naturalWidth: outW,
        naturalHeight: outH,
        imageBorderRadius: borderRadius,
        imageShadow: removeBg ? false : imageShadow,
      });
      onClose();
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : "Unable to process this image in the browser."
      );
    } finally {
      setBusy(false);
    }
  }

  return (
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
        className="w-full max-w-[580px] max-h-[90vh] rounded-2xl bg-white border border-[#e4e4e0] shadow-[0_24px_64px_rgba(15,23,42,0.22)] flex flex-col overflow-hidden"
      >
        <div className="px-5 py-3.5 border-b border-[#ecece9] flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Crop className="w-4 h-4 text-[#3859ff]" />
            <h3 className="text-[15px] font-semibold text-[#1c1c1e]">
              Edit Image · Crop &amp; Background Eraser
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-7 h-7 rounded-lg hover:bg-[#f3f3f1] text-[#656871] flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {errorMsg && (
            <div className="px-3 py-2 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium">
              {errorMsg}
            </div>
          )}

          {/* Live Preview with Crop Inset Overlay */}
          <div
            style={{
              backgroundImage:
                "linear-gradient(45deg, #f0f0ec 25%, transparent 25%), linear-gradient(-45deg, #f0f0ec 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #f0f0ec 75%), linear-gradient(-45deg, transparent 75%, #f0f0ec 75%)",
              backgroundSize: "16px 16px",
              backgroundPosition: "0 0, 0 8px, 8px -8px, -8px 0px",
            }}
            className="h-56 rounded-xl border border-[#e4e4e0] bg-white flex items-center justify-center p-4 overflow-hidden"
          >
            <div className="relative inline-block max-h-48">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={srcUrl}
                alt="Image preview"
                style={{
                  borderRadius:
                    borderRadius >= 999 ? "9999px" : `${borderRadius}px`,
                }}
                className={`max-h-48 max-w-full object-contain block ${
                  imageShadow ? "shadow-lg" : ""
                }`}
              />
              {/* Visual Crop Frame */}
              <div
                style={{
                  top: `${cropTop}%`,
                  bottom: `${cropBottom}%`,
                  left: `${cropLeft}%`,
                  right: `${cropRight}%`,
                }}
                className="absolute border-2 border-[#3859ff] bg-[#3859ff]/10 pointer-events-none rounded-xs"
              />
            </div>
          </div>

          {/* Crop Presets & Sliders */}
          <div className="rounded-xl border border-[#ecece9] bg-[#fafaf9] p-3.5 space-y-3">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <span className="text-xs font-semibold text-[#1c1c1e]">
                Crop Frame
              </span>
              <div className="flex items-center gap-1">
                {[
                  { label: "Original", r: null },
                  { label: "1:1", r: 1 },
                  { label: "16:9", r: 16 / 9 },
                  { label: "4:3", r: 4 / 3 },
                ].map((preset) => (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => applyAspectPreset(preset.r)}
                    className="h-6.5 px-2 rounded-md border border-[#e4e4e0] bg-white hover:bg-[#eef2ff] text-[11px] font-medium text-[#1c1c1e] cursor-pointer"
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 text-[11px] text-[#555861]">
              <label className="space-y-1">
                <span className="flex justify-between">
                  <span>Top</span>
                  <span className="tabular-nums">{cropTop}%</span>
                </span>
                <input
                  type="range"
                  min={0}
                  max={40}
                  value={cropTop}
                  onChange={(e) => setCropTop(Number(e.target.value))}
                  className="w-full accent-[#3859ff]"
                />
              </label>
              <label className="space-y-1">
                <span className="flex justify-between">
                  <span>Bottom</span>
                  <span className="tabular-nums">{cropBottom}%</span>
                </span>
                <input
                  type="range"
                  min={0}
                  max={40}
                  value={cropBottom}
                  onChange={(e) => setCropBottom(Number(e.target.value))}
                  className="w-full accent-[#3859ff]"
                />
              </label>
              <label className="space-y-1">
                <span className="flex justify-between">
                  <span>Left</span>
                  <span className="tabular-nums">{cropLeft}%</span>
                </span>
                <input
                  type="range"
                  min={0}
                  max={40}
                  value={cropLeft}
                  onChange={(e) => setCropLeft(Number(e.target.value))}
                  className="w-full accent-[#3859ff]"
                />
              </label>
              <label className="space-y-1">
                <span className="flex justify-between">
                  <span>Right</span>
                  <span className="tabular-nums">{cropRight}%</span>
                </span>
                <input
                  type="range"
                  min={0}
                  max={40}
                  value={cropRight}
                  onChange={(e) => setCropRight(Number(e.target.value))}
                  className="w-full accent-[#3859ff]"
                />
              </label>
            </div>
          </div>

          {/* 1-Click White Background Eraser */}
          <div className="rounded-xl border border-[#ecece9] bg-[#fafaf9] p-3.5 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Eraser className="w-4 h-4 text-[#3859ff]" />
                <div>
                  <p className="text-xs font-semibold text-[#1c1c1e]">
                    Remove White Background
                  </p>
                  <p className="text-[11px] text-[#6e6e73]">
                    Convert white / light pixels into clean PNG transparency
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setRemoveBg((v) => !v)}
                className={`h-7 px-3 rounded-lg text-xs font-semibold transition cursor-pointer ${
                  removeBg
                    ? "bg-[#3859ff] text-white"
                    : "border border-[#dcdcd8] bg-white text-[#1c1c1e] hover:bg-[#f2f2ef]"
                }`}
              >
                {removeBg ? "Enabled ✓" : "Enable"}
              </button>
            </div>

            {removeBg && (
              <label className="block space-y-1 text-[11px] text-[#555861]">
                <span className="flex justify-between">
                  <span>Edge tolerance</span>
                  <span className="tabular-nums">{tolerance}</span>
                </span>
                <input
                  type="range"
                  min={14}
                  max={72}
                  value={tolerance}
                  onChange={(e) => setTolerance(Number(e.target.value))}
                  className="w-full accent-[#3859ff]"
                />
              </label>
            )}
          </div>

          {/* Corner Radius & Shadow */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-1.5">
              <span className="text-xs font-medium text-[#555861] mr-1">
                Corners:
              </span>
              {RADIUS_PRESETS.map((rp) => (
                <button
                  key={rp.label}
                  type="button"
                  onClick={() => setBorderRadius(rp.value)}
                  className={`h-7 px-2.5 rounded-lg border text-xs font-medium cursor-pointer ${
                    borderRadius === rp.value
                      ? "border-[#3859ff] bg-[#eef2ff] text-[#3859ff]"
                      : "border-[#e4e4e0] bg-white text-[#1c1c1e]"
                  }`}
                >
                  {rp.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => setImageShadow((s) => !s)}
              className={`h-7 px-2.5 rounded-lg border text-xs font-medium cursor-pointer ${
                imageShadow
                  ? "border-[#1c1c1e] bg-[#1c1c1e] text-white"
                  : "border-[#e4e4e0] bg-white text-[#555861]"
              }`}
            >
              Shadow {imageShadow ? "On" : "Off"}
            </button>
          </div>
        </div>

        <div className="px-5 py-3.5 border-t border-[#ecece9] bg-[#fafaf9] flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => {
              setCropTop(0);
              setCropBottom(0);
              setCropLeft(0);
              setCropRight(0);
              setRemoveBg(false);
              setBorderRadius(12);
              setImageShadow(true);
            }}
            className="h-8.5 px-3 rounded-lg border border-[#e4e4e0] bg-white hover:bg-[#f2f2ef] text-xs font-medium text-[#555861] inline-flex items-center gap-1.5 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset</span>
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="h-8.5 px-3.5 rounded-lg border border-[#e4e4e0] bg-white hover:bg-[#f2f2ef] text-xs font-medium text-[#555861] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => void handleSave()}
              className="h-8.5 px-4 rounded-lg bg-[#3859ff] hover:bg-[#2948eb] disabled:opacity-60 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              {busy ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Check className="w-3.5 h-3.5" />
              )}
              <span>Apply Changes</span>
            </button>
          </div>
        </div>
      </motion.div>
    </motion.div>
  );
}
