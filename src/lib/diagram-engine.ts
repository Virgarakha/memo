import { generateUuid } from "@/lib/id";
import type {
  DiagramEdgeItem,
  DiagramNodeItem,
  DiagramShapeKind,
  DiagramWidgetData,
} from "@/types/memo";

export interface DiagramShapeCatalogEntry {
  kind: DiagramShapeKind;
  label: string;
  category: "basic" | "flowchart";
  defaultW: number;
  defaultH: number;
}

export const DIAGRAM_SHAPE_CATALOG: DiagramShapeCatalogEntry[] = [
  // Basic Shapes (22 shapes matching Miro Diagram Sidebar)
  { kind: "rect", label: "Rectangle", category: "basic", defaultW: 136, defaultH: 88 },
  { kind: "rounded", label: "Rounded Rectangle", category: "basic", defaultW: 136, defaultH: 88 },
  { kind: "circle", label: "Circle / Oval", category: "basic", defaultW: 108, defaultH: 108 },
  { kind: "triangle", label: "Triangle", category: "basic", defaultW: 120, defaultH: 104 },
  { kind: "diamond", label: "Rhombus / Diamond", category: "basic", defaultW: 148, defaultH: 108 },
  { kind: "callout", label: "Callout / Speech", category: "basic", defaultW: 144, defaultH: 96 },
  { kind: "parallelogram", label: "Parallelogram", category: "basic", defaultW: 144, defaultH: 96 },
  { kind: "star", label: "Star", category: "basic", defaultW: 116, defaultH: 116 },
  { kind: "arrow_right", label: "Right Arrow", category: "basic", defaultW: 140, defaultH: 84 },
  { kind: "arrow_left", label: "Left Arrow", category: "basic", defaultW: 140, defaultH: 84 },
  { kind: "arrow_double", label: "Double Arrow", category: "basic", defaultW: 152, defaultH: 84 },
  { kind: "pentagon", label: "Pentagon", category: "basic", defaultW: 120, defaultH: 112 },
  { kind: "octagon", label: "Octagon", category: "basic", defaultW: 120, defaultH: 112 },
  { kind: "hexagon", label: "Hexagon", category: "basic", defaultW: 144, defaultH: 92 },
  { kind: "subroutine", label: "Subroutine Box", category: "basic", defaultW: 144, defaultH: 88 },
  { kind: "trapezoid", label: "Trapezoid", category: "basic", defaultW: 144, defaultH: 88 },
  { kind: "cloud", label: "Cloud", category: "basic", defaultW: 152, defaultH: 100 },
  { kind: "plus", label: "Cross / Plus", category: "basic", defaultW: 108, defaultH: 108 },
  { kind: "cylinder", label: "Cylinder / Barrel", category: "basic", defaultW: 124, defaultH: 112 },
  { kind: "brace_left", label: "Left Brace {", category: "basic", defaultW: 84, defaultH: 120 },
  { kind: "brace_right", label: "Right Brace }", category: "basic", defaultW: 84, defaultH: 120 },
  { kind: "tag_right", label: "Tag / Label Arrow", category: "basic", defaultW: 144, defaultH: 84 },

  // Flowchart Shapes (16 shapes matching Miro Flowchart Sidebar)
  { kind: "rect", label: "Process", category: "flowchart", defaultW: 156, defaultH: 88 },
  { kind: "diamond", label: "Decision", category: "flowchart", defaultW: 164, defaultH: 112 },
  { kind: "pill", label: "Terminator (Start/End)", category: "flowchart", defaultW: 152, defaultH: 76 },
  { kind: "subroutine", label: "Predefined Process", category: "flowchart", defaultW: 156, defaultH: 88 },
  { kind: "document", label: "Document", category: "flowchart", defaultW: 152, defaultH: 96 },
  { kind: "manual_input", label: "Manual Input", category: "flowchart", defaultW: 152, defaultH: 92 },
  { kind: "hexagon", label: "Preparation", category: "flowchart", defaultW: 156, defaultH: 92 },
  { kind: "parallelogram", label: "Data (Input / Output)", category: "flowchart", defaultW: 156, defaultH: 92 },
  { kind: "cylinder", label: "Database", category: "flowchart", defaultW: 132, defaultH: 112 },
  { kind: "trapezoid", label: "Manual Operation", category: "flowchart", defaultW: 156, defaultH: 88 },
  { kind: "delay", label: "Delay", category: "flowchart", defaultW: 148, defaultH: 88 },
  { kind: "display", label: "Display", category: "flowchart", defaultW: 152, defaultH: 88 },
  { kind: "triangle_down", label: "Merge", category: "flowchart", defaultW: 124, defaultH: 100 },
  { kind: "circle", label: "Connector", category: "flowchart", defaultW: 84, defaultH: 84 },
  { kind: "summing_junction", label: "Summing Junction", category: "flowchart", defaultW: 88, defaultH: 88 },
  { kind: "or_junction", label: "Or Junction", category: "flowchart", defaultW: 88, defaultH: 88 },
];

export interface DiagramColorTheme {
  id: string;
  label: string;
  fill: string;
  stroke: string;
  textColor: string;
}

export const DIAGRAM_COLOR_THEMES: DiagramColorTheme[] = [
  {
    id: "clean",
    label: "Clean White",
    fill: "#ffffff",
    stroke: "#1c1c1e",
    textColor: "#1c1c1e",
  },
  {
    id: "miro_yellow",
    label: "Miro Yellow",
    fill: "#FFE06D",
    stroke: "#CBB333",
    textColor: "#574900",
  },
  {
    id: "miro_cyan",
    label: "Miro Cyan",
    fill: "#9CE6FF",
    stroke: "#4FB1D3",
    textColor: "#1C4657",
  },
  {
    id: "miro_green",
    label: "Miro Lime",
    fill: "#B3E65F",
    stroke: "#84AC43",
    textColor: "#2F440B",
  },
  {
    id: "indigo",
    label: "Soft Indigo",
    fill: "#eef2ff",
    stroke: "#4262ff",
    textColor: "#1e1b4b",
  },
  {
    id: "coral",
    label: "Soft Coral",
    fill: "#fff1f2",
    stroke: "#e11d48",
    textColor: "#881337",
  },
];

