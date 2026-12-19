import { generateUuid } from "@/lib/id";
import type {
  CanvasWidget,
  DocBlockItem,
  ShapeVariant,
  TableColumnDef,
  TableWidgetData,
} from "@/types/memo";

interface ImportBaseOptions {
  boardId: string;
  pageId: string;
  originX: number;
  originY: number;
  startZIndex: number;
  userId?: string | null;
  authorName?: string;
}

/**
 * RFC-4180 compliant CSV parser (supports quoted fields, escaped quotes, embedded commas/newlines)
 */
export function parseCsvMatrix(csvText: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let inQuotes = false;

  const normalized = csvText.replace(/\r\n/g, "\n").replace(/\r/g, "\n");
  for (let i = 0; i < normalized.length; i++) {
    const ch = normalized[i];
    if (inQuotes) {
      if (ch === '"') {
        if (normalized[i + 1] === '"') {
          cell += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        cell += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ",") {
      row.push(cell.trim());
      cell = "";
    } else if (ch === "\n") {
      row.push(cell.trim());
      if (row.some((v) => v.length > 0)) rows.push(row);
      row = [];
      cell = "";
    } else {
      cell += ch;
    }
  }
  row.push(cell.trim());
  if (row.some((v) => v.length > 0)) rows.push(row);
  return rows;
}

function inferColumnKind(header: string): TableColumnDef["kind"] {
  const lower = header.toLowerCase();
  if (/(status|state|stage|progress)/.test(lower)) return "status";
  if (/(priority|severity|impact|urgency)/.test(lower)) return "priority";
  if (/(owner|assignee|lead|author|pic|person)/.test(lower)) return "owner";
  return "text";
}

export function buildWidgetsFromCsv(
  csvText: string,
  fileName: string,
  opts: ImportBaseOptions
): CanvasWidget[] {
  const matrix = parseCsvMatrix(csvText);
  if (matrix.length === 0) return [];

  const headerRow = matrix[0].slice(0, 10);
  const columns: TableColumnDef[] = headerRow.map((h, idx) => ({
    id: `c_${idx + 1}`,
    name: h || `Column ${idx + 1}`,
    kind: inferColumnKind(h || ""),
  }));

  const dataRows = matrix.slice(1, 61).map((r) => {
    const obj: Record<string, string> = {};
    columns.forEach((col, idx) => {
      obj[col.id] = r[idx] ?? "";
    });
    return obj;
  });

  const tableData: TableWidgetData = {
    columns,
    rows:
      dataRows.length > 0
        ? dataRows
        : [
            columns.reduce<Record<string, string>>((acc, col) => {
              acc[col.id] = "";
              return acc;
            }, {}),
          ],
  };

  const title = fileName.replace(/\.csv$/i, "").trim() || "Imported Table";
  const width = Math.min(920, Math.max(460, columns.length * 145 + 60));
  const height = Math.min(620, Math.max(240, 110 + tableData.rows.length * 40));

  return [
    {
      id: generateUuid(),
      board_id: opts.boardId,
      page_id: opts.pageId,
      parent_frame_id: null,
      type: "table",
      x: Math.round(opts.originX - width / 2),
      y: Math.round(opts.originY - height / 2),
      width,
      height,
      rotation: 0,
      z_index: opts.startZIndex,
      content: title,
      is_locked: false,
      style: {
        fill: "#ffffff",
        stroke: "#e2e4ea",
        textColor: "#1c1c1e",
        tableData,
      },
      created_by: opts.userId ?? null,
      author_name: opts.authorName || "Memo User",
    },
  ];
}

export function buildWidgetsFromMarkdown(
  mdText: string,
  fileName: string,
  opts: ImportBaseOptions
): CanvasWidget[] {
  const clean = mdText.replace(/\r\n/g, "\n").trim();
  if (!clean) return [];

  const rawLines = clean.split("\n");
  const titleMatch = clean.match(/^#\s+(.+)$/m);
  const title =
    titleMatch?.[1]?.trim() ||
    fileName.replace(/\.(md|markdown|txt)$/i, "").trim() ||
    "Imported Document";

  const blocks: DocBlockItem[] = [];
  for (const rawLine of rawLines.slice(0, 60)) {
    const line = rawLine.trim();
    if (!line) continue;
    if (titleMatch && line === titleMatch[0].trim()) continue;
    if (/^#{2,6}\s+/.test(line)) {
      blocks.push({
        id: generateUuid().slice(0, 8),
        kind: "heading",
        text: line.replace(/^#{2,6}\s+/, "").trim(),
      });
    } else if (/^[-*]\s*\[( |x|X)\]\s+/.test(line)) {
      const checked = /^[-*]\s*\[[xX]\]/.test(line);
      blocks.push({
        id: generateUuid().slice(0, 8),
        kind: "todo",
        text: line.replace(/^[-*]\s*\[( |x|X)\]\s+/, "").trim(),
        checked,
      });
    } else if (/^>\s+/.test(line)) {
      blocks.push({
        id: generateUuid().slice(0, 8),
        kind: "quote",
        text: line.replace(/^>\s+/, "").trim(),
      });
    } else if (/^---+$/.test(line)) {
      blocks.push({
        id: generateUuid().slice(0, 8),
        kind: "divider",
        text: "",
      });
    } else {
      blocks.push({
        id: generateUuid().slice(0, 8),
        kind: "paragraph",
        text: line.replace(/^[-*]\s+/, "• "),
      });
    }
  }

  if (blocks.length === 0) {
    blocks.push({
      id: generateUuid().slice(0, 8),
      kind: "paragraph",
      text: clean.slice(0, 500),
    });
  }

  const width = 460;
  const height = Math.min(640, Math.max(300, 140 + blocks.length * 34));

  return [
    {
      id: generateUuid(),
      board_id: opts.boardId,
      page_id: opts.pageId,
      parent_frame_id: null,
      type: "doc",
      x: Math.round(opts.originX - width / 2),
      y: Math.round(opts.originY - height / 2),
      width,
      height,
      rotation: 0,
      z_index: opts.startZIndex,
      content: title,
      is_locked: false,
      style: {
        fill: "#ffffff",
        stroke: "#e4e4e0",
        textColor: "#1c1c1e",
        docData: {
          subtitle: `Imported from ${fileName}`,
          blocks,
        },
      },
      created_by: opts.userId ?? null,
      author_name: opts.authorName || "Memo User",
    },
  ];
}

interface ExcalidrawElementLike {
  id?: string;
  type?: string;
  x?: number;
  y?: number;
  width?: number;
  height?: number;
  isDeleted?: boolean;
  strokeColor?: string;
  backgroundColor?: string;
  strokeWidth?: number;
  text?: string;
  fontSize?: number;
  containerId?: string | null;
  points?: Array<[number, number]>;
  startBinding?: { elementId?: string } | null;
  endBinding?: { elementId?: string } | null;
  roundness?: unknown;
}

export function buildWidgetsFromExcalidraw(
  jsonText: string,
  opts: ImportBaseOptions
): CanvasWidget[] {
  const parsed = JSON.parse(jsonText) as {
    type?: string;
    elements?: ExcalidrawElementLike[];
  };
  const elements = Array.isArray(parsed.elements)
    ? parsed.elements.filter((el) => !el.isDeleted)
    : [];
  if (elements.length === 0) return [];

  // Map containerId -> bound text label
  const boundTextByContainer = new Map<string, string>();
  for (const el of elements) {
    if (el.type === "text" && el.containerId && el.text) {
      boundTextByContainer.set(el.containerId, el.text);
    }
  }

  // Compute bounding box to center drop nicely at (originX, originY)
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const el of elements) {
    const ex = Number(el.x ?? 0);
    const ey = Number(el.y ?? 0);
    const ew = Math.abs(Number(el.width ?? 120));
    const eh = Math.abs(Number(el.height ?? 60));
    minX = Math.min(minX, ex);
    minY = Math.min(minY, ey);
    maxX = Math.max(maxX, ex + ew);
    maxY = Math.max(maxY, ey + eh);
  }
  const centerX = Number.isFinite(minX) ? (minX + maxX) / 2 : 0;
  const centerY = Number.isFinite(minY) ? (minY + maxY) / 2 : 0;
  const dx = opts.originX - centerX;
  const dy = opts.originY - centerY;

  const excalidrawToMemoId = new Map<string, string>();
  const widgets: CanvasWidget[] = [];
  let z = opts.startZIndex;

  // Pass 1: Shapes, Text, Freedraw
  for (const el of elements) {
    if (el.type === "text" && el.containerId) continue; // merged into parent shape
    if (el.type === "arrow" || el.type === "line") continue; // pass 2

    const memoId = generateUuid();
    if (el.id) excalidrawToMemoId.set(el.id, memoId);

    const x = Math.round(Number(el.x ?? 0) + dx);
    const y = Math.round(Number(el.y ?? 0) + dy);
    const width = Math.max(40, Math.round(Math.abs(Number(el.width ?? 160))));
    const height = Math.max(32, Math.round(Math.abs(Number(el.height ?? 80))));
    const stroke =
      el.strokeColor && el.strokeColor !== "transparent"
        ? el.strokeColor
        : "#1e1e1e";
    const fill =
      el.backgroundColor && el.backgroundColor !== "transparent"
        ? el.backgroundColor
        : "#ffffff";

    if (el.type === "text") {
      widgets.push({
        id: memoId,
        board_id: opts.boardId,
        page_id: opts.pageId,
        parent_frame_id: null,
        type: "text",
        x,
        y,
        width: Math.max(120, width + 16),
        height: Math.max(36, height + 10),
        rotation: 0,
        z_index: z++,
        content: el.text || "Text",
        is_locked: false,
        style: {
          fill: "transparent",
          stroke: "transparent",
          textColor: stroke,
          fontSize: Math.min(48, Math.max(12, Math.round(el.fontSize ?? 18))),
        },
        created_by: opts.userId ?? null,
        author_name: opts.authorName || "Memo User",
      });
    } else if (
      el.type === "rectangle" ||
      el.type === "ellipse" ||
      el.type === "diamond"
    ) {
      let shape: ShapeVariant = "rect";
      if (el.type === "ellipse") shape = "circle";
      else if (el.type === "diamond") shape = "diamond";
      else if (el.roundness) shape = "rounded";

      widgets.push({
        id: memoId,
        board_id: opts.boardId,
        page_id: opts.pageId,
        parent_frame_id: null,
        type: "shape",
        x,
        y,
        width,
        height,
        rotation: 0,
        z_index: z++,
        content: (el.id ? boundTextByContainer.get(el.id) : "") || "",
        is_locked: false,
        style: {
          variant: shape,
          fill,
          stroke,
          textColor: "#1c1c1e",
          strokeWidth: Math.max(1, Math.min(6, Number(el.strokeWidth ?? 2))),
        },
        created_by: opts.userId ?? null,
        author_name: opts.authorName || "Memo User",
      });
    } else if (el.type === "freedraw" && Array.isArray(el.points) && el.points.length > 1) {
      const pts: Array<[number, number]> = el.points.map(([px, py]) => [
        Math.round(px),
        Math.round(py),
      ]);
      widgets.push({
        id: memoId,
        board_id: opts.boardId,
        page_id: opts.pageId,
        parent_frame_id: null,
        type: "pen",
        x,
        y,
        width: Math.max(16, width),
        height: Math.max(16, height),
        rotation: 0,
        z_index: z++,
        content: "",
        is_locked: false,
        style: {
          stroke,
          strokeWidth: Math.max(2, Math.min(8, Number(el.strokeWidth ?? 3))),
          points: pts,
        },
        created_by: opts.userId ?? null,
        author_name: opts.authorName || "Memo User",
      });
    }
  }

  // Pass 2: Arrows & Lines -> native Connectors
  for (const el of elements) {
    if (el.type !== "arrow" && el.type !== "line") continue;
    const pts = Array.isArray(el.points) && el.points.length >= 2
      ? el.points
      : [
          [0, 0] as [number, number],
          [Number(el.width ?? 140), Number(el.height ?? 0)] as [number, number],
        ];
    const baseX = Number(el.x ?? 0) + dx;
    const baseY = Number(el.y ?? 0) + dy;
    const startPt = pts[0];
    const endPt = pts[pts.length - 1];
    const x1 = Math.round(baseX + startPt[0]);
    const y1 = Math.round(baseY + startPt[1]);
    const x2 = Math.round(baseX + endPt[0]);
    const y2 = Math.round(baseY + endPt[1]);
    const fromId = el.startBinding?.elementId
      ? excalidrawToMemoId.get(el.startBinding.elementId)
      : undefined;
    const toId = el.endBinding?.elementId
      ? excalidrawToMemoId.get(el.endBinding.elementId)
      : undefined;

    widgets.push({
      id: generateUuid(),
      board_id: opts.boardId,
      page_id: opts.pageId,
      parent_frame_id: null,
      type: "connector",
      x: x1,
      y: y1,
      width: Math.max(20, Math.abs(x2 - x1)),
      height: Math.max(20, Math.abs(y2 - y1)),
      rotation: 0,
      z_index: z++,
      content: (el.id ? boundTextByContainer.get(el.id) : "") || "",
      is_locked: false,
      style: {
        stroke:
          el.strokeColor && el.strokeColor !== "transparent"
            ? el.strokeColor
            : "#3b4256",
        strokeWidth: Math.max(1.5, Math.min(5, Number(el.strokeWidth ?? 2))),
        fromId: fromId ?? null,
        toId: toId ?? null,
        endX: x2,
        endY: y2,
        routing: "curved",
        endArrow: el.type === "arrow",
        endArrowStyle: el.type === "arrow" ? "arrow" : "none",
      },
      created_by: opts.userId ?? null,
      author_name: opts.authorName || "Memo User",
    });
  }

  return widgets;
}

export interface ExtractedPdfPage {
  pageNumber: number;
  width: number;
  height: number;
  dataUrl: string;
  blob: Blob | null;
}

/**
 * Dynamically loads pdfjs-dist in the browser and renders up to `maxPages` PDF pages
 * into crisp rasterized canvases ready to be placed onto the Memo board.
 */
export async function extractPdfPagesClient(
  file: File,
  maxPages = 12
): Promise<ExtractedPdfPage[]> {
  const pdfjs = await import("pdfjs-dist");
  // Configure worker using bundled module URL so Next.js/Turbopack serves it reliably
  if (!pdfjs.GlobalWorkerOptions.workerSrc) {
    pdfjs.GlobalWorkerOptions.workerSrc = new URL(
      "pdfjs-dist/build/pdf.worker.min.mjs",
      import.meta.url
    ).toString();
  }

  const buffer = await file.arrayBuffer();
  const loadingTask = pdfjs.getDocument({ data: new Uint8Array(buffer) });
  const pdf = await loadingTask.promise;
  const total = Math.min(pdf.numPages, maxPages);
  const results: ExtractedPdfPage[] = [];

  for (let p = 1; p <= total; p++) {
    const page = await pdf.getPage(p);
    const baseViewport = page.getViewport({ scale: 1 });
    // Target ~840px width for crisp readability without huge payload size
    const targetScale = Math.min(1.8, Math.max(1.0, 840 / Math.max(1, baseViewport.width)));
    const viewport = page.getViewport({ scale: targetScale });

    const canvas = document.createElement("canvas");
    canvas.width = Math.round(viewport.width);
    canvas.height = Math.round(viewport.height);
    const ctx = canvas.getContext("2d");
    if (!ctx) continue;

    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    await page.render({
      canvasContext: ctx,
      viewport,
      canvas,
    }).promise;

    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob((b) => resolve(b), "image/webp", 0.85)
    );
    const dataUrl = canvas.toDataURL("image/jpeg", 0.84);

    // Canvas card display dimensions (max width 360px)
    const cardW = 360;
    const cardH = Math.round((canvas.height / Math.max(1, canvas.width)) * cardW);

    results.push({
      pageNumber: p,
      width: cardW,
      height: cardH,
      dataUrl,
      blob,
    });
  }

  return results;
}
