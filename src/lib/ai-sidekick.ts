import { buildDiagramDataFromAiFlowchart } from "@/lib/diagram-engine";
import { generateUuid } from "@/lib/id";
import type { CanvasWidget } from "@/types/memo";

export type SidekickPersonaId =
  | "copilot"
  | "product"
  | "ux"
  | "architect";

export interface SidekickWidgetInPlaceUpdate {
  targetId?: string;
  mode?: "replace" | "append";
  text?: string;
  fill?: string;
  doc?: SidekickCanvasDrop["doc"];
  table?: SidekickCanvasDrop["table"];
  kanban?: SidekickCanvasDrop["kanban"];
}

export interface SelectedTargetMeta {
  id: string;
  type: CanvasWidget["type"];
  content: string;
  variant?: string;
}

export interface SidekickCanvasDrop {
  autoInsert: boolean;
  summaryTitle: string;
  kind:
    | "update_selected"
    | "text"
    | "shape"
    | "stickies"
    | "flowchart"
    | "table"
    | "kanban"
    | "doc"
    | "matrix"
    | "timeline"
    | "journey"
    | "prototype"
    | "slides";
  updates?: SidekickWidgetInPlaceUpdate[];
  textBlock?: {
    text: string;
    fontSize?: number;
  };
  shapeBlock?: {
    text: string;
    variant?: "rounded" | "rect" | "pill" | "circle" | "diamond";
    fill?: string;
  };
  stickies?: Array<{ text: string; color?: string }>;
  flowchart?: {
    title: string;
    nodes: Array<{
      id: string;
      label: string;
      variant?: "rounded" | "diamond" | "pill" | "circle";
      color?: string;
    }>;
    edges: Array<{ from: string; to: string; label?: string }>;
  };
  table?: {
    title: string;
    columns: Array<{
      name: string;
      kind: "text" | "status" | "priority" | "owner";
    }>;
    rows: Array<string[]>;
  };
  kanban?: {
    title: string;
    columns: Array<{
      title: string;
      cards: Array<{ text: string; tag?: string }>;
    }>;
  };
  doc?: {
    title: string;
    subtitle?: string;
    blocks: Array<{
      kind: "heading" | "paragraph" | "todo";
      text: string;
    }>;
  };
  matrix?: {
    title: string;
    xAxisLabel?: string;
    yAxisLabel?: string;
    quadrants: Array<{ title: string; items: string[] }>;
  };
  timeline?: {
    title: string;
    periods: string[];
    bars: Array<{
      lane: string;
      label: string;
      startCol: number;
      span: number;
    }>;
  };
  journey?: {
    title: string;
    stages: string[];
    rows: Array<{ label: string; cells: string[] }>;
  };
  prototype?: {
    appName: string;
    screens: Array<{
      title: string;
      hero: string;
      items: string[];
      cta: string;
    }>;
  };
  slides?: Array<{
    title: string;
    heading: string;
    bullets: string[];
  }>;
}

export interface SidekickChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  createdAt: string;
  persona?: SidekickPersonaId;
  attachedApp?: {
    connectorId: "gdrive" | "github" | "notion" | "slack" | "gmail";
    label: string;
  } | null;
  attachedImage?: {
    name: string;
    previewDataUrl: string;
  } | null;
  followUpSuggestions?: string[];
  canvasDrop?: SidekickCanvasDrop | null;
  droppedWidgetIds?: string[];
}

const MIRO_STICKY_PALETTE = [
  "#fff9b1",
  "#d5f692",
  "#a6ccf5",
  "#ffcee0",
  "#dfd8fd",
  "#ffd4a8",
];

/**
 * Serializes live board widgets into a compact, structured text snapshot
 * so Gemini understands the exact contents, layout, frames, tables, docs, and stickies on the board.
 */
