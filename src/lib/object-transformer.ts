import { generateUuid } from "@/lib/id";
import { evaluateTableCell } from "@/lib/table-formulas";
import type { CanvasWidget } from "@/types/memo";

export interface SelectionMathSummary {
  itemCount: number;
  numericCount: number;
  sum: number;
  avg: number;
  min: number;
  max: number;
  storyPointsSum: number;
  votesSum: number;
}

/**
 * Extracts live Excel-status-bar metrics (Sum, Avg, Min, Max, Story Points, Votes)
 * from any set of selected stickies, shapes, or text objects.
 */
export function computeSelectionMath(
  selected: CanvasWidget[]
): SelectionMathSummary | null {
  if (selected.length < 2) return null;

  const numbers: number[] = [];
  let storyPointsSum = 0;
  let votesSum = 0;

  for (const w of selected) {
    if (w.style.votes && w.style.votes > 0) {
      votesSum += w.style.votes;
    }
    if (w.style.storyPoints !== undefined && w.style.storyPoints !== "") {
      const sp = Number(w.style.storyPoints);
      if (Number.isFinite(sp)) storyPointsSum += sp;
    }

    const txt = (w.content || "").trim();
    if (!txt) continue;
    // Extract standalone numbers or currency values like "$1,250", "Rp 50000", "42.5"
    const matches = txt.match(/(?:Rp|IDR|\$|€|£)?\s*-?\d[\d,]*(?:\.\d+)?/gi);
    if (matches && matches.length > 0) {
      for (const m of matches) {
        const cleaned = m
          .replace(/^(?:Rp|IDR|\$|€|£)\s*/i, "")
          .replace(/,/g, "")
          .trim();
        const num = Number(cleaned);
        if (Number.isFinite(num)) {
          numbers.push(num);
        }
      }
    }
  }

  if (numbers.length === 0 && storyPointsSum === 0 && votesSum === 0) {
    return null;
  }

  const sum = numbers.reduce((acc, n) => acc + n, 0);
  return {
    itemCount: selected.length,
    numericCount: numbers.length,
    sum: Math.round(sum * 100) / 100,
    avg:
      numbers.length > 0
        ? Math.round((sum / numbers.length) * 100) / 100
        : 0,
    min: numbers.length > 0 ? Math.min(...numbers) : 0,
    max: numbers.length > 0 ? Math.max(...numbers) : 0,
    storyPointsSum,
    votesSum,
  };
}

export type TransformTargetKind = "table" | "kanban" | "mindmap" | "gantt";

/**
 * 1-Click converts selected stickies/shapes/text into a structured Table, Kanban, Mind Map, or Gantt!
 */