export const DEFAULT_STARTER_MERMAID = `flowchart TD
    classDef general fill:#FFE06D,stroke:#CBB333,color:#574900
    classDef decision fill:#9CE6FF,stroke:#4FB1D3,color:#1C4657
    classDef terminator fill:#B3E65F,stroke:#84AC43,color:#2F440B

    n1(["Mulai"]):::terminator
    n2["Proses Utama"]:::general
    n3{{"Validasi?"}}:::decision
    n4(["Selesai"]):::terminator

    n1 --> n2
    n2 --> n3
    n3 -->|Ya| n4
    n3 -->|Ulangi| n2`;

/**
 * Generates SVG path(s) for any of the 30+ DiagramShapeKind symbols inside a `(0, 0, w, h)` box.
 */
export function buildDiagramShapeSvgPaths(
  shape: DiagramShapeKind,
  w: number,
  h: number,
  pad = 2
): { mainPath: string; overlayPaths?: string[]; fillNone?: boolean } {
  const x0 = pad;
  const y0 = pad;
  const x1 = Math.max(pad + 6, w - pad);
  const y1 = Math.max(pad + 6, h - pad);
  const bw = x1 - x0;
  const bh = y1 - y0;
  const cx = x0 + bw / 2;
  const cy = y0 + bh / 2;

  switch (shape) {
    case "rect":
      return {
        mainPath: `M ${x0} ${y0} H ${x1} V ${y1} H ${x0} Z`,
      };
    case "rounded": {
      const r = Math.min(14, bw / 4, bh / 4);
      return {
        mainPath: `M ${x0 + r} ${y0} H ${x1 - r} Q ${x1} ${y0} ${x1} ${y0 + r} V ${y1 - r} Q ${x1} ${y1} ${x1 - r} ${y1} H ${x0 + r} Q ${x0} ${y1} ${x0} ${y1 - r} V ${y0 + r} Q ${x0} ${y0} ${x0 + r} ${y0} Z`,
      };
    }
    case "pill": {
      const r = Math.min(bw / 2, bh / 2);
      return {
        mainPath: `M ${x0 + r} ${y0} H ${x1 - r} A ${r} ${r} 0 0 1 ${x1 - r} ${y1} H ${x0 + r} A ${r} ${r} 0 0 1 ${x0 + r} ${y0} Z`,
      };
    }
    case "circle": {
      const rx = bw / 2;
      const ry = bh / 2;
      return {
        mainPath: `M ${cx - rx} ${cy} A ${rx} ${ry} 0 1 0 ${cx + rx} ${cy} A ${rx} ${ry} 0 1 0 ${cx - rx} ${cy} Z`,
      };
    }
    case "summing_junction": {
      const rx = bw / 2;
      const ry = bh / 2;
      return {
        mainPath: `M ${cx - rx} ${cy} A ${rx} ${ry} 0 1 0 ${cx + rx} ${cy} A ${rx} ${ry} 0 1 0 ${cx - rx} ${cy} Z`,
        overlayPaths: [
          `M ${cx} ${y0 + 3} V ${y1 - 3}`,
          `M ${x0 + 3} ${cy} H ${x1 - 3}`,
        ],
      };
    }
    case "or_junction": {
      const rx = bw / 2;
      const ry = bh / 2;
      const dx = rx * 0.707;
      const dy = ry * 0.707;
      return {
        mainPath: `M ${cx - rx} ${cy} A ${rx} ${ry} 0 1 0 ${cx + rx} ${cy} A ${rx} ${ry} 0 1 0 ${cx - rx} ${cy} Z`,
        overlayPaths: [
          `M ${cx - dx} ${cy - dy} L ${cx + dx} ${cy + dy}`,
          `M ${cx + dx} ${cy - dy} L ${cx - dx} ${cy + dy}`,
        ],
      };
    }
    case "triangle":
      return {
        mainPath: `M ${cx} ${y0} L ${x1} ${y1} L ${x0} ${y1} Z`,
      };
    case "triangle_down":
      return {
        mainPath: `M ${x0} ${y0} L ${x1} ${y0} L ${cx} ${y1} Z`,
      };
    case "diamond":
      return {
        mainPath: `M ${cx} ${y0} L ${x1} ${cy} L ${cx} ${y1} L ${x0} ${cy} Z`,
      };
    case "parallelogram": {
      const skew = Math.min(24, bw * 0.18);
      return {
        mainPath: `M ${x0 + skew} ${y0} L ${x1} ${y0} L ${x1 - skew} ${y1} L ${x0} ${y1} Z`,
      };
    }
    case "trapezoid": {
      const inset = Math.min(22, bw * 0.16);
      return {
        mainPath: `M ${x0 + inset} ${y0} L ${x1 - inset} ${y0} L ${x1} ${y1} L ${x0} ${y1} Z`,
      };
    }
    case "hexagon": {
      const inset = Math.min(22, bw * 0.16);
      return {
        mainPath: `M ${x0 + inset} ${y0} L ${x1 - inset} ${y0} L ${x1} ${cy} L ${x1 - inset} ${y1} L ${x0 + inset} ${y1} L ${x0} ${cy} Z`,
      };
    }
    case "pentagon":
      return {
        mainPath: `M ${cx} ${y0} L ${x1} ${y0 + bh * 0.38} L ${x0 + bw * 0.82} ${y1} L ${x0 + bw * 0.18} ${y1} L ${x0} ${y0 + bh * 0.38} Z`,
      };
    case "octagon": {
      const kx = bw * 0.28;
      const ky = bh * 0.28;
      return {
        mainPath: `M ${x0 + kx} ${y0} L ${x1 - kx} ${y0} L ${x1} ${y0 + ky} L ${x1} ${y1 - ky} L ${x1 - kx} ${y1} L ${x0 + kx} ${y1} L ${x0} ${y1 - ky} L ${x0} ${y0 + ky} Z`,
      };
    }
    case "subroutine": {
      const bar = Math.min(16, bw * 0.12);
      return {
        mainPath: `M ${x0} ${y0} H ${x1} V ${y1} H ${x0} Z`,
        overlayPaths: [
          `M ${x0 + bar} ${y0} V ${y1}`,
          `M ${x1 - bar} ${y0} V ${y1}`,
        ],
      };
    }
    case "cylinder": {
      const ry = Math.min(14, bh * 0.14);
      const rx = bw / 2;
      return {
        mainPath: `M ${x0} ${y0 + ry} A ${rx} ${ry} 0 0 1 ${x1} ${y0 + ry} V ${y1 - ry} A ${rx} ${ry} 0 0 1 ${x0} ${y1 - ry} Z`,
        overlayPaths: [
          `M ${x0} ${y0 + ry} A ${rx} ${ry} 0 0 0 ${x1} ${y0 + ry}`,
        ],
      };
    }
    case "document": {
      const wave = Math.min(14, bh * 0.15);
      const wy = y1 - wave;
      return {
        mainPath: `M ${x0} ${y0} H ${x1} V ${wy} Q ${x0 + bw * 0.75} ${wy - wave} ${cx} ${wy} T ${x0} ${wy} Z`,
      };
    }
    case "manual_input": {
      const slant = Math.min(18, bh * 0.22);
      return {
        mainPath: `M ${x0} ${y0 + slant} L ${x1} ${y0} V ${y1} H ${x0} Z`,
      };
    }
    case "delay": {
      const r = Math.min(bw * 0.42, bh / 2);
      return {
        mainPath: `M ${x0} ${y0} H ${x1 - r} A ${r} ${bh / 2} 0 0 1 ${x1 - r} ${y1} H ${x0} Z`,
      };
    }
    case "display": {
      const tip = Math.min(24, bw * 0.2);
      const r = Math.min(bw * 0.3, bh / 2);
      return {
        mainPath: `M ${x0 + tip} ${y0} H ${x1 - r} A ${r} ${bh / 2} 0 0 1 ${x1 - r} ${y1} H ${x0 + tip} L ${x0} ${cy} Z`,
      };
    }
    case "callout": {
      const tailH = Math.min(16, bh * 0.2);
      const by = y1 - tailH;
      const r = Math.min(10, bw * 0.1, (by - y0) * 0.2);
      return {
        mainPath: `M ${x0 + r} ${y0} H ${x1 - r} Q ${x1} ${y0} ${x1} ${y0 + r} V ${by - r} Q ${x1} ${by} ${x1 - r} ${by} H ${x0 + bw * 0.38} L ${x0 + bw * 0.2} ${y1} L ${x0 + bw * 0.24} ${by} H ${x0 + r} Q ${x0} ${by} ${x0} ${by - r} V ${y0 + r} Q ${x0} ${y0} ${x0 + r} ${y0} Z`,
      };
    }
    case "star": {
      const pts: string[] = [];
      const outerR = Math.min(bw, bh) / 2;
      const innerR = outerR * 0.42;
      for (let i = 0; i < 10; i++) {
        const rad = ((i * 36 - 90) * Math.PI) / 180;
        const r = i % 2 === 0 ? outerR : innerR;
        pts.push(
          `${i === 0 ? "M" : "L"} ${(cx + Math.cos(rad) * r).toFixed(1)} ${(cy + Math.sin(rad) * r).toFixed(1)}`
        );
      }
      return { mainPath: `${pts.join(" ")} Z` };
    }
    case "arrow_right": {
      const head = Math.min(34, bw * 0.32);
      const sy = bh * 0.24;
      return {
        mainPath: `M ${x0} ${y0 + sy} H ${x1 - head} V ${y0} L ${x1} ${cy} L ${x1 - head} ${y1} V ${y1 - sy} H ${x0} Z`,
      };
    }
    case "arrow_left": {
      const head = Math.min(34, bw * 0.32);
      const sy = bh * 0.24;
      return {
        mainPath: `M ${x1} ${y0 + sy} H ${x0 + head} V ${y0} L ${x0} ${cy} L ${x0 + head} ${y1} V ${y1 - sy} H ${x1} Z`,
      };
    }
    case "arrow_double": {
      const head = Math.min(28, bw * 0.26);
      const sy = bh * 0.26;
      return {
        mainPath: `M ${x0} ${cy} L ${x0 + head} ${y0} V ${y0 + sy} H ${x1 - head} V ${y0} L ${x1} ${cy} L ${x1 - head} ${y1} V ${y1 - sy} H ${x0 + head} V ${y1} Z`,
      };
    }
    case "tag_right": {
      const tip = Math.min(26, bw * 0.22);
      return {
        mainPath: `M ${x0} ${y0} H ${x1 - tip} L ${x1} ${cy} L ${x1 - tip} ${y1} H ${x0} Z`,
      };
    }
    case "plus": {
      const armX = bw * 0.33;
      const armY = bh * 0.33;
      return {
        mainPath: `M ${x0 + armX} ${y0} H ${x1 - armX} V ${y0 + armY} H ${x1} V ${y1 - armY} H ${x1 - armX} V ${y1} H ${x0 + armX} V ${y1 - armY} H ${x0} V ${y0 + armY} H ${x0 + armX} Z`,
      };
    }
    case "cloud":
      return {
        mainPath: `M ${x0 + bw * 0.22} ${y1 - bh * 0.12}
          C ${x0 + bw * 0.04} ${y1 - bh * 0.12}, ${x0} ${cy}, ${x0 + bw * 0.16} ${y0 + bh * 0.36}
          C ${x0 + bw * 0.16} ${y0 + bh * 0.12}, ${x0 + bw * 0.42} ${y0 + bh * 0.04}, ${cx + bw * 0.04} ${y0 + bh * 0.2}
          C ${x0 + bw * 0.68} ${y0 + bh * 0.02}, ${x1 - bw * 0.08} ${y0 + bh * 0.14}, ${x1 - bw * 0.12} ${y0 + bh * 0.4}
          C ${x1 + bw * 0.02} ${y0 + bh * 0.48}, ${x1} ${y1 - bh * 0.12}, ${x1 - bw * 0.2} ${y1 - bh * 0.12} Z`,
      };
    case "brace_left":
      return {
        mainPath: `M ${x1 - bw * 0.15} ${y0} Q ${cx} ${y0} ${cx} ${y0 + bh * 0.18} V ${cy - bh * 0.08} Q ${cx} ${cy} ${x0 + bw * 0.15} ${cy} Q ${cx} ${cy} ${cx} ${cy + bh * 0.08} V ${y1 - bh * 0.18} Q ${cx} ${y1} ${x1 - bw * 0.15} ${y1}`,
        fillNone: true,
      };
    case "brace_right":
      return {
        mainPath: `M ${x0 + bw * 0.15} ${y0} Q ${cx} ${y0} ${cx} ${y0 + bh * 0.18} V ${cy - bh * 0.08} Q ${cx} ${cy} ${x1 - bw * 0.15} ${cy} Q ${cx} ${cy} ${cx} ${cy + bh * 0.08} V ${y1 - bh * 0.18} Q ${cx} ${y1} ${x0 + bw * 0.15} ${y1}`,
        fillNone: true,
      };
    default:
      return {
        mainPath: `M ${x0} ${y0} H ${x1} V ${y1} H ${x0} Z`,
      };
  }
}

