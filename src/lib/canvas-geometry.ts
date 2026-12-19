import type {
  CanvasWidget,
  ConnectorRouting,
  FlowTransitionType,
} from "@/types/memo";

export interface Camera {
  x: number;
  y: number;
  zoom: number;
}

export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export type AnchorSide = "top" | "right" | "bottom" | "left";

export interface AnchorPoint {
  x: number;
  y: number;
  side: AnchorSide;
}

export function screenToWorld(
  screenX: number,
  screenY: number,
  rectLeft: number,
  rectTop: number,
  cam: Camera
): { x: number; y: number } {
  return {
    x: (screenX - rectLeft - cam.x) / cam.zoom,
    y: (screenY - rectTop - cam.y) / cam.zoom,
  };
}

export function rectsIntersect(a: Rect, b: Rect): boolean {
  return !(
    a.x + a.width < b.x ||
    b.x + b.width < a.x ||
    a.y + a.height < b.y ||
    b.y + b.height < a.y
  );
}

export function getWidgetBounds(
  w: CanvasWidget,
  widgetMap: Map<string, CanvasWidget>
): Rect {
  if (w.type === "connector") {
    const pts = resolveConnectorEndpoints(w, widgetMap);
    const minX = Math.min(pts.start.x, pts.end.x) - 16;
    const minY = Math.min(pts.start.y, pts.end.y) - 16;
    const maxX = Math.max(pts.start.x, pts.end.x) + 16;
    const maxY = Math.max(pts.start.y, pts.end.y) + 16;
    return {
      x: minX,
      y: minY,
      width: Math.max(32, maxX - minX),
      height: Math.max(32, maxY - minY),
    };
  }
  return {
    x: w.x,
    y: w.y,
    width: Math.max(20, w.width),
    height: Math.max(20, w.height),
  };
}

export function getWidgetAnchors(w: CanvasWidget): AnchorPoint[] {
  const cx = w.x + w.width / 2;
  const cy = w.y + w.height / 2;
  return [
    { x: cx, y: w.y, side: "top" },
    { x: w.x + w.width, y: cy, side: "right" },
    { x: cx, y: w.y + w.height, side: "bottom" },
    { x: w.x, y: cy, side: "left" },
  ];
}

export function pickBestAnchors(
  source: CanvasWidget | null,
  target: CanvasWidget | null,
  fallbackStart: { x: number; y: number },
  fallbackEnd: { x: number; y: number }
): { start: AnchorPoint; end: AnchorPoint } {
  if (source && target) {
    const sAnchors = getWidgetAnchors(source);
    const tAnchors = getWidgetAnchors(target);
    let bestS = sAnchors[1];
    let bestT = tAnchors[3];
    let bestDist = Infinity;
    for (const sa of sAnchors) {
      for (const ta of tAnchors) {
        const d = Math.hypot(ta.x - sa.x, ta.y - sa.y);
        if (d < bestDist) {
          bestDist = d;
          bestS = sa;
          bestT = ta;
        }
      }
    }
    return { start: bestS, end: bestT };
  }

  if (source && !target) {
    const sAnchors = getWidgetAnchors(source);
    let bestS = sAnchors[1];
    let bestDist = Infinity;
    for (const sa of sAnchors) {
      const d = Math.hypot(fallbackEnd.x - sa.x, fallbackEnd.y - sa.y);
      if (d < bestDist) {
        bestDist = d;
        bestS = sa;
      }
    }
    return {
      start: bestS,
      end: { x: fallbackEnd.x, y: fallbackEnd.y, side: "left" },
    };
  }

  if (!source && target) {
    const tAnchors = getWidgetAnchors(target);
    let bestT = tAnchors[3];
    let bestDist = Infinity;
    for (const ta of tAnchors) {
      const d = Math.hypot(ta.x - fallbackStart.x, ta.y - fallbackStart.y);
      if (d < bestDist) {
        bestDist = d;
        bestT = ta;
      }
    }
    return {
      start: { x: fallbackStart.x, y: fallbackStart.y, side: "right" },
      end: bestT,
    };
  }

  return {
    start: { x: fallbackStart.x, y: fallbackStart.y, side: "right" },
    end: { x: fallbackEnd.x, y: fallbackEnd.y, side: "left" },
  };
}

export function resolveConnectorEndpoints(
  connector: CanvasWidget,
  widgetMap: Map<string, CanvasWidget>
): { start: AnchorPoint; end: AnchorPoint } {
  const fromWidget = connector.style.fromId
    ? widgetMap.get(connector.style.fromId) ?? null
    : null;
  const toWidget = connector.style.toId
    ? widgetMap.get(connector.style.toId) ?? null
    : null;

  const fallbackStart = { x: connector.x, y: connector.y };
  const fallbackEnd = {
    x: connector.style.endX ?? connector.x + connector.width,
    y: connector.style.endY ?? connector.y + connector.height,
  };

  return pickBestAnchors(fromWidget, toWidget, fallbackStart, fallbackEnd);
}

function offsetBySide(pt: AnchorPoint, dist: number): { x: number; y: number } {
  switch (pt.side) {
    case "top":
      return { x: pt.x, y: pt.y - dist };
    case "bottom":
      return { x: pt.x, y: pt.y + dist };
    case "left":
      return { x: pt.x - dist, y: pt.y };
    case "right":
    default:
      return { x: pt.x + dist, y: pt.y };
  }
}

export function buildConnectorSvgPath(
  start: AnchorPoint,
  end: AnchorPoint,
  routing: ConnectorRouting = "curved"
): { path: string; midX: number; midY: number } {
  const midX = (start.x + end.x) / 2;
  const midY = (start.y + end.y) / 2;

  if (routing === "straight") {
    return {
      path: `M ${start.x} ${start.y} L ${end.x} ${end.y}`,
      midX,
      midY,
    };
  }

  if (routing === "elbow") {
    const horizontalFirst =
      start.side === "left" || start.side === "right";
    if (horizontalFirst) {
      return {
        path: `M ${start.x} ${start.y} L ${midX} ${start.y} L ${midX} ${end.y} L ${end.x} ${end.y}`,
        midX,
        midY,
      };
    }
    return {
      path: `M ${start.x} ${start.y} L ${start.x} ${midY} L ${end.x} ${midY} L ${end.x} ${end.y}`,
      midX,
      midY,
    };
  }

  const dist = Math.min(140, Math.max(40, Math.hypot(end.x - start.x, end.y - start.y) * 0.45));
  const c1 = offsetBySide(start, dist);
  const c2 = offsetBySide(end, dist);

  return {
    path: `M ${start.x} ${start.y} C ${c1.x} ${c1.y}, ${c2.x} ${c2.y}, ${end.x} ${end.y}`,
    midX,
    midY,
  };
}

