import type {
  CanvasWidget,
  FlowTargetFormat,
  WidgetStyle,
} from "@/types/memo";
import { parseMermaidToDiagram } from "@/lib/diagram-engine";
import { generateUuid } from "@/lib/id";

export interface FlowExecutionContext {
  boardId: string;
  userId: string | null;
  authorName: string;
}

/**
 * Resolves `startFlowId` plus all downstream `flow` nodes reachable via `connector` edges
 * (`style.fromId -> style.toId`) in topological DAG execution order.
 */
export function resolveDownstreamFlowChain(
  startFlowId: string,
  allWidgets: CanvasWidget[]
): CanvasWidget[] {
  const flowById = new Map<string, CanvasWidget>();
  for (const w of allWidgets) {
    if (w.type === "flow") {
      flowById.set(w.id, w);
    }
  }
  const startNode = flowById.get(startFlowId);
  if (!startNode) return [];

  const adjacency = new Map<string, string[]>();
  for (const w of allWidgets) {
    if (w.type !== "connector" || !w.style.fromId || !w.style.toId) continue;
    if (flowById.has(w.style.fromId) && flowById.has(w.style.toId)) {
      const list = adjacency.get(w.style.fromId) ?? [];
      if (!list.includes(w.style.toId)) {
        list.push(w.style.toId);
      }
      adjacency.set(w.style.fromId, list);
    }
  }

  // BFS reachable subgraph from startFlowId
  const reachable = new Set<string>([startFlowId]);
  const queue: string[] = [startFlowId];
  while (queue.length > 0) {
    const cur = queue.shift()!;
    const nextIds = adjacency.get(cur) ?? [];
    for (const nxt of nextIds) {
      if (!reachable.has(nxt)) {
        reachable.add(nxt);
        queue.push(nxt);
      }
    }
  }

  // Kahn topological sort over reachable subgraph
  const inDegree = new Map<string, number>();
  for (const id of reachable) inDegree.set(id, 0);
  for (const id of reachable) {
    for (const nxt of adjacency.get(id) ?? []) {
      if (reachable.has(nxt)) {
        inDegree.set(nxt, (inDegree.get(nxt) ?? 0) + 1);
      }
    }
  }

  const ready: string[] = [];
  for (const [id, deg] of inDegree.entries()) {
    if (deg === 0) ready.push(id);
  }

  const ordered: CanvasWidget[] = [];
  const visited = new Set<string>();
  while (ready.length > 0) {
    const id = ready.shift()!;
    if (visited.has(id)) continue;
    visited.add(id);
    const node = flowById.get(id);
    if (node) ordered.push(node);
    for (const nxt of adjacency.get(id) ?? []) {
      if (!reachable.has(nxt)) continue;
      const nextDeg = (inDegree.get(nxt) ?? 1) - 1;
      inDegree.set(nxt, nextDeg);
      if (nextDeg <= 0) ready.push(nxt);
    }
  }

  // Cycle fallback: append any remaining reachable nodes deterministically
  for (const id of reachable) {
    if (!visited.has(id)) {
      const node = flowById.get(id);
      if (node) ordered.push(node);
    }
  }

  return ordered;
}

