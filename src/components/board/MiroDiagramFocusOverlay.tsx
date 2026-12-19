"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  buildDiagramEdgeSvgPath,
  buildDiagramShapeSvgPaths,
  createEmptyDiagramData,
  DEFAULT_STARTER_MERMAID,
  DIAGRAM_COLOR_THEMES,
  DIAGRAM_SHAPE_CATALOG,
  getDiagramNodeSidePoint,
  makeDiagramNode,
  parseMermaidToDiagram,
  serializeDiagramToMermaid,
  type DiagramColorTheme,
  type SideName,
} from "@/lib/diagram-engine";
import { copyTextSafe, generateUuid } from "@/lib/id";
import {
  MiroOrangeDiagramGlyph,
  type DiagramFocusLaunchMode,
} from "@/components/board/MiroDiagramCardWidget";
import type {
  CanvasWidget,
  DiagramEdgeItem,
  DiagramNodeItem,
  DiagramShapeKind,
  DiagramWidgetData,
  WidgetStyle,
} from "@/types/memo";
import {
  ArrowDown,
  ArrowLeft,
  ArrowLeftRight,
  ArrowRight,
  ArrowUp,
  ArrowUpRight,
  Bold,
  Check,
  ChevronDown,
  Code2,
  Copy,
  CornerDownLeft,
  Lock,
  Maximize2,
  Minimize2,
  Minus,
  MousePointer2,
  Palette,
  Plus,
  RefreshCw,
  Search,
  Shapes,
  Sparkles,
  Square,
  Trash2,
  Type as TypeIcon,
  Unlock,
} from "lucide-react";

interface MiroDiagramFocusOverlayProps {
  widget: CanvasWidget;
  editable: boolean;
  initialMode: DiagramFocusLaunchMode;
  isAiPanelOpen?: boolean;
  onUpdateWidget: (
    widgetId: string,
    patch: {
      content?: string;
      style?: WidgetStyle;
      width?: number;
      height?: number;
    }
  ) => void;
  onOpenAiSidekickForDiagram: () => void;
  onBackToCanvas: () => void;
}

const QUICK_POPOVER_SHAPES: Array<{
  kind: DiagramShapeKind;
  label: string;
}> = [
  { kind: "rect", label: "Rectangle" },
  { kind: "rounded", label: "Rounded" },
  { kind: "circle", label: "Circle" },
  { kind: "diamond", label: "Decision" },
  { kind: "parallelogram", label: "Data / I-O" },
  { kind: "triangle", label: "Triangle" },
  { kind: "pill", label: "Terminator" },
  { kind: "cylinder", label: "Database" },
  { kind: "document", label: "Document" },
];

function ShapeThumbSvg({
  kind,
  className = "w-6 h-6",
}: {
  kind: DiagramShapeKind;
  className?: string;
}) {
  const geom = buildDiagramShapeSvgPaths(kind, 28, 22, 2);
  return (
    <svg viewBox="0 0 28 22" className={className} fill="none">
      <path
        d={geom.mainPath}
        fill="none"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinejoin="round"
      />
      {geom.overlayPaths?.map((p, idx) => (
        <path
          key={idx}
          d={p}
          fill="none"
          stroke="currentColor"
          strokeWidth="1.6"
        />
      ))}
    </svg>
  );
}

function computeNextConnectedPosition(
  source: DiagramNodeItem,
  side: SideName,
  targetW: number,
  targetH: number
): { x: number; y: number } {
  const gap = 86;
  const cx = source.x + source.width / 2;
  const cy = source.y + source.height / 2;
  switch (side) {
    case "right":
      return {
        x: Math.round(source.x + source.width + gap),
        y: Math.round(cy - targetH / 2),
      };
    case "left":
      return {
        x: Math.round(source.x - gap - targetW),
        y: Math.round(cy - targetH / 2),
      };
    case "bottom":
      return {
        x: Math.round(cx - targetW / 2),
        y: Math.round(source.y + source.height + gap),
      };
    case "top":
    default:
      return {
        x: Math.round(cx - targetW / 2),
        y: Math.round(source.y - gap - targetH),
      };
  }
}

function oppositeSide(side: SideName): SideName {
  switch (side) {
    case "right":
      return "left";
    case "left":
      return "right";
    case "bottom":
      return "top";
    case "top":
    default:
      return "bottom";
  }
}