export function findContainingFrameId(
  widget: Rect,
  frames: CanvasWidget[],
  excludeId?: string
): string | null {
  const cx = widget.x + widget.width / 2;
  const cy = widget.y + widget.height / 2;
  // Pick topmost containing frame
  for (let i = frames.length - 1; i >= 0; i--) {
    const f = frames[i];
    if (f.id === excludeId) continue;
    if (
      cx >= f.x &&
      cx <= f.x + f.width &&
      cy >= f.y &&
      cy <= f.y + f.height
    ) {
      return f.id;
    }
  }
  return null;
}

export interface FrameFlowEdge {
  fromFrame: CanvasWidget;
  toFrame: CanvasWidget;
  fromOrder: number;
  toOrder: number;
  flowIndex: number;
  isLoopBack: boolean;
  transition: FlowTransitionType;
}

export interface HotspotFlowEdge {
  fromWidget: CanvasWidget;
  parentFrameId: string | null;
  toFrame: CanvasWidget;
  transition: FlowTransitionType;
}

export interface PresentationFlowChain {
  flowIndex: number;
  startFrameId: string;
  frames: CanvasWidget[];
}

export interface PresentationFrameFlowGraph {
  orderedFrames: CanvasWidget[];
  flows: PresentationFlowChain[];
  flowChainByFrameId: Map<string, PresentationFlowChain>;
  edges: FrameFlowEdge[];
  hotspotEdges: HotspotFlowEdge[];
  flowOrderByFrameId: Map<string, number>;
  connectedFrameIds: Set<string>;
  startFrameId: string | null;
  hasFlowArrows: boolean;
}

/**
 * Resolves independent Figma-Prototype-style presentation flow chains (`flows`)
 * by traversing `frame.style.nextFrameId` (and interactive widget hotspots `prototypeTargetFrameId`)
 * from explicit `isFlowStart` or chain heads (`inDegree === 0`).
 * Each connected chain gets its own 1-based slide sequence (`1 -> 2 -> 3`) and isolated presentation deck!
 */
