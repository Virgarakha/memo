"use client";

import { useMemo, useState } from "react";
import {
  buildDiagramEdgeSvgPath,
  buildDiagramShapeSvgPaths,
  createEmptyDiagramData,
  DEFAULT_STARTER_MERMAID,
  makeDiagramNode,
  parseMermaidToDiagram,
} from "@/lib/diagram-engine";
import { copyTextSafe } from "@/lib/id";
import type {
  CanvasWidget,
  DiagramShapeKind,
  DiagramWidgetData,
  WidgetStyle,
} from "@/types/memo";
import {
  Code2,
  Lock,
  Maximize2,
  MoreVertical,
  Sparkles,
  Trash2,
  Waypoints,
} from "lucide-react";

export type DiagramFocusLaunchMode = "freeform" | "code" | "ai" | "connect_ai";

interface MiroDiagramCardWidgetProps {
  widget: CanvasWidget;
  editable: boolean;
  isSelected: boolean;
  peerSelectionColor?: string;
  onPointerDownHeader: (e: React.PointerEvent, widget: CanvasWidget) => void;
  onUpdateWidget: (
    widgetId: string,
    patch: {
      content?: string;
      style?: WidgetStyle;
      width?: number;
      height?: number;
    }
  ) => void;
  onOpenDiagramFocus?: (
    widgetId: string,
    launchMode: DiagramFocusLaunchMode
  ) => void;
  renderResizeHandle: () => React.ReactNode;
  renderAnchors: () => React.ReactNode;
}

function stopCanvas(e: React.SyntheticEvent) {
  e.stopPropagation();
}

export function MiroOrangeDiagramGlyph({ className = "w-3.5 h-3.5" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 20 20"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <circle
        cx="4.5"
        cy="10"
        r="2.4"
        stroke="#d97706"
        strokeWidth="1.9"
      />
      <rect
        x="12.2"
        y="3.2"
        width="4.8"
        height="4.8"
        rx="1.2"
        stroke="#d97706"
        strokeWidth="1.9"
      />
      <rect
        x="12.2"
        y="12"
        width="4.8"
        height="4.8"
        rx="1.2"
        stroke="#d97706"
        strokeWidth="1.9"
      />
      <path
        d="M6.8 9.2L12 5.8M6.8 10.8L12 14.2"
        stroke="#d97706"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
    </svg>
  );
}

