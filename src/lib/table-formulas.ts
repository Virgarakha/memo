import type { TableWidgetData } from "@/types/memo";

/**
 * Parses a numeric value from a table cell string (strips currency symbols, commas, %, spaces).
 */
export function parseNumericCell(raw: string): number | null {
  if (!raw) return null;
  const cleaned = raw
    .trim()
    .replace(/^(?:Rp|IDR|\$|€|£)\s*/i, "")
    .replace(/%$/, "")
    .replace(/,/g, "")
    .trim();
  if (!cleaned) return null;
  const n = Number(cleaned);
  return Number.isFinite(n) ? n : null;
}

function colLettersToIndex(letters: string): number {
  let idx = 0;
  const upper = letters.toUpperCase();
  for (let i = 0; i < upper.length; i++) {
    idx = idx * 26 + (upper.charCodeAt(i) - 64);
  }
  return idx - 1;
}

function formatComputedNumber(n: number): string {
  if (!Number.isFinite(n)) return "#ERR";
  const rounded = Math.round(n * 100) / 100;
  return rounded.toLocaleString("en-US", { maximumFractionDigits: 2 });
}

/**
 * Safely evaluates basic spreadsheet formulas (=SUM, =AVG, =AVERAGE, =COUNT, =MIN, =MAX,
 * and simple binary arithmetic =B1*C1, =B1+B2) without eval() or new Function().
 */
export function evaluateTableCell(
  rawValue: string,
  table: TableWidgetData,
  currentRowIdx?: number,
  depth = 0
): { display: string; numeric: number | null; isFormula: boolean } {
  const trimmed = (rawValue ?? "").trim();
  if (!trimmed.startsWith("=") || depth > 4) {
    return {
      display: rawValue ?? "",
      numeric: parseNumericCell(rawValue ?? ""),
      isFormula: false,
    };
  }

  const expr = trimmed.slice(1).trim();
  if (!expr) {
    return { display: "", numeric: null, isFormula: true };
  }

  const getCellNumber = (colIdx: number, rowIdx: number): number | null => {
    const col = table.columns[colIdx];
    const row = table.rows[rowIdx];
    if (!col || !row) return null;
    const raw = row[col.id] ?? "";
    if (raw.trim().startsWith("=")) {
      return evaluateTableCell(raw, table, rowIdx, depth + 1).numeric;
    }
    return parseNumericCell(raw);
  };

  const resolveRange = (arg: string): number[] => {
    const clean = arg.trim().toUpperCase();

    // Whole column shortcut e.g. B or B:B
    const wholeCol = clean.match(/^([A-Z]+)(?::\1)?$/);
    if (wholeCol) {
      const cIdx = colLettersToIndex(wholeCol[1]);
      const nums: number[] = [];
      for (let r = 0; r < table.rows.length; r++) {
        if (r === currentRowIdx) continue;
        const v = getCellNumber(cIdx, r);
        if (v !== null) nums.push(v);
      }
      return nums;
    }

    // Rectangular range e.g. B1:B6 or A1:C3
    const rangeMatch = clean.match(/^([A-Z]+)(\d+):([A-Z]+)(\d+)$/);
    if (rangeMatch) {
      const c1 = colLettersToIndex(rangeMatch[1]);
      const r1 = Math.max(0, Number(rangeMatch[2]) - 1);
      const c2 = colLettersToIndex(rangeMatch[3]);
      const r2 = Math.max(0, Number(rangeMatch[4]) - 1);
      const nums: number[] = [];
      for (let r = Math.min(r1, r2); r <= Math.max(r1, r2); r++) {
        for (let c = Math.min(c1, c2); c <= Math.max(c1, c2); c++) {
          if (r === currentRowIdx && c1 === c2) continue;
          const v = getCellNumber(c, r);
          if (v !== null) nums.push(v);
        }
      }
      return nums;
    }

    // Single cell e.g. B2
    const cellMatch = clean.match(/^([A-Z]+)(\d+)$/);
    if (cellMatch) {
      const v = getCellNumber(
        colLettersToIndex(cellMatch[1]),
        Math.max(0, Number(cellMatch[2]) - 1)
      );
      return v !== null ? [v] : [];
    }

    const literal = parseNumericCell(clean);
    return literal !== null ? [literal] : [];
  };

  // Aggregate functions: SUM, AVG, AVERAGE, COUNT, MIN, MAX
  const fnMatch = expr.match(/^([A-Za-z]+)\(([^)]*)\)$/);
  if (fnMatch) {
    const fn = fnMatch[1].toUpperCase();
    const args = fnMatch[2]
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    const values = args.flatMap((a) => resolveRange(a));

    if (fn === "SUM") {
      const sum = values.reduce((acc, v) => acc + v, 0);
      return { display: formatComputedNumber(sum), numeric: sum, isFormula: true };
    }
    if (fn === "AVG" || fn === "AVERAGE") {
      if (values.length === 0) {
        return { display: "0", numeric: 0, isFormula: true };
      }
      const avg = values.reduce((acc, v) => acc + v, 0) / values.length;
      return { display: formatComputedNumber(avg), numeric: avg, isFormula: true };
    }
    if (fn === "COUNT") {
      return {
        display: String(values.length),
        numeric: values.length,
        isFormula: true,
      };
    }
    if (fn === "MIN") {
      const min = values.length > 0 ? Math.min(...values) : 0;
      return { display: formatComputedNumber(min), numeric: min, isFormula: true };
    }
    if (fn === "MAX") {
      const max = values.length > 0 ? Math.max(...values) : 0;
      return { display: formatComputedNumber(max), numeric: max, isFormula: true };
    }
  }

  // Simple arithmetic expression with cell refs (e.g. B1*C1, B2+B3-10, B1/C1*100)
  const tokens = expr
    .replace(/\s+/g, "")
    .match(/[A-Z]+\d+|\d+(?:\.\d+)?|[+\-*/]/gi);
  if (tokens && tokens.length >= 1) {
    const resolved: Array<number | string> = [];
    let valid = true;
    for (const tok of tokens) {
      if (/^[+\-*/]$/.test(tok)) {
        resolved.push(tok);
      } else if (/^[A-Za-z]+\d+$/.test(tok)) {
        const m = tok.match(/^([A-Za-z]+)(\d+)$/)!;
        const v = getCellNumber(
          colLettersToIndex(m[1]),
          Math.max(0, Number(m[2]) - 1)
        );
        resolved.push(v ?? 0);
      } else {
        const num = Number(tok);
        if (!Number.isFinite(num)) {
          valid = false;
          break;
        }
        resolved.push(num);
      }
    }

    if (valid && typeof resolved[0] === "number") {
      // Pass 1: * and /
      const pass1: Array<number | string> = [resolved[0]];
      for (let i = 1; i < resolved.length - 1; i += 2) {
        const op = resolved[i];
        const rhs = resolved[i + 1];
        if (typeof rhs !== "number") break;
        if (op === "*" || op === "/") {
          const lhs = pass1.pop() as number;
          pass1.push(op === "*" ? lhs * rhs : rhs === 0 ? 0 : lhs / rhs);
        } else {
          pass1.push(op, rhs);
        }
      }
      // Pass 2: + and -
      let acc = pass1[0] as number;
      for (let i = 1; i < pass1.length - 1; i += 2) {
        const op = pass1[i];
        const rhs = pass1[i + 1];
        if (typeof rhs !== "number") break;
        if (op === "+") acc += rhs;
        else if (op === "-") acc -= rhs;
      }
      return {
        display: formatComputedNumber(acc),
        numeric: acc,
        isFormula: true,
      };
    }
  }

  return { display: "#ERR", numeric: null, isFormula: true };
}

