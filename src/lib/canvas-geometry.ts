import type { CanvasWidget, ConnectorRouting } from "@/types/memo";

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
    const emptySvg = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="720" viewBox="0 0 1200 720"><rect width="1200" height="720" fill="${bgColor}"/><text x="600" y="360" text-anchor="middle" font-family="sans-serif" font-size="20" fill="#64748b">${escapeXml(title)} (Empty Board)</text></svg>`;
    return { svg: emptySvg, width: 1200, height: 720 };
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
    } else {
      // Structured Miro Formats (table, kanban, doc, prototype, timeline, matrix, journey, engage, talktrack, flow)
      elements.push(
        `<g><rect x="${w.x}" y="${w.y}" width="${w.width}" height="${w.height}" rx="16" fill="#ffffff" stroke="#cbd5e1" stroke-width="2"/><rect x="${w.x}" y="${w.y}" width="${w.width}" height="38" rx="16" fill="#f8fafc"/><text x="${w.x + 16}" y="${w.y + 24}" font-family="sans-serif" font-size="13" font-weight="700" fill="#0f172a">[${escapeXml(w.type.toUpperCase())}] ${escapeXml(w.content)}</text></g>`
      );
    }
  }

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${vw}" height="${vh}" viewBox="${vx} ${vy} ${vw} ${vh}">
  <defs>
    <marker id="memo-arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
      <path d="M 0 1 L 10 5 L 0 9 z" fill="#475569"/>
    </marker>
  </defs>
  <rect x="${vx}" y="${vy}" width="${vw}" height="${vh}" fill="${bgColor}"/>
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