export default function MiroDiagramCardWidget({
  widget,
  editable,
  isSelected,
  peerSelectionColor,
  onPointerDownHeader,
  onUpdateWidget,
  onOpenDiagramFocus,
  renderResizeHandle,
  renderAnchors,
}: MiroDiagramCardWidgetProps) {
  const data: DiagramWidgetData =
    widget.style.diagramData ?? createEmptyDiagramData();
  const [editingTitle, setEditingTitle] = useState(false);
  const [showMoreMenu, setShowMoreMenu] = useState(false);
  const [isDragShapeOver, setIsDragShapeOver] = useState(false);

  const hasNodes = data.nodes.length > 0;

  const previewBounds = useMemo(() => {
    if (!hasNodes) {
      return { minX: 0, minY: 0, width: 600, height: 360 };
    }
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    for (const n of data.nodes) {
      minX = Math.min(minX, n.x);
      minY = Math.min(minY, n.y);
      maxX = Math.max(maxX, n.x + n.width);
      maxY = Math.max(maxY, n.y + n.height);
    }
    // Account for right-side loop-back elbow margins
    const pad = 52;
    const vx = minX - pad;
    const vy = minY - pad;
    const vw = Math.max(220, maxX - minX + pad * 2 + 24);
    const vh = Math.max(150, maxY - minY + pad * 2);
    return { minX: vx, minY: vy, width: vw, height: vh };
  }, [data.nodes, hasNodes]);

  const nodeMap = useMemo(
    () => new Map(data.nodes.map((n) => [n.id, n])),
    [data.nodes]
  );

  function launchMode(mode: DiagramFocusLaunchMode) {
    setShowMoreMenu(false);
    if (mode === "code" && editable && data.nodes.length === 0 && !data.mermaidCode.trim()) {
      const parsed = parseMermaidToDiagram(DEFAULT_STARTER_MERMAID);
      onUpdateWidget(widget.id, {
        style: {
          ...widget.style,
          diagramData: {
            direction: parsed.direction,
            mermaidCode: DEFAULT_STARTER_MERMAID,
            nodes: parsed.nodes,
            edges: parsed.edges,
          },
        },
      });
    }
    onOpenDiagramFocus?.(widget.id, mode);
  }

  const borderStroke = isSelected
    ? "#4262ff"
    : peerSelectionColor
      ? peerSelectionColor
      : hasNodes
        ? "#ececef"
        : "#e2e2e6";

  return (
    <div
      onPointerDown={(e) => onPointerDownHeader(e, widget)}
      onDoubleClick={(e) => {
        e.stopPropagation();
        if (onOpenDiagramFocus) {
          onOpenDiagramFocus(
            widget.id,
            data.mermaidCode.trim() && hasNodes ? "freeform" : "freeform"
          );
        }
      }}
      onDragOver={(e) => {
        if (!editable) return;
        if (e.dataTransfer.types.includes("application/x-memo-diagram-shape")) {
          e.preventDefault();
          setIsDragShapeOver(true);
        }
      }}
      onDragLeave={() => setIsDragShapeOver(false)}
      onDrop={(e) => {
        setIsDragShapeOver(false);
        if (!editable) return;
        const shapeRaw = e.dataTransfer.getData(
          "application/x-memo-diagram-shape"
        ) as DiagramShapeKind;
        if (!shapeRaw) return;
        e.preventDefault();
        e.stopPropagation();
        const created = makeDiagramNode(shapeRaw, 220, 160);
        onUpdateWidget(widget.id, {
          style: {
            ...widget.style,
            diagramData: {
              ...data,
              nodes: [...data.nodes, created],
            },
          },
        });
        onOpenDiagramFocus?.(widget.id, "freeform");
      }}
      style={{
        left: widget.x,
        top: widget.y,
        width: widget.width,
        height: widget.height,
        borderColor: borderStroke,
        borderWidth: isSelected || peerSelectionColor ? 1.5 : 1,
      }}
      className={`absolute ${
        hasNodes ? "rounded-[14px]" : "rounded-[4px]"
      } bg-white border shadow-[0_2px_10px_rgba(0,0,0,0.04)] flex flex-col select-none transition-shadow`}
    >
      {/* TOP-LEFT FLOATING MIRO `[ 🟠 Diagram  ⤢  ⋮ ]` PILL */}
      <div
        onPointerDown={(e) => onPointerDownHeader(e, widget)}
        className="absolute -top-9 left-0 h-7 px-2.5 rounded-[8px] bg-white border border-[#e5e5e8] shadow-[0_1px_4px_rgba(0,0,0,0.06)] inline-flex items-center gap-1.5 text-[12px] font-medium text-[#1c1c1e] cursor-grab active:cursor-grabbing z-20"
      >
        <MiroOrangeDiagramGlyph className="w-3.5 h-3.5 shrink-0" />

        {editingTitle && editable ? (
          <input
            type="text"
            autoFocus
            value={widget.content}
            onPointerDown={stopCanvas}
            onKeyDown={(e) => {
              e.stopPropagation();
              if (e.key === "Enter" || e.key === "Escape") {
                setEditingTitle(false);
              }
            }}
            onBlur={() => setEditingTitle(false)}
            onChange={(e) =>
              onUpdateWidget(widget.id, { content: e.target.value })
            }
            className="w-40 bg-white border border-[#4262ff] rounded px-1 py-0.2 text-[12px] font-medium text-[#1c1c1e] focus:outline-none select-text cursor-text"
          />
        ) : (
          <span
            onDoubleClick={(e) => {
              e.stopPropagation();
              if (editable) setEditingTitle(true);
            }}
            title="Tarik untuk geser Diagram, klik 2x judul untuk ganti nama"
            className="truncate max-w-[220px]"
          >
            {widget.content || "Diagram"}
          </span>
        )}

        {widget.is_locked && (
          <Lock className="w-3 h-3 text-amber-600 shrink-0" />
        )}

        {/* Focus Mode Expand Button (`⤢`) */}
        {onOpenDiagramFocus && (
          <button
            type="button"
            onPointerDown={stopCanvas}
            onClick={(e) => {
              e.stopPropagation();
              launchMode("freeform");
            }}
            title="Masuk ke Diagram Focus Mode (⤢)"
            className="w-5 h-5 rounded hover:bg-[#f2f2f4] text-[#4a4d57] hover:text-[#1c1c1e] flex items-center justify-center cursor-pointer"
          >
            <Maximize2 className="w-3 h-3" />
          </button>
        )}

        {/* Three Dots Menu (`⋮`) */}
        <div className="relative" onPointerDown={stopCanvas}>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setShowMoreMenu((v) => !v);
            }}
            title="Menu Diagram"
            className="w-5 h-5 rounded hover:bg-[#f2f2f4] text-[#4a4d57] hover:text-[#1c1c1e] flex items-center justify-center cursor-pointer"
          >
            <MoreVertical className="w-3 h-3" />
          </button>

          {showMoreMenu && (
            <div className="absolute left-0 top-7 z-50 w-52 rounded-xl bg-white border border-[#e5e5e8] shadow-[0_12px_28px_rgba(0,0,0,0.12)] p-1.5 space-y-0.5 text-xs">
              <button
                type="button"
                onClick={() => launchMode("freeform")}
                className="w-full text-left px-2.5 py-1.5 rounded-lg hover:bg-[#f3f3f5] font-medium text-[#1c1c1e] cursor-pointer"
              >
                Buka Freeform Editor (⤢)
              </button>
              <button
                type="button"
                onClick={() => launchMode("code")}
                className="w-full text-left px-2.5 py-1.5 rounded-lg hover:bg-[#f3f3f5] font-medium text-[#1c1c1e] cursor-pointer"
              >
                Edit dengan Kode Mermaid
              </button>
              <button
                type="button"
                onClick={() => launchMode("ai")}
                className="w-full text-left px-2.5 py-1.5 rounded-lg hover:bg-[#fff7ed] font-semibold text-[#c2410c] cursor-pointer"
              >
                ✨ Generate dengan AI
              </button>
              {data.mermaidCode.trim() && (
                <button
                  type="button"
                  onClick={() => {
                    setShowMoreMenu(false);
                    void copyTextSafe(data.mermaidCode);
                  }}
                  className="w-full text-left px-2.5 py-1.5 rounded-lg hover:bg-[#f3f3f5] font-medium text-[#1c1c1e] cursor-pointer"
                >
                  Salin Kode Mermaid
                </button>
              )}
              {editable && hasNodes && (
                <button
                  type="button"
                  onClick={() => {
                    setShowMoreMenu(false);
                    onUpdateWidget(widget.id, {
                      style: {
                        ...widget.style,
                        diagramData: createEmptyDiagramData(),
                      },
                    });
                  }}
                  className="w-full text-left px-2.5 py-1.5 rounded-lg hover:bg-rose-50 font-medium text-rose-600 flex items-center gap-1.5 cursor-pointer"
                >
                  <Trash2 className="w-3 h-3" />
                  <span>Kosongkan Diagram</span>
                </button>
              )}
            </div>
          )}
        </div>
      </div>

      {/* 4 MIRO SELECTION CORNER CIRCLES WHEN SELECTED */}
      {isSelected && (
        <>
          <span className="absolute -top-[5px] -left-[5px] w-2.5 h-2.5 rounded-full bg-white border-[1.5px] border-[#4262ff] pointer-events-none z-30" />
          <span className="absolute -top-[5px] -right-[5px] w-2.5 h-2.5 rounded-full bg-white border-[1.5px] border-[#4262ff] pointer-events-none z-30" />
          <span className="absolute -bottom-[5px] -left-[5px] w-2.5 h-2.5 rounded-full bg-white border-[1.5px] border-[#4262ff] pointer-events-none z-30" />
        </>
      )}

      {/* BODY: EMPTY QUICK-START CARDS (SCREENSHOT 1) OR AUTO-FITTED VECTOR PREVIEW (SCREENSHOT 4) */}
      {!hasNodes ? (
        <div className="flex-1 p-5 flex">
          <div
            className={`w-full h-full rounded-[16px] border border-dashed ${
              isDragShapeOver
                ? "border-[#4262ff] bg-[#eef2ff]/40"
                : "border-[#dcdce0] bg-white"
            } px-7 py-6 flex flex-col items-center justify-center gap-6`}
          >
            <p className="text-[14.5px] font-semibold text-[#656b81] text-center">
              Drag and drop shapes here or choose another quick start option
            </p>

            <div
              onPointerDown={stopCanvas}
              className="w-full max-w-[780px] grid grid-cols-2 sm:grid-cols-4 gap-3"
            >
              {/* Card 1: Create with AI */}
              <button
                type="button"
                data-sidekick-trigger="true"
                onClick={() => launchMode("ai")}
                className="h-[118px] rounded-[12px] bg-white border border-[#e3e3e7] hover:border-[#d97706] hover:shadow-[0_6px_20px_rgba(217,119,6,0.10)] px-3 py-4 flex flex-col items-center justify-center gap-2.5 text-center transition cursor-pointer group"
              >
                <Sparkles
                  className="w-5 h-5 text-[#d97706] group-hover:scale-110 transition-transform"
                  strokeWidth={2}
                />
                <span className="text-[13.5px] font-semibold text-[#2b2d33]">
                  Create with AI
                </span>
              </button>

              {/* Card 2: Start with freeform */}
              <button
                type="button"
                onClick={() => launchMode("freeform")}
                className="h-[118px] rounded-[12px] bg-white border border-[#e3e3e7] hover:border-[#d97706] hover:shadow-[0_6px_20px_rgba(217,119,6,0.10)] px-3 py-4 flex flex-col items-center justify-center gap-2.5 text-center transition cursor-pointer group"
              >
                <svg
                  viewBox="0 0 24 24"
                  fill="none"
                  className="w-5 h-5 text-[#d97706] group-hover:scale-110 transition-transform"
                >
                  <rect
                    x="13.5"
                    y="3.5"
                    width="6.5"
                    height="5.5"
                    rx="1.5"
                    stroke="currentColor"
                    strokeWidth="2"
                  />
                  <circle
                    cx="6.5"
                    cy="17"
                    r="3"
                    stroke="currentColor"
                    strokeWidth="2"
                  />
                  <path
                    d="M6.5 14V11.5C6.5 9.8 7.8 8.5 9.5 8.5H13.5M12 17H19.5M19.5 17L17 14.5M19.5 17L17 19.5"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
                <span className="text-[13.5px] font-semibold text-[#2b2d33]">
                  Start with freeform
                </span>
              </button>

              {/* Card 3: Build with code */}
              <button
                type="button"
                onClick={() => launchMode("code")}
                className="h-[118px] rounded-[12px] bg-white border border-[#e3e3e7] hover:border-[#d97706] hover:shadow-[0_6px_20px_rgba(217,119,6,0.10)] px-3 py-4 flex flex-col items-center justify-center gap-2.5 text-center transition cursor-pointer group"
              >
                <Code2
                  className="w-5 h-5 text-[#d97706] group-hover:scale-110 transition-transform"
                  strokeWidth={2.1}
                />
                <span className="text-[13.5px] font-semibold text-[#2b2d33]">
                  Build with code
                </span>
              </button>

              {/* Card 4: Connect your AI tools */}
              <button
                type="button"
                data-sidekick-trigger="true"
                onClick={() => launchMode("connect_ai")}
                className="h-[118px] rounded-[12px] bg-white border border-[#e3e3e7] hover:border-[#d97706] hover:shadow-[0_6px_20px_rgba(217,119,6,0.10)] px-3 py-4 flex flex-col items-center justify-center gap-2.5 text-center transition cursor-pointer group"
              >
                <Waypoints
                  className="w-5 h-5 text-[#d97706] group-hover:scale-110 transition-transform"
                  strokeWidth={2}
                />
                <span className="text-[13.5px] font-semibold text-[#2b2d33] leading-snug">
                  Connect your AI tools
                </span>
              </button>
            </div>
          </div>
        </div>
      ) : (
        <div
          title="Klik 2x kartu Diagram atau klik ikon ⤢ di kiri atas untuk mengedit"
          className="relative flex-1 w-full h-full overflow-hidden p-4 flex items-center justify-center"
        >
          <svg
            viewBox={`${previewBounds.minX} ${previewBounds.minY} ${previewBounds.width} ${previewBounds.height}`}
            className="w-full h-full pointer-events-none"
            preserveAspectRatio="xMidYMid meet"
          >
            <defs>
              <marker
                id={`diag-card-arrow-${widget.id}`}
                viewBox="0 0 10 10"
                refX="8.5"
                refY="5"
                markerWidth="6"
                markerHeight="6"
                orient="auto-start-reverse"
              >
                <path d="M 0 1.2 L 9.5 5 L 0 8.8 z" fill="#2b2d33" />
              </marker>
            </defs>

            {/* Diagram Edges */}
            {data.edges.map((edge) => {
              const fn = nodeMap.get(edge.from);
              const tn = nodeMap.get(edge.to);
              if (!fn || !tn) return null;
              const { path, midX, midY } = buildDiagramEdgeSvgPath(fn, tn, edge);
              return (
                <g key={edge.id}>
                  <path
                    d={path}
                    fill="none"
                    stroke={edge.stroke || "#2b2d33"}
                    strokeWidth={1.8}
                    strokeDasharray={edge.dashed ? "6 4" : undefined}
                    markerEnd={
                      edge.endArrow === false
                        ? undefined
                        : `url(#diag-card-arrow-${widget.id})`
                    }
                    markerStart={
                      edge.startArrow
                        ? `url(#diag-card-arrow-${widget.id})`
                        : undefined
                    }
                  />
                  {edge.label && (
                    <g>
                      <rect
                        x={midX - Math.max(18, edge.label.length * 3.8 + 8)}
                        y={midY - 10}
                        width={Math.max(36, edge.label.length * 7.6 + 16)}
                        height={20}
                        rx={6}
                        fill="#ffffff"
                        stroke="#dcdce0"
                        strokeWidth={1}
                      />
                      <text
                        x={midX}
                        y={midY + 3.5}
                        textAnchor="middle"
                        fontSize={10.5}
                        fontWeight={600}
                        fill="#374151"
                      >
                        {edge.label}
                      </text>
                    </g>
                  )}
                </g>
              );
            })}

            {/* Diagram Nodes */}
            {data.nodes.map((node) => {
              const geom = buildDiagramShapeSvgPaths(
                node.shape,
                node.width,
                node.height,
                1.5
              );
              return (
                <g
                  key={node.id}
                  transform={`translate(${node.x}, ${node.y})`}
                >
                  <path
                    d={geom.mainPath}
                    fill={geom.fillNone ? "none" : node.fill || "#ffffff"}
                    stroke={node.stroke || "#1c1c1e"}
                    strokeWidth={1.7}
                    strokeLinejoin="round"
                  />
                  {geom.overlayPaths?.map((op, oIdx) => (
                    <path
                      key={oIdx}
                      d={op}
                      fill="none"
                      stroke={node.stroke || "#1c1c1e"}
                      strokeWidth={1.6}
                    />
                  ))}
                  {node.text && (
                    <foreignObject
                      x={10}
                      y={8}
                      width={Math.max(20, node.width - 20)}
                      height={Math.max(16, node.height - 16)}
                    >
                      <div
                        style={{
                          color: node.textColor || "#1c1c1e",
                          fontSize: node.fontSize ?? 13,
                          fontWeight: node.bold ? 700 : 500,
                        }}
                        className="w-full h-full flex items-center justify-center text-center leading-snug break-words overflow-hidden px-1"
                      >
                        {node.text}
                      </div>
                    </foreignObject>
                  )}
                </g>
              );
            })}
          </svg>
        </div>
      )}

      {renderAnchors()}
      {renderResizeHandle()}
    </div>
  );
}