export function serializeBoardContextForAi(
  boardTitle: string,
  allWidgets: CanvasWidget[],
  selectedIds: string[],
  scope: "selected" | "board"
): string {
  const frameMap = new Map(
    allWidgets.filter((w) => w.type === "frame").map((f) => [f.id, f.content || "Untitled Frame"])
  );

  const sourceList =
    scope === "selected" && selectedIds.length > 0
      ? allWidgets.filter(
          (w) =>
            selectedIds.includes(w.id) ||
            (w.parent_frame_id !== null && selectedIds.includes(w.parent_frame_id))
        )
      : allWidgets;

  if (sourceList.length === 0) {
    return `Board "${boardTitle}" saat ini masih kosong (0 objek).`;
  }

  const lines: string[] = [
    `Judul Board: "${boardTitle}"`,
    `Cakupan Konteks: ${scope === "selected" && selectedIds.length > 0 ? `${sourceList.length} objek yang sedang dipilih user` : `Seluruh board (${sourceList.length} objek)`}`,
    "Daftar Objek di Kanvas:",
  ];

  const selSet = new Set(selectedIds);
  sourceList.slice(0, 80).forEach((w, idx) => {
    const selTag = selSet.has(w.id) ? " [SEDANG DIPILIH USER]" : "";
    const frameTag = w.parent_frame_id
      ? ` [di dalam Slide/Frame "${frameMap.get(w.parent_frame_id) ?? "Frame"}"]`
      : "";

    if (w.type === "sticky") {
      const votes = w.style.votes ? ` (${w.style.votes} votes)` : "";
      lines.push(
        `${idx + 1}. [Sticky Note id="${w.id}"${votes}]${selTag}${frameTag}: "${w.content || "(kosong)"}" (oleh ${w.author_name})`
      );
    } else if (w.type === "frame") {
      lines.push(
        `${idx + 1}. [Frame / Slide id="${w.id}"]${selTag}: "${w.content || "Frame"}"`
      );
    } else if (w.type === "shape" || w.type === "text") {
      lines.push(
        `${idx + 1}. [${w.type.toUpperCase()} id="${w.id}"]${selTag}${frameTag}: "${w.content || "(tanpa teks)"}"`
      );
    } else if (w.type === "image") {
      lines.push(
        `${idx + 1}. [Gambar id="${w.id}"]${selTag}${frameTag}: caption="${w.content || "(tanpa caption)"}"`
      );
    } else if (w.type === "table" && w.style.tableData) {
      const cols = w.style.tableData.columns.map((c) => c.name).join(" | ");
      const rowSummaries = w.style.tableData.rows
        .slice(0, 6)
        .map((r) =>
          w.style.tableData!.columns.map((c) => r[c.id] || "-").join(" / ")
        )
        .join("; ");
      lines.push(
        `${idx + 1}. [Table id="${w.id}" "${w.content}"]${selTag}${frameTag}: Kolom(${cols}) -> Baris: ${rowSummaries}`
      );
    } else if (w.type === "kanban" && w.style.kanbanData) {
      const colText = w.style.kanbanData.columns
        .map(
          (col) =>
            `${col.title}: [${col.cards.map((c) => c.text).join(", ")}]`
        )
        .join(" | ");
      lines.push(
        `${idx + 1}. [Kanban id="${w.id}" "${w.content}"]${selTag}${frameTag}: ${colText}`
      );
    } else if (w.type === "doc" && w.style.docData) {
      const docText = w.style.docData.blocks
        .slice(0, 8)
        .map((b) => b.text)
        .join(" • ");
      lines.push(
        `${idx + 1}. [Doc id="${w.id}" "${w.content}"]${selTag}${frameTag}: ${docText}`
      );
    } else if (w.type === "matrix" && w.style.matrixData) {
      const qText = w.style.matrixData.quadrants
        .map((q) => `${q.title}: ${q.items.join(", ")}`)
        .join(" | ");
      lines.push(
        `${idx + 1}. [Matrix id="${w.id}" "${w.content}"]${selTag}${frameTag}: ${qText}`
      );
    } else if (w.type !== "connector" && w.type !== "pen") {
      lines.push(
        `${idx + 1}. [${w.type} id="${w.id}" "${w.content}"]${selTag}${frameTag}`
      );
    }
  });

  return lines.join("\n");
}

export function buildSelectedTargetsForAi(
  allWidgets: CanvasWidget[],
  selectedIds: string[]
): SelectedTargetMeta[] {
  if (selectedIds.length === 0) return [];
  const selSet = new Set(selectedIds);

  // If the user selected a Frame (like a Figma container), prioritize editable child layers inside that Frame
  // so Sidekick edits/fills content INSIDE the Frame rather than overwriting the Frame's short layer title!
  const expandedTargets: CanvasWidget[] = [];
  for (const w of allWidgets) {
    if (!selSet.has(w.id) || w.is_locked) continue;
    if (w.type === "frame") {
      const frameChildren = allWidgets.filter(
        (ch) =>
          ch.parent_frame_id === w.id &&
          !ch.is_locked &&
          ch.type !== "connector" &&
          ch.type !== "pen"
      );
      if (frameChildren.length > 0) {
        frameChildren.forEach((ch) => {
          if (!expandedTargets.some((x) => x.id === ch.id)) {
            expandedTargets.push(ch);
          }
        });
      } else {
        expandedTargets.push(w);
      }
    } else if (w.type !== "connector" && w.type !== "pen") {
      if (!expandedTargets.some((x) => x.id === w.id)) {
        expandedTargets.push(w);
      }
    }
  }

  return expandedTargets.slice(0, 12).map((w) => ({
    id: w.id,
    type: w.type,
    content: w.content.slice(0, 600),
    variant: w.style.variant,
  }));
}