/**
 * Extracts labeled numeric series from a TableWidgetData (automatically evaluating formulas!).
 */
export function extractChartSeriesFromTable(
  table: TableWidgetData,
  labelColId?: string | null,
  valueColId?: string | null
): {
  labelColumnId: string;
  valueColumnId: string;
  points: Array<{ label: string; value: number }>;
} {
  const cols = table.columns;
  if (cols.length === 0) {
    return { labelColumnId: "", valueColumnId: "", points: [] };
  }

  const chosenLabel =
    (labelColId && cols.find((c) => c.id === labelColId)?.id) || cols[0].id;

  // Auto-detect best numeric column if valueColId is not set
  let chosenValue =
    valueColId && cols.find((c) => c.id === valueColId)?.id ? valueColId : "";

  if (!chosenValue) {
    let bestColId = cols[Math.min(1, cols.length - 1)].id;
    let bestCount = -1;
    for (const c of cols) {
      if (c.id === chosenLabel && cols.length > 1) continue;
      let numericCount = 0;
      table.rows.forEach((row, rIdx) => {
        const ev = evaluateTableCell(row[c.id] ?? "", table, rIdx);
        if (ev.numeric !== null) numericCount++;
      });
      if (numericCount > bestCount) {
        bestCount = numericCount;
        bestColId = c.id;
      }
    }
    chosenValue = bestColId;
  }

  const points: Array<{ label: string; value: number }> = [];
  table.rows.forEach((row, rIdx) => {
    const rawLabel = (row[chosenLabel] ?? "").trim();
    const ev = evaluateTableCell(row[chosenValue] ?? "", table, rIdx);
    // Skip aggregate summary rows like "Total" in chart bars when formula references column
    if (
      /^total\b|^summary\b/i.test(rawLabel) &&
      (row[chosenValue] ?? "").trim().startsWith("=")
    ) {
      return;
    }
    if (rawLabel || ev.numeric !== null) {
      points.push({
        label: rawLabel || `Row ${rIdx + 1}`,
        value: ev.numeric ?? 0,
      });
    }
  });

  return {
    labelColumnId: chosenLabel,
    valueColumnId: chosenValue,
    points,
  };
}
