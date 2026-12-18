import { generateUuid } from "@/lib/id";
import { serializeDiagramToMermaid } from "@/lib/diagram-engine";
import type {
  DiagramEdgeItem,
  DiagramNodeItem,
  DiagramWidgetData,
} from "@/types/memo";

interface ParsedSchemaTable {
  name: string;
  columns: Array<{
    name: string;
    type: string;
    isPk: boolean;
    refTable: string | null;
  }>;
}

const TABLE_PALETTES = [
  { fill: "#eef2ff", stroke: "#4f46e5", text: "#1e1b4b" },
  { fill: "#ecfdf5", stroke: "#10b981", text: "#064e3b" },
  { fill: "#fef9c3", stroke: "#ca8a04", text: "#422006" },
  { fill: "#fce7f3", stroke: "#db2777", text: "#500724" },
  { fill: "#e0f2fe", stroke: "#0284c7", text: "#0c4a6e" },
  { fill: "#f3e8ff", stroke: "#9333ea", text: "#3b0764" },
];

/**
 * Parses SQL DDL (`CREATE TABLE ...`) or Prisma (`model User { ... }`) source code
 * into an interactive Miro DiagramWidgetData ERD with tables, typed columns, and FK edges!
 */
export function parseSqlOrPrismaToDiagramData(
  sourceCode: string
): { title: string; diagramData: DiagramWidgetData; tableCount: number } | null {
  const tables: ParsedSchemaTable[] = [];

  // 1. Parse SQL CREATE TABLE statements
  const sqlTableRegex =
    /create\s+table\s+(?:if\s+not\s+exists\s+)?(?:[a-zA-Z0-9_"`.]+\.)?["`]?([a-zA-Z0-9_]+)["`]?\s*\(([\s\S]*?)\)\s*;/gi;
  let match: RegExpExecArray | null;

  while ((match = sqlTableRegex.exec(sourceCode)) !== null) {
    const tableName = match[1];
    const body = match[2];
    const rawLines = body
      .split(/\r?\n/)
      .map((l) => l.replace(/--.*$/, "").trim().replace(/,\s*$/, ""))
      .filter(Boolean);

    const cols: ParsedSchemaTable["columns"] = [];
    for (const line of rawLines) {
      if (
        /^(constraint|primary\s+key|foreign\s+key|unique|check|index|key)\b/i.test(
          line
        )
      ) {
        const tableFkMatch = line.match(
          /foreign\s+key\s*\(\s*["`]?([a-zA-Z0-9_]+)["`]?\s*\)\s*references\s+(?:[a-zA-Z0-9_"`.]+\.)?["`]?([a-zA-Z0-9_]+)["`]?/i
        );
        if (tableFkMatch) {
          const fkCol = cols.find(
            (c) => c.name.toLowerCase() === tableFkMatch[1].toLowerCase()
          );
          if (fkCol) fkCol.refTable = tableFkMatch[2];
        }
        continue;
      }

      const colMatch = line.match(
        /^["`]?([a-zA-Z0-9_]+)["`]?\s+([a-zA-Z0-9_]+(?:\s*\([^)]+\))?)/
      );
      if (!colMatch) continue;
      const colName = colMatch[1];
      const colType = colMatch[2].toLowerCase();
      const isPk = /\bprimary\s+key\b/i.test(line) || colName === "id";
      const refMatch = line.match(
        /\breferences\s+(?:[a-zA-Z0-9_"`.]+\.)?["`]?([a-zA-Z0-9_]+)["`]?/i
      );
      cols.push({
        name: colName,
        type: colType,
        isPk,
        refTable: refMatch ? refMatch[1] : null,
      });
    }

    tables.push({ name: tableName, columns: cols.slice(0, 8) });
  }

  // 2. Also support Prisma `model ModelName { ... }` blocks if no SQL tables matched
  if (tables.length === 0) {
    const prismaRegex = /model\s+([A-Za-z0-9_]+)\s*\{([\s\S]*?)\}/g;
    const rawModels: Array<{ name: string; body: string }> = [];
    while ((match = prismaRegex.exec(sourceCode)) !== null) {
      rawModels.push({ name: match[1], body: match[2] });
    }
    const modelNames = new Set(rawModels.map((m) => m.name));
    for (const m of rawModels) {
      const cols: ParsedSchemaTable["columns"] = [];
      for (const rawLine of m.body.split(/\r?\n/)) {
        const line = rawLine.replace(/\/\/.*$/, "").trim();
        if (!line || line.startsWith("@@")) continue;
        const parts = line.split(/\s+/);
        if (parts.length < 2) continue;
        const fieldName = parts[0];
        const rawType = parts[1].replace(/[?[\]]/g, "");
        const isPk = line.includes("@id");
        const isRelation = modelNames.has(rawType) && !line.includes("[]");
        cols.push({
          name: fieldName,
          type: parts[1],
          isPk,
          refTable: isRelation ? rawType : null,
        });
      }
      tables.push({ name: m.name, columns: cols.slice(0, 8) });
    }
  }

  if (tables.length === 0) return null;

  const colsPerRow = Math.min(3, Math.max(2, Math.ceil(Math.sqrt(tables.length))));
  const nodes: DiagramNodeItem[] = [];
  const nodeIdByTable = new Map<string, string>();

  tables.forEach((tbl, idx) => {
    const colIdx = idx % colsPerRow;
    const rowIdx = Math.floor(idx / colsPerRow);
    const palette = TABLE_PALETTES[idx % TABLE_PALETTES.length];
    const nodeId = `t${idx + 1}`;
    nodeIdByTable.set(tbl.name.toLowerCase(), nodeId);

    const colLines = tbl.columns.map((c) => {
      const badge = c.isPk ? "🔑 " : c.refTable ? "🔗 " : "• ";
      return `${badge}${c.name}: ${c.type}`;
    });
    const labelText = [`[${tbl.name}]`, ...colLines].join("\n");
    const height = Math.max(120, 52 + tbl.columns.length * 20);

    nodes.push({
      id: nodeId,
      shape: "rounded",
      x: 80 + colIdx * 320,
      y: 80 + rowIdx * 250,
      width: 250,
      height,
      text: labelText,
      fill: palette.fill,
      stroke: palette.stroke,
      textColor: palette.text,
      fontSize: 12,
    });
  });

  const edges: DiagramEdgeItem[] = [];
  for (const tbl of tables) {
    const fromId = nodeIdByTable.get(tbl.name.toLowerCase());
    if (!fromId) continue;
    for (const col of tbl.columns) {
      if (!col.refTable) continue;
      const toId = nodeIdByTable.get(col.refTable.toLowerCase());
      if (!toId || toId === fromId) continue;
      edges.push({
        id: generateUuid(),
        from: fromId,
        to: toId,
        label: col.name,
        routing: "curved",
        stroke: "#475569",
        endArrow: true,
      });
    }
  }

  const baseData: DiagramWidgetData = {
    direction: "LR",
    mermaidCode: "",
    nodes,
    edges,
  };
  baseData.mermaidCode = serializeDiagramToMermaid(
    baseData.nodes,
    baseData.edges,
    baseData.direction ?? "LR"
  );

  return {
    title: `ERD Schema (${tables.length} Tables)`,
    diagramData: baseData,
    tableCount: tables.length,
  };
}

export function looksLikeSqlOrPrismaSchema(code: string): boolean {
  return (
    /create\s+table\b/i.test(code) || /\bmodel\s+[A-Z][A-Za-z0-9_]*\s*\{/.test(code)
  );
}