function estimateWrappedLines(
  text: string,
  usableWidthPx: number,
  fontSizePx: number
): number {
  const clean = text.trim();
  if (!clean) return 1;
  const charsPerLine = Math.max(
    14,
    Math.floor(usableWidthPx / Math.max(6, fontSizePx * 0.56))
  );
  let lines = 0;
  for (const para of clean.split("\n")) {
    if (!para.trim()) {
      lines += 1;
    } else {
      lines += Math.max(1, Math.ceil(para.length / charsPerLine));
    }
  }
  return Math.max(1, lines);
}

/**
 * Applies `kind === "update_selected"` directly into the user's selected canvas widget(s)
 * (Text, Shape, Sticky Note, Doc, Table, Kanban, Image Caption, or Frame Title)
 * with intelligent auto-sizing so multi-paragraph content fits cleanly inside Shapes & Text boxes!
 */
export function applySidekickUpdatesToWidgets(
  drop: SidekickCanvasDrop,
  allWidgets: CanvasWidget[],
  selectedIds: string[]
): { nextWidgets: CanvasWidget[]; updatedWidgets: CanvasWidget[] } {
  const rawUpdates =
    drop.updates && drop.updates.length > 0 ? drop.updates : [];
  if (rawUpdates.length === 0) {
    return { nextWidgets: allWidgets, updatedWidgets: [] };
  }

  const unlockedSelected = allWidgets.filter(
    (w) =>
      selectedIds.includes(w.id) &&
      !w.is_locked &&
      w.type !== "connector" &&
      w.type !== "pen"
  );
  const widgetById = new Map(allWidgets.map((w) => [w.id, w]));

  const patchByWidgetId = new Map<string, SidekickWidgetInPlaceUpdate>();
  rawUpdates.forEach((upd, idx) => {
    let target =
      upd.targetId && widgetById.has(upd.targetId)
        ? widgetById.get(upd.targetId)!
        : null;
    if (!target || target.is_locked) {
      target = unlockedSelected[idx] ?? unlockedSelected[0] ?? null;
    }
    if (target && !target.is_locked) {
      patchByWidgetId.set(target.id, upd);
    }
  });

  if (patchByWidgetId.size === 0) {
    return { nextWidgets: allWidgets, updatedWidgets: [] };
  }

  const updatedWidgets: CanvasWidget[] = [];
  const spawnedChildren: CanvasWidget[] = [];
  const maxZBase = allWidgets.reduce((m, item) => Math.max(m, item.z_index), 0);
  let zNext = maxZBase + 1;

  const nextWidgets = allWidgets.map((w) => {
    const upd = patchByWidgetId.get(w.id);
    if (!upd) return w;

    // 1. Structured Doc in-place update
    if (w.type === "doc" && w.style.docData) {
      if (upd.doc && upd.doc.blocks.length > 0) {
        const incomingBlocks = upd.doc.blocks.map((b) => ({
          id: generateUuid(),
          kind: b.kind,
          text: b.text,
          checked: false,
        }));
        const nextBlocks =
          upd.mode === "append"
            ? [...w.style.docData.blocks, ...incomingBlocks]
            : incomingBlocks;
        const patched: CanvasWidget = {
          ...w,
          content: upd.doc.title || w.content,
          height: Math.max(w.height, Math.min(760, 170 + nextBlocks.length * 64)),
          style: {
            ...w.style,
            docData: {
              subtitle: upd.doc.subtitle ?? w.style.docData.subtitle,
              blocks: nextBlocks,
            },
          },
        };
        updatedWidgets.push(patched);
        return patched;
      }
      if (upd.text?.trim()) {
        const paras = upd.text
          .trim()
          .split(/\n{2,}/)
          .map((p) => p.trim())
          .filter(Boolean)
          .map((p) => ({
            id: generateUuid(),
            kind: "paragraph" as const,
            text: p,
          }));
        const nextBlocks =
          upd.mode === "append"
            ? [...w.style.docData.blocks, ...paras]
            : paras;
        const patched: CanvasWidget = {
          ...w,
          height: Math.max(w.height, Math.min(760, 170 + nextBlocks.length * 64)),
          style: {
            ...w.style,
            docData: {
              ...w.style.docData,
              blocks: nextBlocks,
            },
          },
        };
        updatedWidgets.push(patched);
        return patched;
      }
    }

    // 2. Structured Table in-place update
    if (w.type === "table" && w.style.tableData && upd.table) {
      const cols =
        upd.mode === "append" && w.style.tableData.columns.length > 0
          ? w.style.tableData.columns
          : upd.table.columns.map((c) => ({
              id: generateUuid(),
              name: c.name,
              kind: c.kind || "text",
            }));
      const newRows = (upd.table.rows || []).map((cells) => {
        const rec: Record<string, string> = { id: generateUuid() };
        cols.forEach((c, idx) => {
          rec[c.id] = cells[idx] ?? "";
        });
        return rec;
      });
      const mergedRows =
        upd.mode === "append"
          ? [...w.style.tableData.rows, ...newRows]
          : newRows;
      const patched: CanvasWidget = {
        ...w,
        content: upd.table.title || w.content,
        height: Math.max(w.height, 140 + mergedRows.length * 44),
        style: {
          ...w.style,
          tableData: {
            columns: cols,
            rows: mergedRows,
          },
        },
      };
      updatedWidgets.push(patched);
      return patched;
    }

    // 3. Structured Kanban in-place update
    if (w.type === "kanban" && w.style.kanbanData && upd.kanban) {
      const palette = ["#e2e8f0", "#dbeafe", "#dcfce7", "#fef3c7"];
      const cols = upd.kanban.columns.map((col, cIdx) => ({
        id: generateUuid(),
        title: col.title,
        color: palette[cIdx % palette.length],
        cards: (col.cards || []).map((card) => ({
          id: generateUuid(),
          text: card.text,
          tag: card.tag || "AI",
        })),
      }));
      const patched: CanvasWidget = {
        ...w,
        content: upd.kanban.title || w.content,
        style: {
          ...w.style,
          kanbanData: { columns: cols },
        },
      };
      updatedWidgets.push(patched);
      return patched;
    }

    // 4. Native Text, Shape, Sticky Note, Frame, or Image Caption in-place update!
    const incomingText = (upd.text ?? "").trim();
    if (!incomingText && !upd.fill) return w;

    const nextContent =
      !incomingText
        ? w.content
        : upd.mode === "append" && w.content.trim()
          ? `${w.content.trim()}\n\n${incomingText}`
          : incomingText;

    const validFill =
      upd.fill && /^#[0-9a-fA-F]{6}$/.test(upd.fill) ? upd.fill : undefined;

    if (w.type === "text") {
      const isLongProse = nextContent.length > 120;
      const nextFontSize =
        isLongProse && (w.style.fontSize === undefined || w.style.fontSize === 22)
          ? 16
          : w.style.fontSize || 22;
      const nextWidth = isLongProse
        ? Math.max(w.width, nextContent.length > 260 ? 520 : 420)
        : Math.max(w.width, 260);
      const lines = estimateWrappedLines(
        nextContent,
        nextWidth - 20,
        nextFontSize
      );
      const nextHeight = Math.max(
        48,
        Math.round(lines * (nextFontSize * 1.48) + 22)
      );
      const patched: CanvasWidget = {
        ...w,
        content: nextContent,
        width: nextWidth,
        height: nextHeight,
        style: {
          ...w.style,
          fontSize: nextFontSize,
          textAlign: isLongProse ? "left" : w.style.textAlign || "left",
        },
      };
      updatedWidgets.push(patched);
      return patched;
    }

    if (w.type === "shape") {
      const variant = w.style.variant || "rounded";
      const isDiamondOrCircle = variant === "diamond" || variant === "circle";
      const isLongProse = nextContent.length > 95;
      const nextFontSize = w.style.fontSize || 15;

      // Switch pill to rounded automatically if user puts multi-paragraph prose into a narrow pill
      const nextVariant =
        isLongProse && variant === "pill" ? "rounded" : variant;

      let nextWidth = w.width;
      if (isLongProse) {
        nextWidth = Math.max(
          w.width,
          nextContent.length > 340 ? 480 : nextContent.length > 180 ? 390 : 300
        );
        if (isDiamondOrCircle) {
          nextWidth = Math.round(nextWidth * 1.28);
        }
      }

      const usableInnerW = isDiamondOrCircle
        ? Math.max(120, nextWidth * 0.58)
        : Math.max(140, nextWidth - 44);
      const lines = estimateWrappedLines(nextContent, usableInnerW, nextFontSize);
      const neededHeight = Math.round(
        lines * (nextFontSize * 1.48) + (isDiamondOrCircle ? 92 : 48)
      );
      const nextHeight = Math.max(w.height, neededHeight);

      const patched: CanvasWidget = {
        ...w,
        content: nextContent,
        width: nextWidth,
        height: nextHeight,
        style: {
          ...w.style,
          variant: nextVariant,
          ...(validFill ? { fill: validFill } : {}),
          textAlign: isLongProse ? "left" : w.style.textAlign || "center",
        },
      };
      updatedWidgets.push(patched);
      return patched;
    }

    if (w.type === "sticky") {
      const fontSize = w.style.fontSize || 15;
      const isLong = nextContent.length > 130;
      const nextWidth = isLong ? Math.max(w.width, 300) : w.width;
      const lines = estimateWrappedLines(nextContent, nextWidth - 36, fontSize);
      const nextHeight = Math.max(
        w.height,
        Math.round(lines * (fontSize * 1.44) + 74)
      );
      const patched: CanvasWidget = {
        ...w,
        content: nextContent,
        width: nextWidth,
        height: nextHeight,
        style: {
          ...w.style,
          ...(validFill ? { fill: validFill } : {}),
        },
      };
      updatedWidgets.push(patched);
      return patched;
    }

    // If target is an empty Frame and incoming text is prose (> 60 chars), create a child Text layer INSIDE the Frame
    // instead of turning the Frame's top header label into a giant paragraph!
    if (w.type === "frame" && nextContent.length > 60) {
      const pad = w.style.framePadding ?? 32;
      const fontSize = 16;
      const textW = Math.max(240, w.width - pad * 2);
      const lines = estimateWrappedLines(nextContent, textW - 20, fontSize);
      const textH = Math.max(48, Math.round(lines * (fontSize * 1.48) + 22));
      const childText: CanvasWidget = {
        id: generateUuid(),
        board_id: w.board_id,
        parent_frame_id: w.id,
        type: "text",
        x: w.x + pad,
        y: w.y + pad,
        width: textW,
        height: textH,
        rotation: 0,
        z_index: zNext++,
        content: nextContent,
        style: {
          textColor: "#1c1c1e",
          fontSize,
          textAlign: "left",
        },
        is_locked: false,
        created_by: w.created_by,
        author_name: w.author_name,
      };
      spawnedChildren.push(childText);
      updatedWidgets.push(childText);

      const grownFrame: CanvasWidget = {
        ...w,
        height: Math.max(w.height, textH + pad * 2),
      };
      updatedWidgets.push(grownFrame);
      return grownFrame;
    }

    // Fallback for short Frame title rename / Image caption
    const patched: CanvasWidget = {
      ...w,
      content: nextContent,
      style: {
        ...w.style,
        ...(validFill ? { fill: validFill } : {}),
      },
    };
    updatedWidgets.push(patched);
    return patched;
  });

  return {
    nextWidgets:
      spawnedChildren.length > 0
        ? [...nextWidgets, ...spawnedChildren]
        : nextWidgets,
    updatedWidgets,
  };
}

