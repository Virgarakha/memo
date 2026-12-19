import type { CanvasWidget, FrameAutoLayout } from "@/types/memo";

/**
 * Converts a raw list of freehand stroke points into a smooth cubic Bezier SVG path
 * using Catmull-Rom spline interpolation (Figma/Excalidraw feel).
 */
export function buildSmoothSvgPath(points: Array<[number, number]>): string {
  if (points.length === 0) return "";
  if (points.length === 1) {
    return `M ${points[0][0]} ${points[0][1]} L ${points[0][0] + 0.1} ${points[0][1] + 0.1}`;
  }
  if (points.length === 2) {
    return `M ${points[0][0]} ${points[0][1]} L ${points[1][0]} ${points[1][1]}`;
  }

  // Light distance decimation to remove jitter while preserving sharp turns
  const filtered: Array<[number, number]> = [points[0]];
  for (let i = 1; i < points.length - 1; i++) {
    const prev = filtered[filtered.length - 1];
    const curr = points[i];
    const dist = Math.hypot(curr[0] - prev[0], curr[1] - prev[1]);
    if (dist >= 2.2) {
      filtered.push(curr);
    }
  }
  filtered.push(points[points.length - 1]);

  if (filtered.length < 3) {
    return `M ${filtered[0][0]} ${filtered[0][1]} L ${filtered[filtered.length - 1][0]} ${filtered[filtered.length - 1][1]}`;
  }

  let d = `M ${filtered[0][0].toFixed(1)} ${filtered[0][1].toFixed(1)}`;
  const tension = 0.22;

  for (let i = 0; i < filtered.length - 1; i++) {
    const p0 = filtered[Math.max(0, i - 1)];
    const p1 = filtered[i];
    const p2 = filtered[i + 1];
    const p3 = filtered[Math.min(filtered.length - 1, i + 2)];

    const cp1x = p1[0] + (p2[0] - p0[0]) * tension;
    const cp1y = p1[1] + (p2[1] - p0[1]) * tension;
    const cp2x = p2[0] - (p3[0] - p1[0]) * tension;
    const cp2y = p2[1] - (p3[1] - p1[1]) * tension;

    d += ` C ${cp1x.toFixed(1)} ${cp1y.toFixed(1)}, ${cp2x.toFixed(1)} ${cp2y.toFixed(1)}, ${p2[0].toFixed(1)} ${p2[1].toFixed(1)}`;
  }

  return d;
}

/**
 * Applies Figma-style Horizontal or Vertical Auto-Layout inside a Frame,
 * reflowing children in spatial order (so dragging reorders naturally) and fitting the Frame container.
 */
export function applyFrameAutoLayout(
  frameId: string,
  widgets: CanvasWidget[],
  overrideLayout?: FrameAutoLayout
): { nextWidgets: CanvasWidget[]; changedWidgets: CanvasWidget[] } {
  const frame = widgets.find((w) => w.id === frameId && w.type === "frame");
  if (!frame) return { nextWidgets: widgets, changedWidgets: [] };

  const layout = overrideLayout ?? frame.style.autoLayout;
  if (!layout || layout.mode === "none") {
    return { nextWidgets: widgets, changedWidgets: [] };
  }

  const children = widgets.filter(
    (w) =>
      w.parent_frame_id === frameId &&
      w.type !== "connector" &&
      !w.style.hidden
  );

  if (children.length === 0) {
    return { nextWidgets: widgets, changedWidgets: [] };
  }

  const padding = Math.max(8, frame.style.framePadding ?? 24);
  const gap = Math.max(0, layout.gap ?? 16);
  const align = layout.align ?? "start";
  const isRow = layout.mode === "horizontal";

  // Sort by primary axis so dragging a child left/right or up/down reorders cleanly
  const ordered = [...children].sort((a, b) =>
    isRow ? a.x - b.x || a.y - b.y : a.y - b.y || a.x - b.x
  );

  const maxCross = ordered.reduce(
    (max, c) => Math.max(max, isRow ? c.height : c.width),
    120
  );

  const updates = new Map<string, CanvasWidget>();
  let cursor = (isRow ? frame.x : frame.y) + padding;

  for (const child of ordered) {
    const nextW =
      !isRow && align === "stretch" ? Math.round(maxCross) : child.width;
    const nextH =
      isRow && align === "stretch" ? Math.round(maxCross) : child.height;

    let nextX = child.x;
    let nextY = child.y;

    if (isRow) {
      nextX = Math.round(cursor);
      const baseCross = frame.y + padding;
      if (align === "center") {
        nextY = Math.round(baseCross + (maxCross - nextH) / 2);
      } else if (align === "end") {
        nextY = Math.round(baseCross + (maxCross - nextH));
      } else {
        nextY = Math.round(baseCross);
      }
      cursor += nextW + gap;
    } else {
      nextY = Math.round(cursor);
      const baseCross = frame.x + padding;
      if (align === "center") {
        nextX = Math.round(baseCross + (maxCross - nextW) / 2);
      } else if (align === "end") {
        nextX = Math.round(baseCross + (maxCross - nextW));
      } else {
        nextX = Math.round(baseCross);
      }
      cursor += nextH + gap;
    }

    if (
      nextX !== child.x ||
      nextY !== child.y ||
      nextW !== child.width ||
      nextH !== child.height
    ) {
      updates.set(child.id, {
        ...child,
        x: nextX,
        y: nextY,
        width: nextW,
        height: nextH,
      });
    }
  }

  const totalMain = Math.max(
    180,
    cursor - gap - (isRow ? frame.x : frame.y) + padding
  );
  const totalCross = Math.max(160, maxCross + padding * 2);

  const nextFrameW = Math.round(isRow ? totalMain : totalCross);
  const nextFrameH = Math.round(isRow ? totalCross : totalMain);

  const nextFrame: CanvasWidget = {
    ...frame,
    width: nextFrameW,
    height: nextFrameH,
    style: {
      ...frame.style,
      autoLayout: layout,
    },
  };

  if (
    nextFrame.width !== frame.width ||
    nextFrame.height !== frame.height ||
    overrideLayout
  ) {
    updates.set(frame.id, nextFrame);
  }

  if (updates.size === 0) {
    return { nextWidgets: widgets, changedWidgets: [] };
  }

  const nextWidgets = widgets.map((w) => updates.get(w.id) ?? w);
  return {
    nextWidgets,
    changedWidgets: Array.from(updates.values()),
  };
}

export function resolveWidgetShadowCss(
  shadow?: "none" | "sm" | "md" | "lg"
): string | undefined {
  if (shadow === "none") return "none";
  if (shadow === "sm") return "0 2px 8px rgba(15, 23, 42, 0.08)";
  if (shadow === "md") return "0 10px 26px rgba(15, 23, 42, 0.13)";
  if (shadow === "lg") return "0 20px 44px rgba(15, 23, 42, 0.22)";
  return undefined;
}
