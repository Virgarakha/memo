import type { CanvasWidget } from "@/types/memo";

export interface SmartAlignmentGuide {
  axis: "vertical" | "horizontal";
  /** World X (for vertical guide) or World Y (for horizontal guide) */
  position: number;
  /** Span start & end along the perpendicular axis for drawing crisp bounded guide lines */
  start: number;
  end: number;
}

export interface SnapCalculationResult {
  snapDx: number;
  snapDy: number;
  guides: SmartAlignmentGuide[];
}

/**
 * Computes real-time Miro Smart Alignment Guides & snap offsets while dragging widget(s).
 * Snaps left/center/right and top/middle/bottom of the dragged bounding box against nearby non-dragged widgets.
 */
export function computeSmartSnapAndGuides(
  draggedBounds: { x: number; y: number; width: number; height: number },
  allWidgets: CanvasWidget[],
  excludedIds: Set<string>,
  thresholdWorldPx = 7
): SnapCalculationResult {
  const candidates = allWidgets.filter(
    (w) =>
      !excludedIds.has(w.id) &&
      w.type !== "connector" &&
      w.type !== "pen" &&
      Math.hypot(
        w.x + w.width / 2 - (draggedBounds.x + draggedBounds.width / 2),
        w.y + w.height / 2 - (draggedBounds.y + draggedBounds.height / 2)
      ) < 2600
  );

  if (candidates.length === 0) {
    return { snapDx: 0, snapDy: 0, guides: [] };
  }

  const dragXs = [
    draggedBounds.x,
    draggedBounds.x + draggedBounds.width / 2,
    draggedBounds.x + draggedBounds.width,
  ];
  const dragYs = [
    draggedBounds.y,
    draggedBounds.y + draggedBounds.height / 2,
    draggedBounds.y + draggedBounds.height,
  ];

  let bestXDiff = thresholdWorldPx + 1;
  let snapDx = 0;
  let matchedXTarget: { pos: number; minY: number; maxY: number } | null = null;

  let bestYDiff = thresholdWorldPx + 1;
  let snapDy = 0;
  let matchedYTarget: { pos: number; minX: number; maxX: number } | null = null;

  for (const cand of candidates) {
    const candXs = [cand.x, cand.x + cand.width / 2, cand.x + cand.width];
    const candYs = [cand.y, cand.y + cand.height / 2, cand.y + cand.height];

    for (const dxVal of dragXs) {
      for (const cxVal of candXs) {
        const diff = cxVal - dxVal;
        const abs = Math.abs(diff);
        if (abs <= thresholdWorldPx && abs < bestXDiff) {
          bestXDiff = abs;
          snapDx = diff;
          matchedXTarget = {
            pos: cxVal,
            minY: Math.min(draggedBounds.y, cand.y) - 24,
            maxY:
              Math.max(
                draggedBounds.y + draggedBounds.height,
                cand.y + cand.height
              ) + 24,
          };
        }
      }
    }

    for (const dyVal of dragYs) {
      for (const cyVal of candYs) {
        const diff = cyVal - dyVal;
        const abs = Math.abs(diff);
        if (abs <= thresholdWorldPx && abs < bestYDiff) {
          bestYDiff = abs;
          snapDy = diff;
          matchedYTarget = {
            pos: cyVal,
            minX: Math.min(draggedBounds.x, cand.x) - 24,
            maxX:
              Math.max(
                draggedBounds.x + draggedBounds.width,
                cand.x + cand.width
              ) + 24,
          };
        }
      }
    }
  }

  const guides: SmartAlignmentGuide[] = [];
  if (matchedXTarget) {
    guides.push({
      axis: "vertical",
      position: Math.round(matchedXTarget.pos),
      start: Math.round(matchedXTarget.minY),
      end: Math.round(matchedXTarget.maxY),
    });
  }
  if (matchedYTarget) {
    guides.push({
      axis: "horizontal",
      position: Math.round(matchedYTarget.pos),
      start: Math.round(matchedYTarget.minX),
      end: Math.round(matchedYTarget.maxX),
    });
  }

  return {
    snapDx: Math.round(snapDx),
    snapDy: Math.round(snapDy),
    guides,
  };
}

