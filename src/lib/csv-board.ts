import { generateUuid } from "@/lib/id";
import type {
  CanvasWidget,
  KanbanColumnDef,
  KanbanWidgetData,
  TableColumnDef,
  TableWidgetData,
} from "@/types/memo";

const KANBAN_COLUMN_COLORS = [
  "#64748b",
  "#3b82f6",
  "#f59e0b",
  "#10b981",
  "#8b5cf6",
  "#ec4899",
];

/**
 * Auto-detects delimiter (comma, semicolon for Indonesian/European Excel CSV, or tab for TSV)
 * and parses RFC-4180 CSV/TSV text into a 2D array of trimmed rows.
 */
export function parseCsvOrTsvRows(rawText: string): string[][] {
  const cleaned = rawText.replace(/^\uFEFF/, "").replace(/\r\n/g, "\n").replace(/\r/g, "\n");
  if (!cleaned.trim()) return [];

  const firstLine = cleaned.split("\n")[0] ?? "";
  const tabCount = (firstLine.match(/\t/g) ?? []).length;
  const semiCount = (firstLine.match(/;/g) ?? []).length;
  const commaCount = (firstLine.match(/,/g) ?? []).length;

  const delimiter =
    tabCount > commaCount && tabCount > semiCount
      ? "\t"
      : semiCount > commaCount
        ? ";"
        : ",";

  const rows: string[][] = [];
  let currentRow: string[] = [];
  let currentCell = "";
  let inQuotes = false;

  for (let i = 0; i < cleaned.length; i++) {
    const ch = cleaned[i];
    const next = cleaned[i + 1];

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        currentCell += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        currentCell += ch;
      }
      continue;
    }

    if (ch === '"') {
      inQuotes = true;
      continue;
    }

    if (ch === delimiter) {
      currentRow.push(currentCell.trim());
      currentCell = "";
      continue;
    }

    if (ch === "\n") {
      currentRow.push(currentCell.trim());
      if (currentRow.some((cell) => cell.length > 0)) {
        rows.push(currentRow);
      }
      currentRow = [];
      currentCell = "";
      continue;
    }

    currentCell += ch;
  }

  if (currentCell.length > 0 || currentRow.length > 0) {
    currentRow.push(currentCell.trim());
    if (currentRow.some((cell) => cell.length > 0)) {
      rows.push(currentRow);
    }
  }

  return rows;
}

function inferTableColumnKind(headerName: string): TableColumnDef["kind"] {
  const lower = headerName.toLowerCase();
  if (/\b(status|state|stage|progress|tahap)\b/.test(lower)) return "status";
  if (/\b(priority|prioritas|urgensi|severity)\b/.test(lower)) return "priority";
  if (/\b(owner|assignee|pic|author|penanggung|nama|user)\b/.test(lower)) {
    return "owner";
  }
  return "text";
}

export function buildTableDataFromCsvRows(matrix: string[][]): TableWidgetData {
  const safeMatrix = matrix.slice(0, 80);
  const maxCols = Math.min(
    12,
    Math.max(1, ...safeMatrix.map((r) => r.length))
  );
  const headerRow = safeMatrix[0] ?? [];

  const columns: TableColumnDef[] = Array.from({ length: maxCols }, (_, idx) => {
    const rawHeader = headerRow[idx]?.trim() || `Column ${idx + 1}`;
    return {
      id: `c${idx + 1}`,
      name: rawHeader,
      kind: inferTableColumnKind(rawHeader),
    };
  });

  const dataRows = safeMatrix.slice(1);
  const rows: Array<Record<string, string>> = (
    dataRows.length > 0 ? dataRows : [Array.from({ length: maxCols }, () => "")]
  ).map((r) => {
    const rec: Record<string, string> = { id: generateUuid() };
    columns.forEach((col, cIdx) => {
      rec[col.id] = (r[cIdx] ?? "").trim();
    });
    return rec;
  });

  return { columns, rows };
}

