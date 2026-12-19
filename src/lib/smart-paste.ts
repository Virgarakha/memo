import { generateUuid } from "@/lib/id";
import { parseMermaidToDiagram } from "@/lib/diagram-engine";
import { parseRichEmbedUrl } from "@/lib/embed-utils";
import {
  looksLikeSqlOrPrismaSchema,
  parseSqlOrPrismaToDiagramData,
} from "@/lib/sql-to-diagram";
import {
  buildWidgetsFromCsv,
  buildWidgetsFromMarkdown,
  parseCsvMatrix,
} from "@/lib/file-importers";
import type {
  CanvasWidget,
  DbColumnDef,
  DbColumnType,
} from "@/types/memo";

export interface SmartPasteOptions {
  boardId: string;
  pageId: string;
  originX: number;
  originY: number;
  startZIndex: number;
  userId: string | null;
  authorName: string;
}

export interface SmartPasteResult {
  widgets: CanvasWidget[];
  feedbackLabel: string;
}

const MERMAID_START_RE =
  /^\s*(?:flowchart|graph|sequenceDiagram|classDiagram|stateDiagram(?:-v2)?|erDiagram|gantt|pie|mindmap|journey)\b/i;

const SINGLE_URL_RE = /^https?:\/\/[^\s<>"{}|\\^`[\]]+$/i;

function mapSqlTypeToDbColumnType(rawType: string): DbColumnType {
  const low = rawType.toLowerCase();
  if (low.includes("uuid")) return "uuid";
  if (low.includes("bigint") || low.includes("int8")) return "bigint";
  if (low.includes("int")) return "int";
  if (low.includes("numeric") || low.includes("decimal") || low.includes("float") || low.includes("double")) {
    return "numeric";
  }
  if (low.includes("bool")) return "boolean";
  if (low.includes("json")) return "jsonb";
  if (low.includes("timestamp")) return "timestamptz";
  if (low.includes("date")) return "date";
  return "text";
}

function tryBuildDbTablesFromSql(
  sql: string,
  opts: SmartPasteOptions
): CanvasWidget[] {
  const tableRegex =
    /CREATE\s+TABLE\s+(?:IF\s+NOT\s+EXISTS\s+)?(?:["`]?([a-zA-Z0-9_]+)["`]?\.)?["`]?([a-zA-Z0-9_]+)["`]?\s*\(([\s\S]*?)\);/gi;

  const widgets: CanvasWidget[] = [];
  let match: RegExpExecArray | null;
  let idx = 0;

  while ((match = tableRegex.exec(sql)) !== null && idx < 6) {
    const schemaName = match[1] || "public";
    const tableName = match[2];
    const body = match[3] || "";
    const lines = body
      .split(/\n/)
      .map((l) => l.trim().replace(/,$/, ""))
      .filter(
        (l) =>
          l.length > 0 &&
          !l.startsWith("--") &&
          !/^(PRIMARY\s+KEY|FOREIGN\s+KEY|CONSTRAINT|UNIQUE|CHECK)\b/i.test(l)
      );

    const columns: DbColumnDef[] = [];
    for (const line of lines.slice(0, 14)) {
      const colMatch = line.match(
        /^["`]?([a-zA-Z0-9_]+)["`]?\s+([a-zA-Z0-9_()]+)/
      );
      if (!colMatch) continue;
      const colName = colMatch[1];
      const rawType = colMatch[2];
      const isPk = /\bPRIMARY\s+KEY\b/i.test(line);
      const refMatch = line.match(
        /\bREFERENCES\s+(?:[a-zA-Z0-9_]+\.)?["`]?([a-zA-Z0-9_]+)["`]?/i
      );
      const isFk = Boolean(refMatch);
      const isNullable = !/\bNOT\s+NULL\b/i.test(line) && !isPk;
      const isUnique = /\bUNIQUE\b/i.test(line);

      columns.push({
        id: generateUuid().slice(0, 8),
        name: colName,
        dataType: mapSqlTypeToDbColumnType(rawType),
        isPk,
        isFk,
        isNullable,
        isUnique,
        referencesTable: refMatch?.[1],
      });
    }

    if (columns.length === 0) continue;
    const w = 270;
    const h = Math.max(170, 64 + columns.length * 28);
    const colIdx = idx % 3;
    const rowIdx = Math.floor(idx / 3);
    const accents = ["#3859ff", "#0f766e", "#7c3aed", "#d97706", "#0284c7", "#e11d48"];

    widgets.push({
      id: generateUuid(),
      board_id: opts.boardId,
      page_id: opts.pageId,
      parent_frame_id: null,
      type: "db_table",
      x: Math.round(opts.originX - 135 + colIdx * 310),
      y: Math.round(opts.originY - 90 + rowIdx * 280),
      width: w,
      height: h,
      rotation: 0,
      z_index: opts.startZIndex + idx,
      content: tableName,
      is_locked: false,
      style: {
        fill: "#ffffff",
        stroke: "#d8dce8",
        textColor: "#1c1c1e",
        dbTableData: {
          tableName,
          schemaName,
          accentColor: accents[idx % accents.length],
          columns,
        },
      },
      created_by: opts.userId,
      author_name: opts.authorName,
    });
    idx++;
  }

  return widgets;
}

/**
 * Inspects plain text pasted onto the canvas and automatically upgrades it into
 * the richest native Memo widget (Mermaid Diagram, SQL DB Tables, Rich URL Embed,
 * Interactive CSV Table, or Structured Markdown Doc).
 */
export function buildSmartPasteWidgets(
  rawText: string,
  opts: SmartPasteOptions
): SmartPasteResult | null {
  const text = rawText.trim();
  if (!text) return null;

  // 1. Single URL -> Rich Embed / Bookmark Card
  if (SINGLE_URL_RE.test(text)) {
    const parsed = parseRichEmbedUrl(text);
    if (parsed) {
      const isCompactWeb = parsed.provider === "web";
      const width = isCompactWeb ? 420 : 540;
      const height = isCompactWeb ? 280 : 340;
      const widget: CanvasWidget = {
        id: generateUuid(),
        board_id: opts.boardId,
        page_id: opts.pageId,
        parent_frame_id: null,
        type: "embed",
        x: Math.round(opts.originX - width / 2),
        y: Math.round(opts.originY - height / 2),
        width,
        height,
        rotation: 0,
        z_index: opts.startZIndex,
        content: parsed.title || parsed.rawUrl,
        is_locked: false,
        style: {
          fill: "#ffffff",
          stroke: "#e2e4ea",
          textColor: "#1c1c1e",
          embedData: {
            rawUrl: parsed.rawUrl,
            embedUrl: parsed.embedUrl,
            provider: parsed.provider,
          },
        },
        created_by: opts.userId,
        author_name: opts.authorName,
      };
      return {
        widgets: [widget],
        feedbackLabel: `Smart Paste: Embedded ${parsed.provider.toUpperCase()} link`,
      };
    }
  }

  // 2. Mermaid Diagram Code -> Native Interactive Diagram Card
  if (MERMAID_START_RE.test(text)) {
    const parsed = parseMermaidToDiagram(text);
    if (parsed.nodes.length > 0) {
      const width = 620;
      const height = 420;
      const widget: CanvasWidget = {
        id: generateUuid(),
        board_id: opts.boardId,
        page_id: opts.pageId,
        parent_frame_id: null,
        type: "diagram",
        x: Math.round(opts.originX - width / 2),
        y: Math.round(opts.originY - height / 2),
        width,
        height,
        rotation: 0,
        z_index: opts.startZIndex,
        content: "Mermaid Diagram",
        is_locked: false,
        style: {
          fill: "#ffffff",
          stroke: "#d8dce8",
          textColor: "#1c1c1e",
          diagramData: {
            direction: parsed.direction,
            mermaidCode: text,
            nodes: parsed.nodes,
            edges: parsed.edges,
          },
        },
        created_by: opts.userId,
        author_name: opts.authorName,
      };
      return {
        widgets: [widget],
        feedbackLabel: `Smart Paste: Rendered Mermaid diagram (${parsed.nodes.length} nodes)`,
      };
    }
  }

  // 3. SQL DDL / Prisma Schema -> Native DB Tables (or ERD Diagram)
  if (looksLikeSqlOrPrismaSchema(text)) {
    const dbTables = tryBuildDbTablesFromSql(text, opts);
    if (dbTables.length > 0) {
      return {
        widgets: dbTables,
        feedbackLabel: `Smart Paste: Created ${dbTables.length} visual DB table${dbTables.length === 1 ? "" : "s"}`,
      };
    }
    const parsedErd = parseSqlOrPrismaToDiagramData(text);
    if (parsedErd && parsedErd.diagramData.nodes.length > 0) {
      const width = 640;
      const height = 420;
      const widget: CanvasWidget = {
        id: generateUuid(),
        board_id: opts.boardId,
        page_id: opts.pageId,
        parent_frame_id: null,
        type: "diagram",
        x: Math.round(opts.originX - width / 2),
        y: Math.round(opts.originY - height / 2),
        width,
        height,
        rotation: 0,
        z_index: opts.startZIndex,
        content: parsedErd.title || "Schema ERD",
        is_locked: false,
        style: {
          fill: "#ffffff",
          stroke: "#d8dce8",
          textColor: "#1c1c1e",
          diagramData: parsedErd.diagramData,
        },
        created_by: opts.userId,
        author_name: opts.authorName,
      };
      return {
        widgets: [widget],
        feedbackLabel: `Smart Paste: Generated ERD (${parsedErd.tableCount} tables)`,
      };
    }
  }

  // 4. CSV / TSV Tabular Text -> Native Interactive Table
  const lines = text.split(/\r?\n/).filter((l) => l.trim().length > 0);
  if (lines.length >= 2 && lines.length <= 80) {
    const isTsv = lines.slice(0, 4).every((l) => l.includes("\t"));
    const normalizedCsv = isTsv
      ? lines.map((l) => l.split("\t").map((c) => `"${c.replace(/"/g, '""')}"`).join(",")).join("\n")
      : text;
    const matrix = parseCsvMatrix(normalizedCsv);
    const colCount = matrix[0]?.length ?? 0;
    const consistentCols =
      colCount >= 2 &&
      colCount <= 10 &&
      matrix.slice(1, 5).every((r) => r.length === colCount);

    if (consistentCols) {
      const tableWidgets = buildWidgetsFromCsv(normalizedCsv, "Pasted Table", opts);
      if (tableWidgets.length > 0) {
        return {
          widgets: tableWidgets,
          feedbackLabel: `Smart Paste: Created table (${matrix.length - 1} rows × ${colCount} cols)`,
        };
      }
    }
  }

  // 5. Structured Markdown (# Heading or multi-line checklist/bullets) -> Native Doc Card
  const looksLikeMarkdown =
    /^#{1,3}\s+.+/m.test(text) ||
    (lines.length >= 2 &&
      lines.filter((l) => /^\s*([-*]|\d+\.)\s+/.test(l)).length >= 2);
  if (looksLikeMarkdown) {
    const docWidgets = buildWidgetsFromMarkdown(text, "Pasted Notes", opts);
    if (docWidgets.length > 0) {
      return {
        widgets: docWidgets,
        feedbackLabel: "Smart Paste: Formatted Markdown into Doc card",
      };
    }
  }

  // 6. Plain multi-word text -> Clean Sticky Note
  if (text.length <= 420) {
    const width = 220;
    const height = Math.min(260, Math.max(150, 80 + Math.ceil(text.length / 26) * 20));
    const sticky: CanvasWidget = {
      id: generateUuid(),
      board_id: opts.boardId,
      page_id: opts.pageId,
      parent_frame_id: null,
      type: "sticky",
      x: Math.round(opts.originX - width / 2),
      y: Math.round(opts.originY - height / 2),
      width,
      height,
      rotation: 0,
      z_index: opts.startZIndex,
      content: text,
      is_locked: false,
      style: {
        fill: "#fff9b1",
        textColor: "#1c1c1e",
        fontSize: 15,
      },
      created_by: opts.userId,
      author_name: opts.authorName,
    };
    return {
      widgets: [sticky],
      feedbackLabel: "Pasted text as Sticky Note",
    };
  }

  return null;
}