export type MultiAlignMode =
  | "left"
  | "center-h"
  | "right"
  | "top"
  | "center-v"
  | "bottom"
  | "distribute-h"
  | "distribute-v"
  | "tidy-grid"
  | "tidy-flow"
  | "tidy-smart";

function computeHierarchicalFlowPositions(
  targets: CanvasWidget[],
  allWidgets: CanvasWidget[],
  minX: number,
  minY: number,
  maxX: number,
  maxY: number
): Map<string, { x: number; y: number }> | null {
  const targetById = new Map(targets.map((t) => [t.id, t]));
  const outgoing = new Map<string, string[]>();
  const inDegree = new Map<string, number>();
  for (const t of targets) {
    outgoing.set(t.id, []);
    inDegree.set(t.id, 0);
  }

  let edgeCount = 0;
  for (const w of allWidgets) {
    if (w.type !== "connector" || !w.style.fromId || !w.style.toId) continue;
    if (
      w.style.fromId !== w.style.toId &&
      targetById.has(w.style.fromId) &&
      targetById.has(w.style.toId)
    ) {
      const list = outgoing.get(w.style.fromId)!;
      if (!list.includes(w.style.toId)) {
        list.push(w.style.toId);
        inDegree.set(w.style.toId, (inDegree.get(w.style.toId) ?? 0) + 1);
        edgeCount++;
      }
    }
  }

  if (edgeCount === 0) return null;

  // Assign layered ranks via longest-path BFS (cycle-safe)
  const rankById = new Map<string, number>();
  const roots = targets
    .filter((t) => (inDegree.get(t.id) ?? 0) === 0)
    .sort((a, b) => a.y - b.y || a.x - b.x);
  const seedQueue = roots.length > 0 ? roots : [targets[0]];

  for (const r of seedQueue) {
    rankById.set(r.id, 0);
  }
  const queue = seedQueue.map((r) => r.id);
  const maxRankCap = targets.length;

  while (queue.length > 0) {
    const cur = queue.shift()!;
    const curRank = rankById.get(cur) ?? 0;
    for (const nxt of outgoing.get(cur) ?? []) {
      const prevRank = rankById.get(nxt);
      const candidateRank = Math.min(maxRankCap, curRank + 1);
      if (prevRank === undefined || candidateRank > prevRank) {
        rankById.set(nxt, candidateRank);
        queue.push(nxt);
      }
    }
  }

  for (const t of targets) {
    if (!rankById.has(t.id)) {
      rankById.set(t.id, 0);
    }
  }

  const layers = new Map<number, CanvasWidget[]>();
  let maxRank = 0;
  for (const t of targets) {
    const r = rankById.get(t.id) ?? 0;
    maxRank = Math.max(maxRank, r);
    const arr = layers.get(r) ?? [];
    arr.push(t);
    layers.set(r, arr);
  }

  const horizontalFlow = maxX - minX > (maxY - minY) * 1.25;
  const rankGap = 72;
  const siblingGap = 36;
  const positions = new Map<string, { x: number; y: number }>();

  if (horizontalFlow) {
    // Left-to-Right DAG flow
    const layerSpans: number[] = [];
    const layerMaxWidths: number[] = [];
    for (let r = 0; r <= maxRank; r++) {
      const group = (layers.get(r) ?? []).sort((a, b) => a.y - b.y);
      layers.set(r, group);
      const span =
        group.reduce((s, w) => s + w.height, 0) +
        Math.max(0, group.length - 1) * siblingGap;
      layerSpans[r] = span;
      layerMaxWidths[r] = group.reduce((m, w) => Math.max(m, w.width), 0);
    }
    const maxSpanH = Math.max(...layerSpans, 1);
    let cursorX = minX;
    for (let r = 0; r <= maxRank; r++) {
      const group = layers.get(r) ?? [];
      let cursorY = minY + (maxSpanH - layerSpans[r]) / 2;
      for (const w of group) {
        positions.set(w.id, {
          x: Math.round(cursorX + (layerMaxWidths[r] - w.width) / 2),
          y: Math.round(cursorY),
        });
        cursorY += w.height + siblingGap;
      }
      cursorX += layerMaxWidths[r] + rankGap;
    }
  } else {
    // Top-to-Bottom DAG flow
    const layerSpans: number[] = [];
    const layerMaxHeights: number[] = [];
    for (let r = 0; r <= maxRank; r++) {
      const group = (layers.get(r) ?? []).sort((a, b) => a.x - b.x);
      layers.set(r, group);
      const span =
        group.reduce((s, w) => s + w.width, 0) +
        Math.max(0, group.length - 1) * siblingGap;
      layerSpans[r] = span;
      layerMaxHeights[r] = group.reduce((m, w) => Math.max(m, w.height), 0);
    }
    const maxSpanW = Math.max(...layerSpans, 1);
    let cursorY = minY;
    for (let r = 0; r <= maxRank; r++) {
      const group = layers.get(r) ?? [];
      let cursorX = minX + (maxSpanW - layerSpans[r]) / 2;
      for (const w of group) {
        positions.set(w.id, {
          x: Math.round(cursorX),
          y: Math.round(cursorY + (layerMaxHeights[r] - w.height) / 2),
        });
        cursorX += w.width + siblingGap;
      }
      cursorY += layerMaxHeights[r] + rankGap;
    }
  }

  return positions;
}