export function buildKanbanDataFromCsvRows(matrix: string[][]): KanbanWidgetData {
  if (matrix.length === 0) {
    return {
      columns: [
        { id: generateUuid(), title: "To Do", color: "#64748b", cards: [] },
        { id: generateUuid(), title: "In Progress", color: "#3b82f6", cards: [] },
        { id: generateUuid(), title: "Done", color: "#10b981", cards: [] },
      ],
    };
  }

  const headers = matrix[0].map((h, i) => h.trim() || `Column ${i + 1}`);
  const statusColIdx = headers.findIndex((h) =>
    /\b(status|stage|state|column|kolom|tahap)\b/i.test(h)
  );
  const titleColIdx = headers.findIndex(
    (h, idx) =>
      idx !== statusColIdx &&
      /\b(task|title|judul|item|fitur|name|nama|pekerjaan|deskripsi)\b/i.test(h)
  );
  const tagColIdx = headers.findIndex(
    (h, idx) =>
      idx !== statusColIdx &&
      idx !== titleColIdx &&
      /\b(priority|prioritas|tag|owner|pic|kategori|label)\b/i.test(h)
  );

  // Mode A: Row-based task list grouped by Status/Stage column
  if (statusColIdx >= 0 && matrix.length > 1) {
    const primaryIdx =
      titleColIdx >= 0 ? titleColIdx : statusColIdx === 0 ? 1 : 0;
    const grouped = new Map<string, Array<{ text: string; tag: string }>>();

    for (const row of matrix.slice(1, 80)) {
      const text = (row[primaryIdx] ?? "").trim();
      if (!text) continue;
      const status = (row[statusColIdx] ?? "").trim() || "To Do";
      const tag =
        tagColIdx >= 0 && row[tagColIdx]?.trim()
          ? row[tagColIdx].trim()
          : "CSV";
      const bucket = grouped.get(status) ?? [];
      bucket.push({ text, tag });
      grouped.set(status, bucket);
    }

    if (grouped.size > 0) {
      const columns: KanbanColumnDef[] = Array.from(grouped.entries())
        .slice(0, 6)
        .map(([colTitle, items], idx) => ({
          id: generateUuid(),
          title: colTitle,
          color: KANBAN_COLUMN_COLORS[idx % KANBAN_COLUMN_COLORS.length],
          cards: items.map((it) => ({
            id: generateUuid(),
            text: it.text,
            tag: it.tag,
          })),
        }));
      return { columns };
    }
  }

  // Mode B: Each CSV column becomes a Kanban column!
  const colCount = Math.min(6, headers.length);
  const columns: KanbanColumnDef[] = Array.from(
    { length: colCount },
    (_, cIdx) => ({
      id: generateUuid(),
      title: headers[cIdx],
      color: KANBAN_COLUMN_COLORS[cIdx % KANBAN_COLUMN_COLORS.length],
      cards: matrix
        .slice(1, 60)
        .map((r) => (r[cIdx] ?? "").trim())
        .filter(Boolean)
        .map((cellText) => ({
          id: generateUuid(),
          text: cellText,
          tag: "Item",
        })),
    })
  );

  return { columns };
}

export function convertTableDataToKanbanData(
  tableData: TableWidgetData
): KanbanWidgetData {
  const headers = tableData.columns.map((c) => c.name);
  const matrix: string[][] = [
    headers,
    ...tableData.rows.map((r) => tableData.columns.map((c) => r[c.id] ?? "")),
  ];
  return buildKanbanDataFromCsvRows(matrix);
}

export function convertKanbanDataToTableData(
  kanbanData: KanbanWidgetData
): TableWidgetData {
  const columns: TableColumnDef[] = [
    { id: "c1", name: "Task / Card", kind: "text" },
    { id: "c2", name: "Tag", kind: "priority" },
    { id: "c3", name: "Status", kind: "status" },
  ];
  const rows: Array<Record<string, string>> = [];
  for (const col of kanbanData.columns) {
    for (const card of col.cards) {
      rows.push({
        id: generateUuid(),
        c1: card.text,
        c2: card.tag || "",
        c3: col.title,
      });
    }
  }
  if (rows.length === 0) {
    rows.push({ id: generateUuid(), c1: "", c2: "", c3: "To Do" });
  }
  return { columns, rows };
}

function escapeCsvCell(val: string): string {
  const str = String(val ?? "");
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function serializeWidgetToCsv(widget: CanvasWidget): string | null {
  if (widget.type === "table" && widget.style.tableData) {
    const td = widget.style.tableData;
    const headerLine = td.columns.map((c) => escapeCsvCell(c.name)).join(",");
    const bodyLines = td.rows.map((r) =>
      td.columns.map((c) => escapeCsvCell(r[c.id] ?? "")).join(",")
    );
    return "\uFEFF" + [headerLine, ...bodyLines].join("\r\n");
  }

  if (widget.type === "kanban" && widget.style.kanbanData) {
    const kd = widget.style.kanbanData;
    const lines = ["Task,Tag,Status"];
    for (const col of kd.columns) {
      for (const card of col.cards) {
        lines.push(
          [
            escapeCsvCell(card.text),
            escapeCsvCell(card.tag || ""),
            escapeCsvCell(col.title),
          ].join(",")
        );
      }
    }
    return "\uFEFF" + lines.join("\r\n");
  }

  return null;
}

export function downloadCsvContent(filename: string, csvText: string) {
  if (typeof document === "undefined") return;
  const cleanName =
    filename
      .trim()
      .replace(/[^a-zA-Z0-9_-]+/g, "-")
      .replace(/^-+|-+$/g, "") || "memo-data";
  const blob = new Blob([csvText], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = cleanName.endsWith(".csv") ? cleanName : `${cleanName}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