/**
 * Converts a structured `SidekickCanvasDrop` from Gemini into positioned, ready-to-render
 * Memo `CanvasWidget[]` items (including auto-linked Smart Connectors for flowcharts and multi-frame Slides!).
 */
export function buildWidgetsFromSidekickDrop(
  drop: SidekickCanvasDrop,
  params: {
    boardId: string;
    pageId?: string;
    originX: number;
    originY: number;
    baseZ: number;
    userId: string | null;
    authorName: string;
  }
): CanvasWidget[] {
  const { boardId, pageId = "main", originX, originY, baseZ, userId, authorName } = params;
  let z = baseZ + 1;

  const mk = (
    partial: Omit<
      CanvasWidget,
      "id" | "board_id" | "rotation" | "is_locked" | "created_by" | "author_name"
    > & { id?: string }
  ): CanvasWidget => ({
    id: partial.id ?? generateUuid(),
    board_id: boardId,
    page_id: partial.page_id ?? pageId,
    parent_frame_id: partial.parent_frame_id,
    type: partial.type,
    x: Math.round(partial.x),
    y: Math.round(partial.y),
    width: Math.round(partial.width),
    height: Math.round(partial.height),
    rotation: 0,
    z_index: partial.z_index,
    content: partial.content,
    style: partial.style,
    is_locked: false,
    created_by: userId,
    author_name: authorName,
  });

  // 1. STICKY NOTES CLUSTER INSIDE A FRAME
  if (drop.kind === "stickies" && drop.stickies && drop.stickies.length > 0) {
    const items = drop.stickies.slice(0, 12);
    const cols = Math.min(3, Math.max(2, Math.ceil(Math.sqrt(items.length))));
    const rows = Math.ceil(items.length / cols);
    const cardW = 210;
    const cardH = 190;
    const gap = 24;
    const padX = 36;
    const padY = 56;
    const frameId = generateUuid();
    const frameW = padX * 2 + cols * cardW + (cols - 1) * gap;
    const frameH = padY + 36 + rows * cardH + (rows - 1) * gap;

    const frame = mk({
      id: frameId,
      parent_frame_id: null,
      type: "frame",
      x: originX,
      y: originY,
      width: frameW,
      height: frameH,
      z_index: 1,
      content: `✨ ${drop.summaryTitle || "AI Brainstorm"}`,
      style: { fill: "#ffffff", stroke: "#d8d8dc" },
    });

    const stickies = items.map((st, idx) => {
      const col = idx % cols;
      const row = Math.floor(idx / cols);
      const validHex =
        st.color && /^#[0-9a-fA-F]{6}$/.test(st.color)
          ? st.color
          : MIRO_STICKY_PALETTE[idx % MIRO_STICKY_PALETTE.length];
      return mk({
        parent_frame_id: frameId,
        type: "sticky",
        x: originX + padX + col * (cardW + gap),
        y: originY + padY + row * (cardH + gap),
        width: cardW,
        height: cardH,
        z_index: z++,
        content: st.text,
        style: {
          fill: validHex,
          textColor: "#1c1c1e",
          fontSize: 15,
          votes: 0,
        },
      });
    });

    return [frame, ...stickies];
  }

  // 2. FLOWCHART / ARCHITECTURE DIAGRAM (AUTHENTIC MIRO DIAGRAM CONTAINER + LIVE MERMAID CODE)
  if (
    drop.kind === "flowchart" &&
    drop.flowchart &&
    drop.flowchart.nodes.length > 0
  ) {
    const diagramData = buildDiagramDataFromAiFlowchart(drop.flowchart);
    return [
      mk({
        parent_frame_id: null,
        type: "diagram",
        x: originX,
        y: originY,
        width: 820,
        height: 540,
        z_index: z++,
        content: drop.flowchart.title || drop.summaryTitle || "Diagram",
        style: {
          fill: "#ffffff",
          stroke: "#d97706",
          diagramData,
        },
      }),
    ];
  }

  // 3. STRUCTURED TABLE
  if (drop.kind === "table" && drop.table) {
    const rawCols =
      drop.table.columns.length > 0
        ? drop.table.columns.slice(0, 6)
        : [
            { name: "Item / Task", kind: "text" as const },
            { name: "Owner", kind: "owner" as const },
            { name: "Priority", kind: "priority" as const },
            { name: "Status", kind: "status" as const },
          ];
    const cols = rawCols.map((c, i) => ({
      id: `c${i + 1}`,
      name: c.name,
      kind: c.kind || ("text" as const),
    }));
    const rows = (drop.table.rows || []).slice(0, 12).map((cells) => {
      const rec: Record<string, string> = { id: generateUuid() };
      cols.forEach((c, idx) => {
        rec[c.id] = cells[idx] ?? (c.kind === "status" ? "Todo" : c.kind === "priority" ? "Medium" : "");
      });
      return rec;
    });

    return [
      mk({
        parent_frame_id: null,
        type: "table",
        x: originX,
        y: originY,
        width: Math.max(640, cols.length * 165),
        height: Math.max(260, 110 + rows.length * 46),
        z_index: z++,
        content: `✨ ${drop.table.title || drop.summaryTitle}`,
        style: {
          fill: "#ffffff",
          stroke: "#16a34a",
          tableData: { columns: cols, rows },
        },
      }),
    ];
  }

  // 4. KANBAN BOARD
  if (drop.kind === "kanban" && drop.kanban) {
    const colColors = ["#64748b", "#4262ff", "#16a34a", "#f59e0b"];
    const columns = (drop.kanban.columns || []).slice(0, 4).map((col, idx) => ({
      id: generateUuid(),
      title: col.title,
      color: colColors[idx % colColors.length],
      cards: (col.cards || []).slice(0, 6).map((c) => ({
        id: generateUuid(),
        text: c.text,
        tag: c.tag || "AI",
      })),
    }));

    return [
      mk({
        parent_frame_id: null,
        type: "kanban",
        x: originX,
        y: originY,
        width: Math.max(720, columns.length * 240),
        height: 400,
        z_index: z++,
        content: `✨ ${drop.kanban.title || drop.summaryTitle}`,
        style: {
          kanbanData: { columns },
        },
      }),
    ];
  }

  // 5. DOCUMENT (DOC)
  if (drop.kind === "doc" && drop.doc) {
    return [
      mk({
        parent_frame_id: null,
        type: "doc",
        x: originX,
        y: originY,
        width: 540,
        height: Math.max(420, 140 + (drop.doc.blocks?.length || 4) * 42),
        z_index: z++,
        content: `✨ ${drop.doc.title || drop.summaryTitle}`,
        style: {
          docData: {
            subtitle:
              drop.doc.subtitle || `Disusun bersama Sidekick AI • ${authorName}`,
            blocks: (drop.doc.blocks || []).slice(0, 16).map((b) => ({
              id: generateUuid(),
              kind: b.kind || "paragraph",
              text: b.text,
              checked: false,
            })),
          },
        },
      }),
    ];
  }

  // 6. 2x2 MATRIX
  if (drop.kind === "matrix" && drop.matrix) {
    const qColors = ["#dcfce7", "#e8ecff", "#fff9b1", "#fee2e2"];
    const quads = (drop.matrix.quadrants || []).slice(0, 4);
    while (quads.length < 4) {
      quads.push({ title: `Quadrant ${quads.length + 1}`, items: [] });
    }
    return [
      mk({
        parent_frame_id: null,
        type: "matrix",
        x: originX,
        y: originY,
        width: 660,
        height: 460,
        z_index: z++,
        content: `✨ ${drop.matrix.title || drop.summaryTitle}`,
        style: {
          matrixData: {
            xAxisLabel: drop.matrix.xAxisLabel || "Effort →",
            yAxisLabel: drop.matrix.yAxisLabel || "Impact ↑",
            quadrants: quads.map((q, i) => ({
              id: `q${i + 1}`,
              title: q.title,
              color: qColors[i % 4],
              items: (q.items || []).slice(0, 5),
            })),
          },
        },
      }),
    ];
  }

  // 7. TIMELINE / ROADMAP
  if (drop.kind === "timeline" && drop.timeline) {
    const periods =
      drop.timeline.periods && drop.timeline.periods.length >= 3
        ? drop.timeline.periods.slice(0, 6)
        : ["Phase 1", "Phase 2", "Phase 3", "Phase 4", "Launch"];
    const barColors = ["#4262ff", "#10b981", "#f59e0b", "#ec4899"];
    const bars = (drop.timeline.bars || []).slice(0, 8).map((b, idx) => ({
      id: generateUuid(),
      lane: b.lane || `Stream ${idx + 1}`,
      label: b.label,
      startCol: Math.max(0, Math.min(periods.length - 1, b.startCol ?? idx % periods.length)),
      span: Math.max(1, Math.min(periods.length, b.span ?? 2)),
      color: barColors[idx % barColors.length],
    }));

    return [
      mk({
        parent_frame_id: null,
        type: "timeline",
        x: originX,
        y: originY,
        width: 740,
        height: Math.max(320, 130 + bars.length * 46),
        z_index: z++,
        content: `✨ ${drop.timeline.title || drop.summaryTitle}`,
        style: {
          timelineData: { periods, bars },
        },
      }),
    ];
  }

  // 8. CUSTOMER JOURNEY MAP
  if (drop.kind === "journey" && drop.journey) {
    const stages =
      drop.journey.stages && drop.journey.stages.length >= 2
        ? drop.journey.stages.slice(0, 6)
        : ["Awareness", "Consideration", "Onboarding", "Retention"];
    const rows = (drop.journey.rows || []).slice(0, 5).map((r) => ({
      label: r.label,
      cells: stages.map((_, idx) => r.cells?.[idx] ?? "-"),
    }));

    return [
      mk({
        parent_frame_id: null,
        type: "journey",
        x: originX,
        y: originY,
        width: 780,
        height: 380,
        z_index: z++,
        content: `✨ ${drop.journey.title || drop.summaryTitle}`,
        style: {
          journeyData: { stages, rows },
        },
      }),
    ];
  }

  // 9. INTERACTIVE MOBILE PROTOTYPE
  if (drop.kind === "prototype" && drop.prototype) {
    return [
      mk({
        parent_frame_id: null,
        type: "prototype",
        x: originX,
        y: originY,
        width: 340,
        height: 530,
        z_index: z++,
        content: `✨ Prototype: ${drop.prototype.appName || drop.summaryTitle}`,
        style: {
          prototypeData: {
            device: "mobile",
            appName: drop.prototype.appName || "App Prototype",
            activeScreen: 0,
            screens: (drop.prototype.screens || []).slice(0, 4).map((s) => ({
              title: s.title,
              hero: s.hero,
              items: (s.items || []).slice(0, 4),
              cta: s.cta || "Lanjutkan",
            })),
          },
        },
      }),
    ];
  }

  // 10. PRESENTATION SLIDES DECK (16:9 FRAMES + HEADING + STICKY CARDS)
  if (drop.kind === "slides" && drop.slides && drop.slides.length > 0) {
    const out: CanvasWidget[] = [];
    const slideW = 960;
    const slideH = 540;
    const slideGap = 80;

    drop.slides.slice(0, 6).forEach((sl, sIdx) => {
      const sx = originX + sIdx * (slideW + slideGap);
      const sy = originY;
      const frameId = generateUuid();

      out.push(
        mk({
          id: frameId,
          parent_frame_id: null,
          type: "frame",
          x: sx,
          y: sy,
          width: slideW,
          height: slideH,
          z_index: 1,
          content: sl.title || `Slide ${sIdx + 1}`,
          style: { fill: "#ffffff", stroke: "#d8d8dc" },
        })
      );

      out.push(
        mk({
          parent_frame_id: frameId,
          type: "text",
          x: sx + 56,
          y: sy + 48,
          width: slideW - 112,
          height: 64,
          z_index: z++,
          content: sl.heading || sl.title,
          style: {
            textColor: "#050038",
            fontSize: 32,
            fontFamily: "display",
            textAlign: "left",
          },
        })
      );

      const bullets = (sl.bullets || []).slice(0, 4);
      const cardW = Math.min(260, Math.floor((slideW - 112 - (bullets.length - 1) * 20) / Math.max(1, bullets.length)));
      bullets.forEach((bText, bIdx) => {
        out.push(
          mk({
            parent_frame_id: frameId,
            type: "sticky",
            x: sx + 56 + bIdx * (cardW + 20),
            y: sy + 168,
            width: cardW,
            height: 250,
            z_index: z++,
            content: bText,
            style: {
              fill: MIRO_STICKY_PALETTE[(sIdx + bIdx) % MIRO_STICKY_PALETTE.length],
              textColor: "#1c1c1e",
              fontSize: 16,
              votes: 0,
            },
          })
        );
      });
    });

    return out;
  }

  // 11. STANDALONE NATIVE TEXT WIDGET
  if (drop.kind === "text" && drop.textBlock?.text) {
    const content = drop.textBlock.text.trim();
    const fontSize = drop.textBlock.fontSize || (content.length > 120 ? 16 : 22);
    const width = content.length > 260 ? 520 : content.length > 100 ? 420 : 300;
    const lines = estimateWrappedLines(content, width - 20, fontSize);
    return [
      mk({
        parent_frame_id: null,
        type: "text",
        x: originX,
        y: originY,
        width,
        height: Math.max(48, Math.round(lines * (fontSize * 1.48) + 22)),
        z_index: z++,
        content,
        style: {
          textColor: "#1c1c1e",
          fontSize,
          textAlign: "left",
        },
      }),
    ];
  }

  // 12. STANDALONE NATIVE SHAPE WIDGET
  if (drop.kind === "shape" && drop.shapeBlock?.text) {
    const content = drop.shapeBlock.text.trim();
    const variant = drop.shapeBlock.variant || "rounded";
    const isLong = content.length > 100;
    const width = isLong ? (content.length > 280 ? 460 : 360) : 220;
    const lines = estimateWrappedLines(content, width - 44, 15);
    return [
      mk({
        parent_frame_id: null,
        type: "shape",
        x: originX,
        y: originY,
        width,
        height: Math.max(100, Math.round(lines * 22 + 48)),
        z_index: z++,
        content,
        style: {
          variant,
          fill:
            drop.shapeBlock.fill && /^#[0-9a-fA-F]{6}$/.test(drop.shapeBlock.fill)
              ? drop.shapeBlock.fill
              : "#e8ecff",
          stroke: "#4262ff",
          strokeWidth: 2,
          textColor: "#1c1c1e",
          fontSize: 15,
          textAlign: isLong ? "left" : "center",
        },
      }),
    ];
  }

  return [];
}