export function transformStickiesToFormat(
  selected: CanvasWidget[],
  target: TransformTargetKind,
  ctx: {
    boardId: string;
    pageId: string;
    userId: string | null;
    authorName: string;
  }
): CanvasWidget[] {
  const items = selected
    .filter((w) => w.type !== "connector" && w.type !== "frame")
    .sort((a, b) => a.y - b.y || a.x - b.x);
  if (items.length === 0) return [];

  const maxX = Math.max(...items.map((w) => w.x + w.width));
  const minY = Math.min(...items.map((w) => w.y));
  const spawnX = Math.round(maxX + 48);
  const spawnY = Math.round(minY);

  if (target === "table") {
    return [
      {
        id: generateUuid(),
        board_id: ctx.boardId,
        page_id: ctx.pageId,
        parent_frame_id: null,
        type: "table",
        x: spawnX,
        y: spawnY,
        width: 580,
        height: Math.max(280, 120 + items.length * 46),
        rotation: 0,
        z_index: 1,
        content: "Transformed Table",
        style: {
          fill: "#ffffff",
          tableData: {
            columns: [
              { id: "c1", name: "Item", kind: "text" },
              { id: "c2", name: "Owner", kind: "owner" },
              { id: "c3", name: "Points / Votes", kind: "text" },
              { id: "c4", name: "Status", kind: "status" },
            ],
            rows: items.map((it) => ({
              id: generateUuid(),
              c1: (it.content || "Untitled").replace(/\r?\n/g, " "),
              c2: it.author_name || ctx.authorName,
              c3: String(it.style.storyPoints ?? it.style.votes ?? ""),
              c4: "Todo",
            })),
          },
        },
        is_locked: false,
        created_by: ctx.userId,
        author_name: ctx.authorName,
      },
    ];
  }

  if (target === "kanban") {
    const half = Math.ceil(items.length / 2);
    return [
      {
        id: generateUuid(),
        board_id: ctx.boardId,
        page_id: ctx.pageId,
        parent_frame_id: null,
        type: "kanban",
        x: spawnX,
        y: spawnY,
        width: 680,
        height: 340,
        rotation: 0,
        z_index: 1,
        content: "Transformed Kanban",
        style: {
          kanbanData: {
            columns: [
              {
                id: "col-todo",
                title: "To Do",
                color: "#64748b",
                cards: items.slice(0, half).map((it) => ({
                  id: generateUuid(),
                  text: (it.content || "Task").slice(0, 120),
                  tag: it.style.storyPoints ? `${it.style.storyPoints} pt` : "Idea",
                })),
              },
              {
                id: "col-doing",
                title: "In Progress",
                color: "#3859ff",
                cards: items.slice(half).map((it) => ({
                  id: generateUuid(),
                  text: (it.content || "Task").slice(0, 120),
                  tag: "Next",
                })),
              },
              { id: "col-done", title: "Done", color: "#10b981", cards: [] },
            ],
          },
        },
        is_locked: false,
        created_by: ctx.userId,
        author_name: ctx.authorName,
      },
    ];
  }

  if (target === "gantt") {
    const colors = ["#3859ff", "#10b981", "#8b5cf6", "#f59e0b", "#0ea5e9"];
    return [
      {
        id: generateUuid(),
        board_id: ctx.boardId,
        page_id: ctx.pageId,
        parent_frame_id: null,
        type: "gantt",
        x: spawnX,
        y: spawnY,
        width: 760,
        height: Math.max(300, 140 + items.length * 42),
        rotation: 0,
        z_index: 1,
        content: "Transformed Roadmap",
        style: {
          fill: "#ffffff",
          ganttData: {
            startDateIso: new Date().toISOString().slice(0, 10),
            totalDays: Math.max(28, items.length * 5 + 8),
            tasks: items.map((it, idx) => ({
              id: generateUuid(),
              title: (it.content || `Milestone ${idx + 1}`).slice(0, 60),
              lane: idx % 2 === 0 ? "Product" : "Engineering",
              owner: it.author_name || ctx.authorName,
              startDay: idx * 3,
              durationDays: 5,
              progress: 0,
              color: colors[idx % colors.length],
              dependsOnId: null,
            })),
          },
        },
        is_locked: false,
        created_by: ctx.userId,
        author_name: ctx.authorName,
      },
    ];
  }

  // Target: Mind Map
  const rootId = generateUuid();
  const branchColors = ["#3859ff", "#10b981", "#f59e0b", "#ec4899", "#8b5cf6"];
  const out: CanvasWidget[] = [
    {
      id: rootId,
      board_id: ctx.boardId,
      page_id: ctx.pageId,
      parent_frame_id: null,
      type: "shape",
      x: spawnX,
      y: spawnY + Math.max(0, (items.length - 1) * 42),
      width: 210,
      height: 68,
      rotation: 0,
      z_index: 1,
      content: "Central Topic",
      style: {
        variant: "pill",
        fill: "#3859ff",
        stroke: "#2a41b6",
        textColor: "#ffffff",
        fontSize: 15,
        mindMapNode: {
          rootId,
          parentId: null,
          branchColor: "#3859ff",
          direction: "right",
        },
      },
      is_locked: false,
      created_by: ctx.userId,
      author_name: ctx.authorName,
    },
  ];

  items.forEach((it, idx) => {
    const childId = generateUuid();
    const color = branchColors[idx % branchColors.length];
    out.push(
      {
        id: childId,
        board_id: ctx.boardId,
        page_id: ctx.pageId,
        parent_frame_id: null,
        type: "shape",
        x: spawnX + 290,
        y: spawnY + idx * 84,
        width: 210,
        height: 58,
        rotation: 0,
        z_index: idx + 2,
        content: (it.content || `Idea ${idx + 1}`).slice(0, 90),
        style: {
          variant: "rounded",
          fill: "#ffffff",
          stroke: color,
          strokeWidth: 2,
          textColor: "#1c1c1e",
          fontSize: 13,
          mindMapNode: {
            rootId,
            parentId: rootId,
            branchColor: color,
            direction: "right",
          },
        },
        is_locked: false,
        created_by: ctx.userId,
        author_name: ctx.authorName,
      },
      {
        id: generateUuid(),
        board_id: ctx.boardId,
        page_id: ctx.pageId,
        parent_frame_id: null,
        type: "connector",
        x: 0,
        y: 0,
        width: 0,
        height: 0,
        rotation: 0,
        z_index: items.length + idx + 2,
        content: "",
        style: {
          fromId: rootId,
          toId: childId,
          routing: "curved",
          stroke: color,
          strokeWidth: 2,
          endArrowStyle: "none",
          endArrow: false,
        },
        is_locked: false,
        created_by: ctx.userId,
        author_name: ctx.authorName,
      }
    );
  });

  return out;
}

/**
 * 1-Click explodes a Table's rows or a Kanban's cards back into neatly spaced Sticky Notes!
 */
export function explodeFormatToStickies(
  widget: CanvasWidget,
  ctx: {
    boardId: string;
    pageId: string;
    userId: string | null;
    authorName: string;
  }
): CanvasWidget[] {
  const palette = ["#fff9b1", "#dcfce7", "#dbeafe", "#fce7f3", "#ede9fe"];
  const texts: string[] = [];

  if (widget.type === "table" && widget.style.tableData) {
    const td = widget.style.tableData;
    td.rows.forEach((row, rIdx) => {
      const parts = td.columns
        .map((c) => evaluateTableCell(row[c.id] ?? "", td, rIdx).display.trim())
        .filter(Boolean);
      if (parts.length > 0) texts.push(parts.join(" — "));
    });
  } else if (widget.type === "kanban" && widget.style.kanbanData) {
    for (const col of widget.style.kanbanData.columns) {
      for (const card of col.cards) {
        texts.push(`[${col.title}] ${card.text}`);
      }
    }
  } else if (widget.type === "gantt" && widget.style.ganttData) {
    for (const t of widget.style.ganttData.tasks) {
      texts.push(`${t.title} (${t.lane} · ${t.durationDays}d · ${t.progress}%)`);
    }
  }

  return texts.slice(0, 24).map((txt, idx) => {
    const col = idx % 4;
    const row = Math.floor(idx / 4);
    return {
      id: generateUuid(),
      board_id: ctx.boardId,
      page_id: ctx.pageId,
      parent_frame_id: null,
      type: "sticky",
      x: Math.round(widget.x + widget.width + 44 + col * 210),
      y: Math.round(widget.y + row * 190),
      width: 192,
      height: 168,
      rotation: 0,
      z_index: idx + 1,
      content: txt,
      style: {
        fill: palette[idx % palette.length],
        textColor: "#1c1c1e",
        fontSize: 14,
      },
      is_locked: false,
      created_by: ctx.userId,
      author_name: ctx.authorName,
    };
  });
}