export function resolvePresentationFrameFlow(
  rawWidgets: CanvasWidget[]
): PresentationFrameFlowGraph {
  const visibleFrames = rawWidgets.filter(
    (w) => w.type === "frame" && !w.style.hidden
  );
  const baseSorted = [...visibleFrames].sort(
    (a, b) => a.z_index - b.z_index || a.x - b.x || a.y - b.y
  );

  const frameById = new Map(baseSorted.map((f) => [f.id, f]));
  const nextMap = new Map<string, string>();
  const inDegree = new Map<string, number>();

  for (const f of baseSorted) {
    inDegree.set(f.id, 0);
  }

  for (const f of baseSorted) {
    const targetId = f.style.nextFrameId;
    if (targetId && targetId !== f.id && frameById.has(targetId)) {
      nextMap.set(f.id, targetId);
      inDegree.set(targetId, (inDegree.get(targetId) ?? 0) + 1);
    }
  }

  // Collect interactive clickable widget hotspots (Widget inside Frame -> Target Frame)
  const hotspotEdges: HotspotFlowEdge[] = [];
  const hotspotTargetsByFrame = new Map<string, string[]>();
  const hotspotInDegree = new Map<string, number>();
  for (const f of baseSorted) {
    hotspotInDegree.set(f.id, 0);
  }

  for (const w of rawWidgets) {
    if (w.type === "frame" || w.style.hidden) continue;
    const targetId = w.style.prototypeTargetFrameId;
    if (!targetId || !frameById.has(targetId)) continue;
    const toFrame = frameById.get(targetId)!;
    const parentFrameId =
      (w.parent_frame_id && frameById.has(w.parent_frame_id)
        ? w.parent_frame_id
        : null) ??
      findContainingFrameId(
        { x: w.x, y: w.y, width: w.width, height: w.height },
        baseSorted
      );
    if (parentFrameId === targetId) continue;
    hotspotEdges.push({
      fromWidget: w,
      parentFrameId,
      toFrame,
      transition: w.style.prototypeTransition ?? "dissolve",
    });
    if (parentFrameId) {
      const list = hotspotTargetsByFrame.get(parentFrameId) ?? [];
      if (!list.includes(targetId)) {
        list.push(targetId);
        hotspotTargetsByFrame.set(parentFrameId, list);
        hotspotInDegree.set(targetId, (hotspotInDegree.get(targetId) ?? 0) + 1);
      }
    }
  }

  const explicitStarts = baseSorted.filter((f) => Boolean(f.style.isFlowStart));
  const hasFrameArrows = nextMap.size > 0;
  const hasFlowArrows = hasFrameArrows || hotspotEdges.length > 0;

  if (!hasFlowArrows && explicitStarts.length === 0) {
    const flowOrderByFrameId = new Map<string, number>();
    baseSorted.forEach((f, idx) => {
      flowOrderByFrameId.set(f.id, idx + 1);
    });
    return {
      orderedFrames: baseSorted,
      flows: [],
      flowChainByFrameId: new Map(),
      edges: [],
      hotspotEdges: [],
      flowOrderByFrameId,
      connectedFrameIds: new Set<string>(),
      startFrameId: baseSorted[0]?.id ?? null,
      hasFlowArrows: false,
    };
  }

  const globalVisited = new Set<string>();
  const orderedFrames: CanvasWidget[] = [];
  const flows: PresentationFlowChain[] = [];
  const flowChainByFrameId = new Map<string, PresentationFlowChain>();
  const flowOrderByFrameId = new Map<string, number>();

  const buildChainFromHead = (head: CanvasWidget) => {
    const chainVisited = new Set<string>();
    const chainFrames: CanvasWidget[] = [];
    let cur: CanvasWidget | undefined = head;

    while (cur && !chainVisited.has(cur.id)) {
      chainVisited.add(cur.id);
      chainFrames.push(cur);
      if (!globalVisited.has(cur.id)) {
        globalVisited.add(cur.id);
        orderedFrames.push(cur);
      }
      const nextId = nextMap.get(cur.id);
      cur = nextId ? frameById.get(nextId) : undefined;
    }

    // If this head had NO linear frame-to-frame arrows but HAS interactive hotspot links (pure UI prototype flow),
    // expand reachable hotspot target screens in BFS order so the prototype player includes all screens of that app flow!
    if (!hasFrameArrows && hotspotTargetsByFrame.has(head.id)) {
      const queue = [head.id];
      while (queue.length > 0) {
        const currId = queue.shift()!;
        for (const hTargetId of hotspotTargetsByFrame.get(currId) ?? []) {
          if (chainVisited.has(hTargetId)) continue;
          const tf = frameById.get(hTargetId);
          if (!tf) continue;
          chainVisited.add(hTargetId);
          chainFrames.push(tf);
          if (!globalVisited.has(hTargetId)) {
            globalVisited.add(hTargetId);
            orderedFrames.push(tf);
          }
          queue.push(hTargetId);
        }
      }
    }

    if (chainFrames.length === 0) return;
    const chain: PresentationFlowChain = {
      flowIndex: flows.length + 1,
      startFrameId: head.id,
      frames: chainFrames,
    };
    flows.push(chain);

    chainFrames.forEach((f, idx) => {
      if (!flowChainByFrameId.has(f.id)) {
        flowChainByFrameId.set(f.id, chain);
        flowOrderByFrameId.set(f.id, idx + 1);
      }
    });
  };

  // 1. Explicit `isFlowStart` frames take top priority (if it's a chain head or standalone start)
  for (const head of explicitStarts) {
    if (!globalVisited.has(head.id) && (inDegree.get(head.id) ?? 0) === 0) {
      buildChainFromHead(head);
    }
  }

  // 2. Natural chain heads: frames with an outgoing arrow and zero incoming arrows (ordered left-to-right, top-to-bottom)
  const spatialSorted = [...baseSorted].sort(
    (a, b) => a.x - b.x || a.y - b.y || a.z_index - b.z_index
  );
  for (const head of spatialSorted) {
    if (
      !globalVisited.has(head.id) &&
      nextMap.has(head.id) &&
      (inDegree.get(head.id) ?? 0) === 0
    ) {
      buildChainFromHead(head);
    }
  }

  // 2B. Pure Hotspot UI Prototype heads (when no frame-to-frame arrows exist)
  if (!hasFrameArrows && hotspotTargetsByFrame.size > 0) {
    for (const head of spatialSorted) {
      if (
        !globalVisited.has(head.id) &&
        hotspotTargetsByFrame.has(head.id) &&
        (hotspotInDegree.get(head.id) ?? 0) === 0
      ) {
        buildChainFromHead(head);
      }
    }
    for (const head of spatialSorted) {
      if (!globalVisited.has(head.id) && hotspotTargetsByFrame.has(head.id)) {
        buildChainFromHead(head);
      }
    }
  }

  // 3. Explicit `isFlowStart` inside a closed cycle
  for (const head of explicitStarts) {
    if (!globalVisited.has(head.id)) {
      buildChainFromHead(head);
    }
  }

  // 4. Closed cycles (every node in the cycle has inDegree >= 1)
  for (const head of spatialSorted) {
    if (!globalVisited.has(head.id) && nextMap.has(head.id)) {
      buildChainFromHead(head);
    }
  }

  // 5. Append remaining standalone unlinked frames to `orderedFrames` (for Frames list / PDF export),
  //    while keeping `flows` strictly scoped to connected Prototype Flow chains!
  for (const rest of baseSorted) {
    if (!globalVisited.has(rest.id)) {
      globalVisited.add(rest.id);
      orderedFrames.push(rest);
    }
  }

  const connectedFrameIds = new Set<string>();
  const edges: FrameFlowEdge[] = [];
  for (const [fromId, toId] of nextMap.entries()) {
    const fromFrame = frameById.get(fromId);
    const toFrame = frameById.get(toId);
    if (!fromFrame || !toFrame) continue;
    connectedFrameIds.add(fromId);
    connectedFrameIds.add(toId);

    const sourceChain = flowChainByFrameId.get(fromId);
    const fromOrder = flowOrderByFrameId.get(fromId) ?? 1;
    const toIdxInSourceChain = sourceChain
      ? sourceChain.frames.findIndex((f) => f.id === toId)
      : -1;
    const toOrder =
      toIdxInSourceChain >= 0
        ? toIdxInSourceChain + 1
        : (flowOrderByFrameId.get(toId) ?? 1);

    edges.push({
      fromFrame,
      toFrame,
      fromOrder,
      toOrder,
      flowIndex: sourceChain?.flowIndex ?? 1,
      isLoopBack: toIdxInSourceChain >= 0 && toIdxInSourceChain + 1 <= fromOrder,
      transition: fromFrame.style.flowTransition ?? "slide",
    });
  }

  for (const he of hotspotEdges) {
    if (he.parentFrameId) connectedFrameIds.add(he.parentFrameId);
    connectedFrameIds.add(he.toFrame.id);
  }

  edges.sort((a, b) => a.flowIndex - b.flowIndex || a.fromOrder - b.fromOrder);

  const startFrameId =
    flows[0]?.startFrameId ?? orderedFrames[0]?.id ?? null;

  return {
    orderedFrames,
    flows,
    flowChainByFrameId,
    edges,
    hotspotEdges,
    flowOrderByFrameId,
    connectedFrameIds,
    startFrameId,
    hasFlowArrows,
  };
}

/**
 * Resolves the exact subset of Slides (`deckFrames`) and `initialIndex` for Presentation Mode:
 * - When Prototype Flow Arrows exist on the board:
 *   - Clicking/selecting ANY slide in a connected chain (e.g., 3 connected slides on the left)
 *     presents ONLY the slides in that connected chain (`1 / 3` .. `3 / 3`), NOT unrelated slides elsewhere on the board!
 *   - Clicking a standalone unconnected frame presents ONLY that single frame (`1 / 1`).
 *   - Clicking Top-Bar Present with nothing selected presents ONLY the primary Flow chain (`flows[0]`).
 * - When NO Prototype Flow Arrows exist anywhere on the board:
 *   - Presents all visible Frames on the board in classic slide order.
 */
