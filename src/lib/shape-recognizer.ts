import type { ShapeVariant } from "@/types/memo";

export type RecognizedStrokeResult =
  | {
      kind: "shape";
      variant: ShapeVariant;
      x: number;
      y: number;
      width: number;
      height: number;
    }
  | {
      kind: "connector";
      startX: number;
      startY: number;
      endX: number;
      endY: number;
    };

/**
 * Pure geometric hand-drawn stroke recognizer.
 * Detects straight arrows/lines, circles/ellipses, diamonds, and rounded rectangles
 * from raw canvas world points in < 1ms with zero external dependencies.
 */
export function recognizeHandDrawnStroke(
  worldPoints: Array<[number, number]>
): RecognizedStrokeResult | null {
  if (worldPoints.length < 5) return null;

  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  let pathLength = 0;

  for (let i = 0; i < worldPoints.length; i++) {
    const [px, py] = worldPoints[i];
    minX = Math.min(minX, px);
    minY = Math.min(minY, py);
    maxX = Math.max(maxX, px);
    maxY = Math.max(maxY, py);
    if (i > 0) {
      const [prevX, prevY] = worldPoints[i - 1];
      pathLength += Math.hypot(px - prevX, py - prevY);
    }
  }

  const width = maxX - minX;
  const height = maxY - minY;
  const diag = Math.hypot(width, height);
  if (diag < 28 || pathLength < 30) return null;

  const start = worldPoints[0];
  const end = worldPoints[worldPoints.length - 1];
  const startEndDist = Math.hypot(end[0] - start[0], end[1] - start[1]);

  // 1. Straight line / arrow detection (open stroke with high straightness)
  const straightness = startEndDist / Math.max(1, pathLength);
  if (straightness > 0.86 && startEndDist >= 42) {
    return {
      kind: "connector",
      startX: Math.round(start[0]),
      startY: Math.round(start[1]),
      endX: Math.round(end[0]),
      endY: Math.round(end[1]),
    };
  }

  // 2. Closed shape detection (start and end points relatively close compared to perimeter)
  const isClosed =
    startEndDist < Math.max(36, diag * 0.42) && width >= 28 && height >= 28;
  if (!isClosed) return null;

  const cx = (minX + maxX) / 2;
  const cy = (minY + maxY) / 2;
  const rx = Math.max(1, width / 2);
  const ry = Math.max(1, height / 2);

  // Measure normalized distance to ideal ellipse (1.0 on boundary), diamond (L1 = 1.0), and rectangle (L_inf = 1.0)
  let ellipseErrSum = 0;
  let diamondErrSum = 0;
  let rectErrSum = 0;

  for (const [px, py] of worldPoints) {
    const nx = Math.abs(px - cx) / rx;
    const ny = Math.abs(py - cy) / ry;

    const rEllipse = Math.hypot(nx, ny);
    const rDiamond = nx + ny;
    const rRect = Math.max(nx, ny);

    ellipseErrSum += Math.abs(rEllipse - 1);
    diamondErrSum += Math.abs(rDiamond - 1);
    rectErrSum += Math.abs(rRect - 1);
  }

  const n = worldPoints.length;
  const ellipseErr = ellipseErrSum / n;
  const diamondErr = diamondErrSum / n;
  const rectErr = rectErrSum / n;

  const bestErr = Math.min(ellipseErr, diamondErr, rectErr);
  // Require reasonable confidence so freehand doodles aren't hijacked
  if (bestErr > 0.24) return null;

  let variant: ShapeVariant = "rounded";
  if (ellipseErr <= diamondErr && ellipseErr <= rectErr) {
    variant = "circle";
  } else if (diamondErr < rectErr && diamondErr < ellipseErr * 0.96) {
    variant = "diamond";
  } else {
    variant = "rounded";
  }

  return {
    kind: "shape",
    variant,
    x: Math.round(minX),
    y: Math.round(minY),
    width: Math.max(64, Math.round(width)),
    height: Math.max(48, Math.round(height)),
  };
}