function extractLinesFromWidget(
  w: CanvasWidget,
  allWidgets: CanvasWidget[]
): string[] {
  const lines: string[] = [];

  if (w.type === "frame") {
    if (w.content.trim()) lines.push(`Frame: ${w.content.trim()}`);
    for (const child of allWidgets) {
      if (child.parent_frame_id === w.id && child.type !== "connector") {
        lines.push(...extractLinesFromWidget(child, allWidgets));
      }
    }
    return lines;
  }

  if (w.type === "sticky" || w.type === "shape" || w.type === "text") {
    const txt = w.content.trim();
    if (txt) lines.push(txt.replace(/\n+/g, " — "));
    return lines;
  }

  if (w.type === "table" && w.style.tableData) {
    const cols = w.style.tableData.columns;
    for (const row of w.style.tableData.rows) {
      const parts = cols
        .map((c) => row[c.id]?.trim())
        .filter(Boolean);
      if (parts.length > 0) lines.push(parts.join(" · "));
    }
    return lines;
  }

  if (w.type === "kanban" && w.style.kanbanData) {
    for (const col of w.style.kanbanData.columns) {
      for (const card of col.cards) {
        if (card.text.trim()) {
          lines.push(`[${col.title}] ${card.text.trim()}`);
        }
      }
    }
    return lines;
  }

  if (w.type === "doc" && w.style.docData) {
    for (const blk of w.style.docData.blocks) {
      if (blk.text.trim()) lines.push(blk.text.trim());
    }
    return lines;
  }

  if (w.type === "code" && w.style.codeData?.code) {
    const snippet = w.style.codeData.code
      .split("\n")
      .map((l) => l.trim())
      .filter(Boolean)
      .slice(0, 8)
      .join(" ");
    if (snippet) lines.push(`Code (${w.content}): ${snippet.slice(0, 220)}`);
    return lines;
  }

  if (w.type === "diagram" && w.style.diagramData) {
    for (const node of w.style.diagramData.nodes.slice(0, 10)) {
      if (node.text.trim()) lines.push(node.text.trim());
    }
    return lines;
  }

  if (w.type === "prototype" && w.style.prototypeData) {
    for (const sc of w.style.prototypeData.screens) {
      lines.push(`${sc.title}: ${sc.hero} (${sc.items.join(", ")})`);
    }
    return lines;
  }

  if (w.type === "kpi_card" && w.style.kpiData) {
    const k = w.style.kpiData;
    lines.push(
      `KPI ${k.metricLabel}: ${k.prefix ?? ""}${k.value}${k.suffix ?? ""} (${k.delta ?? "stable"})`
    );
    return lines;
  }

  if (w.type === "engage" && w.style.engageData) {
    const e = w.style.engageData;
    lines.push(`Poll: ${e.question}`);
    for (const o of e.options.slice(0, 6)) {
      lines.push(`- ${o.label}: ${o.votes} votes`);
    }
    return lines;
  }

  return lines;
}

export function findFlowOutputArtifact(
  flowWidget: CanvasWidget,
  allWidgets: CanvasWidget[]
): CanvasWidget | null {
  const explicitId = flowWidget.style.flowData?.outputWidgetId;
  if (explicitId) {
    const found = allWidgets.find((w) => w.id === explicitId);
    if (found && found.type !== "flow" && found.type !== "connector") {
      return found;
    }
  }

  // Fallback: look for an outgoing "Output" connector to a non-flow widget
  const outConn = allWidgets.find(
    (w) =>
      w.type === "connector" &&
      w.style.fromId === flowWidget.id &&
      w.style.toId &&
      w.content === "Output"
  );
  if (outConn?.style.toId) {
    const target = allWidgets.find((w) => w.id === outConn.style.toId);
    if (target && target.type !== "flow" && target.type !== "connector") {
      return target;
    }
  }
  return null;
}

export function collectUpstreamContextForFlow(
  flowWidget: CanvasWidget,
  allWidgets: CanvasWidget[]
): string[] {
  const incomingSourceIds = allWidgets
    .filter(
      (w) =>
        w.type === "connector" &&
        w.style.toId === flowWidget.id &&
        Boolean(w.style.fromId)
    )
    .map((w) => w.style.fromId!);

  const lines: string[] = [];

  if (incomingSourceIds.length > 0) {
    for (const srcId of incomingSourceIds) {
      const srcWidget = allWidgets.find((w) => w.id === srcId);
      if (!srcWidget) continue;
      if (srcWidget.type === "flow") {
        // Follow upstream Flow node's generated output artifact!
        const upstreamOut = findFlowOutputArtifact(srcWidget, allWidgets);
        if (upstreamOut) {
          lines.push(...extractLinesFromWidget(upstreamOut, allWidgets));
        } else if (srcWidget.style.flowData?.prompt) {
          lines.push(srcWidget.style.flowData.prompt);
        }
      } else {
        lines.push(...extractLinesFromWidget(srcWidget, allWidgets));
      }
    }
  } else {
    // Unconnected Flow node: sample nearby stickies/tables/docs on the board
    for (const w of allWidgets) {
      if (w.id === flowWidget.id || w.type === "flow" || w.type === "connector") {
        continue;
      }
      if (w.type === "sticky" || w.type === "table" || w.type === "doc") {
        lines.push(...extractLinesFromWidget(w, allWidgets));
      }
      if (lines.length >= 12) break;
    }
  }

  const deduped = Array.from(new Set(lines.map((l) => l.trim()).filter(Boolean)));
  return deduped.length > 0
    ? deduped.slice(0, 18)
    : [
        "Streamline authentication and workspace onboarding",
        "Real-time visual collaboration with external AI agents",
        "Automated weekly delivery milestones and status tracking",
      ];
}

