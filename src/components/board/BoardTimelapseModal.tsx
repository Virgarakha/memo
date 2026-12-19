"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { motion } from "motion/react";
import { createClient } from "@/lib/supabase/client";
import type { BoardVersion, CanvasWidget } from "@/types/memo";
import {
  Download,
  Film,
  Loader2,
  Pause,
  Play,
  RotateCcw,
  X,
} from "lucide-react";

interface BoardTimelapseModalProps {
  open: boolean;
  boardId: string;
  boardTitle: string;
  widgets: CanvasWidget[];
  onClose: () => void;
}

interface TimelapseFrame {
  label: string;
  timestamp: string;
  items: CanvasWidget[];
}

function drawWidgetsOnCanvas(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  items: CanvasWidget[],
  bounds: { minX: number; minY: number; worldW: number; worldH: number },
  overlayLabel: string,
  progressRatio: number
) {
  ctx.fillStyle = "#f8f8f6";
  ctx.fillRect(0, 0, width, height);

  // Subtle dot grid
  ctx.fillStyle = "rgba(25,24,18,0.10)";
  for (let gx = 20; gx < width; gx += 28) {
    for (let gy = 20; gy < height; gy += 28) {
      ctx.fillRect(gx, gy, 1.5, 1.5);
    }
  }

  const pad = 44;
  const scale = Math.min(
    (width - pad * 2) / Math.max(240, bounds.worldW),
    (height - pad * 2) / Math.max(180, bounds.worldH)
  );
  const offsetX =
    (width - bounds.worldW * scale) / 2 - bounds.minX * scale;
  const offsetY =
    (height - bounds.worldH * scale) / 2 - bounds.minY * scale;

  const tx = (wx: number) => wx * scale + offsetX;
  const ty = (wy: number) => wy * scale + offsetY;

  const sorted = [...items].sort((a, b) => a.z_index - b.z_index);

  for (const w of sorted) {
    if (w.type === "connector") {
      const sx = tx(w.x);
      const sy = ty(w.y);
      const ex = tx(w.style.endX ?? w.x + 120);
      const ey = ty(w.style.endY ?? w.y);
      ctx.save();
      ctx.strokeStyle = w.style.stroke || "#475569";
      ctx.lineWidth = Math.max(1.5, 2 * scale);
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(ex, ey);
      ctx.stroke();
      ctx.restore();
      continue;
    }

    if (w.type === "pen" && Array.isArray(w.style.points) && w.style.points.length >= 2) {
      ctx.save();
      ctx.strokeStyle = w.style.stroke || "#1c1c1e";
      ctx.lineWidth = Math.max(1.5, (w.style.strokeWidth || 3) * scale);
      ctx.lineCap = "round";
      ctx.beginPath();
      w.style.points.forEach(([px, py], i) => {
        const cx = tx(w.x + px);
        const cy = ty(w.y + py);
        if (i === 0) ctx.moveTo(cx, cy);
        else ctx.lineTo(cx, cy);
      });
      ctx.stroke();
      ctx.restore();
      continue;
    }

    const rx = tx(w.x);
    const ry = ty(w.y);
    const rw = Math.max(8, w.width * scale);
    const rh = Math.max(8, w.height * scale);

    ctx.save();
    ctx.globalAlpha = w.style.opacity ?? 1;

    const fill =
      w.type === "frame"
        ? w.style.fill || "#ffffff"
        : w.type === "text"
          ? "transparent"
          : w.type === "sticky"
            ? w.style.fill || "#fff9b1"
            : w.style.fill || "#eef2ff";
    const stroke =
      w.type === "frame"
        ? w.style.stroke || "#cbd5e1"
        : w.type === "text"
          ? "transparent"
          : w.style.stroke || "rgba(15,23,42,0.16)";

    if (fill !== "transparent") {
      ctx.fillStyle = fill;
      ctx.beginPath();
      ctx.roundRect(rx, ry, rw, rh, Math.max(3, 8 * scale));
      ctx.fill();
    }
    if (stroke !== "transparent") {
      ctx.strokeStyle = stroke;
      ctx.lineWidth = Math.max(1, 1.5 * scale);
      ctx.beginPath();
      ctx.roundRect(rx, ry, rw, rh, Math.max(3, 8 * scale));
      ctx.stroke();
    }

    const label = (w.content || "").replace(/\s+/g, " ").trim();
    if (label && rw > 22) {
      ctx.fillStyle = w.style.textColor || "#1c1c1e";
      const px = Math.max(8, Math.min(14, (w.style.fontSize || 13) * scale));
      ctx.font = `600 ${Math.round(px)}px system-ui, -apple-system, sans-serif`;
      ctx.textBaseline = "top";
      ctx.fillText(label.slice(0, 32), rx + 6, ry + 6, Math.max(16, rw - 12));
    }
    ctx.restore();
  }

  // Watermark & Progress Strip
  ctx.fillStyle = "rgba(25,24,18,0.82)";
  ctx.beginPath();
  ctx.roundRect(16, height - 42, Math.min(340, width - 32), 26, 8);
  ctx.fill();
  ctx.fillStyle = "#ffffff";
  ctx.font = "600 11px system-ui, -apple-system, sans-serif";
  ctx.textBaseline = "middle";
  ctx.fillText(overlayLabel, 26, height - 29);

  ctx.fillStyle = "#3859ff";
  ctx.fillRect(0, height - 4, Math.round(width * progressRatio), 4);
}

