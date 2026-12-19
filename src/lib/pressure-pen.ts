/**
 * Converts a sequence of freehand stroke points + optional pressure values [0.1..1.0]
 * into a smooth tapered closed SVG path for Apple Pencil / Stylus / velocity-tapered ink.
 */
export function buildPressureStrokeSvgPath(
  points: Array<[number, number]>,
  pressures: number[] | undefined,
  baseStrokeWidth: number
): string {
  if (points.length === 0) return "";
  if (points.length === 1) {
    const [x, y] = points[0];
    const r = Math.max(1.2, baseStrokeWidth * 0.55);
    return `M ${(x - r).toFixed(1)} ${y.toFixed(1)} a ${r.toFixed(1)} ${r.toFixed(1)} 0 1 0 ${(r * 2).toFixed(1)} 0 a ${r.toFixed(1)} ${r.toFixed(1)} 0 1 0 ${(-r * 2).toFixed(1)} 0`;
  }

  const leftSide: Array<[number, number]> = [];
  const rightSide: Array<[number, number]> = [];
  const n = points.length;

  for (let i = 0; i < n; i++) {
    const [x, y] = points[i];
    const prev = points[Math.max(0, i - 1)];
    const next = points[Math.min(n - 1, i + 1)];

    let dx = next[0] - prev[0];
    let dy = next[1] - prev[1];
    const len = Math.hypot(dx, dy) || 1;
    dx /= len;
    dy /= len;

    // Perpendicular unit normal
    const nx = -dy;
    const ny = dx;

    // Determine pressure (real stylus pressure OR subtle velocity-based calligraphy taper)
    let p = pressures?.[i];
    if (typeof p !== "number" || !Number.isFinite(p) || p <= 0) {
      const segDist = Math.hypot(
        x - prev[0],
        y - prev[1]
      );
      // Faster strokes = slightly thinner ink; slower = fuller ink
      p = Math.max(0.35, Math.min(1.0, 0.92 - segDist * 0.012));
    }

    // Soft end-cap tapering at first/last 2 points
    const edgeFactor =
      i === 0 || i === n - 1
        ? 0.42
        : i === 1 || i === n - 2
          ? 0.78
          : 1;

    const halfWidth = Math.max(
      0.8,
      baseStrokeWidth * (0.32 + p * 0.78) * edgeFactor
    );

    leftSide.push([x + nx * halfWidth, y + ny * halfWidth]);
    rightSide.push([x - nx * halfWidth, y - ny * halfWidth]);
  }

  const parts: string[] = [];
  parts.push(`M ${leftSide[0][0].toFixed(1)} ${leftSide[0][1].toFixed(1)}`);

  for (let i = 1; i < leftSide.length; i++) {
    const prev = leftSide[i - 1];
    const cur = leftSide[i];
    const mx = ((prev[0] + cur[0]) / 2).toFixed(1);
    const my = ((prev[1] + cur[1]) / 2).toFixed(1);
    parts.push(`Q ${prev[0].toFixed(1)} ${prev[1].toFixed(1)} ${mx} ${my}`);
  }
  const lastL = leftSide[leftSide.length - 1];
  parts.push(`L ${lastL[0].toFixed(1)} ${lastL[1].toFixed(1)}`);

  for (let i = rightSide.length - 1; i >= 0; i--) {
    const cur = rightSide[i];
    if (i === rightSide.length - 1) {
      parts.push(`L ${cur[0].toFixed(1)} ${cur[1].toFixed(1)}`);
    } else {
      const prev = rightSide[i + 1];
      const mx = ((prev[0] + cur[0]) / 2).toFixed(1);
      const my = ((prev[1] + cur[1]) / 2).toFixed(1);
      parts.push(`Q ${prev[0].toFixed(1)} ${prev[1].toFixed(1)} ${mx} ${my}`);
    }
  }
  parts.push("Z");
  return parts.join(" ");
}