export function getPresentationDeckForFrame(
  graph: PresentationFrameFlowGraph,
  targetFrameId?: string | null
): { deckFrames: CanvasWidget[]; initialIndex: number } {
  if (!graph.hasFlowArrows && graph.flows.length === 0) {
    const idx = targetFrameId
      ? graph.orderedFrames.findIndex((f) => f.id === targetFrameId)
      : 0;
    return {
      deckFrames: graph.orderedFrames,
      initialIndex: idx >= 0 ? idx : 0,
    };
  }

  if (targetFrameId) {
    const chain = graph.flowChainByFrameId.get(targetFrameId);
    if (chain && chain.frames.length > 0) {
      const idx = chain.frames.findIndex((f) => f.id === targetFrameId);
      return {
        deckFrames: chain.frames,
        initialIndex: idx >= 0 ? idx : 0,
      };
    }

    const standalone = graph.orderedFrames.find((f) => f.id === targetFrameId);
    if (standalone) {
      return {
        deckFrames: [standalone],
        initialIndex: 0,
      };
    }
  }

  const primaryChain = graph.flows[0];
  if (primaryChain && primaryChain.frames.length > 0) {
    return {
      deckFrames: primaryChain.frames,
      initialIndex: 0,
    };
  }

  return {
    deckFrames: graph.orderedFrames,
    initialIndex: 0,
  };
}

export function getRectAnchorOnSide(
  rect: Rect,
  side: AnchorSide
): AnchorPoint {
  switch (side) {
    case "top":
      return { x: rect.x + rect.width / 2, y: rect.y, side: "top" };
    case "bottom":
      return {
        x: rect.x + rect.width / 2,
        y: rect.y + rect.height,
        side: "bottom",
      };
    case "left":
      return { x: rect.x, y: rect.y + rect.height / 2, side: "left" };
    case "right":
    default:
      return {
        x: rect.x + rect.width,
        y: rect.y + rect.height / 2,
        side: "right",
      };
  }
}

export function buildFrameFlowSvgPath(
  fromFrame: Rect,
  toFrame: Rect,
  preferredFromSide?: AnchorSide
): {
  path: string;
  start: AnchorPoint;
  end: AnchorPoint;
  midX: number;
  midY: number;
} {
  const fcx = fromFrame.x + fromFrame.width / 2;
  const fcy = fromFrame.y + fromFrame.height / 2;
  const tcx = toFrame.x + toFrame.width / 2;
  const tcy = toFrame.y + toFrame.height / 2;

  const gapRight = toFrame.x - (fromFrame.x + fromFrame.width);
  const gapLeft = fromFrame.x - (toFrame.x + toFrame.width);
  const gapBottom = toFrame.y - (fromFrame.y + fromFrame.height);
  const gapTop = fromFrame.y - (toFrame.y + toFrame.height);

  let fromSide: AnchorSide;
  if (preferredFromSide) {
    fromSide = preferredFromSide;
  } else if (
    gapRight >= -36 &&
    Math.abs(tcy - fcy) <= Math.max(fromFrame.height, toFrame.height) * 1.35
  ) {
    fromSide = "right";
  } else if (
    gapLeft >= 16 &&
    Math.abs(tcy - fcy) <= Math.max(fromFrame.height, toFrame.height) * 1.15
  ) {
    fromSide = "left";
  } else if (tcy >= fcy) {
    fromSide = "bottom";
  } else {
    fromSide = "top";
  }

  let toSide: AnchorSide;
  if (fromSide === "right") {
    if (gapRight >= -48) {
      toSide = "left";
    } else if (gapBottom >= 24) {
      toSide = "top";
    } else if (gapTop >= 24) {
      toSide = "bottom";
    } else {
      toSide = "right";
    }
  } else if (fromSide === "left") {
    if (gapLeft >= -48) {
      toSide = "right";
    } else if (gapBottom >= 24) {
      toSide = "top";
    } else if (gapTop >= 24) {
      toSide = "bottom";
    } else {
      toSide = "left";
    }
  } else if (fromSide === "bottom") {
    if (gapBottom >= -24) {
      toSide = "top";
    } else if (
      Math.abs(tcy - fcy) <=
      Math.max(fromFrame.height, toFrame.height) * 0.75
    ) {
      // Sweeping under-arc when connecting horizontally via bottom handles
      toSide = "bottom";
    } else {
      toSide = tcx >= fcx ? "left" : "right";
    }
  } else {
    if (gapTop >= -24) {
      toSide = "bottom";
    } else if (
      Math.abs(tcy - fcy) <=
      Math.max(fromFrame.height, toFrame.height) * 0.75
    ) {
      // Sweeping over-arc when connecting horizontally via top handles
      toSide = "top";
    } else {
      toSide = tcx >= fcx ? "left" : "right";
    }
  }

  const start = getRectAnchorOnSide(fromFrame, fromSide);
  const end = getRectAnchorOnSide(toFrame, toSide);

  const chord = Math.hypot(end.x - start.x, end.y - start.y);
  const sameOuterArc = fromSide === toSide;
  const dist = sameOuterArc
    ? Math.min(260, Math.max(96, chord * 0.32))
    : Math.min(220, Math.max(56, chord * 0.44));

  const c1 = offsetBySide(start, dist);
  const c2 = offsetBySide(end, dist);

  // Exact cubic Bezier midpoint B(0.5) so the flow badge sits directly on the curve
  const midX = 0.125 * start.x + 0.375 * c1.x + 0.375 * c2.x + 0.125 * end.x;
  const midY = 0.125 * start.y + 0.375 * c1.y + 0.375 * c2.y + 0.125 * end.y;

  return {
    path: `M ${start.x} ${start.y} C ${c1.x} ${c1.y}, ${c2.x} ${c2.y}, ${end.x} ${end.y}`,
    start,
    end,
    midX,
    midY,
  };
}