export type SideName = "top" | "right" | "bottom" | "left";

export function getDiagramNodeSidePoint(
  node: { x: number; y: number; width: number; height: number },
  side: SideName
): { x: number; y: number; side: SideName } {
  switch (side) {
    case "top":
      return { x: node.x + node.width / 2, y: node.y, side: "top" };
    case "bottom":
      return {
        x: node.x + node.width / 2,
        y: node.y + node.height,
        side: "bottom",
      };
    case "left":
      return { x: node.x, y: node.y + node.height / 2, side: "left" };
    case "right":
    default:
      return {
        x: node.x + node.width,
        y: node.y + node.height / 2,
        side: "right",
      };
  }
}

function offsetDiagramPoint(
  pt: { x: number; y: number; side: SideName },
  dist: number
): { x: number; y: number } {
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

export function buildDiagramEdgeSvgPath(
  fromNode: DiagramNodeItem,
  toNode: DiagramNodeItem,
  edge: DiagramEdgeItem
): {
  path: string;
  start: { x: number; y: number; side: SideName };
  end: { x: number; y: number; side: SideName };
  midX: number;
  midY: number;
} {
  const fcx = fromNode.x + fromNode.width / 2;
  const fcy = fromNode.y + fromNode.height / 2;
  const tcx = toNode.x + toNode.width / 2;
  const tcy = toNode.y + toNode.height / 2;
  const dx = tcx - fcx;
  const dy = tcy - fcy;

  let fromSide: SideName = edge.fromSide ?? "right";
  let toSide: SideName = edge.toSide ?? "left";

  if (!edge.fromSide || !edge.toSide) {
    if (Math.abs(dx) >= Math.abs(dy)) {
      fromSide = edge.fromSide ?? (dx >= 0 ? "right" : "left");
      toSide = edge.toSide ?? (dx >= 0 ? "left" : "right");
    } else {
      fromSide = edge.fromSide ?? (dy >= 0 ? "bottom" : "top");
      toSide = edge.toSide ?? (dy >= 0 ? "top" : "bottom");
    }
  }

  const start = getDiagramNodeSidePoint(fromNode, fromSide);
  const end = getDiagramNodeSidePoint(toNode, toSide);
  const routing = edge.routing ?? "curved";

  if (routing === "straight") {
    return {
      path: `M ${start.x} ${start.y} L ${end.x} ${end.y}`,
      start,
      end,
      midX: (start.x + end.x) / 2,
      midY: (start.y + end.y) / 2,
    };
  }

  if (routing === "elbow") {
    // Handle clean outer loop-back when both sides are left or both are right
    if (fromSide === "right" && toSide === "right") {
      const outerX = Math.max(start.x, end.x) + 48;
      return {
        path: `M ${start.x} ${start.y} L ${outerX} ${start.y} L ${outerX} ${end.y} L ${end.x} ${end.y}`,
        start,
        end,
        midX: outerX,
        midY: (start.y + end.y) / 2,
      };
    }
    if (fromSide === "left" && toSide === "left") {
      const outerX = Math.min(start.x, end.x) - 48;
      return {
        path: `M ${start.x} ${start.y} L ${outerX} ${start.y} L ${outerX} ${end.y} L ${end.x} ${end.y}`,
        start,
        end,
        midX: outerX,
        midY: (start.y + end.y) / 2,
      };
    }
    const midX = (start.x + end.x) / 2;
    const midY = (start.y + end.y) / 2;
    if (fromSide === "left" || fromSide === "right") {
      return {
        path: `M ${start.x} ${start.y} L ${midX} ${start.y} L ${midX} ${end.y} L ${end.x} ${end.y}`,
        start,
        end,
        midX,
        midY,
      };
    }
    return {
      path: `M ${start.x} ${start.y} L ${start.x} ${midY} L ${end.x} ${midY} L ${end.x} ${end.y}`,
      start,
      end,
      midX,
      midY,
    };
  }

  const chord = Math.hypot(end.x - start.x, end.y - start.y);
  const dist = Math.min(130, Math.max(36, chord * 0.42));
  const c1 = offsetDiagramPoint(start, dist);
  const c2 = offsetDiagramPoint(end, dist);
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

// ============================================================================
// MERMAID PARSER -> VISUAL DIAGRAM (SUPPORTS classDef, ALL NODE SHAPES, EDGES)
// ============================================================================

interface ParsedClassStyle {
  fill: string;
  stroke: string;
  textColor: string;
}

interface RawParsedNode {
  id: string;
  text: string;
  shape: DiagramShapeKind;
  classTag?: string;
}

interface RawParsedEdge {
  from: string;
  to: string;
  label?: string;
  dashed: boolean;
}

function parseNodeToken(rawToken: string): RawParsedNode | null {
  let token = rawToken.trim();
  if (!token) return null;

  let classTag: string | undefined;
  const classMatch = token.match(/:::([a-zA-Z0-9_-]+)\s*$/);
  if (classMatch) {
    classTag = classMatch[1];
    token = token.slice(0, classMatch.index).trim();
  }

  const idMatch = token.match(/^([a-zA-Z0-9_.-]+)\s*(.*)$/);
  if (!idMatch) return null;

  const id = idMatch[1];
  const rest = idMatch[2].trim();
  if (!rest) {
    return { id, text: id, shape: "rect", classTag };
  }

  const cleanQuotes = (s: string) =>
    s
      .trim()
      .replace(/^["']|["']$/g, "")
      .replace(/<br\s*\/?>/gi, "\n")
      .trim();

  // Stadium / Terminator: (["Text"]) or ([Text])
  if (rest.startsWith("([") && rest.endsWith("])")) {
    return {
      id,
      text: cleanQuotes(rest.slice(2, -2)),
      shape: "pill",
      classTag,
    };
  }
  // Cylinder Database: [("Text")]
  if (rest.startsWith("[(") && rest.endsWith(")]")) {
    return {
      id,
      text: cleanQuotes(rest.slice(2, -2)),
      shape: "cylinder",
      classTag,
    };
  }
  // Subroutine: [["Text"]]
  if (rest.startsWith("[[") && rest.endsWith("]]")) {
    return {
      id,
      text: cleanQuotes(rest.slice(2, -2)),
      shape: "subroutine",
      classTag,
    };
  }
  // Double Circle: (("Text"))
  if (rest.startsWith("((") && rest.endsWith("))")) {
    return {
      id,
      text: cleanQuotes(rest.slice(2, -2)),
      shape: "circle",
      classTag,
    };
  }
  // Hexagon / Decision: {{"Text"}}
  if (rest.startsWith("{{") && rest.endsWith("}}")) {
    return {
      id,
      text: cleanQuotes(rest.slice(2, -2)),
      shape: "hexagon",
      classTag,
    };
  }
  // Diamond Decision: {"Text"}
  if (rest.startsWith("{") && rest.endsWith("}")) {
    return {
      id,
      text: cleanQuotes(rest.slice(1, -1)),
      shape: "diamond",
      classTag,
    };
  }
  // Parallelogram: [/"Text"/]
  if (rest.startsWith("[/") && rest.endsWith("/]")) {
    return {
      id,
      text: cleanQuotes(rest.slice(2, -2)),
      shape: "parallelogram",
      classTag,
    };
  }
  // Trapezoid: [/"Text"\] or [\"Text"/]
  if (
    (rest.startsWith("[/") && rest.endsWith("\\]")) ||
    (rest.startsWith("[\\") && rest.endsWith("/]"))
  ) {
    return {
      id,
      text: cleanQuotes(rest.slice(2, -2)),
      shape: "trapezoid",
      classTag,
    };
  }
  // Asymmetric Tag: >"Text"]
  if (rest.startsWith(">") && rest.endsWith("]")) {
    return {
      id,
      text: cleanQuotes(rest.slice(1, -1)),
      shape: "tag_right",
      classTag,
    };
  }
  // Rectangle: ["Text"]
  if (rest.startsWith("[") && rest.endsWith("]")) {
    return {
      id,
      text: cleanQuotes(rest.slice(1, -1)),
      shape: "rect",
      classTag,
    };
  }
  // Rounded: ("Text")
  if (rest.startsWith("(") && rest.endsWith(")")) {
    return {
      id,
      text: cleanQuotes(rest.slice(1, -1)),
      shape: "rounded",
      classTag,
    };
  }

  return { id, text: cleanQuotes(rest) || id, shape: "rect", classTag };
}

export function parseMermaidToDiagram(rawCode: string): {
  direction: "TD" | "LR";
  nodes: DiagramNodeItem[];
  edges: DiagramEdgeItem[];
  valid: boolean;
} {
  const lines = rawCode
    .replace(/\r\n/g, "\n")
    .split("\n")
    .map((l) => l.trim())
    .filter((l) => l.length > 0 && !l.startsWith("%%"));

  if (lines.length === 0) {
    return { direction: "TD", nodes: [], edges: [], valid: true };
  }

  let direction: "TD" | "LR" = "TD";
  const classDefs = new Map<string, ParsedClassStyle>([
    [
      "general",
      { fill: "#FFE06D", stroke: "#CBB333", textColor: "#574900" },
    ],
    [
      "decision",
      { fill: "#9CE6FF", stroke: "#4FB1D3", textColor: "#1C4657" },
    ],
    [
      "terminator",
      { fill: "#B3E65F", stroke: "#84AC43", textColor: "#2F440B" },
    ],
  ]);

  const nodesMap = new Map<string, RawParsedNode>();
  const rawEdges: RawParsedEdge[] = [];

  const registerNode = (parsed: RawParsedNode) => {
    const existing = nodesMap.get(parsed.id);
    if (!existing) {
      nodesMap.set(parsed.id, parsed);
      return;
    }
    nodesMap.set(parsed.id, {
      id: parsed.id,
      text:
        parsed.text !== parsed.id ? parsed.text : existing.text,
      shape:
        parsed.shape !== "rect" || existing.shape === "rect"
          ? parsed.shape !== "rect"
            ? parsed.shape
            : existing.shape
          : existing.shape,
      classTag: parsed.classTag ?? existing.classTag,
    });
  };

  for (const line of lines) {
    const headerMatch = line.match(
      /^(?:flowchart|graph)\s+(TD|TB|BT|LR|RL)\b/i
    );
    if (headerMatch) {
      const dirRaw = headerMatch[1].toUpperCase();
      direction = dirRaw === "LR" || dirRaw === "RL" ? "LR" : "TD";
      continue;
    }

    if (/^(?:subgraph|end|direction)\b/i.test(line)) {
      continue;
    }

    const classDefMatch = line.match(/^classDef\s+([a-zA-Z0-9_-]+)\s+(.+)$/i);
    if (classDefMatch) {
      const cName = classDefMatch[1];
      const propsStr = classDefMatch[2];
      const fillM = propsStr.match(/fill\s*:\s*([^,\s;]+)/i);
      const strokeM = propsStr.match(/stroke\s*:\s*([^,\s;]+)/i);
      const colorM = propsStr.match(/(?:^|,)color\s*:\s*([^,\s;]+)/i);
      classDefs.set(cName, {
        fill: fillM?.[1] ?? "#ffffff",
        stroke: strokeM?.[1] ?? "#1c1c1e",
        textColor: colorM?.[1] ?? "#1c1c1e",
      });
      continue;
    }

    const classAssignMatch = line.match(
      /^class\s+([a-zA-Z0-9_,.\s-]+)\s+([a-zA-Z0-9_-]+)\s*;?$/i
    );
    if (classAssignMatch) {
      const ids = classAssignMatch[1]
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);
      const tag = classAssignMatch[2];
      for (const nid of ids) {
        const cur = nodesMap.get(nid);
        if (cur) cur.classTag = tag;
        else nodesMap.set(nid, { id: nid, text: nid, shape: "rect", classTag: tag });
      }
      continue;
    }

    // Check for edge expressions on this line
    // Normalize `-- label -->` and `-. label .->` into `-->|label|` / `-.->|label|`
    const normalizedEdgeLine = line
      .replace(/;\s*$/, "")
      .replace(/--\s*"([^"]+)"\s*-->/g, "-->|$1|")
      .replace(/--\s*([^->|]+?)\s*-->/g, "-->|$1|")
      .replace(/-\.\s*"([^"]+)"\s*\.->/g, "-.->|$1|")
      .replace(/-\.\s*([^.>]+?)\s*\.->/g, "-.->|$1|");

    const arrowRegex = /\s*(==>|-.->|-->|---)\s*(?:\|([^|]*)\|)?\s*/g;
    if (arrowRegex.test(normalizedEdgeLine)) {
      arrowRegex.lastIndex = 0;
      const segments: string[] = [];
      const connectors: Array<{ op: string; label?: string }> = [];
      let lastIdx = 0;
      let m: RegExpExecArray | null;
      while ((m = arrowRegex.exec(normalizedEdgeLine)) !== null) {
        segments.push(normalizedEdgeLine.slice(lastIdx, m.index).trim());
        connectors.push({
          op: m[1],
          label: m[2]?.trim().replace(/^["']|["']$/g, ""),
        });
        lastIdx = m.index + m[0].length;
      }
      segments.push(normalizedEdgeLine.slice(lastIdx).trim());

      for (let i = 0; i < connectors.length; i++) {
        const leftGroup = segments[i]
          .split("&")
          .map((s) => parseNodeToken(s))
          .filter((x): x is RawParsedNode => Boolean(x));
        const rightGroup = segments[i + 1]
          .split("&")
          .map((s) => parseNodeToken(s))
          .filter((x): x is RawParsedNode => Boolean(x));

        leftGroup.forEach(registerNode);
        rightGroup.forEach(registerNode);

        for (const lNode of leftGroup) {
          for (const rNode of rightGroup) {
            rawEdges.push({
              from: lNode.id,
              to: rNode.id,
              label: connectors[i].label || undefined,
              dashed: connectors[i].op === "-.->",
            });
          }
        }
      }
      continue;
    }

    // Standalone node declaration
    const single = parseNodeToken(line.replace(/;\s*$/, ""));
    if (single) {
      registerNode(single);
    }
  }

  const rawNodes = Array.from(nodesMap.values());
  if (rawNodes.length === 0) {
    return { direction, nodes: [], edges: [], valid: false };
  }

  // Topological / BFS Layered Rank Calculation
  const adj = new Map<string, string[]>();
  const inDeg = new Map<string, number>();
  for (const n of rawNodes) {
    adj.set(n.id, []);
    inDeg.set(n.id, 0);
  }
  for (const e of rawEdges) {
    if (!nodesMap.has(e.from) || !nodesMap.has(e.to) || e.from === e.to) continue;
    adj.get(e.from)!.push(e.to);
    inDeg.set(e.to, (inDeg.get(e.to) ?? 0) + 1);
  }

  const rankById = new Map<string, number>();
  const visited = new Set<string>();
  const roots = rawNodes.filter((n) => (inDeg.get(n.id) ?? 0) === 0);
  const startQueue = roots.length > 0 ? roots : [rawNodes[0]];

  const queue: Array<{ id: string; rank: number }> = [];
  for (const r of startQueue) {
    visited.add(r.id);
    rankById.set(r.id, 0);
    queue.push({ id: r.id, rank: 0 });
  }

  while (queue.length > 0) {
    const curr = queue.shift()!;
    for (const nxt of adj.get(curr.id) ?? []) {
      if (!visited.has(nxt)) {
        visited.add(nxt);
        rankById.set(nxt, curr.rank + 1);
        queue.push({ id: nxt, rank: curr.rank + 1 });
      }
    }
  }

  for (const n of rawNodes) {
    if (!rankById.has(n.id)) {
      rankById.set(n.id, 0);
    }
  }

  const layers = new Map<number, RawParsedNode[]>();
  for (const n of rawNodes) {
    const r = rankById.get(n.id) ?? 0;
    const bucket = layers.get(r) ?? [];
    bucket.push(n);
    layers.set(r, bucket);
  }

  const sortedRanks = Array.from(layers.keys()).sort((a, b) => a - b);
  const positionedNodes: DiagramNodeItem[] = [];

  if (direction === "TD") {
    let curY = 80;
    const centerX = 480;
    for (const rk of sortedRanks) {
      const group = layers.get(rk)!;
      const dims = group.map((gn) => {
        const len = gn.text.length;
        const isWideShape =
          gn.shape === "diamond" || gn.shape === "hexagon";
        const w = isWideShape
          ? Math.min(240, Math.max(164, 110 + Math.ceil(len * 2.4)))
          : gn.shape === "pill"
            ? Math.min(200, Math.max(132, 96 + Math.ceil(len * 2.2)))
            : Math.min(230, Math.max(156, 116 + Math.ceil(len * 2.0)));
        const linesEst = Math.max(1, Math.ceil(len / 22));
        const h = isWideShape
          ? Math.max(96, 56 + linesEst * 22)
          : gn.shape === "pill"
            ? 68
            : Math.max(82, 46 + linesEst * 20);
        return { w, h };
      });

      const gapX = 56;
      const rowTotalW =
        dims.reduce((acc, d) => acc + d.w, 0) +
        Math.max(0, group.length - 1) * gapX;
      let curX = centerX - rowTotalW / 2;
      let maxH = 80;

      group.forEach((gn, idx) => {
        const { w, h } = dims[idx];
        maxH = Math.max(maxH, h);
        const autoTag =
          gn.classTag ??
          (gn.shape === "pill"
            ? "terminator"
            : gn.shape === "diamond" || gn.shape === "hexagon"
              ? "decision"
              : "general");
        const style = classDefs.get(autoTag) ?? {
          fill: "#ffffff",
          stroke: "#1c1c1e",
          textColor: "#1c1c1e",
        };
        positionedNodes.push({
          id: gn.id,
          shape: gn.shape,
          x: Math.round(curX),
          y: Math.round(curY),
          width: Math.round(w),
          height: Math.round(h),
          text: gn.text,
          fill: style.fill,
          stroke: style.stroke,
          textColor: style.textColor,
          fontSize: 13,
          classTag: autoTag,
        });
        curX += w + gapX;
      });

      curY += maxH + 54;
    }
  } else {
    let curX = 80;
    const centerY = 300;
    for (const rk of sortedRanks) {
      const group = layers.get(rk)!;
      const dims = group.map((gn) => {
        const len = gn.text.length;
        const w = Math.min(220, Math.max(148, 108 + Math.ceil(len * 2.1)));
        const linesEst = Math.max(1, Math.ceil(len / 20));
        const h = Math.max(78, 46 + linesEst * 20);
        return { w, h };
      });
      const gapY = 48;
      const colTotalH =
        dims.reduce((acc, d) => acc + d.h, 0) +
        Math.max(0, group.length - 1) * gapY;
      let curY = centerY - colTotalH / 2;
      let maxW = 150;

      group.forEach((gn, idx) => {
        const { w, h } = dims[idx];
        maxW = Math.max(maxW, w);
        const autoTag =
          gn.classTag ??
          (gn.shape === "pill"
            ? "terminator"
            : gn.shape === "diamond" || gn.shape === "hexagon"
              ? "decision"
              : "general");
        const style = classDefs.get(autoTag) ?? {
          fill: "#ffffff",
          stroke: "#1c1c1e",
          textColor: "#1c1c1e",
        };
        positionedNodes.push({
          id: gn.id,
          shape: gn.shape,
          x: Math.round(curX),
          y: Math.round(curY),
          width: Math.round(w),
          height: Math.round(h),
          text: gn.text,
          fill: style.fill,
          stroke: style.stroke,
          textColor: style.textColor,
          fontSize: 13,
          classTag: autoTag,
        });
        curY += h + gapY;
      });
      curX += maxW + 76;
    }
  }

  const posMap = new Map(positionedNodes.map((n) => [n.id, n]));
  const edges: DiagramEdgeItem[] = rawEdges
    .filter((e) => posMap.has(e.from) && posMap.has(e.to))
    .map((e, idx) => {
      const fromRank = rankById.get(e.from) ?? 0;
      const toRank = rankById.get(e.to) ?? 0;
      const isBackEdge = toRank <= fromRank && e.from !== e.to;

      if (direction === "TD" && isBackEdge) {
        return {
          id: `e_${idx + 1}`,
          from: e.from,
          to: e.to,
          label: e.label,
          dashed: e.dashed,
          routing: "elbow",
          fromSide: "right",
          toSide: "right",
          endArrow: true,
        };
      }

      return {
        id: `e_${idx + 1}`,
        from: e.from,
        to: e.to,
        label: e.label,
        dashed: e.dashed,
        routing: direction === "TD" ? "elbow" : "curved",
        fromSide: direction === "TD" ? "bottom" : "right",
        toSide: direction === "TD" ? "top" : "left",
        endArrow: true,
      };
    });

  return {
    direction,
    nodes: positionedNodes,
    edges,
    valid: true,
  };
}

// ============================================================================
// VISUAL DIAGRAM -> CLEAN MERMAID CODE SERIALIZER
// ============================================================================

function formatMermaidNodeSyntax(node: DiagramNodeItem, safeId: string): string {
  const escaped = (node.text || safeId)
    .replace(/"/g, "'")
    .replace(/\n+/g, " ")
    .trim();
  const tagSuffix = node.classTag ? `:::${node.classTag}` : "";

  switch (node.shape) {
    case "pill":
      return `${safeId}(["${escaped}"])${tagSuffix}`;
    case "diamond":
      return `${safeId}{"${escaped}"}${tagSuffix}`;
    case "hexagon":
      return `${safeId}{{"${escaped}"}}${tagSuffix}`;
    case "parallelogram":
      return `${safeId}[/"${escaped}"/]${tagSuffix}`;
    case "trapezoid":
      return `${safeId}[/"${escaped}"\\]${tagSuffix}`;
    case "cylinder":
      return `${safeId}[("${escaped}")]${tagSuffix}`;
    case "subroutine":
      return `${safeId}[["${escaped}"]]${tagSuffix}`;
    case "circle":
    case "summing_junction":
    case "or_junction":
      return `${safeId}(("${escaped}"))${tagSuffix}`;
    case "rounded":
      return `${safeId}("${escaped}")${tagSuffix}`;
    default:
      return `${safeId}["${escaped}"]${tagSuffix}`;
  }
}

export function serializeDiagramToMermaid(
  nodes: DiagramNodeItem[],
  edges: DiagramEdgeItem[],
  direction: "TD" | "LR" = "TD"
): string {
  if (nodes.length === 0) return "";

  const lines: string[] = [`flowchart ${direction}`];
  const hasStyledTags = nodes.some((n) => Boolean(n.classTag));

  if (hasStyledTags) {
    lines.push(
      "    classDef general fill:#FFE06D,stroke:#CBB333,color:#574900",
      "    classDef decision fill:#9CE6FF,stroke:#4FB1D3,color:#1C4657",
      "    classDef terminator fill:#B3E65F,stroke:#84AC43,color:#2F440B",
      ""
    );
  }

  const safeIdById = new Map<string, string>();
  nodes.forEach((n, idx) => {
    const valid = /^[a-zA-Z][a-zA-Z0-9_]*$/.test(n.id) ? n.id : `n${idx + 1}`;
    safeIdById.set(n.id, valid);
    lines.push(`    ${formatMermaidNodeSyntax(n, valid)}`);
  });

  if (edges.length > 0) {
    lines.push("");
    for (const e of edges) {
      const f = safeIdById.get(e.from);
      const t = safeIdById.get(e.to);
      if (!f || !t) continue;
      const arrow = e.dashed
        ? "-.->"
        : e.endArrow === false
          ? "---"
          : "-->";
      const lbl = e.label?.trim()
        ? `|${e.label.trim().replace(/\|/g, "/")}|`
        : "";
      lines.push(`    ${f} ${arrow}${lbl} ${t}`);
    }
  }

  return lines.join("\n");
}

export function buildDiagramDataFromAiFlowchart(flowchart: {
  title?: string;
  nodes: Array<{
    id: string;
    label: string;
    variant?: "rounded" | "diamond" | "pill" | "circle";
    color?: string;
  }>;
  edges: Array<{ from: string; to: string; label?: string }>;
}): DiagramWidgetData {
  const lines: string[] = [
    "flowchart TD",
    "    classDef general fill:#FFE06D,stroke:#CBB333,color:#574900",
    "    classDef decision fill:#9CE6FF,stroke:#4FB1D3,color:#1C4657",
    "    classDef terminator fill:#B3E65F,stroke:#84AC43,color:#2F440B",
    "",
  ];

  const idMap = new Map<string, string>();
  flowchart.nodes.forEach((n, idx) => {
    const cleanId = `n${idx + 1}`;
    idMap.set(n.id, cleanId);
    const label = (n.label || cleanId).replace(/"/g, "'").replace(/\n+/g, " ").trim();
    const isFirstOrLast = idx === 0 || idx === flowchart.nodes.length - 1;

    if (n.variant === "pill" || (isFirstOrLast && n.variant !== "diamond")) {
      lines.push(`    ${cleanId}(["${label}"]):::terminator`);
    } else if (n.variant === "diamond") {
      lines.push(`    ${cleanId}{{"${label}"}}:::decision`);
    } else if (n.variant === "circle") {
      lines.push(`    ${cleanId}(("${label}")):::general`);
    } else {
      lines.push(`    ${cleanId}["${label}"]:::general`);
    }
  });

  if (flowchart.edges.length > 0) {
    lines.push("");
    for (const e of flowchart.edges) {
      const f = idMap.get(e.from);
      const t = idMap.get(e.to);
      if (!f || !t) continue;
      const lbl = e.label?.trim()
        ? `|${e.label.trim().replace(/\|/g, "/")}|`
        : "";
      lines.push(`    ${f} -->${lbl} ${t}`);
    }
  } else if (flowchart.nodes.length > 1) {
    lines.push("");
    for (let i = 0; i < flowchart.nodes.length - 1; i++) {
      lines.push(`    n${i + 1} --> n${i + 2}`);
    }
  }

  const mermaidCode = lines.join("\n");
  const parsed = parseMermaidToDiagram(mermaidCode);
  return {
    direction: "TD",
    mermaidCode,
    nodes: parsed.nodes,
    edges: parsed.edges,
  };
}

export function createEmptyDiagramData(): DiagramWidgetData {
  return {
    direction: "TD",
    mermaidCode: "",
    nodes: [],
    edges: [],
  };
}

export function makeDiagramNode(
  shape: DiagramShapeKind,
  x: number,
  y: number,
  theme: { fill: string; stroke: string; textColor: string } = {
    fill: "#ffffff",
    stroke: "#1c1c1e",
    textColor: "#1c1c1e",
  },
  text = ""
): DiagramNodeItem {
  const entry =
    DIAGRAM_SHAPE_CATALOG.find((e) => e.kind === shape) ??
    DIAGRAM_SHAPE_CATALOG[0];
  return {
    id: `node_${generateUuid().slice(0, 8)}`,
    shape,
    x: Math.round(x),
    y: Math.round(y),
    width: entry.defaultW,
    height: entry.defaultH,
    text,
    fill: theme.fill,
    stroke: theme.stroke,
    textColor: theme.textColor,
    fontSize: 15,
  };
}
