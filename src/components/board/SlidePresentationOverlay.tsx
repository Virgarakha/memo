"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import FormatWidgetRenderer from "@/components/board/FormatWidgetRenderer";
import {
  buildConnectorSvgPath,
  resolveConnectorEndpoints,
} from "@/lib/canvas-geometry";
import type { CanvasWidget, WidgetStyle } from "@/types/memo";
import {
  ChevronLeft,
  ChevronRight,
  Clock,
  EyeOff,
  LayoutGrid,
  Maximize2,
  Minimize2,
  Sparkles,
  ThumbsUp,
  X,
} from "lucide-react";

interface SlidePresentationOverlayProps {
  boardTitle: string;
  frames: CanvasWidget[];
  allWidgets: CanvasWidget[];
  initialIndex: number;
  privateModeActive: boolean;
  currentPersonaName: string;
  currentUserId: string | null;
  canInteract: boolean;
  onUpdateWidget: (
    widgetId: string,
    patch: {
      content?: string;
      style?: WidgetStyle;
      width?: number;
      height?: number;
    }
  ) => void;
  onVoteSticky: (widget: CanvasWidget, e: React.MouseEvent) => void;
  onClose: () => void;
}

interface LaserPoint {
  x: number;
  y: number;
  t: number;
}

export default function SlidePresentationOverlay({
  boardTitle,
  frames,
  allWidgets,
  initialIndex,
  privateModeActive,
  currentPersonaName,
  currentUserId,
  canInteract,
  onUpdateWidget,
  onVoteSticky,
  onClose,
}: SlidePresentationOverlayProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const stageAreaRef = useRef<HTMLDivElement | null>(null);

  const [currentIndex, setCurrentIndex] = useState(() =>
    Math.min(Math.max(0, initialIndex), Math.max(0, frames.length - 1))
  );
  const [stageSize, setStageSize] = useState({ width: 1280, height: 760 });
  const [showFilmstrip, setShowFilmstrip] = useState(false);
  const [laserEnabled, setLaserEnabled] = useState(false);
  const [laserTrail, setLaserTrail] = useState<LaserPoint[]>([]);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);

  const activeFrame = frames[currentIndex] ?? frames[0];

  const widgetMap = useMemo(
    () => new Map(allWidgets.map((w) => [w.id, w])),
    [allWidgets]
  );

  // Measure available stage area so the Slide Page scales to fit cleanly at any window/mobile size
  useEffect(() => {
    const el = stageAreaRef.current;
    if (!el) return;
    const update = () => {
      setStageSize({ width: el.clientWidth, height: el.clientHeight });
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Presenter elapsed timer
  useEffect(() => {
    const start = Date.now();
    const id = window.setInterval(() => {
      setElapsedSec(Math.floor((Date.now() - start) / 1000));
    }, 1000);
    return () => window.clearInterval(id);
  }, []);

  // Track browser fullscreen state
  useEffect(() => {
    const onFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener("fullscreenchange", onFsChange);
    return () => document.removeEventListener("fullscreenchange", onFsChange);
  }, []);

  const toggleFullscreen = useCallback(async () => {
    try {
      if (!document.fullscreenElement) {
        await containerRef.current?.requestFullscreen();
      } else {
        await document.exitFullscreen();
      }
    } catch {
      // Ignore if fullscreen blocked by browser policy
    }
  }, []);

  const handleClose = useCallback(() => {
    if (document.fullscreenElement) {
      void document.exitFullscreen().catch(() => {});
    }
    onClose();
  }, [onClose]);

  const goPrev = useCallback(() => {
    setCurrentIndex((i) => Math.max(0, i - 1));
  }, []);

  const goNext = useCallback(() => {
    setCurrentIndex((i) => Math.min(frames.length - 1, i + 1));
  }, [frames.length]);

  // Keyboard navigation inside Presentation Mode
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      e.stopPropagation();
      if (e.key === "Escape") {
        e.preventDefault();
        handleClose();
        return;
      }
      if (
        e.key === "ArrowRight" ||
        e.key === "PageDown" ||
        e.code === "Space"
      ) {
        e.preventDefault();
        goNext();
        return;
      }
      if (e.key === "ArrowLeft" || e.key === "PageUp") {
        e.preventDefault();
        goPrev();
        return;
      }
      if (e.key === "Home") {
        e.preventDefault();
        setCurrentIndex(0);
        return;
      }
      if (e.key === "End") {
        e.preventDefault();
        setCurrentIndex(Math.max(0, frames.length - 1));
        return;
      }
      if (e.key.toLowerCase() === "l") {
        e.preventDefault();
        setLaserEnabled((v) => !v);
        return;
      }
      if (e.key.toLowerCase() === "g") {
        e.preventDefault();
        setShowFilmstrip((v) => !v);
        return;
      }
      if (e.key.toLowerCase() === "f") {
        e.preventDefault();
        void toggleFullscreen();
      }
    }
    window.addEventListener("keydown", onKeyDown, true);
    return () => window.removeEventListener("keydown", onKeyDown, true);
  }, [frames.length, goNext, goPrev, handleClose, toggleFullscreen]);

  // Fade out laser trail smoothly
  useEffect(() => {
    if (!laserEnabled || laserTrail.length === 0) return;
    const id = window.requestAnimationFrame(() => {
      const now = performance.now();
      setLaserTrail((prev) => prev.filter((pt) => now - pt.t < 420));
    });
    return () => window.cancelAnimationFrame(id);
  }, [laserEnabled, laserTrail]);

  // Collect all widgets belonging to the active Slide Page (parented OR spatially inside frame bounds)
  const slideWidgets = useMemo(() => {
    if (!activeFrame) return [];
    const fx1 = activeFrame.x;
    const fy1 = activeFrame.y;
    const fx2 = activeFrame.x + activeFrame.width;
    const fy2 = activeFrame.y + activeFrame.height;

    const inSlideIds = new Set<string>();
    const nonConnectors = allWidgets.filter(
      (w) => w.type !== "frame" && w.type !== "connector"
    );

    for (const w of nonConnectors) {
      if (w.parent_frame_id === activeFrame.id) {
        inSlideIds.add(w.id);
        continue;
      }
      if (!w.parent_frame_id) {
        const cx = w.x + w.width / 2;
        const cy = w.y + w.height / 2;
        if (cx >= fx1 && cx <= fx2 && cy >= fy1 && cy <= fy2) {
          inSlideIds.add(w.id);
        }
      }
    }

    const connectors = allWidgets.filter((w) => w.type === "connector");
    for (const c of connectors) {
      if (c.parent_frame_id === activeFrame.id) {
        inSlideIds.add(c.id);
        continue;
      }
      if (
        (c.style.fromId && inSlideIds.has(c.style.fromId)) ||
        (c.style.toId && inSlideIds.has(c.style.toId))
      ) {
        inSlideIds.add(c.id);
        continue;
      }
      const { start, end } = resolveConnectorEndpoints(c, widgetMap);
      if (
        start.x >= fx1 &&
        start.x <= fx2 &&
        start.y >= fy1 &&
        start.y <= fy2 &&
        end.x >= fx1 &&
        end.x <= fx2 &&
        end.y >= fy1 &&
        end.y <= fy2
      ) {
        inSlideIds.add(c.id);
      }
    }

    return allWidgets
      .filter((w) => inSlideIds.has(w.id))
      .sort((a, b) => a.z_index - b.z_index);
  }, [activeFrame, allWidgets, widgetMap]);

  if (!activeFrame) return null;

  const slideW = Math.max(240, activeFrame.width);
  const slideH = Math.max(180, activeFrame.height);
  const padX = 88;
  const padY = showFilmstrip ? 200 : 104;
  const slideScale = Math.max(
    0.15,
    Math.min(
      (stageSize.width - padX) / slideW,
      (stageSize.height - padY) / slideH,
      2.4
    )
  );

  function handleSlidePointerMove(e: React.PointerEvent<HTMLDivElement>) {
    if (!laserEnabled) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const lx = (e.clientX - rect.left) / slideScale;
    const ly = (e.clientY - rect.top) / slideScale;
    setLaserTrail((prev) => [
      ...prev.slice(-28),
      { x: lx, y: ly, t: performance.now() },
    ]);
  }

  return (
    <motion.div
      ref={containerRef}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.2 }}
      onPointerDown={(e) => e.stopPropagation()}
      className="fixed inset-0 z-50 bg-[#0d1017] text-white flex flex-col select-none"
    >
      {/* Top Miro Presentation Header */}
      <header className="h-13 px-5 border-b border-white/10 bg-[#121621]/90 flex items-center justify-between gap-4 shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-7 h-7 rounded-lg bg-amber-300 text-slate-950 font-black text-xs flex items-center justify-center shrink-0">
            m
          </div>
          <span className="text-xs font-semibold text-slate-400 truncate max-w-[180px]">
            {boardTitle}
          </span>
          <span className="text-slate-600">/</span>
          <span className="text-xs font-bold text-white truncate">
            {activeFrame.content || `Slide ${currentIndex + 1}`}
          </span>
        </div>

        <div className="flex items-center gap-2">
          {/* Presenter Clock */}
          <div className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white/5 border border-white/10 text-[11px] font-mono text-slate-300">
            <Clock className="w-3 h-3 text-amber-300" />
            <span>
              {String(Math.floor(elapsedSec / 60)).padStart(2, "0")}:
              {String(elapsedSec % 60).padStart(2, "0")}
            </span>
          </div>

          {/* Laser Pointer Toggle (L) */}
          <button
            type="button"
            onClick={() => {
              setLaserEnabled((v) => !v);
              setLaserTrail([]);
            }}
            title="Laser Pointer (L)"
            className={`px-2.5 py-1.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 transition cursor-pointer ${
              laserEnabled
                ? "bg-rose-600 text-white shadow-sm shadow-rose-600/40"
                : "bg-white/5 hover:bg-white/10 text-slate-300"
            }`}
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span className="hidden md:inline">Laser</span>
          </button>

          {/* All Slides Overview Strip Toggle (G) */}
          <button
            type="button"
            onClick={() => setShowFilmstrip((v) => !v)}
            title="Daftar Slide (G)"
            className={`px-2.5 py-1.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 transition cursor-pointer ${
              showFilmstrip
                ? "bg-indigo-600 text-white"
                : "bg-white/5 hover:bg-white/10 text-slate-300"
            }`}
          >
            <LayoutGrid className="w-3.5 h-3.5" />
            <span className="hidden md:inline">Slides</span>
          </button>

          {/* Browser Fullscreen Toggle (F) */}
          <button
            type="button"
            onClick={() => void toggleFullscreen()}
            title="Fullscreen (F)"
            className="p-1.5 rounded-xl bg-white/5 hover:bg-white/10 text-slate-300 transition cursor-pointer"
          >
            {isFullscreen ? (
              <Minimize2 className="w-4 h-4" />
            ) : (
              <Maximize2 className="w-4 h-4" />
            )}
          </button>

          {/* Exit Presentation Mode (Esc) */}
          <button
            type="button"
            onClick={handleClose}
            className="px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-bold inline-flex items-center gap-1.5 transition cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
            Exit
          </button>
        </div>
      </header>

      {/* Main Dedicated Slide Theater Stage */}
      <div
        ref={stageAreaRef}
        className="relative flex-1 flex items-center justify-center overflow-hidden"
      >
        {/* Left Previous Slide Edge Button */}
        <button
          type="button"
          disabled={currentIndex === 0}
          onClick={goPrev}
          title="Previous Slide (←)"
          className="absolute left-3 z-20 w-10 h-10 rounded-full bg-white/10 hover:bg-white/20 disabled:opacity-20 flex items-center justify-center text-white transition cursor-pointer"
        >
          <ChevronLeft className="w-5 h-5" />
        </button>

        {/* Scaled Standalone Slide Page Box (Clips strictly to active Slide bounds — NO outer canvas!) */}
        <AnimatePresence mode="wait">
          <motion.div
            key={activeFrame.id}
            initial={{ opacity: 0, scale: 0.96, y: 8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: -6 }}
            transition={{ type: "spring", stiffness: 420, damping: 32 }}
            style={{
              width: slideW * slideScale,
              height: slideH * slideScale,
            }}
            className="relative flex items-center justify-center"
          >
          <div
            onPointerMove={handleSlidePointerMove}
            style={{
              width: slideW,
              height: slideH,
              backgroundColor: activeFrame.style.fill || "#ffffff",
              transform: `scale(${slideScale})`,
              transformOrigin: "top left",
            }}
            className={`absolute left-0 top-0 rounded-2xl shadow-[0_28px_90px_rgba(0,0,0,0.75)] overflow-hidden text-slate-900 ${
              laserEnabled ? "cursor-crosshair" : "cursor-default"
            }`}
          >
            {/* Shifted Coordinate Space so all Slide children render at exact relative positions */}
            <div
              style={{
                position: "absolute",
                left: -activeFrame.x,
                top: -activeFrame.y,
              }}
            >
              {slideWidgets.map((w) => {
                if (w.type === "connector" || w.type === "pen") return null;

                const isMaskedByPrivateMode =
                  privateModeActive &&
                  w.type === "sticky" &&
                  w.author_name !== currentPersonaName &&
                  (w.created_by ? w.created_by !== currentUserId : true);

                if (w.type === "sticky") {
                  const fontCss =
                    w.style.fontFamily === "display"
                      ? "var(--font-miro-display)"
                      : w.style.fontFamily === "hand"
                        ? "var(--font-caveat), cursive"
                        : w.style.fontFamily === "mono"
                          ? "var(--font-jetbrains-mono), monospace"
                          : "var(--font-miro-ui)";
                  return (
                    <div
                      key={w.id}
                      style={{
                        left: w.x,
                        top: w.y,
                        width: w.width,
                        height: w.height,
                        backgroundColor: w.style.fill || "#fff9b1",
                        color: w.style.textColor || "#1c1c1e",
                        fontSize: w.style.fontSize || 15,
                        fontFamily: fontCss,
                        outline: "1px solid rgba(5, 0, 56, 0.06)",
                      }}
                      className="absolute rounded-[4px] miro-sticky-shadow p-4 flex flex-col justify-between"
                    >
                      {isMaskedByPrivateMode ? (
                        <div className="flex-1 flex flex-col items-center justify-center text-center opacity-60 gap-1">
                          <EyeOff className="w-5 h-5" />
                          <span className="text-xs font-semibold">
                            Tersembunyi (Private Mode)
                          </span>
                        </div>
                      ) : (
                        <div className="whitespace-pre-wrap break-words leading-snug font-medium overflow-hidden flex-1">
                          {w.content}
                        </div>
                      )}

                      <div className="pt-2 flex items-center justify-between text-[10px] opacity-75">
                        <span className="truncate font-semibold max-w-[110px]">
                          {isMaskedByPrivateMode ? "Anonim" : w.author_name}
                        </span>
                        <button
                          type="button"
                          onClick={(e) => onVoteSticky(w, e)}
                          className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full bg-slate-900/10 font-bold cursor-pointer"
                        >
                          <ThumbsUp className="w-2.5 h-2.5" />
                          <span>{w.style.votes ?? 0}</span>
                        </button>
                      </div>
                    </div>
                  );
                }

                if (w.type === "shape") {
                  const variant = w.style.variant || "rounded";
                  const fill = w.style.fill || "#e0e7ff";
                  const stroke = w.style.stroke || "#4f46e5";
                  const sw = w.style.strokeWidth ?? 2;

                  return (
                    <div
                      key={w.id}
                      style={{
                        left: w.x,
                        top: w.y,
                        width: w.width,
                        height: w.height,
                      }}
                      className="absolute flex items-center justify-center"
                    >
                      <svg
                        width={w.width}
                        height={w.height}
                        className="absolute inset-0 pointer-events-none"
                      >
                        {variant === "circle" ? (
                          <ellipse
                            cx={w.width / 2}
                            cy={w.height / 2}
                            rx={Math.max(4, w.width / 2 - sw)}
                            ry={Math.max(4, w.height / 2 - sw)}
                            fill={fill}
                            stroke={stroke}
                            strokeWidth={sw}
                          />
                        ) : variant === "diamond" ? (
                          <polygon
                            points={`${w.width / 2},${sw} ${w.width - sw},${w.height / 2} ${w.width / 2},${w.height - sw} ${sw},${w.height / 2}`}
                            fill={fill}
                            stroke={stroke}
                            strokeWidth={sw}
                            strokeLinejoin="round"
                          />
                        ) : (
                          <rect
                            x={sw / 2}
                            y={sw / 2}
                            width={Math.max(4, w.width - sw)}
                            height={Math.max(4, w.height - sw)}
                            rx={
                              variant === "pill"
                                ? Math.min(w.width, w.height) / 2
                                : variant === "rounded"
                                  ? 16
                                  : 4
                            }
                            fill={fill}
                            stroke={stroke}
                            strokeWidth={sw}
                          />
                        )}
                      </svg>
                      <div
                        className="relative z-10 w-full px-4 text-center font-semibold"
                        style={{
                          color: w.style.textColor || "#1e1b4b",
                          fontSize: w.style.fontSize || 15,
                        }}
                      >
                        <span className="whitespace-pre-wrap break-words">
                          {w.content}
                        </span>
                      </div>
                    </div>
                  );
                }

                if (w.type === "text") {
                  return (
                    <div
                      key={w.id}
                      style={{
                        left: w.x,
                        top: w.y,
                        width: w.width,
                        minHeight: w.height,
                        color: w.style.textColor || "#0f172a",
                        fontSize: w.style.fontSize || 22,
                      }}
                      className="absolute p-1.5 font-bold"
                    >
                      <div className="whitespace-pre-wrap break-words">
                        {w.content}
                      </div>
                    </div>
                  );
                }

                if (w.type === "image") {
                  return (
                    <div
                      key={w.id}
                      style={{
                        left: w.x,
                        top: w.y,
                        width: w.width,
                        height: w.height,
                      }}
                      className="absolute rounded-xl overflow-hidden shadow-md bg-slate-100"
                    >
                      {w.style.imageUrl && (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={w.style.imageUrl}
                          alt={w.content || "Board image"}
                          draggable={false}
                          className="w-full h-full object-cover"
                        />
                      )}
                      {w.content && (
                        <div className="absolute inset-x-0 bottom-0 px-2.5 py-1 bg-slate-950/70 text-white text-xs font-medium truncate">
                          {w.content}
                        </div>
                      )}
                    </div>
                  );
                }

                return (
                  <FormatWidgetRenderer
                    key={w.id}
                    widget={w}
                    canEdit={canInteract}
                    isSelected={false}
                    onPointerDownHeader={() => {}}
                    onUpdateWidget={onUpdateWidget}
                    onRunFlowNode={() => {}}
                    onTogglePlayTalktrack={() => {}}
                    renderAnchors={() => null}
                    renderResizeHandle={() => null}
                  />
                );
              })}

              {/* Connectors & Pen Strokes inside Slide Page */}
              <svg
                style={{
                  left: activeFrame.x,
                  top: activeFrame.y,
                }}
                width={slideW}
                height={slideH}
                viewBox={`${activeFrame.x} ${activeFrame.y} ${slideW} ${slideH}`}
                className="absolute pointer-events-none"
              >
                <defs>
                  <marker
                    id="slide-arrowhead"
                    viewBox="0 0 10 10"
                    refX="8"
                    refY="5"
                    markerWidth="6"
                    markerHeight="6"
                    orient="auto-start-reverse"
                  >
                    <path d="M 0 1 L 10 5 L 0 9 z" fill="context-stroke" />
                  </marker>
                </defs>

                {slideWidgets.map((w) => {
                  if (w.type === "connector") {
                    const { start, end } = resolveConnectorEndpoints(
                      w,
                      widgetMap
                    );
                    const { path, midX, midY } = buildConnectorSvgPath(
                      start,
                      end,
                      w.style.routing || "curved"
                    );
                    return (
                      <g key={w.id}>
                        <path
                          d={path}
                          fill="none"
                          stroke={w.style.stroke || "#475569"}
                          strokeWidth={w.style.strokeWidth || 2.5}
                          markerEnd={
                            w.style.endArrow === false
                              ? undefined
                              : "url(#slide-arrowhead)"
                          }
                        />
                        {w.content && (
                          <foreignObject
                            x={midX - 65}
                            y={midY - 16}
                            width={130}
                            height={32}
                          >
                            <div className="w-full h-full flex items-center justify-center">
                              <span className="px-2 py-0.5 rounded-full bg-white border border-slate-300 text-[11px] font-semibold text-slate-700">
                                {w.content}
                              </span>
                            </div>
                          </foreignObject>
                        )}
                      </g>
                    );
                  }

                  if (
                    w.type === "pen" &&
                    w.style.points &&
                    w.style.points.length > 0
                  ) {
                    const d = w.style.points
                      .map(
                        (pt, idx) =>
                          `${idx === 0 ? "M" : "L"} ${w.x + pt[0]} ${w.y + pt[1]}`
                      )
                      .join(" ");
                    return (
                      <path
                        key={w.id}
                        d={d}
                        fill="none"
                        stroke={w.style.stroke || "#0f172a"}
                        strokeWidth={w.style.strokeWidth || 3}
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    );
                  }
                  return null;
                })}
              </svg>
            </div>

            {/* Glowing Laser Pointer Overlay */}
            {laserEnabled && laserTrail.length > 0 && (
              <svg
                width={slideW}
                height={slideH}
                className="absolute inset-0 pointer-events-none z-30"
              >
                {laserTrail.length > 1 && (
                  <polyline
                    points={laserTrail.map((p) => `${p.x},${p.y}`).join(" ")}
                    fill="none"
                    stroke="rgba(244,63,94,0.65)"
                    strokeWidth={4}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                )}
                <circle
                  cx={laserTrail[laserTrail.length - 1].x}
                  cy={laserTrail[laserTrail.length - 1].y}
                  r={6}
                  fill="#e11d48"
                  stroke="#ffffff"
                  strokeWidth={2}
                />
              </svg>
            )}
          </div>
          </motion.div>
        </AnimatePresence>

        {/* Right Next Slide Edge Button */}
        <button
          type="button"
          disabled={currentIndex >= frames.length - 1}
          onClick={goNext}
          title="Next Slide (→ / Space)"
          className="absolute right-3 z-20 w-10 h-10 rounded-full bg-white/10 hover:bg-white/20 disabled:opacity-20 flex items-center justify-center text-white transition cursor-pointer"
        >
          <ChevronRight className="w-5 h-5" />
        </button>
      </div>

      {/* Optional Slide Filmstrip Drawer */}
      {showFilmstrip && (
        <div className="px-6 py-2.5 bg-[#121621] border-t border-white/10 flex items-center gap-3 overflow-x-auto shrink-0">
          {frames.map((f, idx) => {
            const active = idx === currentIndex;
            return (
              <button
                key={f.id}
                type="button"
                onClick={() => setCurrentIndex(idx)}
                className={`px-3.5 py-2 rounded-xl border text-left shrink-0 w-44 transition cursor-pointer ${
                  active
                    ? "bg-indigo-600/30 border-indigo-400 text-white"
                    : "bg-white/5 border-white/10 text-slate-400 hover:bg-white/10 hover:text-white"
                }`}
              >
                <p className="text-[10px] font-bold uppercase tracking-wider opacity-70">
                  Slide {idx + 1}
                </p>
                <p className="text-xs font-semibold truncate mt-0.5">
                  {f.content || `Frame ${idx + 1}`}
                </p>
              </button>
            );
          })}
        </div>
      )}

      {/* Bottom Presenter Control Dock + Progress Bar */}
      <footer className="h-12 px-6 bg-[#121621]/95 border-t border-white/10 flex items-center justify-between text-xs shrink-0 relative">
        <div
          style={{
            width: `${((currentIndex + 1) / Math.max(1, frames.length)) * 100}%`,
          }}
          className="absolute left-0 top-0 h-0.5 bg-indigo-500 transition-all duration-200"
        />

        <span className="text-slate-400 text-[11px] hidden sm:inline">
          Gunakan tombol <strong>← / →</strong> atau <strong>Spasi</strong>{" "}
          untuk navigasi • <strong>L</strong> Laser • <strong>Esc</strong>{" "}
          Keluar
        </span>

        <div className="flex items-center gap-2 mx-auto sm:mx-0">
          <button
            type="button"
            disabled={currentIndex === 0}
            onClick={goPrev}
            className="px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/20 disabled:opacity-30 font-semibold cursor-pointer"
          >
            ← Prev
          </button>
          <span className="px-3 py-1 rounded-lg bg-white/5 font-mono font-bold text-amber-300">
            {currentIndex + 1} / {frames.length}
          </span>
          <button
            type="button"
            disabled={currentIndex >= frames.length - 1}
            onClick={goNext}
            className="px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/20 disabled:opacity-30 font-semibold cursor-pointer"
          >
            Next →
          </button>
        </div>
      </footer>
    </motion.div>
  );
}
