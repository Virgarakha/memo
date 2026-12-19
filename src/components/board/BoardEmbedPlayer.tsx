"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { ExternalLink, Maximize, Minus, Plus } from "lucide-react";
import type { Board, CanvasWidget } from "@/types/memo";
import {
  buildConnectorSvgPath,
  resolveConnectorEndpoints,
} from "@/lib/canvas-geometry";
import { resolveBoardTheme } from "@/lib/board-themes";
import MiroBrandLogo from "@/components/brand/MiroBrandLogo";

interface BoardEmbedPlayerProps {
  board: Board;
  widgets: CanvasWidget[];
  focusLabel?: string;
  focusFrameId?: string;
  focusWidgetId?: string;
  themeOverride?: string;
}

export default function BoardEmbedPlayer({
  board,
  widgets,
  focusLabel,
  focusFrameId,
  focusWidgetId,
  themeOverride,
}: BoardEmbedPlayerProps) {
  const theme = useMemo(
    () => resolveBoardTheme(themeOverride || board.canvas_theme),
    [themeOverride, board.canvas_theme]
  );
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [camera, setCamera] = useState({ x: 80, y: 80, zoom: 0.72 });
  const dragRef = useRef<{
    startX: number;
    startY: number;
    camX: number;
    camY: number;
  } | null>(null);

  const visibleWidgets = useMemo(
    () => widgets.filter((w) => !w.style.hidden),
    [widgets]
  );

  const widgetMap = useMemo(
    () => new Map(visibleWidgets.map((w) => [w.id, w])),
    [visibleWidgets]
  );

  const fitToContent = useCallback(() => {
    const el = containerRef.current;
    if (!el || visibleWidgets.length === 0) return;
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    for (const w of visibleWidgets) {
      if (w.type === "connector") continue;
      minX = Math.min(minX, w.x);
      minY = Math.min(minY, w.y);
      maxX = Math.max(maxX, w.x + w.width);
      maxY = Math.max(maxY, w.y + w.height);
    }
    if (!Number.isFinite(minX)) return;
    const pad = 72;
    const contentW = Math.max(240, maxX - minX + pad * 2);
    const contentH = Math.max(180, maxY - minY + pad * 2);
    const zoom = Math.min(
      1.15,
      Math.max(0.18, Math.min(el.clientWidth / contentW, el.clientHeight / contentH))
    );
    const cx = (minX + maxX) / 2;
    const cy = (minY + maxY) / 2;
    setCamera({
      zoom,
      x: el.clientWidth / 2 - cx * zoom,
      y: el.clientHeight / 2 - cy * zoom,
    });
  }, [visibleWidgets]);

  useEffect(() => {
    const t = window.setTimeout(() => fitToContent(), 60);
    window.addEventListener("resize", fitToContent);
    return () => {
      window.clearTimeout(t);
      window.removeEventListener("resize", fitToContent);
    };
  }, [fitToContent]);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    function onWheel(e: WheelEvent) {
      e.preventDefault();
      if (e.ctrlKey || e.metaKey) {
        const factor = Math.exp(-e.deltaY * 0.004);
        setCamera((prev) => {
          const nextZoom = Math.min(2.6, Math.max(0.15, prev.zoom * factor));
          const rect = el!.getBoundingClientRect();
          const mx = e.clientX - rect.left;
          const my = e.clientY - rect.top;
          const wx = (mx - prev.x) / prev.zoom;
          const wy = (my - prev.y) / prev.zoom;
          return {
            zoom: nextZoom,
            x: mx - wx * nextZoom,
            y: my - wy * nextZoom,
          };
        });
      } else {
        setCamera((prev) => ({
          ...prev,
          x: prev.x - e.deltaX,
          y: prev.y - e.deltaY,
        }));
      }
    }
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, []);

  const svgBounds = useMemo(() => {
    let minX = -500;
    let minY = -500;
    let maxX = 2000;
    let maxY = 1400;
    for (const w of visibleWidgets) {
      minX = Math.min(minX, w.x - 200);
      minY = Math.min(minY, w.y - 200);
      maxX = Math.max(maxX, w.x + w.width + 200);
      maxY = Math.max(maxY, w.y + w.height + 200);
    }
    return {
      x: minX,
      y: minY,
      width: Math.max(1000, maxX - minX),
      height: Math.max(800, maxY - minY),
    };
  }, [visibleWidgets]);

  return (
    <div
      ref={containerRef}
      onPointerDown={(e) => {
        dragRef.current = {
          startX: e.clientX,
          startY: e.clientY,
          camX: camera.x,
          camY: camera.y,
        };
        (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
      }}
      onPointerMove={(e) => {
        if (!dragRef.current) return;
        setCamera((prev) => ({
          ...prev,
          x: dragRef.current!.camX + (e.clientX - dragRef.current!.startX),
          y: dragRef.current!.camY + (e.clientY - dragRef.current!.startY),
        }));
      }}
      onPointerUp={(e) => {
        dragRef.current = null;
        try {
          (e.currentTarget as HTMLElement).releasePointerCapture(e.pointerId);
        } catch {
          // ignore
        }
      }}
      style={{
        backgroundColor: theme.canvasBg,
        backgroundImage: `radial-gradient(${theme.dotColor} 1px, transparent 1px)`,
        backgroundSize: `${Math.max(12, 24 * camera.zoom)}px ${Math.max(
          12,
          24 * camera.zoom
        )}px`,
        backgroundPosition: `${camera.x}px ${camera.y}px`,
      }}
      className={`fixed inset-0 overflow-hidden select-none cursor-grab active:cursor-grabbing ${theme.rootClass}`}
    >
      {/* World Transform Layer */}
      <div
        style={{
          transform: `translate3d(${camera.x}px, ${camera.y}px, 0) scale(${camera.zoom})`,
          transformOrigin: "0 0",
        }}
        className="absolute left-0 top-0 pointer-events-none"
      >
        {visibleWidgets
          .filter((w) => w.type !== "connector" && w.type !== "pen")
          .sort((a, b) => a.z_index - b.z_index)
          .map((w) => {
            if (w.type === "frame") {
              return (
                <div
                  key={w.id}
                  style={{
                    left: w.x,
                    top: w.y,
                    width: w.width,
                    height: w.height,
                    backgroundColor: w.style.fill || "#ffffff",
                    borderColor: w.style.stroke || "#d8d8dc",
                    borderRadius: w.style.borderRadius ?? 12,
                  }}
                  className="absolute border shadow-xs"
                >
                  <span
                    className={`absolute -top-6 left-0 text-xs font-semibold whitespace-nowrap ${
                      theme.isDark ? "text-[#d4d8e2]" : "text-[#555861]"
                    }`}
                  >
                    {w.content || "Frame"}
                  </span>
                </div>
              );
            }

            if (w.type === "image" && w.style.imageUrl) {
              const r = w.style.imageBorderRadius ?? 12;
              return (
                /* eslint-disable-next-line @next/next/no-img-element */
                <img
                  key={w.id}
                  src={w.style.imageUrl}
                  alt={w.content || "Board visual"}
                  style={{
                    left: w.x,
                    top: w.y,
                    width: w.width,
                    height: w.height,
                    borderRadius: r >= 999 ? "9999px" : `${r}px`,
                  }}
                  className="absolute object-contain"
                />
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
                    color: w.style.textColor || "#1c1c1e",
                    fontSize: w.style.fontSize || 20,
                  }}
                  className="absolute font-semibold leading-snug whitespace-pre-wrap"
                >
                  {w.content}
                </div>
              );
            }

            return (
              <div
                key={w.id}
                style={{
                  left: w.x,
                  top: w.y,
                  width: w.width,
                  height: w.height,
                  backgroundColor:
                    w.style.fill ||
                    (w.type === "sticky" ? "#fff9b1" : "#ffffff"),
                  borderColor:
                    w.style.stroke ||
                    (w.type === "sticky" ? "rgba(0,0,0,0.08)" : "#e2e4ea"),
                  color: w.style.textColor || "#1c1c1e",
                  fontSize: w.style.fontSize || 14,
                  borderRadius:
                    w.style.variant === "circle" || w.style.variant === "pill"
                      ? "9999px"
                      : w.type === "sticky"
                        ? 6
                        : 14,
                }}
                className="absolute border shadow-xs p-3.5 flex flex-col justify-between overflow-hidden"
              >
                <div className="font-medium leading-snug whitespace-pre-wrap break-words">
                  {w.content || w.type.toUpperCase()}
                </div>
                {w.type === "sticky" && (w.style.votes ?? 0) > 0 && (
                  <span className="self-end text-[11px] font-semibold px-1.5 py-0.5 rounded-full bg-black/8">
                    👍 {w.style.votes}
                  </span>
                )}
              </div>
            );
          })}

        {/* Connectors & Freehand Pen */}
        <svg
          style={{ left: svgBounds.x, top: svgBounds.y }}
          width={svgBounds.width}
          height={svgBounds.height}
          viewBox={`${svgBounds.x} ${svgBounds.y} ${svgBounds.width} ${svgBounds.height}`}
          className="absolute overflow-visible"
        >
          <defs>
            <marker
              id="embed-arrow"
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
          {visibleWidgets
            .filter((w) => w.type === "connector")
            .map((w) => {
              const { start, end } = resolveConnectorEndpoints(w, widgetMap);
              const { path } = buildConnectorSvgPath(
                start,
                end,
                w.style.routing || "curved"
              );
              return (
                <path
                  key={w.id}
                  d={path}
                  fill="none"
                  stroke={w.style.stroke || "#475569"}
                  strokeWidth={w.style.strokeWidth || 2.2}
                  markerEnd={
                    w.style.endArrow === false ? undefined : "url(#embed-arrow)"
                  }
                />
              );
            })}
          {visibleWidgets
            .filter((w) => w.type === "pen" && (w.style.points?.length ?? 0) > 1)
            .map((w) => {
              const d = w.style
                .points!.map(
                  (pt, i) =>
                    `${i === 0 ? "M" : "L"} ${w.x + pt[0]} ${w.y + pt[1]}`
                )
                .join(" ");
              return (
                <path
                  key={w.id}
                  d={d}
                  fill="none"
                  stroke={w.style.stroke || "#1c1c1e"}
                  strokeWidth={w.style.strokeWidth || 3}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              );
            })}
        </svg>
      </div>

      {/* Minimal Top-Left Brand + Title Pill */}
      <div
        onPointerDown={(e) => e.stopPropagation()}
        className="miro-island fixed top-3 left-3 z-20 h-10 px-3 rounded-xl bg-white/95 backdrop-blur-md border border-[#e4e4e0] shadow-sm flex items-center gap-2 max-w-[calc(100vw-160px)]"
      >
        <MiroBrandLogo size="sm" showWordmark={false} />
        <span className="text-xs sm:text-[13px] font-semibold text-[#1c1c1e] truncate">
          {board.title}
        </span>
        {focusLabel && (
          <span className="hidden sm:inline-flex items-center px-2 py-0.5 rounded-md bg-[#3859ff]/12 text-[#3859ff] text-[10.5px] font-semibold truncate max-w-[140px]">
            {focusLabel}
          </span>
        )}
      </div>

      {/* Top-Right Open in Memo CTA */}
      <Link
        href={`/board/${board.id}${
          focusFrameId
            ? `?frame=${encodeURIComponent(focusFrameId)}`
            : focusWidgetId
              ? `?widget=${encodeURIComponent(focusWidgetId)}`
              : ""
        }`}
        target="_blank"
        onPointerDown={(e) => e.stopPropagation()}
        className={`fixed top-3 right-3 z-20 h-10 px-3.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 shadow-sm transition ${
          theme.isDark
            ? "bg-white hover:bg-[#f2f2ef] text-[#111216]"
            : "bg-[#1c1c1e] hover:bg-black text-white"
        }`}
      >
        <span>Open in Memo</span>
        <ExternalLink className="w-3.5 h-3.5" />
      </Link>

      {/* Bottom-Right Minimal Pan/Zoom Controls */}
      <div
        onPointerDown={(e) => e.stopPropagation()}
        className="miro-island fixed bottom-3 right-3 z-20 h-9 px-1.5 rounded-xl bg-white/95 backdrop-blur-md border border-[#e4e4e0] shadow-sm flex items-center gap-0.5 text-xs text-[#1c1c1e]"
      >
        <button
          type="button"
          onClick={fitToContent}
          title="Fit to screen"
          className="w-7 h-7 rounded-lg hover:bg-[#f2f2ef] flex items-center justify-center cursor-pointer"
        >
          <Maximize className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onClick={() =>
            setCamera((p) => ({ ...p, zoom: Math.max(0.15, p.zoom / 1.2) }))
          }
          title="Zoom out"
          className="w-7 h-7 rounded-lg hover:bg-[#f2f2ef] flex items-center justify-center cursor-pointer"
        >
          <Minus className="w-3.5 h-3.5" />
        </button>
        <span className="w-11 text-center font-medium tabular-nums">
          {Math.round(camera.zoom * 100)}%
        </span>
        <button
          type="button"
          onClick={() =>
            setCamera((p) => ({ ...p, zoom: Math.min(2.6, p.zoom * 1.2) }))
          }
          title="Zoom in"
          className="w-7 h-7 rounded-lg hover:bg-[#f2f2ef] flex items-center justify-center cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
}