/**
 * Aligns, distributes, or tidies up a set of selected widgets into a clean Miro layout.
 */
export function applyMultiSelectLayout(
  allWidgets: CanvasWidget[],
  selectedIds: string[],
  mode: MultiAlignMode
): CanvasWidget[] {
  const selSet = new Set(selectedIds);
  const targets = allWidgets.filter(
    (w) =>
      selSet.has(w.id) &&
      !w.is_locked &&
      w.type !== "connector" &&
      w.type !== "pen"
  );
  if (targets.length < 2) return allWidgets;

  const minX = Math.min(...targets.map((w) => w.x));
  const maxX = Math.max(...targets.map((w) => w.x + w.width));
  const minY = Math.min(...targets.map((w) => w.y));
  const maxY = Math.max(...targets.map((w) => w.y + w.height));
  const midX = (minX + maxX) / 2;
  const midY = (minY + maxY) / 2;

  const nextPositions = new Map<string, { x: number; y: number }>();

  if (mode === "left") {
    targets.forEach((w) => nextPositions.set(w.id, { x: minX, y: w.y }));
  } else if (mode === "center-h") {
    targets.forEach((w) =>
      nextPositions.set(w.id, { x: Math.round(midX - w.width / 2), y: w.y })
    );
  } else if (mode === "right") {
    targets.forEach((w) =>
      nextPositions.set(w.id, { x: Math.round(maxX - w.width), y: w.y })
    );
  } else if (mode === "top") {
    targets.forEach((w) => nextPositions.set(w.id, { x: w.x, y: minY }));
  } else if (mode === "center-v") {
    targets.forEach((w) =>
      nextPositions.set(w.id, { x: w.x, y: Math.round(midY - w.height / 2) })
    );
  } else if (mode === "bottom") {
    targets.forEach((w) =>
      nextPositions.set(w.id, { x: w.x, y: Math.round(maxY - w.height) })
    );
  } else if (mode === "distribute-h" && targets.length >= 3) {
    const sorted = [...targets].sort((a, b) => a.x - b.x);
    const totalWidths = sorted.reduce((acc, w) => acc + w.width, 0);
    const gap = (maxX - minX - totalWidths) / (sorted.length - 1);
    let cursorX = minX;
    for (const w of sorted) {
      nextPositions.set(w.id, { x: Math.round(cursorX), y: w.y });
      cursorX += w.width + gap;
    }
  } else if (mode === "distribute-v" && targets.length >= 3) {
    const sorted = [...targets].sort((a, b) => a.y - b.y);
    const totalHeights = sorted.reduce((acc, w) => acc + w.height, 0);
    const gap = (maxY - minY - totalHeights) / (sorted.length - 1);
    let cursorY = minY;
    for (const w of sorted) {
      nextPositions.set(w.id, { x: w.x, y: Math.round(cursorY) });
      cursorY += w.height + gap;
    }
  } else if (
    mode === "tidy-grid" ||
    mode === "tidy-flow" ||
    mode === "tidy-smart"
  ) {
    if (mode === "tidy-flow" || mode === "tidy-smart") {
      const flowMap = computeHierarchicalFlowPositions(
        targets,
        allWidgets,
        minX,
        minY,
        maxX,
        maxY
      );
      if (flowMap) {
        flowMap.forEach((pos, id) => nextPositions.set(id, pos));
      }
    }

    if (nextPositions.size === 0) {
      // Miro "Tidy Up" 1-Click Auto-Grid!
      const cols = Math.max(2, Math.ceil(Math.sqrt(targets.length)));
      const avgH =
        targets.reduce((acc, w) => acc + w.height, 0) / targets.length;
      const rowBucketSize = Math.max(60, avgH * 0.65);

      const sorted = [...targets].sort((a, b) => {
        const rowA = Math.round((a.y - minY) / rowBucketSize);
        const rowB = Math.round((b.y - minY) / rowBucketSize);
        if (rowA !== rowB) return rowA - rowB;
        return a.x - b.x;
      });

      const gap = 24;
      const colWidths: number[] = Array(cols).fill(0);
      const numRows = Math.ceil(sorted.length / cols);
      const rowHeights: number[] = Array(numRows).fill(0);

      sorted.forEach((w, idx) => {
        const c = idx % cols;
        const r = Math.floor(idx / cols);
        colWidths[c] = Math.max(colWidths[c], w.width);
        rowHeights[r] = Math.max(rowHeights[r], w.height);
      });

      const colOffsets: number[] = [];
      let accX = minX;
      for (let c = 0; c < cols; c++) {
        colOffsets.push(accX);
        accX += colWidths[c] + gap;
      }

      const rowOffsets: number[] = [];
      let accY = minY;
      for (let r = 0; r < numRows; r++) {
        rowOffsets.push(accY);
        accY += rowHeights[r] + gap;
      }

      sorted.forEach((w, idx) => {
        const c = idx % cols;
        const r = Math.floor(idx / cols);
        nextPositions.set(w.id, {
          x: Math.round(colOffsets[c]),
          y: Math.round(rowOffsets[r]),
        });
      });
    }
  }

  if (nextPositions.size === 0) return allWidgets;

  return allWidgets.map((w) => {
    const pos = nextPositions.get(w.id);
    return pos ? { ...w, x: pos.x, y: pos.y } : w;
  });
}

/**
 * Expands a single clicked widget ID into all members of its group (if `style.groupId` is set).
 */
export function expandSelectionWithGroups(
  allWidgets: CanvasWidget[],
  seedIds: string[]
): string[] {
  const result = new Set(seedIds);
  const groupIds = new Set<string>();

  for (const w of allWidgets) {
    if (result.has(w.id) && w.style.groupId) {
      groupIds.add(w.style.groupId);
    }
  }

  if (groupIds.size === 0) return Array.from(result);

  for (const w of allWidgets) {
    if (w.style.groupId && groupIds.has(w.style.groupId)) {
      result.add(w.id);
    }
  }
  return Array.from(result);
}