function buildArtifactPayload(
  targetFormat: FlowTargetFormat,
  flowWidget: CanvasWidget,
  upstreamLines: string[],
  authorName: string,
  aiData: Record<string, unknown> | null
): {
  title: string;
  width: number;
  height: number;
  style: WidgetStyle;
} {
  const promptText =
    flowWidget.style.flowData?.prompt ||
    "Synthesized automatically from upstream canvas context.";

  if (targetFormat === "doc") {
    const aiTitle =
      typeof aiData?.title === "string" && aiData.title.trim()
        ? aiData.title.trim()
        : "Flow Output · Specification Doc";
    const aiSubtitle =
      typeof aiData?.subtitle === "string" && aiData.subtitle.trim()
        ? aiData.subtitle.trim()
        : `Synthesized from ${upstreamLines.length} upstream items`;
    const rawBlocks = Array.isArray(aiData?.blocks) ? aiData.blocks : null;
    const blocks =
      rawBlocks && rawBlocks.length > 0
        ? rawBlocks
            .map((b) => {
              const obj = b as Record<string, unknown>;
              const kind: "heading" | "paragraph" | "todo" =
                obj.kind === "heading"
                  ? "heading"
                  : obj.kind === "todo"
                    ? "todo"
                    : "paragraph";
              const text = String(obj.text || "").trim();
              if (!text) return null;
              return {
                id: generateUuid(),
                kind,
                text,
                ...(kind === "todo" ? { checked: false } : {}),
              };
            })
            .filter((x): x is NonNullable<typeof x> => x !== null)
        : [
            {
              id: generateUuid(),
              kind: "heading" as const,
              text: "1. Executive Summary",
            },
            {
              id: generateUuid(),
              kind: "paragraph" as const,
              text: promptText,
            },
            {
              id: generateUuid(),
              kind: "heading" as const,
              text: "2. Synthesized Action Plan",
            },
            ...upstreamLines.slice(0, 6).map((line) => ({
              id: generateUuid(),
              kind: "todo" as const,
              text: line,
              checked: false,
            })),
          ];

    return {
      title: aiTitle,
      width: 520,
      height: 430,
      style: {
        docData: {
          subtitle: aiSubtitle,
          blocks,
        },
      },
    };
  }

  if (targetFormat === "kanban") {
    const aiTitle =
      typeof aiData?.title === "string" && aiData.title.trim()
        ? aiData.title.trim()
        : "Flow Output · Execution Kanban";
    const parseCards = (arr: unknown, fallback: string[], tag: string) => {
      if (Array.isArray(arr) && arr.length > 0) {
        return arr
          .map((item) => {
            const obj = item as Record<string, unknown>;
            const text = String(obj.text || "").trim();
            if (!text) return null;
            return {
              id: generateUuid(),
              text,
              tag: String(obj.tag || tag).slice(0, 18),
            };
          })
          .filter((x): x is NonNullable<typeof x> => x !== null);
      }
      return fallback.map((text) => ({
        id: generateUuid(),
        text,
        tag,
      }));
    };

    return {
      title: aiTitle,
      width: 760,
      height: 380,
      style: {
        kanbanData: {
          columns: [
            {
              id: "col-todo",
              title: "To Do",
              color: "#e2e8f0",
              cards: parseCards(
                aiData?.todo,
                upstreamLines.slice(0, 3),
                "Backlog"
              ),
            },
            {
              id: "col-doing",
              title: "In Progress",
              color: "#dbeafe",
              cards: parseCards(
                aiData?.inProgress,
                upstreamLines.slice(3, 5).length > 0
                  ? upstreamLines.slice(3, 5)
                  : [upstreamLines[0] || "Active Sprint Task"],
                "Active"
              ),
            },
            {
              id: "col-done",
              title: "Done",
              color: "#dcfce7",
              cards: parseCards(aiData?.done, ["Pipeline synced"], "Ready"),
            },
          ],
        },
      },
    };
  }

  if (targetFormat === "diagram") {
    const aiTitle =
      typeof aiData?.title === "string" && aiData.title.trim()
        ? aiData.title.trim()
        : "Flow Output · Process Diagram";
    const fallbackMermaid = [
      "flowchart TD",
      ...upstreamLines.slice(0, 5).map((line, idx) => {
        const clean = line.replace(/["[\]{}()]/g, "").slice(0, 38);
        return `  n${idx + 1}["${clean || `Step ${idx + 1}`}"]`;
      }),
      ...upstreamLines
        .slice(0, 4)
        .map((_, idx) => `  n${idx + 1} --> n${idx + 2}`),
    ].join("\n");

    const mermaidCode =
      typeof aiData?.mermaid === "string" &&
      aiData.mermaid.includes("flowchart")
        ? aiData.mermaid
        : fallbackMermaid;

    const parsedDiagram = parseMermaidToDiagram(mermaidCode);
    return {
      title: aiTitle,
      width: 680,
      height: 440,
      style: {
        fill: "#ffffff",
        diagramData: {
          direction: parsedDiagram.direction,
          mermaidCode,
          nodes: parsedDiagram.nodes,
          edges: parsedDiagram.edges,
        },
      },
    };
  }

  if (targetFormat === "prototype") {
    const aiTitle =
      typeof aiData?.title === "string" && aiData.title.trim()
        ? aiData.title.trim()
        : "Flow Output · Interactive Prototype";
    const appName =
      typeof aiData?.appName === "string" && aiData.appName.trim()
        ? aiData.appName.trim()
        : "Flow Preview";
    const rawScreens = Array.isArray(aiData?.screens) ? aiData.screens : null;
    const screens =
      rawScreens && rawScreens.length > 0
        ? rawScreens
            .map((s, idx) => {
              const obj = s as Record<string, unknown>;
              return {
                title: String(obj.title || `Screen ${idx + 1}`),
                hero: String(obj.hero || upstreamLines[0] || "Overview"),
                items: Array.isArray(obj.items)
                  ? obj.items.map((x) => String(x)).slice(0, 4)
                  : upstreamLines.slice(0, 3),
                cta: String(obj.cta || "Continue"),
              };
            })
            .slice(0, 4)
        : [
            {
              title: "Overview",
              hero: upstreamLines[0] || "Workspace Flow",
              items: upstreamLines.slice(0, 3),
              cta: "Continue",
            },
            {
              title: "Confirmation",
              hero: "Ready to Launch",
              items: upstreamLines.slice(1, 4),
              cta: "Finish",
            },
          ];

    return {
      title: aiTitle,
      width: 340,
      height: 510,
      style: {
        prototypeData: {
          device: "mobile",
          appName,
          activeScreen: 0,
          screens,
        },
      },
    };
  }

  if (targetFormat === "sticky") {
    const aiTitle =
      typeof aiData?.title === "string" && aiData.title.trim()
        ? aiData.title.trim()
        : flowWidget.content || "Flow Synthesis";
    const summaryText =
      typeof aiData?.summary === "string" && aiData.summary.trim()
        ? `${aiTitle}\n\n${aiData.summary.trim()}`
        : `${aiTitle}\n\n${upstreamLines
            .slice(0, 5)
            .map((l) => `• ${l}`)
            .join("\n")}`;

    return {
      title: summaryText,
      width: 260,
      height: 240,
      style: {
        fill: "#fff394",
        textColor: "#1c1c1e",
        fontSize: 13,
      },
    };
  }

  if (targetFormat === "kpi_card") {
    const aiTitle =
      typeof aiData?.title === "string" && aiData.title.trim()
        ? aiData.title.trim()
        : "Flow KPI Summary";
    const metricLabel =
      typeof aiData?.metricLabel === "string" && aiData.metricLabel.trim()
        ? aiData.metricLabel.trim()
        : "Synthesized Items";
    const value =
      typeof aiData?.value === "string" || typeof aiData?.value === "number"
        ? String(aiData.value)
        : String(Math.max(1, upstreamLines.length));
    const sparkline = Array.isArray(aiData?.sparkline)
      ? aiData.sparkline
          .map((n) => Number(n))
          .filter((n) => Number.isFinite(n))
          .slice(0, 12)
      : [12, 18, 22, 27, 31, Math.max(12, upstreamLines.length * 6)];

    return {
      title: aiTitle,
      width: 310,
      height: 215,
      style: {
        kpiData: {
          source: "manual",
          metricLabel,
          value,
          prefix: typeof aiData?.prefix === "string" ? aiData.prefix : "",
          suffix: typeof aiData?.suffix === "string" ? aiData.suffix : "",
          delta:
            typeof aiData?.delta === "string" && aiData.delta.trim()
              ? aiData.delta.trim()
              : "+12%",
          deltaPositive:
            typeof aiData?.deltaPositive === "boolean"
              ? aiData.deltaPositive
              : true,
          accentColor: "#4262ff",
          sparkline,
          lastSyncedAt: new Date().toISOString(),
        },
      },
    };
  }

  // Default: Table
  const aiTitle =
    typeof aiData?.title === "string" && aiData.title.trim()
      ? aiData.title.trim()
      : "Flow Output · Prioritized Table";
  const rawRows = Array.isArray(aiData?.rows) ? aiData.rows : null;
  const rows =
    rawRows && rawRows.length > 0
      ? rawRows.slice(0, 8).map((r) => {
          const obj = r as Record<string, unknown>;
          return {
            id: generateUuid(),
            c1: String(obj.item || obj.title || "Action item"),
            c2: String(obj.owner || authorName),
            c3: String(obj.priority || "High"),
            c4: String(obj.status || "Todo"),
          };
        })
      : upstreamLines.slice(0, 6).map((line, idx) => ({
          id: generateUuid(),
          c1: line,
          c2: authorName,
          c3: idx < 2 ? "High" : "Medium",
          c4: idx === 0 ? "In Progress" : "Todo",
        }));

  return {
    title: aiTitle,
    width: 680,
    height: 310,
    style: {
      fill: "#ffffff",
      stroke: "#16a34a",
      tableData: {
        columns: [
          { id: "c1", name: "Synthesized Deliverable", kind: "text" },
          { id: "c2", name: "Owner", kind: "owner" },
          { id: "c3", name: "Priority", kind: "priority" },
          { id: "c4", name: "Status", kind: "status" },
        ],
        rows,
      },
    },
  };
}

export async function executeSingleFlowStep(
  flowWidget: CanvasWidget,
  currentWidgets: CanvasWidget[],
  ctx: FlowExecutionContext
): Promise<{
  nextWidgets: CanvasWidget[];
  upsertedWidgets: CanvasWidget[];
  outputWidget: CanvasWidget;
}> {
  const targetFormat: FlowTargetFormat =
    flowWidget.style.flowData?.targetFormat ?? "table";
  const upstreamLines = collectUpstreamContextForFlow(
    flowWidget,
    currentWidgets
  );

  let aiData: Record<string, unknown> | null = null;
  let usedAi = false;
  try {
    const res = await fetch("/api/ai/flow-step", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        stepTitle: flowWidget.content,
        prompt: flowWidget.style.flowData?.prompt,
        targetFormat,
        upstreamLines,
      }),
    });
    if (res.ok) {
      const json = (await res.json()) as {
        fallback?: boolean;
        data?: Record<string, unknown>;
      };
      if (!json.fallback && json.data) {
        aiData = json.data;
        usedAi = true;
      }
    }
  } catch {
    // Offline or network error: proceed with deterministic synthesis
  }

  const payload = buildArtifactPayload(
    targetFormat,
    flowWidget,
    upstreamLines,
    ctx.authorName,
    aiData
  );

  const baseZ = currentWidgets.reduce((m, w) => Math.max(m, w.z_index), 0);
  const existingOut = findFlowOutputArtifact(flowWidget, currentWidgets);

  let outputWidget: CanvasWidget;
  let newConnector: CanvasWidget | null = null;

  if (existingOut) {
    // Update existing downstream output widget in-place (zero duplicate clutter!)
    outputWidget = {
      ...existingOut,
      type: targetFormat,
      width: payload.width,
      height: payload.height,
      content: payload.title,
      style: payload.style,
    };
  } else {
    outputWidget = {
      id: generateUuid(),
      board_id: ctx.boardId,
      parent_frame_id: null,
      type: targetFormat,
      x: Math.round(flowWidget.x),
      y: Math.round(flowWidget.y + flowWidget.height + 52),
      width: payload.width,
      height: payload.height,
      rotation: 0,
      z_index: baseZ + 1,
      content: payload.title,
      style: payload.style,
      is_locked: false,
      created_by: ctx.userId,
      author_name: ctx.authorName,
    };

    newConnector = {
      id: generateUuid(),
      board_id: ctx.boardId,
      parent_frame_id: null,
      type: "connector",
      x: Math.round(flowWidget.x + flowWidget.width / 2),
      y: Math.round(flowWidget.y + flowWidget.height),
      width: 20,
      height: 52,
      rotation: 0,
      z_index: baseZ + 2,
      content: "Output",
      style: {
        fromId: flowWidget.id,
        toId: outputWidget.id,
        stroke: "#7c3aed",
        strokeWidth: 2,
        routing: "curved",
        endArrow: true,
      },
      is_locked: false,
      created_by: ctx.userId,
      author_name: ctx.authorName,
    };
  }

  const nowTime = new Date().toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
  });

  const updatedFlow: CanvasWidget = {
    ...flowWidget,
    style: {
      ...flowWidget.style,
      flowData: {
        targetFormat,
        prompt:
          flowWidget.style.flowData?.prompt ??
          "Synthesize upstream canvas items",
        status: "done",
        outputWidgetId: outputWidget.id,
        lastRunAt: new Date().toISOString(),
        lastSummary: `${usedAi ? "AI synthesized" : "Synthesized"} ${upstreamLines.length} inputs → ${targetFormat.toUpperCase()} (${nowTime})`,
      },
    },
  };

  const upsertedWidgets: CanvasWidget[] = [
    updatedFlow,
    outputWidget,
    ...(newConnector ? [newConnector] : []),
  ];

  const nextWidgets = currentWidgets
    .map((w) => {
      if (w.id === updatedFlow.id) return updatedFlow;
      if (existingOut && w.id === outputWidget.id) return outputWidget;
      return w;
    })
    .concat(
      existingOut
        ? []
        : [outputWidget, ...(newConnector ? [newConnector] : [])]
    );

  return {
    nextWidgets,
    upsertedWidgets,
    outputWidget,
  };
}