export function buildFrameFlowPreviewPath(
  fromFrame: Rect,
  fromSide: AnchorSide,
  cursorWorld: { x: number; y: number },
  snappedTargetFrame?: Rect | null
): {
  path: string;
  start: AnchorPoint;
  end: { x: number; y: number };
} {
  if (snappedTargetFrame) {
    const snapped = buildFrameFlowSvgPath(
      fromFrame,
      snappedTargetFrame,
      fromSide
    );
    return {
      path: snapped.path,
      start: snapped.start,
      end: { x: snapped.end.x, y: snapped.end.y },
    };
  }

  const start = getRectAnchorOnSide(fromFrame, fromSide);
  const dx = cursorWorld.x - start.x;
  const dy = cursorWorld.y - start.y;
  const chord = Math.hypot(dx, dy);
  const dist = Math.min(200, Math.max(44, chord * 0.42));

  let endSide: AnchorSide;
  if (Math.abs(dx) >= Math.abs(dy)) {
    endSide = dx >= 0 ? "left" : "right";
  } else {
    endSide = dy >= 0 ? "top" : "bottom";
  }

  const c1 = offsetBySide(start, dist);
  const c2 = offsetBySide(
    { x: cursorWorld.x, y: cursorWorld.y, side: endSide },
    dist
  );

  return {
    path: `M ${start.x} ${start.y} C ${c1.x} ${c1.y}, ${c2.x} ${c2.y}, ${cursorWorld.x} ${cursorWorld.y}`,
    start,
    end: cursorWorld,
  };
}

/**
 * Renders all widgets of the board to a standalone SVG string (used for both SVG download and 2x Retina PNG export).
 */