export default function BoardTimelapseModal({
  open,
  boardId,
  boardTitle,
  widgets,
  onClose,
}: BoardTimelapseModalProps) {
  const supabase = useMemo(() => createClient(), []);
  const [versions, setVersions] = useState<BoardVersion[]>([]);
  const [loading, setLoading] = useState(false);
  const [frameIdx, setFrameIdx] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState<1 | 2 | 4 | 8>(2);
  const [exporting, setExporting] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    async function loadVersions() {
      setLoading(true);
      const { data } = await supabase
        .from("board_versions")
        .select("*")
        .eq("board_id", boardId)
        .order("created_at", { ascending: true })
        .limit(30);
      if (!cancelled) {
        setVersions((data as BoardVersion[] | null) ?? []);
        setLoading(false);
      }
    }
    void loadVersions();
    return () => {
      cancelled = true;
    };
  }, [open, boardId, supabase]);

  // Build smooth timeline frames from saved versions + chronological object buildup
  const frames = useMemo<TimelapseFrame[]>(() => {
    const out: TimelapseFrame[] = [];

    // 1. Saved historical snapshots (if any)
    for (const v of versions) {
      const snap = Array.isArray(v.widgets_snapshot)
        ? (v.widgets_snapshot as unknown as CanvasWidget[])
        : [];
      out.push({
        label: v.label || "Saved Version",
        timestamp: new Date(v.created_at).toLocaleString("en-US", {
          month: "short",
          day: "numeric",
          hour: "2-digit",
          minute: "2-digit",
        }),
        items: snap,
      });
    }

    // 2. Chronological step-by-step appearance of current board widgets
    const ordered = [...widgets].sort((a, b) => {
      const ta = a.created_at ? new Date(a.created_at).getTime() : 0;
      const tb = b.created_at ? new Date(b.created_at).getTime() : 0;
      if (ta !== tb) return ta - tb;
      return a.z_index - b.z_index;
    });

    if (ordered.length > 0) {
      const stepSize = Math.max(1, Math.ceil(ordered.length / 24));
      for (let i = stepSize; i < ordered.length; i += stepSize) {
        const slice = ordered.slice(0, i);
        const last = slice[slice.length - 1];
        out.push({
          label: `Step ${out.length + 1} · ${slice.length} objects`,
          timestamp: last.created_at
            ? new Date(last.created_at).toLocaleTimeString("en-US", {
                hour: "2-digit",
                minute: "2-digit",
              })
            : "Live",
          items: slice,
        });
      }
      out.push({
        label: `Latest · ${ordered.length} objects`,
        timestamp: "Now",
        items: ordered,
      });
    }

    if (out.length === 0) {
      out.push({
        label: "Empty Canvas",
        timestamp: "Now",
        items: [],
      });
    }

    return out;
  }, [versions, widgets]);

  const safeIdx = Math.min(frameIdx, Math.max(0, frames.length - 1));
  const activeFrame = frames[safeIdx];

  const globalBounds = useMemo(() => {
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    for (const f of frames) {
      for (const w of f.items) {
        if (w.type === "connector") continue;
        minX = Math.min(minX, w.x);
        minY = Math.min(minY, w.y);
        maxX = Math.max(maxX, w.x + w.width);
        maxY = Math.max(maxY, w.y + w.height);
      }
    }
    if (!Number.isFinite(minX)) {
      return { minX: 0, minY: 0, worldW: 1000, worldH: 600 };
    }
    return {
      minX,
      minY,
      worldW: Math.max(320, maxX - minX),
      worldH: Math.max(220, maxY - minY),
    };
  }, [frames]);

  // Paint active frame to canvas
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !activeFrame) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const ratio =
      frames.length <= 1 ? 1 : safeIdx / Math.max(1, frames.length - 1);
    drawWidgetsOnCanvas(
      ctx,
      canvas.width,
      canvas.height,
      activeFrame.items,
      globalBounds,
      `${boardTitle} · ${activeFrame.label} (${activeFrame.timestamp})`,
      ratio
    );
  }, [activeFrame, boardTitle, frames.length, globalBounds, safeIdx]);

  // Playback timer
  useEffect(() => {
    if (!playing || !open) return;
    const ms = Math.max(90, Math.round(700 / speed));
    const id = window.setInterval(() => {
      setFrameIdx((cur) => {
        if (cur >= frames.length - 1) {
          setPlaying(false);
          return cur;
        }
        return cur + 1;
      });
    }, ms);
    return () => window.clearInterval(id);
  }, [playing, open, speed, frames.length]);

  async function handleExportWebm() {
    const canvas = canvasRef.current;
    if (!canvas || exporting || typeof MediaRecorder === "undefined") return;
    setExporting(true);
    setPlaying(false);
    try {
      const stream = canvas.captureStream(30);
      const chunks: Blob[] = [];
      const recorder = new MediaRecorder(stream, {
        mimeType: MediaRecorder.isTypeSupported("video/webm;codecs=vp9")
          ? "video/webm;codecs=vp9"
          : "video/webm",
      });
      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunks.push(ev.data);
      };
      const donePromise = new Promise<Blob>((resolve) => {
        recorder.onstop = () => resolve(new Blob(chunks, { type: "video/webm" }));
      });

      recorder.start();
      const ctx = canvas.getContext("2d");
      const frameDelay = Math.max(120, Math.round(450 / speed));

      for (let i = 0; i < frames.length; i++) {
        setFrameIdx(i);
        if (ctx) {
          drawWidgetsOnCanvas(
            ctx,
            canvas.width,
            canvas.height,
            frames[i].items,
            globalBounds,
            `${boardTitle} · ${frames[i].label}`,
            frames.length <= 1 ? 1 : i / (frames.length - 1)
          );
        }
        await new Promise((r) => setTimeout(r, frameDelay));
      }
      // Hold final frame slightly longer
      await new Promise((r) => setTimeout(r, 600));
      recorder.stop();

      const blob = await donePromise;
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${boardTitle.toLowerCase().replace(/[^a-z0-9]+/g, "-") || "memo-board"}-timelapse.webm`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } finally {
      setExporting(false);
    }
  }

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6">
      <div
        onClick={onClose}
        className="absolute inset-0 bg-[#191812]/55 backdrop-blur-xs"
      />
      <motion.div
        initial={{ opacity: 0, scale: 0.96, y: 10 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.96, y: 10 }}
        className="relative z-10 w-full max-w-4xl rounded-2xl bg-white border border-[#e4e4e0] shadow-2xl overflow-hidden flex flex-col"
      >
        {/* Header */}
        <div className="px-5 py-3.5 border-b border-[#ecece9] bg-[#fafaf9] flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="w-8 h-8 rounded-xl bg-[#eef2ff] text-[#3859ff] flex items-center justify-center shrink-0">
              <Film className="w-4 h-4" />
            </span>
            <div className="min-w-0">
              <h3 className="text-[14.5px] font-bold text-[#1c1c1e] truncate">
                Time-Travel Board Timelapse
              </h3>
              <p className="text-[11.5px] text-[#6d7078] truncate">
                {frames.length} timeline steps ({versions.length} saved
                snapshots + live canvas evolution)
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              disabled={exporting || loading}
              onClick={() => void handleExportWebm()}
              className="h-8 px-3 rounded-lg bg-[#1c1c1e] hover:bg-[#323236] disabled:opacity-50 text-white text-[12px] font-semibold inline-flex items-center gap-1.5 transition cursor-pointer"
            >
              {exporting ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Download className="w-3.5 h-3.5" />
              )}
              <span>{exporting ? "Recording .WebM..." : "Export .WebM"}</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              className="w-8 h-8 rounded-lg hover:bg-[#ecece9] flex items-center justify-center text-[#555861] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Canvas Viewport */}
        <div className="p-4 bg-[#f2f2ef] flex items-center justify-center">
          <canvas
            ref={canvasRef}
            width={920}
            height={520}
            className="w-full max-h-[58dvh] rounded-xl border border-[#e0dfd9] bg-[#f8f8f6] shadow-xs object-contain"
          />
        </div>

        {/* Transport & Scrubber */}
        <div className="px-5 py-3.5 border-t border-[#ecece9] bg-white space-y-2.5">
          <input
            type="range"
            min={0}
            max={Math.max(0, frames.length - 1)}
            value={safeIdx}
            onChange={(e) => {
              setPlaying(false);
              setFrameIdx(Number(e.target.value));
            }}
            className="w-full accent-[#3859ff] cursor-pointer"
          />

          <div className="flex items-center justify-between gap-3 flex-wrap">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  if (!playing && safeIdx >= frames.length - 1) {
                    setFrameIdx(0);
                  }
                  setPlaying((p) => !p);
                }}
                className="h-8 px-3.5 rounded-lg bg-[#3859ff] hover:bg-[#314cd9] text-white text-[12px] font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                {playing ? (
                  <>
                    <Pause className="w-3.5 h-3.5" />
                    <span>Pause</span>
                  </>
                ) : (
                  <>
                    <Play className="w-3.5 h-3.5 fill-current" />
                    <span>Play</span>
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={() => {
                  setPlaying(false);
                  setFrameIdx(0);
                }}
                title="Restart"
                className="w-8 h-8 rounded-lg border border-[#dededc] hover:bg-[#f4f4f1] flex items-center justify-center text-[#1c1c1e] cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
              <span className="ml-2 text-[12px] font-medium text-[#555861] tabular-nums">
                {activeFrame?.label} · {safeIdx + 1}/{frames.length}
              </span>
            </div>

            <div className="flex items-center gap-1 bg-[#f3f3f0] p-0.5 rounded-lg text-[11px] font-semibold">
              {([1, 2, 4, 8] as const).map((spd) => (
                <button
                  key={spd}
                  type="button"
                  onClick={() => setSpeed(spd)}
                  className={`px-2 py-1 rounded-md cursor-pointer transition ${
                    speed === spd
                      ? "bg-white text-[#1c1c1e] shadow-2xs"
                      : "text-[#63656e] hover:text-[#1c1c1e]"
                  }`}
                >
                  {spd}x
                </button>
              ))}
            </div>
          </div>
        </div>
      </motion.div>
    </div>
  );
}