export function getFlowConnectionStats(
  flowWidget: CanvasWidget,
  allWidgets: CanvasWidget[]
): {
  upstreamCount: number;
  downstreamFlowCount: number;
  outputWidgetId: string | null;
} {
  const upstreamCount = allWidgets.filter(
    (w) =>
      w.type === "connector" &&
      w.style.toId === flowWidget.id &&
      Boolean(w.style.fromId)
  ).length;

  const chain = resolveDownstreamFlowChain(flowWidget.id, allWidgets);
  const downstreamFlowCount = Math.max(0, chain.length - 1);
  const out = findFlowOutputArtifact(flowWidget, allWidgets);

  return {
    upstreamCount,
    downstreamFlowCount,
    outputWidgetId: out?.id ?? null,
  };
}

/**
 * Spawns a chained downstream AI Flow node directly to the right of `sourceFlow`
 * connected via an animated purple pipeline edge.
 */
export function spawnChainedFlowStep(
  sourceFlow: CanvasWidget,
  allWidgets: CanvasWidget[],
  ctx: FlowExecutionContext
): {
  nextFlow: CanvasWidget;
  connector: CanvasWidget;
  nextWidgets: CanvasWidget[];
} {
  const maxZ = allWidgets.reduce((m, w) => Math.max(m, w.z_index), 0);
  const nextFlowId = generateUuid();
  const prevFmt = sourceFlow.style.flowData?.targetFormat ?? "table";
  const nextFmt: FlowTargetFormat =
    prevFmt === "table"
      ? "doc"
      : prevFmt === "doc"
        ? "kanban"
        : prevFmt === "kanban"
          ? "diagram"
          : "kpi_card";

  const nextFlow: CanvasWidget = {
    id: nextFlowId,
    board_id: ctx.boardId,
    parent_frame_id: sourceFlow.parent_frame_id,
    type: "flow",
    x: Math.round(sourceFlow.x + sourceFlow.width + 90),
    y: Math.round(sourceFlow.y),
    width: 310,
    height: 235,
    rotation: 0,
    z_index: maxZ + 1,
    content: `Step · ${nextFmt.toUpperCase()}`,
    style: {
      flowData: {
        targetFormat: nextFmt,
        prompt: `Transform upstream ${prevFmt} output into an actionable ${nextFmt}`,
        status: "idle",
      },
    },
    is_locked: false,
    created_by: ctx.userId,
    author_name: ctx.authorName,
  };

  const connector: CanvasWidget = {
    id: generateUuid(),
    board_id: ctx.boardId,
    parent_frame_id: sourceFlow.parent_frame_id,
    type: "connector",
    x: Math.round(sourceFlow.x + sourceFlow.width),
    y: Math.round(sourceFlow.y + sourceFlow.height / 2),
    width: 90,
    height: 20,
    rotation: 0,
    z_index: maxZ + 2,
    content: "Next Step",
    style: {
      fromId: sourceFlow.id,
      toId: nextFlowId,
      stroke: "#7c3aed",
      strokeWidth: 2.5,
      routing: "curved",
      endArrow: true,
    },
    is_locked: false,
    created_by: ctx.userId,
    author_name: ctx.authorName,
  };

  return {
    nextFlow,
    connector,
    nextWidgets: [...allWidgets, nextFlow, connector],
  };
}