export function serializeBoardToSvg(
  title: string,
  widgets: CanvasWidget[],
  bgColor = "#fbfaf8"
): { svg: string; width: number; height: number } {
  const fullMap = new Map(widgets.map((w) => [w.id, w]));
  const visibleWidgets = widgets.filter((w) => {
    if (w.style.hidden) return false;
    if (w.parent_frame_id && fullMap.get(w.parent_frame_id)?.style.hidden) {
      return false;
    }
    return true;
  });
  const map = new Map(visibleWidgets.map((w) => [w.id, w]));
  if (visibleWidgets.length === 0) {
    const bgRect =
      bgColor === "transparent"
        ? ""
        : `<rect width="600" height="340" fill="${bgColor}"/>`;
    const emptySvg = `<svg xmlns="http://www.w3.org/2000/svg" width="600" height="340" viewBox="0 0 600 340">${bgRect}<rect x="210" y="110" width="76" height="68" rx="10" fill="#fff394" stroke="rgba(15,23,42,0.1)" stroke-width="1.5"/><rect x="302" y="116" width="88" height="56" rx="10" fill="#ffffff" stroke="#d8d8d2" stroke-width="1.5"/><text x="300" y="216" text-anchor="middle" font-family="system-ui, -apple-system, sans-serif" font-size="14" font-weight="600" fill="#8e8e93">Empty canvas</text></svg>`;
    return { svg: emptySvg, width: 600, height: 340 };
  }

  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;

  for (const w of visibleWidgets) {
    const b = getWidgetBounds(w, map);
    minX = Math.min(minX, b.x);
    minY = Math.min(minY, b.y - (w.type === "frame" ? 30 : 0));
    maxX = Math.max(maxX, b.x + b.width);
    maxY = Math.max(maxY, b.y + b.height);
  }

  const pad = 64;
  const vx = Math.floor(minX - pad);
  const vy = Math.floor(minY - pad);
  const vw = Math.max(600, Math.ceil(maxX - minX + pad * 2));
  const vh = Math.max(400, Math.ceil(maxY - minY + pad * 2));

  const sorted = [...visibleWidgets].sort((a, b) => {
    if (a.type === "frame" && b.type !== "frame") return -1;
    if (a.type !== "frame" && b.type === "frame") return 1;
    return a.z_index - b.z_index;
  });

  const elements: string[] = [];

  for (const w of sorted) {
    if (w.type === "frame") {
      const fill = w.style.fill || "#ffffff";
      const stroke = w.style.stroke || "#cbd5e1";
      const rx = w.style.borderRadius ?? 14;
      elements.push(
        `<g><text x="${w.x}" y="${w.y - 10}" font-family="sans-serif" font-size="13" font-weight="700" fill="#475569">${escapeXml(w.content || "Frame")}</text><rect x="${w.x}" y="${w.y}" width="${w.width}" height="${w.height}" rx="${rx}" fill="${fill}" stroke="${stroke}" stroke-width="2"/></g>`
      );
    } else if (w.type === "sticky") {
      const fill = w.style.fill || "#fef08a";
      const textColor = w.style.textColor || "#1e293b";
      elements.push(
        `<g><rect x="${w.x}" y="${w.y}" width="${w.width}" height="${w.height}" rx="10" fill="${fill}" stroke="rgba(15,23,42,0.12)" stroke-width="1"/>${renderMultilineSvgText(w.content, w.x + 16, w.y + 28, w.width - 32, w.style.fontSize || 15, textColor, "left")}</g>`
      );
    } else if (w.type === "shape") {
      const fill = w.style.fill || "#e0e7ff";
      const stroke = w.style.stroke || "#4f46e5";
      const sw = w.style.strokeWidth ?? 2;
      const variant = w.style.variant || "rounded";
      let shapeTag = "";
      if (variant === "circle") {
        shapeTag = `<ellipse cx="${w.x + w.width / 2}" cy="${w.y + w.height / 2}" rx="${w.width / 2}" ry="${w.height / 2}" fill="${fill}" stroke="${stroke}" stroke-width="${sw}"/>`;
      } else if (variant === "diamond") {
        const cx = w.x + w.width / 2;
        const cy = w.y + w.height / 2;
        shapeTag = `<polygon points="${cx},${w.y} ${w.x + w.width},${cy} ${cx},${w.y + w.height} ${w.x},${cy}" fill="${fill}" stroke="${stroke}" stroke-width="${sw}"/>`;
      } else {
        const rx = variant === "pill" ? Math.min(w.width, w.height) / 2 : variant === "rounded" ? 16 : 4;
        shapeTag = `<rect x="${w.x}" y="${w.y}" width="${w.width}" height="${w.height}" rx="${rx}" fill="${fill}" stroke="${stroke}" stroke-width="${sw}"/>`;
      }
      elements.push(
        `<g>${shapeTag}${renderMultilineSvgText(w.content, w.x + w.width / 2, w.y + w.height / 2, w.width - 24, w.style.fontSize || 15, w.style.textColor || "#1e293b", "center")}</g>`
      );
    } else if (w.type === "text") {
      elements.push(
        renderMultilineSvgText(
          w.content,
          w.x + 4,
          w.y + 24,
          w.width,
          w.style.fontSize || 20,
          w.style.textColor || "#0f172a",
          "left"
        )
      );
    } else if (w.type === "connector") {
      const { start, end } = resolveConnectorEndpoints(w, map);
      const { path, midX, midY } = buildConnectorSvgPath(
        start,
        end,
        w.style.routing || "curved"
      );
      const stroke = w.style.stroke || "#475569";
      const sw = w.style.strokeWidth || 2.5;
      const markerAttr =
        w.style.endArrow === false ? "" : ' marker-end="url(#memo-arrow)"';
      elements.push(
        `<g><path d="${path}" fill="none" stroke="${stroke}" stroke-width="${sw}"${markerAttr}/>${
          w.content
            ? `<rect x="${midX - 42}" y="${midY - 12}" width="84" height="24" rx="8" fill="#ffffff" stroke="#cbd5e1"/><text x="${midX}" y="${midY + 4}" text-anchor="middle" font-family="sans-serif" font-size="11" fill="#334155">${escapeXml(w.content)}</text>`
            : ""
        }</g>`
      );
    } else if (w.type === "embed") {
      const provider = (w.style.embedData?.provider || "embed").toUpperCase();
      const rawUrl = w.style.embedData?.rawUrl || "";
      elements.push(
        `<g><rect x="${w.x}" y="${w.y}" width="${w.width}" height="${w.height}" rx="14" fill="#ffffff" stroke="#cbd5e1" stroke-width="2"/><rect x="${w.x}" y="${w.y}" width="${w.width}" height="40" rx="14" fill="#eef2ff"/><text x="${w.x + 16}" y="${w.y + 25}" font-family="sans-serif" font-size="13" font-weight="700" fill="#1e1b4b">[${escapeXml(provider)}] ${escapeXml(w.content || "Embedded Media")}</text><text x="${w.x + 16}" y="${w.y + 68}" font-family="sans-serif" font-size="12" fill="#4262ff">${escapeXml(rawUrl.slice(0, 80))}</text></g>`
      );
    } else if (w.type === "image" && w.style.imageUrl) {
      elements.push(
        `<g><image href="${escapeXml(w.style.imageUrl)}" x="${w.x}" y="${w.y}" width="${w.width}" height="${w.height}" preserveAspectRatio="none"/></g>`
      );
    } else if (w.type === "pen" && w.style.points && w.style.points.length > 1) {
      const d = w.style.points
        .map((pt, idx) => `${idx === 0 ? "M" : "L"} ${w.x + pt[0]} ${w.y + pt[1]}`)
        .join(" ");
      elements.push(
        `<path d="${d}" fill="none" stroke="${w.style.stroke || "#0f172a"}" stroke-width="${w.style.strokeWidth || 3}" stroke-linecap="round" stroke-linejoin="round"/>`
      );
    } else if (w.type === "sticker") {
      const emoji = w.style.stickerData?.emoji || w.content || "👍";
      const badgeBg = w.style.stickerData?.badgeColor || "#ffffff";
      const cx = w.x + w.width / 2;
      const cy = w.y + w.height / 2;
      const r = Math.min(w.width, w.height) / 2;
      elements.push(
        `<g><circle cx="${cx}" cy="${cy}" r="${r}" fill="${badgeBg}" stroke="rgba(15,23,42,0.14)" stroke-width="2"/><text x="${cx}" y="${cy + r * 0.34}" text-anchor="middle" font-family="sans-serif" font-size="${Math.round(r * 1.05)}">${escapeXml(emoji)}</text></g>`
      );
    } else if (w.type === "code") {
      const codeData = w.style.codeData;
      const dark = codeData?.theme !== "light";
      const cardFill = dark ? "#0d1117" : "#ffffff";
      const hdrFill = dark ? "#161b22" : "#f8fafc";
      const borderStroke = dark ? "#30363d" : "#cbd5e1";
      const titleFill = dark ? "#e6edf3" : "#0f172a";
      const codeFill = dark ? "#c9d1d9" : "#1e293b";
      const codeLines = (codeData?.code || "").split("\n").slice(0, 14);
      const codeTspans = codeLines
        .map(
          (ln, i) =>
            `<tspan x="${w.x + 16}" dy="${i === 0 ? 0 : 17}">${escapeXml(ln.slice(0, 68) || " ")}</tspan>`
        )
        .join("");
      elements.push(
        `<g><rect x="${w.x}" y="${w.y}" width="${w.width}" height="${w.height}" rx="14" fill="${cardFill}" stroke="${borderStroke}" stroke-width="2"/><rect x="${w.x}" y="${w.y}" width="${w.width}" height="36" rx="14" fill="${hdrFill}"/><circle cx="${w.x + 16}" cy="${w.y + 18}" r="4" fill="#f43f5e"/><circle cx="${w.x + 28}" cy="${w.y + 18}" r="4" fill="#facc15"/><circle cx="${w.x + 40}" cy="${w.y + 18}" r="4" fill="#22c55e"/><text x="${w.x + 56}" y="${w.y + 22}" font-family="monospace" font-size="12" font-weight="700" fill="${titleFill}">${escapeXml(w.content || "snippet")} (${escapeXml(codeData?.language || "code")})</text><text x="${w.x + 16}" y="${w.y + 58}" font-family="monospace" font-size="11.5" fill="${codeFill}">${codeTspans}</text></g>`
      );
    } else if (w.type === "diagram" && w.style.diagramData && w.style.diagramData.nodes.length > 0) {
      const dNodes = w.style.diagramData.nodes;
      const dEdges = w.style.diagramData.edges;
      let dMinX = Infinity;
      let dMinY = Infinity;
      let dMaxX = -Infinity;
      let dMaxY = -Infinity;
      for (const n of dNodes) {
        dMinX = Math.min(dMinX, n.x);
        dMinY = Math.min(dMinY, n.y);
        dMaxX = Math.max(dMaxX, n.x + n.width);
        dMaxY = Math.max(dMaxY, n.y + n.height);
      }
      const dW = Math.max(120, dMaxX - dMinX);
      const dH = Math.max(120, dMaxY - dMinY);
      const innerPad = 24;
      const availW = Math.max(80, w.width - innerPad * 2);
      const availH = Math.max(80, w.height - 44 - innerPad * 2);
      const sc = Math.min(1, availW / dW, availH / dH);
      const offX = w.x + innerPad + (availW - dW * sc) / 2 - dMinX * sc;
      const offY = w.y + 44 + innerPad + (availH - dH * sc) / 2 - dMinY * sc;
      const dNodeMap = new Map(dNodes.map((n) => [n.id, n]));

      const subSvg: string[] = [
        `<rect x="${w.x}" y="${w.y}" width="${w.width}" height="${w.height}" rx="16" fill="#ffffff" stroke="#cbd5e1" stroke-width="2"/>`,
        `<text x="${w.x + 16}" y="${w.y + 26}" font-family="sans-serif" font-size="13" font-weight="700" fill="#0f172a">${escapeXml(w.content || "Diagram")}</text>`,
      ];

      for (const ed of dEdges) {
        const fn = dNodeMap.get(ed.from);
        const tn = dNodeMap.get(ed.to);
        if (!fn || !tn) continue;
        const x1 = offX + (fn.x + fn.width / 2) * sc;
        const y1 = offY + (fn.y + fn.height / 2) * sc;
        const x2 = offX + (tn.x + tn.width / 2) * sc;
        const y2 = offY + (tn.y + tn.height / 2) * sc;
        subSvg.push(
          `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${ed.stroke || "#475569"}" stroke-width="1.8" marker-end="url(#memo-arrow)"/>`
        );
      }

      for (const n of dNodes) {
        const nx = offX + n.x * sc;
        const ny = offY + n.y * sc;
        const nw = n.width * sc;
        const nh = n.height * sc;
        const rx = n.shape === "pill" ? nh / 2 : n.shape === "rounded" ? 10 * sc : 4;
        subSvg.push(
          `<rect x="${nx}" y="${ny}" width="${nw}" height="${nh}" rx="${rx}" fill="${n.fill || "#ffffff"}" stroke="${n.stroke || "#334155"}" stroke-width="1.6"/>` +
            renderMultilineSvgText(
              n.text,
              nx + nw / 2,
              ny + nh / 2,
              Math.max(40, nw - 12),
              Math.max(9, Math.round((n.fontSize || 13) * sc)),
              n.textColor || "#0f172a",
              "center"
            )
        );
      }

      elements.push(`<g>${subSvg.join("")}</g>`);
    } else if (w.type === "table") {
      const cols = w.style.tableData?.columns ?? [];
      const rows = w.style.tableData?.rows ?? [];
      const rowLines: string[] = [];
      const rowH = 26;
      const maxRows = Math.min(rows.length, Math.max(2, Math.floor((w.height - 62) / rowH)));
      for (let r = 0; r < maxRows; r++) {
        const ry = w.y + 56 + r * rowH;
        rowLines.push(
          `<line x1="${w.x + 10}" y1="${ry}" x2="${w.x + w.width - 10}" y2="${ry}" stroke="#e2e8f0" stroke-width="1"/>`
        );
        const firstVal = cols[0] ? String(rows[r]?.[cols[0].id] ?? "") : "";
        if (firstVal) {
          rowLines.push(
            `<text x="${w.x + 16}" y="${ry + 17}" font-family="sans-serif" font-size="11" fill="#334155">${escapeXml(firstVal.slice(0, 42))}</text>`
          );
        }
      }
      elements.push(
        `<g><rect x="${w.x}" y="${w.y}" width="${w.width}" height="${w.height}" rx="14" fill="#ffffff" stroke="#cbd5e1" stroke-width="2"/><rect x="${w.x}" y="${w.y}" width="${w.width}" height="38" rx="14" fill="#f0fdf4"/><text x="${w.x + 16}" y="${w.y + 24}" font-family="sans-serif" font-size="13" font-weight="700" fill="#14532d">${escapeXml(w.content || "Table")}</text>${rowLines.join("")}</g>`
      );
    } else if (w.type === "kanban") {
      const cols = (w.style.kanbanData?.columns ?? []).slice(0, 4);
      const colW = cols.length > 0 ? Math.floor((w.width - 24 - (cols.length - 1) * 10) / cols.length) : w.width - 24;
      const colMarkup = cols
        .map((c, ci) => {
          const cx = w.x + 12 + ci * (colW + 10);
          const cards = (c.cards ?? []).slice(0, 3);
          const cardSvg = cards
            .map(
              (card, idx) =>
                `<rect x="${cx + 6}" y="${w.y + 72 + idx * 36}" width="${Math.max(40, colW - 12)}" height="28" rx="6" fill="#ffffff" stroke="#e2e8f0" stroke-width="1"/><text x="${cx + 12}" y="${w.y + 90 + idx * 36}" font-family="sans-serif" font-size="10" fill="#334155">${escapeXml(card.text.slice(0, 22))}</text>`
            )
            .join("");
          return `<rect x="${cx}" y="${w.y + 46}" width="${Math.max(50, colW)}" height="${Math.max(60, w.height - 58)}" rx="10" fill="#f8fafc" stroke="#e2e8f0" stroke-width="1"/><text x="${cx + 10}" y="${w.y + 64}" font-family="sans-serif" font-size="11" font-weight="700" fill="#334155">${escapeXml(c.title.slice(0, 18))}</text>${cardSvg}`;
        })
        .join("");
      elements.push(
        `<g><rect x="${w.x}" y="${w.y}" width="${w.width}" height="${w.height}" rx="14" fill="#ffffff" stroke="#cbd5e1" stroke-width="2"/><rect x="${w.x}" y="${w.y}" width="${w.width}" height="38" rx="14" fill="#eef2ff"/><text x="${w.x + 16}" y="${w.y + 24}" font-family="sans-serif" font-size="13" font-weight="700" fill="#1e1b4b">${escapeXml(w.content || "Kanban")}</text>${colMarkup}</g>`
      );
    } else if (w.type === "doc") {
      const blocks = (w.style.docData?.blocks ?? []).slice(0, 6);
      const blockLines = blocks
        .map(
          (b, i) =>
            `<text x="${w.x + 18}" y="${w.y + 62 + i * 22}" font-family="sans-serif" font-size="${b.kind === "heading" ? 13 : 11}" font-weight="${b.kind === "heading" ? "700" : "400"}" fill="#334155">${escapeXml(b.text.slice(0, 52))}</text>`
        )
        .join("");
      elements.push(
        `<g><rect x="${w.x}" y="${w.y}" width="${w.width}" height="${w.height}" rx="14" fill="#ffffff" stroke="#cbd5e1" stroke-width="2"/><rect x="${w.x}" y="${w.y}" width="${w.width}" height="38" rx="14" fill="#f8fafc"/><text x="${w.x + 16}" y="${w.y + 24}" font-family="sans-serif" font-size="13" font-weight="700" fill="#0f172a">${escapeXml(w.content || "Document")}</text>${blockLines}</g>`
      );
    } else if (w.type === "kpi_card") {
      const kpi = w.style.kpiData;
      const val = `${kpi?.prefix ?? ""}${kpi?.value ?? "0"}${kpi?.suffix ?? ""}`;
      elements.push(
        `<g><rect x="${w.x}" y="${w.y}" width="${w.width}" height="${w.height}" rx="14" fill="#ffffff" stroke="#cbd5e1" stroke-width="2"/><rect x="${w.x}" y="${w.y}" width="${w.width}" height="34" rx="14" fill="#eef2ff"/><text x="${w.x + 16}" y="${w.y + 22}" font-family="sans-serif" font-size="11" font-weight="700" fill="#3859ff">${escapeXml(kpi?.metricLabel || w.content || "KPI")}</text><text x="${w.x + 18}" y="${w.y + 84}" font-family="sans-serif" font-size="30" font-weight="800" fill="#0f172a">${escapeXml(val.slice(0, 18))}</text></g>`
      );
    } else if (w.type === "db_table") {
      const cols = (w.style.dbTableData?.columns ?? []).slice(0, 6);
      const colLines = cols
        .map(
          (c, i) =>
            `<text x="${w.x + 16}" y="${w.y + 58 + i * 20}" font-family="monospace" font-size="11" fill="#334155">${escapeXml(`${c.isPk ? "PK " : c.isFk ? "FK " : ""}${c.name}: ${c.dataType}`)}</text>`
        )
        .join("");
      elements.push(
        `<g><rect x="${w.x}" y="${w.y}" width="${w.width}" height="${w.height}" rx="14" fill="#ffffff" stroke="#cbd5e1" stroke-width="2"/><rect x="${w.x}" y="${w.y}" width="${w.width}" height="36" rx="14" fill="#1e293b"/><text x="${w.x + 16}" y="${w.y + 23}" font-family="monospace" font-size="12" font-weight="700" fill="#ffffff">${escapeXml(w.style.dbTableData?.tableName || w.content || "table")}</text>${colLines}</g>`
      );
    } else if (w.type === "engage") {
      const q = w.style.engageData?.question || w.content || "Live Poll";
      elements.push(
        `<g><rect x="${w.x}" y="${w.y}" width="${w.width}" height="${w.height}" rx="14" fill="#ffffff" stroke="#fda4af" stroke-width="2"/><rect x="${w.x}" y="${w.y}" width="${w.width}" height="36" rx="14" fill="#fff1f2"/><text x="${w.x + 16}" y="${w.y + 23}" font-family="sans-serif" font-size="12" font-weight="700" fill="#be123c">${escapeXml(q.slice(0, 40))}</text><rect x="${w.x + 16}" y="${w.y + 54}" width="${Math.max(60, Math.round((w.width - 32) * 0.72))}" height="20" rx="6" fill="#ffe4e6"/><rect x="${w.x + 16}" y="${w.y + 84}" width="${Math.max(40, Math.round((w.width - 32) * 0.45))}" height="20" rx="6" fill="#fecdd3"/></g>`
      );
    } else if (w.type === "flow") {
      elements.push(
        `<g><rect x="${w.x}" y="${w.y}" width="${w.width}" height="${w.height}" rx="14" fill="#ffffff" stroke="#c4b5fd" stroke-width="2"/><rect x="${w.x}" y="${w.y}" width="${w.width}" height="36" rx="14" fill="#f5f3ff"/><text x="${w.x + 16}" y="${w.y + 23}" font-family="sans-serif" font-size="12" font-weight="700" fill="#6d28d9">AI FLOW · ${escapeXml(w.content || "Step")}</text></g>`
      );
    } else {
      // Structured Memo Formats (prototype, timeline, matrix, journey, talktrack, chart, gantt, artifact)
      elements.push(
        `<g><rect x="${w.x}" y="${w.y}" width="${w.width}" height="${w.height}" rx="16" fill="#ffffff" stroke="#cbd5e1" stroke-width="2"/><rect x="${w.x}" y="${w.y}" width="${w.width}" height="38" rx="16" fill="#f8fafc"/><text x="${w.x + 16}" y="${w.y + 24}" font-family="sans-serif" font-size="13" font-weight="700" fill="#0f172a">[${escapeXml(w.type.toUpperCase())}] ${escapeXml(w.content)}</text></g>`
      );
    }
  }

  const bgRect =
    bgColor === "transparent"
      ? ""
      : `<rect x="${vx}" y="${vy}" width="${vw}" height="${vh}" fill="${bgColor}"/>`;

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${vw}" height="${vh}" viewBox="${vx} ${vy} ${vw} ${vh}">
  <defs>
    <marker id="memo-arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
      <path d="M 0 1 L 10 5 L 0 9 z" fill="#475569"/>
    </marker>
  </defs>
  ${bgRect}
  ${elements.join("\n  ")}
</svg>`;

  return { svg, width: vw, height: vh };
}

function escapeXml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function renderMultilineSvgText(
  raw: string,
  x: number,
  y: number,
  maxWidth: number,
  fontSize: number,
  color: string,
  align: "left" | "center"
): string {
  if (!raw.trim()) return "";
  const approxChars = Math.max(10, Math.floor(maxWidth / (fontSize * 0.56)));
  const lines: string[] = [];
  for (const paragraph of raw.split("\n")) {
    const words = paragraph.split(" ");
    let current = "";
    for (const word of words) {
      if ((current + " " + word).trim().length > approxChars && current) {
        lines.push(current);
        current = word;
      } else {
        current = (current + " " + word).trim();
      }
    }
    lines.push(current);
  }
  const lineHeight = fontSize * 1.35;
  const startY =
    align === "center" ? y - ((lines.length - 1) * lineHeight) / 2 + 4 : y;
  const anchor = align === "center" ? "middle" : "start";

  return `<text x="${x}" y="${startY}" text-anchor="${anchor}" font-family="sans-serif" font-size="${fontSize}" fill="${color}">${lines
    .slice(0, 10)
    .map(
      (ln, idx) =>
        `<tspan x="${x}" dy="${idx === 0 ? 0 : lineHeight}">${escapeXml(ln)}</tspan>`
    )
    .join("")}</text>`;
}