export default function MiroDiagramFocusOverlay({
  widget,
  editable,
  initialMode,
  isAiPanelOpen = false,
  onUpdateWidget,
  onOpenAiSidekickForDiagram,
  onBackToCanvas,
}: MiroDiagramFocusOverlayProps) {
  const data: DiagramWidgetData = useMemo(
    () => widget.style.diagramData ?? createEmptyDiagramData(),
    [widget.style.diagramData]
  );

  const [leftPanel, setLeftPanel] = useState<"shapes" | "code" | null>(() =>
    initialMode === "code" || initialMode === "ai" || initialMode === "connect_ai"
      ? "code"
      : "shapes"
  );
  const [shapeSearch, setShapeSearch] = useState("");
  const [basicExpanded, setBasicExpanded] = useState(true);
  const [flowchartExpanded, setFlowchartExpanded] = useState(true);
  const [activeTheme, setActiveTheme] = useState<DiagramColorTheme>(
    DIAGRAM_COLOR_THEMES[0]
  );
  const [showColorMenu, setShowColorMenu] = useState<
    "basic" | "flowchart" | null
  >(null);

  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [selectedEdgeId, setSelectedEdgeId] = useState<string | null>(null);
  const [editingNodeId, setEditingNodeId] = useState<string | null>(null);
  const [editingEdgeId, setEditingEdgeId] = useState<string | null>(null);
  const [showConvertMenu, setShowConvertMenu] = useState(false);

  // Quick-Connect Hover Ghost (Screenshot 3) & Quick-Add Popover (Screenshot 2)
  const [hoveredConnectSide, setHoveredConnectSide] =
    useState<SideName | null>(null);
  const [quickConnectMenu, setQuickConnectMenu] = useState<{
    nodeId: string;
    side: SideName;
  } | null>(null);

  // Dragging connector wire between nodes
  const [wireDrag, setWireDrag] = useState<{
    fromNodeId: string;
    fromSide: SideName;
    startX: number;
    startY: number;
    curX: number;
    curY: number;
    hoveredTargetId: string | null;
    moved: boolean;
  } | null>(null);

  // Viewport Pan & Zoom inside Diagram Focus Mode
  const [cam, setCam] = useState({ x: 120, y: 70, zoom: 1 });
  const stageRef = useRef<HTMLDivElement | null>(null);
  const dragRef = useRef<
    | {
        kind: "pan";
        startClientX: number;
        startClientY: number;
        startCamX: number;
        startCamY: number;
      }
    | {
        kind: "move_node";
        nodeId: string;
        startWorldX: number;
        startWorldY: number;
        origX: number;
        origY: number;
      }
    | {
        kind: "resize_node";
        nodeId: number | string;
        startWorldX: number;
        startWorldY: number;
        origW: number;
        origH: number;
      }
    | null
  >(null);

  // Mermaid Code Editor state synced cleanly with widget.style.diagramData.mermaidCode
  const [codeDraft, setCodeDraft] = useState<string>(() =>
    data.mermaidCode.trim()
      ? data.mermaidCode
      : data.nodes.length > 0
        ? serializeDiagramToMermaid(data.nodes, data.edges, data.direction)
        : initialMode === "code"
          ? DEFAULT_STARTER_MERMAID
          : ""
  );
  const [lastSyncedExternalCode, setLastSyncedExternalCode] = useState(
    data.mermaidCode
  );
  const [codeCopied, setCodeCopied] = useState(false);
  const [mermaidSyntaxError, setMermaidSyntaxError] = useState(false);

  // When AI Sidekick updates `widget.style.diagramData.mermaidCode` externally while Focus Mode is open, sync immediately!
  if (data.mermaidCode !== lastSyncedExternalCode) {
    setLastSyncedExternalCode(data.mermaidCode);
    if (data.mermaidCode.trim()) {
      setCodeDraft(data.mermaidCode);
      setMermaidSyntaxError(false);
    }
  }

  const nodeMap = useMemo(
    () => new Map(data.nodes.map((n) => [n.id, n])),
    [data.nodes]
  );

  const selectedNode = selectedNodeId ? nodeMap.get(selectedNodeId) ?? null : null;
  const selectedEdge = useMemo(
    () =>
      selectedEdgeId
        ? data.edges.find((e) => e.id === selectedEdgeId) ?? null
        : null,
    [data.edges, selectedEdgeId]
  );

  const commitDiagramPatch = useCallback(
    (
      nextNodes: DiagramNodeItem[],
      nextEdges: DiagramEdgeItem[],
      opts?: {
        direction?: "TD" | "LR";
        explicitMermaid?: string;
        syncMermaid?: boolean;
      }
    ) => {
      const dir = opts?.direction ?? data.direction ?? "TD";
      const nextMermaid =
        opts?.explicitMermaid !== undefined
          ? opts.explicitMermaid
          : opts?.syncMermaid !== false
            ? serializeDiagramToMermaid(nextNodes, nextEdges, dir)
            : data.mermaidCode;
      if (opts?.syncMermaid !== false && opts?.explicitMermaid === undefined) {
        setCodeDraft(nextMermaid);
      }
      setLastSyncedExternalCode(nextMermaid);
      onUpdateWidget(widget.id, {
        style: {
          ...widget.style,
          diagramData: {
            direction: dir,
            mermaidCode: nextMermaid,
            nodes: nextNodes,
            edges: nextEdges,
          },
        },
      });
    },
    [data.direction, data.mermaidCode, onUpdateWidget, widget.id, widget.style]
  );

  const fitDiagramToViewport = useCallback(() => {
    const el = stageRef.current;
    if (!el || data.nodes.length === 0) {
      setCam({ x: 120, y: 70, zoom: 1 });
      return;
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
    const visibleWidth = Math.max(
      240,
      el.clientWidth - (isAiPanelOpen ? 384 : 0)
    );
    const contentW = Math.max(200, maxX - minX + 140);
    const contentH = Math.max(160, maxY - minY + 140);
    const zoom = Math.min(
      1.15,
      Math.max(
        0.35,
        Math.min(visibleWidth / contentW, el.clientHeight / contentH)
      )
    );
    const cx = (minX + maxX) / 2;
    const cy = (minY + maxY) / 2;
    setCam({
      zoom,
      x: Math.round(visibleWidth / 2 - cx * zoom),
      y: Math.round(el.clientHeight / 2 - cy * zoom),
    });
  }, [data.nodes, isAiPanelOpen]);

  const didSeedStarterRef = useRef(false);
  useEffect(() => {
    if (didSeedStarterRef.current) return;
    didSeedStarterRef.current = true;
    if (
      initialMode === "code" &&
      editable &&
      data.nodes.length === 0 &&
      !data.mermaidCode.trim()
    ) {
      const parsed = parseMermaidToDiagram(DEFAULT_STARTER_MERMAID);
      if (parsed.valid && parsed.nodes.length > 0) {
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
    }
  }, [
    data.mermaidCode,
    data.nodes.length,
    editable,
    initialMode,
    onUpdateWidget,
    widget.id,
    widget.style,
  ]);

  const lastAutoFitCodeRef = useRef<string>(data.mermaidCode);
  useEffect(() => {
    if (
      data.mermaidCode &&
      data.mermaidCode !== lastAutoFitCodeRef.current &&
      data.nodes.length > 0
    ) {
      lastAutoFitCodeRef.current = data.mermaidCode;
      const raf = window.requestAnimationFrame(() => {
        fitDiagramToViewport();
      });
      return () => window.cancelAnimationFrame(raf);
    }
  }, [data.mermaidCode, data.nodes.length, fitDiagramToViewport]);

  const toWorld = useCallback(
    (clientX: number, clientY: number) => {
      const r = stageRef.current?.getBoundingClientRect();
      const left = r?.left ?? 0;
      const top = r?.top ?? 0;
      return {
        x: (clientX - left - cam.x) / cam.zoom,
        y: (clientY - top - cam.y) / cam.zoom,
      };
    },
    [cam]
  );

  const spawnConnectedShape = useCallback(
    (source: DiagramNodeItem, side: SideName, shapeKind: DiagramShapeKind) => {
      if (!editable) return;
      const entry =
        DIAGRAM_SHAPE_CATALOG.find((s) => s.kind === shapeKind) ??
        DIAGRAM_SHAPE_CATALOG[0];
      const targetW =
        shapeKind === source.shape ? source.width : entry.defaultW;
      const targetH =
        shapeKind === source.shape ? source.height : entry.defaultH;
      const pos = computeNextConnectedPosition(source, side, targetW, targetH);

      const created: DiagramNodeItem = {
        id: `n${data.nodes.length + 1}_${generateUuid().slice(0, 4)}`,
        shape: shapeKind,
        x: pos.x,
        y: pos.y,
        width: targetW,
        height: targetH,
        text: "",
        fill: source.fill || activeTheme.fill,
        stroke: source.stroke || activeTheme.stroke,
        textColor: source.textColor || activeTheme.textColor,
        fontSize: source.fontSize ?? 15,
        classTag: source.classTag,
      };

      const edge: DiagramEdgeItem = {
        id: `e_${generateUuid().slice(0, 8)}`,
        from: source.id,
        to: created.id,
        routing: "curved",
        fromSide: side,
        toSide: oppositeSide(side),
        endArrow: true,
        stroke: "#2b2d33",
      };

      const nextNodes = [...data.nodes, created];
      const nextEdges = [...data.edges, edge];
      commitDiagramPatch(nextNodes, nextEdges);
      setSelectedNodeId(created.id);
      setSelectedEdgeId(null);
      setQuickConnectMenu(null);
      setHoveredConnectSide(null);
    },
    [activeTheme, commitDiagramPatch, data.edges, data.nodes, editable]
  );

  const addStandaloneShape = useCallback(
    (shapeKind: DiagramShapeKind, worldPos?: { x: number; y: number }) => {
      if (!editable) return;
      const el = stageRef.current;
      const center = worldPos ?? {
        x: ((el?.clientWidth ?? 900) / 2 - cam.x) / cam.zoom,
        y: ((el?.clientHeight ?? 600) / 2 - cam.y) / cam.zoom,
      };
      const entry =
        DIAGRAM_SHAPE_CATALOG.find((s) => s.kind === shapeKind) ??
        DIAGRAM_SHAPE_CATALOG[0];
      const offset = (data.nodes.length % 5) * 18;
      const created = makeDiagramNode(
        shapeKind,
        center.x - entry.defaultW / 2 + offset,
        center.y - entry.defaultH / 2 + offset,
        activeTheme
      );
      created.id = `n${data.nodes.length + 1}_${generateUuid().slice(0, 4)}`;
      const nextNodes = [...data.nodes, created];
      commitDiagramPatch(nextNodes, data.edges);
      setSelectedNodeId(created.id);
      setSelectedEdgeId(null);
    },
    [activeTheme, cam, commitDiagramPatch, data.edges, data.nodes, editable]
  );

  // Keyboard shortcuts inside Diagram Focus Mode (`Alt + Arrow` quick-connect, `Delete`, `Escape`)
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      const target = e.target as HTMLElement | null;
      const isTyping =
        Boolean(target) &&
        (target!.tagName === "INPUT" ||
          target!.tagName === "TEXTAREA" ||
          target!.isContentEditable);

      if (e.key === "Escape") {
        if (isTyping) {
          setEditingNodeId(null);
          setEditingEdgeId(null);
          target?.blur();
          return;
        }
        if (quickConnectMenu || showConvertMenu) {
          setQuickConnectMenu(null);
          setShowConvertMenu(false);
          return;
        }
        if (selectedNodeId || selectedEdgeId) {
          setSelectedNodeId(null);
          setSelectedEdgeId(null);
          return;
        }
        return;
      }

      if (isTyping) return;

      // Miro `Alt + Arrow` instant connected shape creation (Screenshot 3!)
      if (e.altKey && selectedNode && editable) {
        if (e.key === "ArrowRight") {
          e.preventDefault();
          spawnConnectedShape(selectedNode, "right", selectedNode.shape);
          return;
        }
        if (e.key === "ArrowLeft") {
          e.preventDefault();
          spawnConnectedShape(selectedNode, "left", selectedNode.shape);
          return;
        }
        if (e.key === "ArrowDown") {
          e.preventDefault();
          spawnConnectedShape(selectedNode, "bottom", selectedNode.shape);
          return;
        }
        if (e.key === "ArrowUp") {
          e.preventDefault();
          spawnConnectedShape(selectedNode, "top", selectedNode.shape);
          return;
        }
      }

      if (
        (e.key === "Delete" || e.key === "Backspace") &&
        editable &&
        (selectedNodeId || selectedEdgeId)
      ) {
        e.preventDefault();
        if (selectedNodeId) {
          const targetNode = nodeMap.get(selectedNodeId);
          if (targetNode?.locked) return;
          const nextNodes = data.nodes.filter((n) => n.id !== selectedNodeId);
          const nextEdges = data.edges.filter(
            (ed) => ed.from !== selectedNodeId && ed.to !== selectedNodeId
          );
          commitDiagramPatch(nextNodes, nextEdges);
          setSelectedNodeId(null);
        } else if (selectedEdgeId) {
          const nextEdges = data.edges.filter((ed) => ed.id !== selectedEdgeId);
          commitDiagramPatch(data.nodes, nextEdges);
          setSelectedEdgeId(null);
        }
      }

      if (e.key === "Enter" && selectedNode && editable && !selectedNode.locked) {
        e.preventDefault();
        setEditingNodeId(selectedNode.id);
      }
    }

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [
    commitDiagramPatch,
    data.edges,
    data.nodes,
    editable,
    nodeMap,
    quickConnectMenu,
    selectedEdgeId,
    selectedNode,
    selectedNodeId,
    showConvertMenu,
    spawnConnectedShape,
  ]);

  function handleMermaidChange(nextCode: string) {
    setCodeDraft(nextCode);
    if (!editable) return;
    if (!nextCode.trim()) {
      setMermaidSyntaxError(false);
      commitDiagramPatch([], [], { explicitMermaid: "" });
      return;
    }
    const parsed = parseMermaidToDiagram(nextCode);
    if (parsed.valid && parsed.nodes.length > 0) {
      setMermaidSyntaxError(false);
      commitDiagramPatch(parsed.nodes, parsed.edges, {
        direction: parsed.direction,
        explicitMermaid: nextCode,
      });
    } else {
      setMermaidSyntaxError(true);
    }
  }

  function applyColorThemeToSelectionOrAll(theme: DiagramColorTheme) {
    setActiveTheme(theme);
    setShowColorMenu(null);
    if (!editable || data.nodes.length === 0) return;
    const nextNodes = data.nodes.map((n) => {
      if (selectedNodeId && n.id !== selectedNodeId) return n;
      if (n.locked) return n;
      return {
        ...n,
        fill: theme.fill,
        stroke: theme.stroke,
        textColor: theme.textColor,
      };
    });
    commitDiagramPatch(nextNodes, data.edges);
  }

  const basicShapesList = useMemo(() => {
    const q = shapeSearch.trim().toLowerCase();
    return DIAGRAM_SHAPE_CATALOG.filter(
      (s) =>
        s.category === "basic" &&
        (!q || s.label.toLowerCase().includes(q) || s.kind.includes(q))
    );
  }, [shapeSearch]);

  const flowchartShapesList = useMemo(() => {
    const q = shapeSearch.trim().toLowerCase();
    return DIAGRAM_SHAPE_CATALOG.filter(
      (s) =>
        s.category === "flowchart" &&
        (!q || s.label.toLowerCase().includes(q) || s.kind.includes(q))
    );
  }, [shapeSearch]);

  const codeLineCount = Math.max(15, codeDraft.split("\n").length);

  return (
    <div
      onPointerDown={(e) => e.stopPropagation()}
      onWheel={(e) => {
        e.stopPropagation();
        if (e.ctrlKey || e.metaKey) {
          const factor = e.deltaY < 0 ? 1.1 : 0.9;
          setCam((prev) => ({
            ...prev,
            zoom: Math.min(2.6, Math.max(0.25, prev.zoom * factor)),
          }));
        } else {
          setCam((prev) => ({
            ...prev,
            x: prev.x - e.deltaX,
            y: prev.y - e.deltaY,
          }));
        }
      }}
      className="fixed inset-0 z-35 bg-[#fafafa] flex flex-col select-none"
    >
      {/* 1. MIRO DIAGRAM FOCUS MODE SUB-HEADER BAR */}
      <header className="h-12 px-4 bg-white border-b border-[#ececef] flex items-center justify-between gap-3 shrink-0 z-30">
        <div className="flex items-center gap-2 min-w-0">
          <div className="flex items-center gap-2 pr-2 border-r border-[#ececef]">
            <MiroOrangeDiagramGlyph className="w-4 h-4 shrink-0" />
            {editable ? (
              <input
                type="text"
                value={widget.content}
                onChange={(e) =>
                  onUpdateWidget(widget.id, { content: e.target.value })
                }
                placeholder="Diagram"
                className="text-[13.5px] font-semibold text-[#1c1c1e] bg-transparent hover:bg-[#f4f4f6] focus:bg-white focus:border-[#4262ff] border border-transparent rounded-md px-2 py-0.5 w-52 sm:w-68 focus:outline-none select-text"
              />
            ) : (
              <span className="text-[13.5px] font-semibold text-[#1c1c1e] truncate max-w-[260px]">
                {widget.content || "Diagram"}
              </span>
            )}
          </div>

          {/* Diagram Mode & Quick Creation Tool Strip */}
          <div className="flex items-center gap-0.5">
            <button
              type="button"
              onClick={() => {
                setQuickConnectMenu(null);
                setShowConvertMenu(false);
              }}
              title="Select & Move (V)"
              className="w-8 h-8 rounded-[7px] bg-[#eef2ff] text-[#4262ff] flex items-center justify-center cursor-pointer"
            >
              <MousePointer2 className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() =>
                setLeftPanel((cur) => (cur === "shapes" ? null : "shapes"))
              }
              title="Shapes & Flowchart Library"
              className={`w-8 h-8 rounded-[7px] flex items-center justify-center transition cursor-pointer ${
                leftPanel === "shapes"
                  ? "bg-[#e8e8ec] text-[#1c1c1e]"
                  : "hover:bg-[#f2f2f4] text-[#4a4d57]"
              }`}
            >
              <Shapes className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => {
                setLeftPanel((cur) => {
                  const next = cur === "code" ? null : "code";
                  if (next === "code" && data.nodes.length > 0) {
                    setCodeDraft(
                      data.mermaidCode.trim() ||
                        serializeDiagramToMermaid(
                          data.nodes,
                          data.edges,
                          data.direction
                        )
                    );
                  }
                  return next;
                });
              }}
              title="Build with Code (Mermaid Editor)"
              className={`w-8 h-8 rounded-[7px] flex items-center justify-center transition cursor-pointer ${
                leftPanel === "code"
                  ? "bg-[#e8e8ec] text-[#1c1c1e]"
                  : "hover:bg-[#f2f2f4] text-[#4a4d57]"
              }`}
            >
              <Code2 className="w-4 h-4" />
            </button>

            {editable && (
              <>
                <div className="h-4 w-px bg-[#e6e6ea] mx-1 hidden sm:block" />
                <button
                  type="button"
                  onClick={() => addStandaloneShape("rect")}
                  title="Tambah Rectangle"
                  className="hidden sm:flex w-8 h-8 rounded-[7px] hover:bg-[#f2f2f4] text-[#4a4d57] items-center justify-center cursor-pointer"
                >
                  <Square className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => addStandaloneShape("parallelogram")}
                  title="Tambah Input / Output (Parallelogram)"
                  className="hidden sm:flex w-8 h-8 rounded-[7px] hover:bg-[#f2f2f4] text-[#4a4d57] items-center justify-center cursor-pointer"
                >
                  <ShapeThumbSvg kind="parallelogram" className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => addStandaloneShape("diamond")}
                  title="Tambah Decision (Diamond)"
                  className="hidden sm:flex w-8 h-8 rounded-[7px] hover:bg-[#f2f2f4] text-[#4a4d57] items-center justify-center cursor-pointer"
                >
                  <ShapeThumbSvg kind="diamond" className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (selectedNode) {
                      spawnConnectedShape(
                        selectedNode,
                        "right",
                        selectedNode.shape
                      );
                    } else {
                      addStandaloneShape("rounded");
                    }
                  }}
                  title="Tambah Shape Terhubung (Alt + →)"
                  className="hidden sm:flex w-8 h-8 rounded-[7px] hover:bg-[#f2f2f4] text-[#4a4d57] items-center justify-center cursor-pointer"
                >
                  <ArrowUpRight className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    addStandaloneShape("rounded");
                  }}
                  title="Tambah Teks Box"
                  className="hidden sm:flex w-8 h-8 rounded-[7px] hover:bg-[#f2f2f4] text-[#4a4d57] items-center justify-center cursor-pointer"
                >
                  <TypeIcon className="w-4 h-4" />
                </button>
              </>
            )}
          </div>
        </div>

        {/* Right Side: AI Sidekick Trigger & `⤡ Back to canvas` */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            data-sidekick-trigger="true"
            onClick={onOpenAiSidekickForDiagram}
            title="Buat atau ubah Diagram ini dengan AI Sidekick"
            className={`h-8 px-3 rounded-[8px] border text-xs font-semibold inline-flex items-center gap-1.5 transition cursor-pointer ${
              isAiPanelOpen
                ? "bg-[#ffedd5] border-[#fb923c] text-[#9a3412] ring-2 ring-[#fb923c]/25"
                : "bg-[#fff7ed] hover:bg-[#ffedd5] border-[#fed7aa] text-[#c2410c]"
            }`}
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Create with AI</span>
          </button>

          <button
            type="button"
            onClick={onBackToCanvas}
            className="h-8 px-2.5 sm:px-3 rounded-[8px] hover:bg-[#f2f2f4] text-[#1c1c1e] text-[12.5px] sm:text-[13px] font-semibold inline-flex items-center gap-1.5 transition cursor-pointer"
          >
            <Minimize2 className="w-3.5 h-3.5 text-[#555a6a]" />
            <span className="hidden sm:inline">Back to canvas</span>
            <span className="sm:hidden">Done</span>
          </button>
        </div>
      </header>

      {/* 2. MAIN WORKSPACE ROW: LEFT SIDEBAR (SHAPES OR MERMAID) + CENTER DIAGRAM CANVAS */}
      <div className="flex-1 flex min-h-0 relative overflow-hidden">
        {/* Mobile Backdrop for Shapes / Mermaid Drawer */}
        {leftPanel !== null && (
          <div
            onClick={() => setLeftPanel(null)}
            className="md:hidden absolute inset-0 bg-black/20 z-10"
          />
        )}

        {/* LEFT PANEL A: SHAPES LIBRARY (SCREENSHOT 2) */}
        {leftPanel === "shapes" && (
          <aside
            onWheel={(e) => e.stopPropagation()}
            className="absolute md:relative inset-y-0 left-0 w-[min(256px,82vw)] md:w-[248px] bg-white border-r border-[#ececef] shadow-xl md:shadow-none flex flex-col shrink-0 z-20"
          >
            <div className="p-3 border-b border-[#f1f1f4]">
              <div className="flex items-center gap-2 px-2.5 py-1.5 rounded-[8px] bg-[#f4f4f6]">
                <Search className="w-3.5 h-3.5 text-[#787b86] shrink-0" />
                <input
                  type="text"
                  value={shapeSearch}
                  onChange={(e) => setShapeSearch(e.target.value)}
                  placeholder="Search shapes"
                  className="w-full bg-transparent text-xs text-[#1c1c1e] placeholder:text-[#787b86] focus:outline-none"
                />
              </div>
            </div>

            <div className="flex-1 overflow-y-auto px-3 py-2.5 space-y-4">
              {/* BASIC SHAPES */}
              <div className="space-y-2">
                <button
                  type="button"
                  onClick={() => setBasicExpanded((v) => !v)}
                  className="w-full flex items-center justify-between text-xs font-bold text-[#1c1c1e] cursor-pointer"
                >
                  <span>Basic Shapes</span>
                  <ChevronDown
                    className={`w-3.5 h-3.5 text-[#787b86] transition-transform ${
                      basicExpanded ? "" : "-rotate-90"
                    }`}
                  />
                </button>

                {basicExpanded && (
                  <>
                    <div className="relative">
                      <button
                        type="button"
                        onClick={() =>
                          setShowColorMenu((m) =>
                            m === "basic" ? null : "basic"
                          )
                        }
                        className="inline-flex items-center gap-1.5 text-[11.5px] font-medium text-[#4a4d57] hover:text-[#1c1c1e] cursor-pointer"
                      >
                        <Palette className="w-3.5 h-3.5" />
                        <span>Apply colors</span>
                        <ChevronDown className="w-3 h-3" />
                      </button>

                      {showColorMenu === "basic" && (
                        <div className="mt-1.5 p-2 rounded-xl bg-white border border-[#e5e5e8] shadow-lg grid grid-cols-2 gap-1.5 z-30">
                          {DIAGRAM_COLOR_THEMES.map((th) => (
                            <button
                              key={th.id}
                              type="button"
                              onClick={() => applyColorThemeToSelectionOrAll(th)}
                              className="px-2 py-1 rounded-lg hover:bg-[#f4f4f6] flex items-center gap-1.5 text-[11px] font-medium text-[#1c1c1e] cursor-pointer"
                            >
                              <span
                                style={{
                                  backgroundColor: th.fill,
                                  borderColor: th.stroke,
                                }}
                                className="w-3.5 h-3.5 rounded-full border shrink-0"
                              />
                              <span className="truncate">{th.label}</span>
                            </button>
                          ))}
                        </div>
                      )}
                    </div>

                    <div className="grid grid-cols-5 gap-1">
                      {basicShapesList.map((item) => (
                        <button
                          key={`basic-${item.kind}`}
                          type="button"
                          draggable={editable}
                          onDragStart={(e) => {
                            e.dataTransfer.setData(
                              "application/x-memo-diagram-shape",
                              item.kind
                            );
                          }}
                          onClick={() => {
                            addStandaloneShape(item.kind);
                            if (
                              typeof window !== "undefined" &&
                              window.innerWidth < 768
                            ) {
                              setLeftPanel(null);
                            }
                          }}
                          title={`${item.label} (Klik atau tarik ke kanvas)`}
                          className="h-9 rounded-lg hover:bg-[#f2f2f5] text-[#1c1c1e] flex items-center justify-center transition cursor-pointer"
                        >
                          <ShapeThumbSvg
                            kind={item.kind}
                            className="w-6 h-5"
                          />
                        </button>
                      ))}
                    </div>
                  </>
                )}
              </div>

              {/* FLOWCHART SHAPES */}
              <div className="space-y-2 pt-2 border-t border-[#f1f1f4]">
                <button
                  type="button"
                  onClick={() => setFlowchartExpanded((v) => !v)}
                  className="w-full flex items-center justify-between text-xs font-bold text-[#1c1c1e] cursor-pointer"
                >
                  <span>Flowchart</span>
                  <ChevronDown
                    className={`w-3.5 h-3.5 text-[#787b86] transition-transform ${
                      flowchartExpanded ? "" : "-rotate-90"
                    }`}
                  />
                </button>

                {flowchartExpanded && (
                  <>
                    <div className="relative">
                      <button
                        type="button"
                        onClick={() =>
                          setShowColorMenu((m) =>
                            m === "flowchart" ? null : "flowchart"
                          )
                        }
                        className="inline-flex items-center gap-1.5 text-[11.5px] font-medium text-[#4a4d57] hover:text-[#1c1c1e] cursor-pointer"
                      >
                        <Palette className="w-3.5 h-3.5" />
                        <span>Apply colors</span>
                        <ChevronDown className="w-3 h-3" />
                      </button>

                      {showColorMenu === "flowchart" && (
                        <div className="mt-1.5 p-2 rounded-xl bg-white border border-[#e5e5e8] shadow-lg grid grid-cols-2 gap-1.5 z-30">
                          {DIAGRAM_COLOR_THEMES.map((th) => (
                            <button
                              key={th.id}
                              type="button"
                              onClick={() => applyColorThemeToSelectionOrAll(th)}
                              className="px-2 py-1 rounded-lg hover:bg-[#f4f4f6] flex items-center gap-1.5 text-[11px] font-medium text-[#1c1c1e] cursor-pointer"
                            >
                              <span
                                style={{
                                  backgroundColor: th.fill,
                                  borderColor: th.stroke,
                                }}
                                className="w-3.5 h-3.5 rounded-full border shrink-0"
                              />
                              <span className="truncate">{th.label}</span>
                            </button>
                          ))}
                        </div>
                      )}
                    </div>

                    <div className="grid grid-cols-5 gap-1">
                      {flowchartShapesList.map((item) => (
                        <button
                          key={`fc-${item.kind}-${item.label}`}
                          type="button"
                          draggable={editable}
                          onDragStart={(e) => {
                            e.dataTransfer.setData(
                              "application/x-memo-diagram-shape",
                              item.kind
                            );
                          }}
                          onClick={() => {
                            addStandaloneShape(item.kind);
                            if (
                              typeof window !== "undefined" &&
                              window.innerWidth < 768
                            ) {
                              setLeftPanel(null);
                            }
                          }}
                          title={`${item.label} (Klik atau tarik ke kanvas)`}
                          className="h-9 rounded-lg hover:bg-[#eff1fe] text-[#1e295b] flex items-center justify-center transition cursor-pointer"
                        >
                          <ShapeThumbSvg
                            kind={item.kind}
                            className="w-6 h-5"
                          />
                        </button>
                      ))}
                    </div>
                  </>
                )}
              </div>
            </div>

            <div className="p-2.5 border-t border-[#f1f1f4]">
              <button
                type="button"
                onClick={() => setLeftPanel("code")}
                className="w-full py-2 rounded-[8px] bg-[#f4f4f6] hover:bg-[#eaecef] text-xs font-semibold text-[#1c1c1e] cursor-pointer"
              >
                Switch to Mermaid Code (&lt;/&gt;)
              </button>
            </div>
          </aside>
        )}

        {/* LEFT PANEL B: MERMAID LIVE CODE EDITOR (SCREENSHOT 5!) */}
        {leftPanel === "code" && (
          <aside
            onWheel={(e) => e.stopPropagation()}
            className="absolute md:relative inset-y-0 left-0 w-[min(320px,88vw)] md:w-[330px] bg-white border-r border-[#ececef] shadow-xl md:shadow-none flex flex-col shrink-0 z-20"
          >
            <div className="h-11 px-3.5 border-b border-[#f1f1f4] flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold text-[#1c1c1e]">
                  Mermaid
                </span>
                {mermaidSyntaxError && (
                  <span className="px-1.5 py-0.5 rounded bg-[#f3f3f1] text-[#656871] text-[10px] font-medium">
                    Incomplete syntax...
                  </span>
                )}
              </div>

              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => {
                    void copyTextSafe(codeDraft);
                    setCodeCopied(true);
                    window.setTimeout(() => setCodeCopied(false), 1800);
                  }}
                  title="Salin kode Mermaid"
                  className="w-7 h-7 rounded-md hover:bg-[#f2f2f4] text-[#4a4d57] flex items-center justify-center cursor-pointer"
                >
                  {codeCopied ? (
                    <Check className="w-3.5 h-3.5 text-emerald-600" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                </button>
                {editable && (
                  <button
                    type="button"
                    onClick={() => {
                      const nextDir = data.direction === "TD" ? "LR" : "TD";
                      const updatedCode = codeDraft.match(
                        /^(flowchart|graph)\s+(TD|TB|BT|LR|RL)/im
                      )
                        ? codeDraft.replace(
                            /^(flowchart|graph)\s+(TD|TB|BT|LR|RL)/im,
                            `flowchart ${nextDir}`
                          )
                        : serializeDiagramToMermaid(
                            data.nodes,
                            data.edges,
                            nextDir
                          );
                      handleMermaidChange(updatedCode);
                      setTimeout(fitDiagramToViewport, 40);
                    }}
                    title="Ubah Arah Auto-Layout (Top-Down TD ⇄ Left-Right LR)"
                    className="px-2 h-7 rounded-md hover:bg-[#f2f2f4] text-[11px] font-bold text-[#4262ff] flex items-center gap-1 cursor-pointer"
                  >
                    <RefreshCw className="w-3 h-3" />
                    {data.direction}
                  </button>
                )}
              </div>
            </div>

            <div className="flex-1 flex overflow-auto font-mono text-[12px] leading-[1.65]">
              {/* Line Numbers Gutter */}
              <div className="py-3 px-2.5 bg-[#fafafa] border-r border-[#f1f1f4] text-right text-[#9ca3af] select-none shrink-0">
                {Array.from({ length: codeLineCount }, (_, idx) => (
                  <div key={idx}>{idx + 1}</div>
                ))}
              </div>

              <textarea
                value={codeDraft}
                readOnly={!editable}
                spellCheck={false}
                onChange={(e) => handleMermaidChange(e.target.value)}
                placeholder={`flowchart TD\n    n1(["Mulai"]) --> n2["Proses"]`}
                className="flex-1 py-3 px-3 bg-white text-[#15803d] focus:outline-none resize-none whitespace-pre select-text"
              />
            </div>

            {editable && !codeDraft.trim() && (
              <div className="p-3 border-t border-[#f1f1f4]">
                <button
                  type="button"
                  onClick={() => handleMermaidChange(DEFAULT_STARTER_MERMAID)}
                  className="w-full py-2 rounded-lg bg-[#fff7ed] hover:bg-[#ffedd5] text-[#c2410c] text-xs font-semibold cursor-pointer"
                >
                  Load starter Mermaid flowchart
                </button>
              </div>
            )}
          </aside>
        )}

        {/* 3. CENTER INTERACTIVE DIAGRAMMING CANVAS */}
        <div
          ref={stageRef}
          onDragOver={(e) => {
            if (!editable) return;
            if (
              e.dataTransfer.types.includes("application/x-memo-diagram-shape")
            ) {
              e.preventDefault();
            }
          }}
          onDrop={(e) => {
            if (!editable) return;
            const kind = e.dataTransfer.getData(
              "application/x-memo-diagram-shape"
            ) as DiagramShapeKind;
            if (!kind) return;
            e.preventDefault();
            const pt = toWorld(e.clientX, e.clientY);
            addStandaloneShape(kind, pt);
          }}
          onPointerDown={(e) => {
            if (e.target === e.currentTarget) {
              setSelectedNodeId(null);
              setSelectedEdgeId(null);
              setEditingNodeId(null);
              setEditingEdgeId(null);
              setQuickConnectMenu(null);
              setShowConvertMenu(false);
              dragRef.current = {
                kind: "pan",
                startClientX: e.clientX,
                startClientY: e.clientY,
                startCamX: cam.x,
                startCamY: cam.y,
              };
              try {
                e.currentTarget.setPointerCapture(e.pointerId);
              } catch {
                // Ignore
              }
            }
          }}
          onPointerMove={(e) => {
            if (wireDrag) {
              const pt = toWorld(e.clientX, e.clientY);
              const moved =
                wireDrag.moved ||
                Math.hypot(pt.x - wireDrag.startX, pt.y - wireDrag.startY) > 7;
              let hitId: string | null = null;
              for (let i = data.nodes.length - 1; i >= 0; i--) {
                const n = data.nodes[i];
                if (n.id === wireDrag.fromNodeId) continue;
                if (
                  pt.x >= n.x - 12 &&
                  pt.x <= n.x + n.width + 12 &&
                  pt.y >= n.y - 12 &&
                  pt.y <= n.y + n.height + 12
                ) {
                  hitId = n.id;
                  break;
                }
              }
              setWireDrag({
                ...wireDrag,
                curX: pt.x,
                curY: pt.y,
                hoveredTargetId: hitId,
                moved,
              });
              return;
            }

            const dr = dragRef.current;
            if (!dr) return;

            if (dr.kind === "pan") {
              setCam((prev) => ({
                ...prev,
                x: dr.startCamX + (e.clientX - dr.startClientX),
                y: dr.startCamY + (e.clientY - dr.startClientY),
              }));
              return;
            }

            const pt = toWorld(e.clientX, e.clientY);
            if (dr.kind === "move_node") {
              const nx = Math.round(dr.origX + (pt.x - dr.startWorldX));
              const ny = Math.round(dr.origY + (pt.y - dr.startWorldY));
              const nextNodes = data.nodes.map((n) =>
                n.id === dr.nodeId ? { ...n, x: nx, y: ny } : n
              );
              commitDiagramPatch(nextNodes, data.edges, { syncMermaid: false });
              return;
            }

            if (dr.kind === "resize_node") {
              const nw = Math.max(
                64,
                Math.round(dr.origW + (pt.x - dr.startWorldX))
              );
              const nh = Math.max(
                48,
                Math.round(dr.origH + (pt.y - dr.startWorldY))
              );
              const nextNodes = data.nodes.map((n) =>
                n.id === dr.nodeId ? { ...n, width: nw, height: nh } : n
              );
              commitDiagramPatch(nextNodes, data.edges, { syncMermaid: false });
            }
          }}
          onPointerUp={(e) => {
            if (wireDrag) {
              const wd = wireDrag;
              setWireDrag(null);
              const source = nodeMap.get(wd.fromNodeId);
              if (!source) return;

              if (wd.hoveredTargetId && wd.hoveredTargetId !== source.id) {
                const newEdge: DiagramEdgeItem = {
                  id: `e_${generateUuid().slice(0, 8)}`,
                  from: source.id,
                  to: wd.hoveredTargetId,
                  routing: "curved",
                  fromSide: wd.fromSide,
                  endArrow: true,
                  stroke: "#2b2d33",
                };
                commitDiagramPatch(data.nodes, [...data.edges, newEdge]);
                setSelectedEdgeId(newEdge.id);
                setSelectedNodeId(null);
                return;
              }

              // Click without dragging opens Screenshot 2 Quick-Add Connected Object Popover!
              setQuickConnectMenu({
                nodeId: source.id,
                side: wd.fromSide,
              });
              return;
            }

            if (dragRef.current) {
              const finished = dragRef.current;
              dragRef.current = null;
              try {
                e.currentTarget.releasePointerCapture(e.pointerId);
              } catch {
                // Ignore
              }
              if (
                finished.kind === "move_node" ||
                finished.kind === "resize_node"
              ) {
                commitDiagramPatch(data.nodes, data.edges, {
                  syncMermaid: true,
                });
              }
            }
          }}
          style={{
            backgroundImage:
              "radial-gradient(rgba(15, 23, 42, 0.16) 1px, transparent 1px)",
            backgroundSize: `${24 * cam.zoom}px ${24 * cam.zoom}px`,
            backgroundPosition: `${cam.x}px ${cam.y}px`,
          }}
          className="relative flex-1 bg-[#fbfbfc] overflow-hidden cursor-default"
        >
          {/* EMPTY DIAGRAM CANVAS HELPER */}
          {editable && data.nodes.length === 0 && (
            <div
              onPointerDown={(e) => e.stopPropagation()}
              style={{
                right: isAiPanelOpen ? 384 : 0,
              }}
              className="absolute inset-y-0 left-0 flex items-center justify-center pointer-events-none z-10 p-6 transition-all"
            >
              <div className="max-w-xs rounded-[10px] bg-white border border-[#e4e4e0] shadow-[0_6px_20px_rgba(15,23,42,0.06)] px-4 py-3.5 text-center space-y-2 pointer-events-auto">
                <p className="text-[13px] font-medium text-[#1c1c1e]">
                  {isAiPanelOpen ? "Describe your diagram" : "Empty diagram"}
                </p>
                <p className="text-xs text-[#656871] leading-relaxed">
                  {isAiPanelOpen
                    ? "Enter a prompt or pick a suggestion on the right to generate a flowchart."
                    : "Drag shapes from the left, write Mermaid code, or generate with AI."}
                </p>
                {!isAiPanelOpen && (
                  <button
                    type="button"
                    data-sidekick-trigger="true"
                    onClick={onOpenAiSidekickForDiagram}
                    className="h-7.5 px-3 rounded-[7px] bg-[#4262ff] hover:bg-[#3353ef] text-white text-xs font-medium inline-flex items-center gap-1.5 transition cursor-pointer"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>Create with AI</span>
                  </button>
                )}
              </div>
            </div>
          )}

          {/* FLOATING CONTEXTUAL TOOLBAR ABOVE SELECTED SHAPE OR EDGE (SCREENSHOT 2 & 3!) */}
          {editable && (selectedNode || selectedEdge) && (
            <div
              onPointerDown={(e) => e.stopPropagation()}
              className="absolute top-3 left-1/2 -translate-x-1/2 z-30 h-11 px-2.5 rounded-[12px] bg-white border border-[#e5e5e8] shadow-[0_8px_24px_rgba(0,0,0,0.08)] flex items-center gap-1.5 text-xs"
            >
              {selectedNode && (
                <>
                  <div className="relative flex items-center">
                    <button
                      type="button"
                      onClick={() => setShowConvertMenu((v) => !v)}
                      className="h-8 px-2.5 rounded-[8px] hover:bg-[#f2f2f4] font-semibold text-[#1c1c1e] inline-flex items-center gap-2 cursor-pointer"
                    >
                      <ShapeThumbSvg
                        kind={selectedNode.shape}
                        className="w-4 h-4"
                      />
                      <ArrowLeftRight className="w-3 h-3 text-[#656b81]" />
                      <span>Convert to</span>
                    </button>

                    {showConvertMenu && (
                      <div className="absolute left-0 top-10 z-50 w-64 rounded-2xl bg-white border border-[#e5e5e8] shadow-2xl p-2.5">
                        <p className="px-1 pb-1.5 text-[10.5px] font-bold uppercase tracking-wider text-[#787b86]">
                          Convert shape
                        </p>
                        <div className="grid grid-cols-5 gap-1 max-h-52 overflow-y-auto">
                          {DIAGRAM_SHAPE_CATALOG.slice(0, 25).map((item, i) => (
                            <button
                              key={`${item.kind}-${i}`}
                              type="button"
                              onClick={() => {
                                const nextNodes = data.nodes.map((n) =>
                                  n.id === selectedNode.id
                                    ? { ...n, shape: item.kind }
                                    : n
                                );
                                commitDiagramPatch(nextNodes, data.edges);
                                setShowConvertMenu(false);
                              }}
                              title={item.label}
                              className={`h-9 rounded-lg flex items-center justify-center cursor-pointer ${
                                selectedNode.shape === item.kind
                                  ? "bg-[#eef2ff] text-[#4262ff]"
                                  : "hover:bg-[#f2f2f4] text-[#1c1c1e]"
                              }`}
                            >
                              <ShapeThumbSvg
                                kind={item.kind}
                                className="w-5 h-5"
                              />
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>

                  <div className="h-5 w-px bg-[#ececef]" />

                  <span className="px-2 text-xs text-[#4a4d57] font-medium hidden md:inline">
                    Noto Sans
                  </span>

                  <div className="flex items-center border border-[#ececef] rounded-[7px] px-1 h-7">
                    <button
                      type="button"
                      onClick={() => {
                        const nextSize = Math.max(
                          10,
                          (selectedNode.fontSize ?? 15) - 1
                        );
                        commitDiagramPatch(
                          data.nodes.map((n) =>
                            n.id === selectedNode.id
                              ? { ...n, fontSize: nextSize }
                              : n
                          ),
                          data.edges,
                          { syncMermaid: false }
                        );
                      }}
                      className="px-1 text-[#555a6a] hover:text-black cursor-pointer"
                    >
                      -
                    </button>
                    <span className="px-1.5 font-mono text-[11.5px] font-semibold">
                      {selectedNode.fontSize ?? 15}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        const nextSize = Math.min(
                          36,
                          (selectedNode.fontSize ?? 15) + 1
                        );
                        commitDiagramPatch(
                          data.nodes.map((n) =>
                            n.id === selectedNode.id
                              ? { ...n, fontSize: nextSize }
                              : n
                          ),
                          data.edges,
                          { syncMermaid: false }
                        );
                      }}
                      className="px-1 text-[#555a6a] hover:text-black cursor-pointer"
                    >
                      +
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() =>
                      commitDiagramPatch(
                        data.nodes.map((n) =>
                          n.id === selectedNode.id
                            ? { ...n, bold: !n.bold }
                            : n
                        ),
                        data.edges,
                        { syncMermaid: false }
                      )
                    }
                    title="Bold"
                    className={`w-7 h-7 rounded-[7px] flex items-center justify-center cursor-pointer ${
                      selectedNode.bold
                        ? "bg-[#eef2ff] text-[#4262ff]"
                        : "hover:bg-[#f2f2f4] text-[#1c1c1e]"
                    }`}
                  >
                    <Bold className="w-3.5 h-3.5" />
                  </button>

                  <div className="h-5 w-px bg-[#ececef]" />

                  {/* Fill Color Picker */}
                  <label
                    title="Warna Isi Shape (Fill)"
                    className="w-7 h-7 rounded-[7px] hover:bg-[#f2f2f4] flex items-center justify-center cursor-pointer"
                  >
                    <span
                      style={{
                        backgroundColor: selectedNode.fill || "#ffffff",
                        borderColor: selectedNode.stroke || "#1c1c1e",
                      }}
                      className="w-4 h-4 rounded-full border-2"
                    />
                    <input
                      type="color"
                      value={
                        /^#[0-9a-fA-F]{6}$/.test(selectedNode.fill)
                          ? selectedNode.fill
                          : "#ffffff"
                      }
                      onChange={(e) =>
                        commitDiagramPatch(
                          data.nodes.map((n) =>
                            n.id === selectedNode.id
                              ? { ...n, fill: e.target.value }
                              : n
                          ),
                          data.edges,
                          { syncMermaid: false }
                        )
                      }
                      className="sr-only"
                    />
                  </label>

                  {/* Stroke Color Picker */}
                  <label
                    title="Warna Garis Tepi (Stroke)"
                    className="w-7 h-7 rounded-[7px] hover:bg-[#f2f2f4] flex items-center justify-center cursor-pointer"
                  >
                    <span
                      style={{ borderColor: selectedNode.stroke || "#1c1c1e" }}
                      className="w-4 h-4 rounded-full border-[3px] bg-transparent"
                    />
                    <input
                      type="color"
                      value={
                        /^#[0-9a-fA-F]{6}$/.test(selectedNode.stroke)
                          ? selectedNode.stroke
                          : "#1c1c1e"
                      }
                      onChange={(e) =>
                        commitDiagramPatch(
                          data.nodes.map((n) =>
                            n.id === selectedNode.id
                              ? { ...n, stroke: e.target.value }
                              : n
                          ),
                          data.edges,
                          { syncMermaid: false }
                        )
                      }
                      className="sr-only"
                    />
                  </label>

                  <button
                    type="button"
                    onClick={() =>
                      commitDiagramPatch(
                        data.nodes.map((n) =>
                          n.id === selectedNode.id
                            ? { ...n, locked: !n.locked }
                            : n
                        ),
                        data.edges,
                        { syncMermaid: false }
                      )
                    }
                    title={selectedNode.locked ? "Unlock" : "Lock"}
                    className="w-7 h-7 rounded-[7px] hover:bg-[#f2f2f4] text-[#4a4d57] flex items-center justify-center cursor-pointer"
                  >
                    {selectedNode.locked ? (
                      <Lock className="w-3.5 h-3.5 text-amber-600" />
                    ) : (
                      <Unlock className="w-3.5 h-3.5" />
                    )}
                  </button>

                  {!selectedNode.locked && (
                    <button
                      type="button"
                      onClick={() => {
                        const nextNodes = data.nodes.filter(
                          (n) => n.id !== selectedNode.id
                        );
                        const nextEdges = data.edges.filter(
                          (ed) =>
                            ed.from !== selectedNode.id &&
                            ed.to !== selectedNode.id
                        );
                        commitDiagramPatch(nextNodes, nextEdges);
                        setSelectedNodeId(null);
                      }}
                      title="Hapus Shape"
                      className="w-7 h-7 rounded-[7px] hover:bg-rose-50 text-rose-600 flex items-center justify-center cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </>
              )}

              {selectedEdge && (
                <>
                  <button
                    type="button"
                    onClick={() =>
                      commitDiagramPatch(
                        data.nodes,
                        data.edges.map((ed) =>
                          ed.id === selectedEdge.id
                            ? {
                                ...ed,
                                endArrow: ed.endArrow === false ? true : false,
                              }
                            : ed
                        )
                      )
                    }
                    className="px-2 h-7 rounded-[7px] hover:bg-[#f2f2f4] font-semibold text-[#1c1c1e] cursor-pointer"
                  >
                    {selectedEdge.endArrow === false ? "None" : "Arrow →"}
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      const order: Array<"curved" | "elbow" | "straight"> = [
                        "curved",
                        "elbow",
                        "straight",
                      ];
                      const cur = selectedEdge.routing ?? "curved";
                      const nxt = order[(order.indexOf(cur) + 1) % order.length];
                      commitDiagramPatch(
                        data.nodes,
                        data.edges.map((ed) =>
                          ed.id === selectedEdge.id
                            ? { ...ed, routing: nxt }
                            : ed
                        ),
                        { syncMermaid: false }
                      );
                    }}
                    className="px-2 h-7 rounded-[7px] hover:bg-[#f2f2f4] font-medium text-[#1c1c1e] capitalize cursor-pointer"
                  >
                    ~ {selectedEdge.routing ?? "curved"}
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      commitDiagramPatch(
                        data.nodes,
                        data.edges.map((ed) =>
                          ed.id === selectedEdge.id
                            ? { ...ed, dashed: !ed.dashed }
                            : ed
                        )
                      )
                    }
                    className={`px-2 h-7 rounded-[7px] font-medium cursor-pointer ${
                      selectedEdge.dashed
                        ? "bg-[#eef2ff] text-[#4262ff]"
                        : "hover:bg-[#f2f2f4] text-[#1c1c1e]"
                    }`}
                  >
                    Dashed
                  </button>

                  <button
                    type="button"
                    onClick={() => setEditingEdgeId(selectedEdge.id)}
                    title="Tambah / Edit Label Teks Panah"
                    className="px-2 h-7 rounded-[7px] hover:bg-[#f2f2f4] font-semibold text-[#1c1c1e] cursor-pointer"
                  >
                    T+ Label
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      commitDiagramPatch(
                        data.nodes,
                        data.edges.filter((ed) => ed.id !== selectedEdge.id)
                      );
                      setSelectedEdgeId(null);
                    }}
                    title="Hapus Panah"
                    className="w-7 h-7 rounded-[7px] hover:bg-rose-50 text-rose-600 flex items-center justify-center cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </>
              )}
            </div>
          )}

          {/* TRANSFORMED DIAGRAM WORLD LAYER */}
          <div
            style={{
              transform: `translate3d(${cam.x}px, ${cam.y}px, 0) scale(${cam.zoom})`,
              transformOrigin: "0 0",
            }}
            className="absolute left-0 top-0 pointer-events-none"
          >
            {/* A. EDGES & GHOST PREVIEW SVG LAYER */}
            <svg
              width={4000}
              height={4000}
              viewBox="-1000 -1000 4000 4000"
              style={{ left: -1000, top: -1000 }}
              className="absolute overflow-visible pointer-events-none"
            >
              <defs>
                <marker
                  id="focus-diag-arrow"
                  viewBox="0 0 10 10"
                  refX="8.5"
                  refY="5"
                  markerWidth="6"
                  markerHeight="6"
                  orient="auto-start-reverse"
                >
                  <path d="M 0 1.2 L 9.5 5 L 0 8.8 z" fill="#2b2d33" />
                </marker>
                <marker
                  id="focus-diag-arrow-selected"
                  viewBox="0 0 10 10"
                  refX="8.5"
                  refY="5"
                  markerWidth="6"
                  markerHeight="6"
                  orient="auto-start-reverse"
                >
                  <path d="M 0 1.2 L 9.5 5 L 0 8.8 z" fill="#4262ff" />
                </marker>
                <marker
                  id="focus-diag-arrow-ghost"
                  viewBox="0 0 10 10"
                  refX="8.5"
                  refY="5"
                  markerWidth="6"
                  markerHeight="6"
                  orient="auto"
                >
                  <path d="M 0 1.2 L 9.5 5 L 0 8.8 z" fill="#9ca3af" />
                </marker>
              </defs>

              {data.edges.map((edge) => {
                const fn = nodeMap.get(edge.from);
                const tn = nodeMap.get(edge.to);
                if (!fn || !tn) return null;
                const { path, midX, midY } = buildDiagramEdgeSvgPath(
                  fn,
                  tn,
                  edge
                );
                const isEdgeSel = selectedEdgeId === edge.id;
                const isEdgeEditing = editingEdgeId === edge.id;

                return (
                  <g key={edge.id} className="pointer-events-auto cursor-pointer">
                    <path
                      d={path}
                      fill="none"
                      stroke="transparent"
                      strokeWidth={14}
                      onPointerDown={(e) => {
                        e.stopPropagation();
                        setSelectedEdgeId(edge.id);
                        setSelectedNodeId(null);
                        setQuickConnectMenu(null);
                      }}
                      onDoubleClick={(e) => {
                        e.stopPropagation();
                        if (editable) setEditingEdgeId(edge.id);
                      }}
                    />
                    <path
                      d={path}
                      fill="none"
                      stroke={isEdgeSel ? "#4262ff" : edge.stroke || "#2b2d33"}
                      strokeWidth={isEdgeSel ? 2.4 : 1.75}
                      strokeDasharray={edge.dashed ? "6 4" : undefined}
                      markerEnd={
                        edge.endArrow === false
                          ? undefined
                          : isEdgeSel
                            ? "url(#focus-diag-arrow-selected)"
                            : "url(#focus-diag-arrow)"
                      }
                      className="pointer-events-none"
                    />
                    {(edge.label || isEdgeEditing) && (
                      <foreignObject
                        x={midX - 68}
                        y={midY - 15}
                        width={136}
                        height={30}
                      >
                        <div className="w-full h-full flex items-center justify-center">
                          {isEdgeEditing ? (
                            <input
                              type="text"
                              autoFocus
                              value={edge.label ?? ""}
                              onPointerDown={(e) => e.stopPropagation()}
                              onKeyDown={(e) => {
                                e.stopPropagation();
                                if (e.key === "Enter" || e.key === "Escape") {
                                  setEditingEdgeId(null);
                                }
                              }}
                              onBlur={() => setEditingEdgeId(null)}
                              onChange={(e) =>
                                commitDiagramPatch(
                                  data.nodes,
                                  data.edges.map((ed) =>
                                    ed.id === edge.id
                                      ? { ...ed, label: e.target.value }
                                      : ed
                                  )
                                )
                              }
                              placeholder="Label..."
                              className="w-28 px-2 py-0.5 rounded bg-white border border-[#4262ff] text-[11px] text-center focus:outline-none select-text"
                            />
                          ) : (
                            <span className="px-2 py-0.5 rounded-md bg-white border border-[#dcdce0] text-[11px] font-medium text-[#2b2d33] shadow-2xs">
                              {edge.label}
                            </span>
                          )}
                        </div>
                      </foreignObject>
                    )}
                  </g>
                );
              })}

              {/* SCREENSHOT 3: GHOST NEXT-SHAPE OUTLINE + PREVIEW ARROW ON HOVERING BLUE SIDE DOT */}
              {editable &&
                selectedNode &&
                hoveredConnectSide &&
                !quickConnectMenu &&
                !wireDrag &&
                (() => {
                  const ghostPos = computeNextConnectedPosition(
                    selectedNode,
                    hoveredConnectSide,
                    selectedNode.width,
                    selectedNode.height
                  );
                  const ghostGeom = buildDiagramShapeSvgPaths(
                    selectedNode.shape,
                    selectedNode.width,
                    selectedNode.height,
                    1.5
                  );
                  const startPt = getDiagramNodeSidePoint(
                    selectedNode,
                    hoveredConnectSide
                  );
                  const endPt = getDiagramNodeSidePoint(
                    {
                      x: ghostPos.x,
                      y: ghostPos.y,
                      width: selectedNode.width,
                      height: selectedNode.height,
                    },
                    oppositeSide(hoveredConnectSide)
                  );
                  const midX = (startPt.x + endPt.x) / 2;
                  const midY = (startPt.y + endPt.y) / 2;
                  const ghostArrowPath =
                    hoveredConnectSide === "left" ||
                    hoveredConnectSide === "right"
                      ? `M ${startPt.x} ${startPt.y} L ${midX} ${startPt.y} L ${midX} ${endPt.y} L ${endPt.x} ${endPt.y}`
                      : `M ${startPt.x} ${startPt.y} L ${startPt.x} ${midY} L ${endPt.x} ${midY} L ${endPt.x} ${endPt.y}`;

                  return (
                    <g opacity={0.65} className="pointer-events-none">
                      <path
                        d={ghostArrowPath}
                        fill="none"
                        stroke="#9ca3af"
                        strokeWidth={1.6}
                        markerEnd="url(#focus-diag-arrow-ghost)"
                      />
                      <g transform={`translate(${ghostPos.x}, ${ghostPos.y})`}>
                        <path
                          d={ghostGeom.mainPath}
                          fill="#ffffff"
                          stroke="#9ca3af"
                          strokeWidth={1.5}
                        />
                      </g>
                    </g>
                  );
                })()}

              {/* LIVE WIRE DRAG PREVIEW */}
              {wireDrag && wireDrag.moved && (
                <path
                  d={`M ${wireDrag.startX} ${wireDrag.startY} L ${wireDrag.curX} ${wireDrag.curY}`}
                  fill="none"
                  stroke="#4262ff"
                  strokeWidth={2}
                  strokeDasharray="5 4"
                  markerEnd="url(#focus-diag-arrow-selected)"
                />
              )}
            </svg>

            {/* SCREENSHOT 3 `Alt` + `→` KEYBOARD HINT PILL UNDER GHOST SHAPE */}
            {editable &&
              selectedNode &&
              hoveredConnectSide &&
              !quickConnectMenu &&
              !wireDrag &&
              (() => {
                const ghostPos = computeNextConnectedPosition(
                  selectedNode,
                  hoveredConnectSide,
                  selectedNode.width,
                  selectedNode.height
                );
                const arrowSymbol =
                  hoveredConnectSide === "right"
                    ? "→"
                    : hoveredConnectSide === "left"
                      ? "←"
                      : hoveredConnectSide === "bottom"
                        ? "↓"
                        : "↑";
                return (
                  <div
                    style={{
                      left: ghostPos.x + selectedNode.width / 2,
                      top: ghostPos.y + selectedNode.height + 10,
                    }}
                    className="absolute -translate-x-1/2 flex items-center gap-1 pointer-events-none"
                  >
                    <kbd className="px-1.5 py-0.5 rounded bg-white border border-[#dcdce0] shadow-2xs text-[10.5px] font-semibold text-[#2b2d33]">
                      Alt
                    </kbd>
                    <kbd className="px-1.5 py-0.5 rounded bg-white border border-[#dcdce0] shadow-2xs text-[10.5px] font-semibold text-[#2b2d33]">
                      {arrowSymbol}
                    </kbd>
                  </div>
                );
              })()}

            {/* B. DIAGRAM NODES LAYER */}
            {data.nodes.map((node) => {
              const isSel = selectedNodeId === node.id;
              const isEdit = editingNodeId === node.id;
              const isWireTarget = wireDrag?.hoveredTargetId === node.id;
              const geom = buildDiagramShapeSvgPaths(
                node.shape,
                node.width,
                node.height,
                1.5
              );

              return (
                <div
                  key={node.id}
                  style={{
                    left: node.x,
                    top: node.y,
                    width: node.width,
                    height: node.height,
                  }}
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    setSelectedNodeId(node.id);
                    setSelectedEdgeId(null);
                    setQuickConnectMenu(null);
                    setShowConvertMenu(false);
                    if (!editable || node.locked || isEdit) return;
                    const pt = toWorld(e.clientX, e.clientY);
                    dragRef.current = {
                      kind: "move_node",
                      nodeId: node.id,
                      startWorldX: pt.x,
                      startWorldY: pt.y,
                      origX: node.x,
                      origY: node.y,
                    };
                  }}
                  onDoubleClick={(e) => {
                    e.stopPropagation();
                    if (editable && !node.locked) {
                      setEditingNodeId(node.id);
                    }
                  }}
                  className={`absolute pointer-events-auto flex items-center justify-center ${
                    isWireTarget ? "ring-4 ring-[#4262ff]/30 rounded-lg" : ""
                  }`}
                >
                  <svg
                    width={node.width}
                    height={node.height}
                    className="absolute inset-0 pointer-events-none overflow-visible"
                  >
                    <path
                      d={geom.mainPath}
                      fill={geom.fillNone ? "none" : node.fill || "#ffffff"}
                      stroke={node.stroke || "#1c1c1e"}
                      strokeWidth={1.65}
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
                  </svg>

                  {/* Node Text or Inline Editor */}
                  <div
                    style={{
                      color: node.textColor || "#1c1c1e",
                      fontSize: node.fontSize ?? 14,
                      fontWeight: node.bold ? 700 : 500,
                    }}
                    className="relative z-10 w-full px-3.5 py-2 text-center leading-snug"
                  >
                    {isEdit ? (
                      <textarea
                        autoFocus
                        rows={2}
                        value={node.text}
                        onPointerDown={(e) => e.stopPropagation()}
                        onKeyDown={(e) => {
                          e.stopPropagation();
                          if (e.key === "Escape") {
                            setEditingNodeId(null);
                          }
                          if (e.key === "Enter" && !e.shiftKey) {
                            e.preventDefault();
                            setEditingNodeId(null);
                          }
                        }}
                        onBlur={() => setEditingNodeId(null)}
                        onChange={(e) => {
                          const val = e.target.value;
                          commitDiagramPatch(
                            data.nodes.map((n) =>
                              n.id === node.id ? { ...n, text: val } : n
                            ),
                            data.edges
                          );
                        }}
                        className="w-full bg-transparent text-center resize-none focus:outline-none select-text"
                      />
                    ) : (
                      <span className="whitespace-pre-wrap break-words">
                        {node.text}
                      </span>
                    )}
                  </div>

                  {/* SELECTION BOUNDING BOX, 4 CORNER CIRCLES & 4 BLUE QUICK-CONNECT DOTS (SCREENSHOT 2 & 3!) */}
                  {isSel && (
                    <>
                      <div className="absolute inset-0 border-[1.5px] border-[#4262ff] pointer-events-none" />
                      <span className="absolute -top-[5px] -left-[5px] w-2.5 h-2.5 rounded-full bg-white border-[1.5px] border-[#4262ff] pointer-events-none" />
                      <span className="absolute -top-[5px] -right-[5px] w-2.5 h-2.5 rounded-full bg-white border-[1.5px] border-[#4262ff] pointer-events-none" />
                      <span className="absolute -bottom-[5px] -left-[5px] w-2.5 h-2.5 rounded-full bg-white border-[1.5px] border-[#4262ff] pointer-events-none" />

                      {/* Bottom-Right Resize Corner Circle */}
                      {editable && !node.locked && (
                        <span
                          onPointerDown={(e) => {
                            e.stopPropagation();
                            const pt = toWorld(e.clientX, e.clientY);
                            dragRef.current = {
                              kind: "resize_node",
                              nodeId: node.id,
                              startWorldX: pt.x,
                              startWorldY: pt.y,
                              origW: node.width,
                              origH: node.height,
                            };
                          }}
                          className="absolute -bottom-[5px] -right-[5px] w-2.5 h-2.5 rounded-full bg-white border-[1.5px] border-[#4262ff] cursor-nwse-resize z-20"
                        />
                      )}

                      {/* 4 Blue Quick-Connect Side Dots (`top`, `right`, `bottom`, `left`) */}
                      {editable &&
                        !node.locked &&
                        (["top", "right", "bottom", "left"] as SideName[]).map(
                          (side) => {
                            const isHovered = hoveredConnectSide === side;
                            const posStyle: React.CSSProperties =
                              side === "right"
                                ? {
                                    right: isHovered ? -30 : -14,
                                    top: "50%",
                                    transform: "translateY(-50%)",
                                  }
                                : side === "left"
                                  ? {
                                      left: isHovered ? -30 : -14,
                                      top: "50%",
                                      transform: "translateY(-50%)",
                                    }
                                  : side === "bottom"
                                    ? {
                                        bottom: isHovered ? -30 : -14,
                                        left: "50%",
                                        transform: "translateX(-50%)",
                                      }
                                    : {
                                        top: isHovered ? -30 : -14,
                                        left: "50%",
                                        transform: "translateX(-50%)",
                                      };

                            return (
                              <button
                                key={side}
                                type="button"
                                style={posStyle}
                                onMouseEnter={() => setHoveredConnectSide(side)}
                                onMouseLeave={() =>
                                  setHoveredConnectSide((cur) =>
                                    cur === side ? null : cur
                                  )
                                }
                                onPointerDown={(e) => {
                                  e.stopPropagation();
                                  const startPt = getDiagramNodeSidePoint(
                                    node,
                                    side
                                  );
                                  setWireDrag({
                                    fromNodeId: node.id,
                                    fromSide: side,
                                    startX: startPt.x,
                                    startY: startPt.y,
                                    curX: startPt.x,
                                    curY: startPt.y,
                                    hoveredTargetId: null,
                                    moved: false,
                                  });
                                }}
                                title="Klik untuk tambah shape terhubung, atau tarik ke shape lain (Alt + Panah)"
                                className={`absolute rounded-full flex items-center justify-center transition-all cursor-pointer z-30 ${
                                  isHovered
                                    ? "w-6 h-6 bg-[#3859ff] text-white shadow-md"
                                    : "w-2 h-2 bg-[#3859ff] hover:scale-125"
                                }`}
                              >
                                {isHovered && (
                                  <>
                                    {side === "right" && (
                                      <ArrowRight className="w-3.5 h-3.5" />
                                    )}
                                    {side === "left" && (
                                      <ArrowLeft className="w-3.5 h-3.5" />
                                    )}
                                    {side === "bottom" && (
                                      <ArrowDown className="w-3.5 h-3.5" />
                                    )}
                                    {side === "top" && (
                                      <ArrowUp className="w-3.5 h-3.5" />
                                    )}
                                  </>
                                )}
                              </button>
                            );
                          }
                        )}
                    </>
                  )}
                </div>
              );
            })}

            {/* SCREENSHOT 2: QUICK-ADD CONNECTED OBJECT POPOVER (`Add the same object ↵` + 3x3 Shape Grid) */}
            {editable &&
              quickConnectMenu &&
              (() => {
                const src = nodeMap.get(quickConnectMenu.nodeId);
                if (!src) return null;
                const popLeft =
                  quickConnectMenu.side === "right"
                    ? src.x + src.width + 20
                    : quickConnectMenu.side === "left"
                      ? src.x - 168
                      : src.x + src.width / 2 - 74;
                const popTop =
                  quickConnectMenu.side === "bottom"
                    ? src.y + src.height + 20
                    : quickConnectMenu.side === "top"
                      ? src.y - 230
                      : src.y;

                return (
                  <div
                    style={{ left: popLeft, top: popTop }}
                    onPointerDown={(e) => e.stopPropagation()}
                    className="absolute w-[148px] rounded-[18px] bg-white border border-[#ececef] shadow-[0_12px_32px_rgba(0,0,0,0.12)] p-2.5 space-y-2 pointer-events-auto z-40"
                  >
                    <button
                      type="button"
                      onClick={() =>
                        spawnConnectedShape(
                          src,
                          quickConnectMenu.side,
                          src.shape
                        )
                      }
                      className="w-full px-2.5 py-2 rounded-[10px] bg-[#fafafa] hover:bg-[#eef2ff] border border-[#ececef] text-left flex items-end justify-between gap-1 cursor-pointer transition"
                    >
                      <span className="text-[11px] font-medium text-[#555a6a] leading-tight">
                        Add the same
                        <br />
                        object
                      </span>
                      <CornerDownLeft className="w-3.5 h-3.5 text-[#787b86] shrink-0" />
                    </button>

                    <div className="grid grid-cols-3 gap-1">
                      {QUICK_POPOVER_SHAPES.map((qs) => (
                        <button
                          key={qs.kind}
                          type="button"
                          onClick={() =>
                            spawnConnectedShape(
                              src,
                              quickConnectMenu.side,
                              qs.kind
                            )
                          }
                          title={qs.label}
                          className="h-9 rounded-lg hover:bg-[#f2f2f5] text-[#1c1c1e] flex items-center justify-center cursor-pointer"
                        >
                          <ShapeThumbSvg kind={qs.kind} className="w-5 h-5" />
                        </button>
                      ))}
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        setLeftPanel("shapes");
                        setQuickConnectMenu(null);
                      }}
                      className="w-full pt-1.5 border-t border-[#f1f1f4] text-center text-[11px] font-medium text-[#656b81] hover:text-[#1c1c1e] cursor-pointer"
                    >
                      More shapes
                    </button>
                  </div>
                );
              })()}
          </div>

          {/* BOTTOM-RIGHT ZOOM & FIT ISLAND (MATCHING SCREENSHOT 2 & 5!) */}
          <div
            onPointerDown={(e) => e.stopPropagation()}
            className={`absolute ${
              isAiPanelOpen ? "right-[396px]" : "right-4"
            } bottom-4 z-20 h-10 px-1.5 rounded-[10px] bg-white border border-[#e5e5e8] shadow-[0_2px_10px_rgba(0,0,0,0.06)] flex items-center gap-0.5 text-xs transition-all`}
          >
            <button
              type="button"
              onClick={fitDiagramToViewport}
              title="Fit diagram to screen"
              className="w-8 h-8 rounded-[7px] hover:bg-[#f2f2f4] text-[#1c1c1e] flex items-center justify-center cursor-pointer"
            >
              <Maximize2 className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() =>
                setCam((prev) => ({
                  ...prev,
                  zoom: Math.max(0.25, prev.zoom / 1.18),
                }))
              }
              title="Zoom out"
              className="w-8 h-8 rounded-[7px] hover:bg-[#f2f2f4] text-[#1c1c1e] flex items-center justify-center cursor-pointer"
            >
              <Minus className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setCam((prev) => ({ ...prev, zoom: 1 }))}
              className="px-2 h-8 rounded-[7px] hover:bg-[#f2f2f4] font-semibold text-[#1c1c1e] min-w-[46px] text-center cursor-pointer"
            >
              {Math.round(cam.zoom * 100)}%
            </button>
            <button
              type="button"
              onClick={() =>
                setCam((prev) => ({
                  ...prev,
                  zoom: Math.min(2.6, prev.zoom * 1.18),
                }))
              }
              title="Zoom in"
              className="w-8 h-8 rounded-[7px] hover:bg-[#f2f2f4] text-[#1c1c1e] flex items-center justify-center cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
