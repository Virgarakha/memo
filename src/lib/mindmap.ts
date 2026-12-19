import { generateUuid } from "@/lib/id";
import type { CanvasWidget } from "@/types/memo";

export const MINDMAP_BRANCH_COLORS = [
  "#4262ff",
  "#10b981",
  "#f59e0b",
  "#ec4899",
  "#8b5cf6",
  "#06b6d4",
];

const H_GAP = 86;
const V_GAP = 22;

function lightenHexBg(hex: string): string {
  switch (hex) {
    case "#4262ff":
      return "#eef2ff";
    case "#10b981":
      return "#ecfdf5";
    case "#f59e0b":
      return "#fffbeb";
    case "#ec4899":
      return "#fdf2f8";
    case "#8b5cf6":
      return "#f5f3ff";
    case "#06b6d4":
      return "#ecfeff";
    default:
      return "#f8fafc";
  }
}

/**
 * Computes collapsed Mind Map visibility:
 * - `hiddenWidgetIds`: descendant nodes + connectors hidden by any ancestor with `collapsed: true`
 * - `descendantCountByNodeId`: total descendant node count for every Mind Map node (for +/- pill badges)
 */
export function getCollapsedMindMapInfo(allWidgets: CanvasWidget[]): {
  hiddenWidgetIds: Set<string>;
  descendantCountByNodeId: Map<string, number>;
} {
  const hiddenWidgetIds = new Set<string>();
  const descendantCountByNodeId = new Map<string, number>();

  const childrenByParent = new Map<string, CanvasWidget[]>();
  const nodeById = new Map<string, CanvasWidget>();

  for (const w of allWidgets) {
    if (!w.style.mindMapNode) continue;
    nodeById.set(w.id, w);
    const pid = w.style.mindMapNode.parentId;
    if (pid) {
      const list = childrenByParent.get(pid) ?? [];
      list.push(w);
      childrenByParent.set(pid, list);
    }
  }

  function countDescendants(nodeId: string): number {
    if (descendantCountByNodeId.has(nodeId)) {
      return descendantCountByNodeId.get(nodeId)!;
    }
    const kids = childrenByParent.get(nodeId) ?? [];
    let total = kids.length;
    for (const k of kids) {
      total += countDescendants(k.id);
    }
    descendantCountByNodeId.set(nodeId, total);
    return total;
  }

  for (const id of nodeById.keys()) {
    countDescendants(id);
  }

  function hideSubtree(parentId: string) {
    const kids = childrenByParent.get(parentId) ?? [];
    for (const k of kids) {
      hiddenWidgetIds.add(k.id);
      hideSubtree(k.id);
    }
  }

  for (const node of nodeById.values()) {
    if (node.style.mindMapNode?.collapsed) {
      hideSubtree(node.id);
    }
  }

  // Also hide connectors pointing to or from hidden mind-map nodes
  if (hiddenWidgetIds.size > 0) {
    for (const w of allWidgets) {
      if (w.type !== "connector") continue;
      if (
        (w.style.fromId && hiddenWidgetIds.has(w.style.fromId)) ||
        (w.style.toId && hiddenWidgetIds.has(w.style.toId))
      ) {
        hiddenWidgetIds.add(w.id);
      }
    }
  }

  return { hiddenWidgetIds, descendantCountByNodeId };
}

/**
 * Recursively computes balanced non-overlapping positions for all nodes in a Mind Map tree
 * anchored around the root node's current (x, y). Respects collapsed branches.
 */
export function relayoutMindMapTree(
  allWidgets: CanvasWidget[],
  rootId: string
): CanvasWidget[] {
  const root = allWidgets.find((w) => w.id === rootId);
  if (!root) return allWidgets;

  const { hiddenWidgetIds } = getCollapsedMindMapInfo(allWidgets);

  const treeNodes = allWidgets.filter(
    (w) =>
      w.style.mindMapNode?.rootId === rootId &&
      w.id !== rootId &&
      !hiddenWidgetIds.has(w.id)
  );
  if (treeNodes.length === 0) return allWidgets;

  const childrenMap = new Map<string, CanvasWidget[]>();
  for (const node of treeNodes) {
    const pid = node.style.mindMapNode?.parentId;
    if (!pid) continue;
    const list = childrenMap.get(pid) ?? [];
    list.push(node);
    childrenMap.set(pid, list);
  }

  // Compute vertical span of a node's subtree
  const spanCache = new Map<string, number>();
  function computeSpan(node: CanvasWidget): number {
    if (spanCache.has(node.id)) return spanCache.get(node.id)!;
    const kids = childrenMap.get(node.id) ?? [];
    if (kids.length === 0) {
      spanCache.set(node.id, node.height);
      return node.height;
    }
    const kidsTotal =
      kids.reduce((acc, k) => acc + computeSpan(k), 0) +
      (kids.length - 1) * V_GAP;
    const span = Math.max(node.height, kidsTotal);
    spanCache.set(node.id, span);
    return span;
  }

  const nextPos = new Map<string, { x: number; y: number }>();

  function placeSubtree(
    children: CanvasWidget[],
    parentCenterY: number,
    parentLeft: number,
    parentRight: number,
    dir: "right" | "left"
  ) {
    if (children.length === 0) return;
    const totalSpan =
      children.reduce((acc, c) => acc + computeSpan(c), 0) +
      (children.length - 1) * V_GAP;
    let cursorY = parentCenterY - totalSpan / 2;

    for (const child of children) {
      const span = computeSpan(child);
      const childCenterY = cursorY + span / 2;
      const childX =
        dir === "right"
          ? Math.round(parentRight + H_GAP)
          : Math.round(parentLeft - H_GAP - child.width);
      const childY = Math.round(childCenterY - child.height / 2);

      nextPos.set(child.id, { x: childX, y: childY });

      const grandKids = childrenMap.get(child.id) ?? [];
      if (grandKids.length > 0) {
        placeSubtree(
          grandKids,
          childCenterY,
          childX,
          childX + child.width,
          dir
        );
      }

      cursorY += span + V_GAP;
    }
  }

  const rootKids = childrenMap.get(root.id) ?? [];
  const rightKids = rootKids.filter(
    (k) => (k.style.mindMapNode?.direction ?? "right") === "right"
  );
  const leftKids = rootKids.filter(
    (k) => k.style.mindMapNode?.direction === "left"
  );

  const rootCenterY = root.y + root.height / 2;
  placeSubtree(rightKids, rootCenterY, root.x, root.x + root.width, "right");
  placeSubtree(leftKids, rootCenterY, root.x, root.x + root.width, "left");

  return allWidgets.map((w) => {
    const pos = nextPos.get(w.id);
    return pos ? { ...w, x: pos.x, y: pos.y } : w;
  });
}

/**
 * Spawns a brand-new starter Mind Map (Central Topic + 3 balanced branches) at (originX, originY).
 */
export function buildInitialMindMapWidgets(
  boardId: string,
  originX: number,
  originY: number,
  baseZ: number,
  userId: string | null,
  authorName: string
): { widgets: CanvasWidget[]; rootId: string } {
  const rootId = generateUuid();
  let z = baseZ + 1;

  const rootNode: CanvasWidget = {
    id: rootId,
    board_id: boardId,
    parent_frame_id: null,
    type: "shape",
    x: Math.round(originX),
    y: Math.round(originY),
    width: 220,
    height: 68,
    rotation: 0,
    z_index: z++,
    content: "Central Topic",
    style: {
      variant: "pill",
      fill: "#050038",
      stroke: "#050038",
      strokeWidth: 2,
      textColor: "#ffffff",
      fontSize: 16,
      fontFamily: "display",
      mindMapNode: {
        rootId,
        parentId: null,
        branchColor: "#4262ff",
        direction: "right",
      },
    },
    is_locked: false,
    created_by: userId,
    author_name: authorName,
  };

  const starterLabels = [
    { text: "Key Idea 1", dir: "right" as const, color: MINDMAP_BRANCH_COLORS[0] },
    { text: "Key Idea 2", dir: "right" as const, color: MINDMAP_BRANCH_COLORS[1] },
    { text: "Key Idea 3", dir: "left" as const, color: MINDMAP_BRANCH_COLORS[2] },
  ];

  const nodes: CanvasWidget[] = [rootNode];
  const connectors: CanvasWidget[] = [];

  for (const item of starterLabels) {
    const childId = generateUuid();
    nodes.push({
      id: childId,
      board_id: boardId,
      parent_frame_id: null,
      type: "shape",
      x: Math.round(originX + 260),
      y: Math.round(originY),
      width: 184,
      height: 54,
      rotation: 0,
      z_index: z++,
      content: item.text,
      style: {
        variant: "pill",
        fill: lightenHexBg(item.color),
        stroke: item.color,
        strokeWidth: 2,
        textColor: "#050038",
        fontSize: 14,
        mindMapNode: {
          rootId,
          parentId: rootId,
          branchColor: item.color,
          direction: item.dir,
        },
      },
      is_locked: false,
      created_by: userId,
      author_name: authorName,
    });

    connectors.push({
      id: generateUuid(),
      board_id: boardId,
      parent_frame_id: null,
      type: "connector",
      x: Math.round(originX),
      y: Math.round(originY),
      width: 80,
      height: 10,
      rotation: 0,
      z_index: z++,
      content: "",
      style: {
        fromId: rootId,
        toId: childId,
        stroke: item.color,
        strokeWidth: 2.5,
        routing: "curved",
        endArrow: false,
      },
      is_locked: false,
      created_by: userId,
      author_name: authorName,
    });
  }

  const laidOut = relayoutMindMapTree([...nodes, ...connectors], rootId);
  return { widgets: laidOut, rootId };
}

/**
 * Adds a child branch (`Tab`) or sibling branch (`Enter`) to an existing Mind Map node
 * and automatically re-balances the entire Mind Map tree!
 */
export function appendMindMapBranch(
  allWidgets: CanvasWidget[],
  sourceNode: CanvasWidget,
  mode: "child" | "sibling",
  boardId: string,
  userId: string | null,
  authorName: string
): {
  nextWidgets: CanvasWidget[];
  addedWidgets: CanvasWidget[];
  createdNodeId: string;
} | null {
  const meta = sourceNode.style.mindMapNode;
  if (!meta) return null;

  const rootId = meta.rootId;
  const parentId =
    mode === "child" || meta.parentId === null ? sourceNode.id : meta.parentId;
  const parentNode = allWidgets.find((w) => w.id === parentId) ?? sourceNode;

  const existingChildrenOfRoot = allWidgets.filter(
    (w) => w.style.mindMapNode?.parentId === rootId
  );

  let branchColor = meta.branchColor || MINDMAP_BRANCH_COLORS[0];
  let direction: "right" | "left" = meta.direction || "right";

  if (parentId === rootId) {
    branchColor =
      MINDMAP_BRANCH_COLORS[
        existingChildrenOfRoot.length % MINDMAP_BRANCH_COLORS.length
      ];
    const rightCount = existingChildrenOfRoot.filter(
      (c) => (c.style.mindMapNode?.direction ?? "right") === "right"
    ).length;
    const leftCount = existingChildrenOfRoot.length - rightCount;
    direction = rightCount <= leftCount + 1 ? "right" : "left";
  }

  const maxZ = allWidgets.reduce((m, w) => Math.max(m, w.z_index), 0);
  const newNodeId = generateUuid();

  const newNode: CanvasWidget = {
    id: newNodeId,
    board_id: boardId,
    parent_frame_id: parentNode.parent_frame_id,
    type: "shape",
    x: parentNode.x + (direction === "right" ? 240 : -240),
    y: parentNode.y,
    width: 184,
    height: 54,
    rotation: 0,
    z_index: maxZ + 1,
    content: "New sub-topic",
    style: {
      variant: "pill",
      fill: lightenHexBg(branchColor),
      stroke: branchColor,
      strokeWidth: 2,
      textColor: "#050038",
      fontSize: 14,
      mindMapNode: {
        rootId,
        parentId,
        branchColor,
        direction,
      },
    },
    is_locked: false,
    created_by: userId,
    author_name: authorName,
  };

  const newConnector: CanvasWidget = {
    id: generateUuid(),
    board_id: boardId,
    parent_frame_id: parentNode.parent_frame_id,
    type: "connector",
    x: parentNode.x,
    y: parentNode.y,
    width: 80,
    height: 10,
    rotation: 0,
    z_index: maxZ + 2,
    content: "",
    style: {
      fromId: parentId,
      toId: newNodeId,
      stroke: branchColor,
      strokeWidth: 2.5,
      routing: "curved",
      endArrow: false,
    },
    is_locked: false,
    created_by: userId,
    author_name: authorName,
  };

  const combined = [...allWidgets, newNode, newConnector];
  const relaidOut = relayoutMindMapTree(combined, rootId);

  // Return all widgets whose coordinates changed or were newly created so DB & Realtime sync cleanly
  const beforeMap = new Map(allWidgets.map((w) => [w.id, w]));
  const changedOrNew = relaidOut.filter((w) => {
    const prev = beforeMap.get(w.id);
    if (!prev) return true;
    return prev.x !== w.x || prev.y !== w.y;
  });

  return {
    nextWidgets: relaidOut,
    addedWidgets: changedOrNew,
    createdNodeId: newNodeId,
  };
}

/**
 * Toggles collapsed/expanded state of a Mind Map node and re-balances the tree.
 */
export function toggleMindMapNodeCollapse(
  allWidgets: CanvasWidget[],
  nodeId: string
): {
  nextWidgets: CanvasWidget[];
  changedWidgets: CanvasWidget[];
  isCollapsed: boolean;
} | null {
  const target = allWidgets.find((w) => w.id === nodeId);
  const meta = target?.style.mindMapNode;
  if (!target || !meta) return null;

  const nextCollapsed = !Boolean(meta.collapsed);
  const toggled = allWidgets.map((w) =>
    w.id === nodeId
      ? {
          ...w,
          style: {
            ...w.style,
            mindMapNode: { ...meta, collapsed: nextCollapsed },
          },
        }
      : w
  );

  const relaidOut = relayoutMindMapTree(toggled, meta.rootId);
  const beforeMap = new Map(allWidgets.map((w) => [w.id, w]));
  const changedWidgets = relaidOut.filter((w) => {
    const prev = beforeMap.get(w.id);
    if (!prev) return true;
    return (
      prev.x !== w.x ||
      prev.y !== w.y ||
      prev.style.mindMapNode?.collapsed !== w.style.mindMapNode?.collapsed
    );
  });

  return { nextWidgets: relaidOut, changedWidgets, isCollapsed: nextCollapsed };
}

/**
 * Expands a Mind Map node with multiple child ideas (e.g. from AI Expand Branch)
 * and automatically re-balances the entire tree.
 */
export function expandMindMapNodeWithIdeas(
  allWidgets: CanvasWidget[],
  sourceNode: CanvasWidget,
  ideas: string[],
  boardId: string,
  userId: string | null,
  authorName: string
): {
  nextWidgets: CanvasWidget[];
  changedWidgets: CanvasWidget[];
  createdIds: string[];
} | null {
  const meta = sourceNode.style.mindMapNode;
  if (!meta || ideas.length === 0) return null;

  const rootId = meta.rootId;
  const parentId = sourceNode.id;

  // Ensure source node is expanded first
  let working = allWidgets.map((w) =>
    w.id === sourceNode.id && w.style.mindMapNode?.collapsed
      ? {
          ...w,
          style: {
            ...w.style,
            mindMapNode: { ...w.style.mindMapNode, collapsed: false },
          },
        }
      : w
  );

  const existingRootKids = working.filter(
    (w) => w.style.mindMapNode?.parentId === rootId
  );
  let maxZ = working.reduce((m, w) => Math.max(m, w.z_index), 0);
  const createdIds: string[] = [];

  ideas.slice(0, 6).forEach((rawIdea, idx) => {
    const label = rawIdea.trim();
    if (!label) return;
    let branchColor = meta.branchColor || MINDMAP_BRANCH_COLORS[0];
    let direction: "right" | "left" = meta.direction || "right";

    if (parentId === rootId) {
      const totalIdx = existingRootKids.length + idx;
      branchColor = MINDMAP_BRANCH_COLORS[totalIdx % MINDMAP_BRANCH_COLORS.length];
      direction = totalIdx % 2 === 0 ? "right" : "left";
    }

    const newNodeId = generateUuid();
    createdIds.push(newNodeId);

    const newNode: CanvasWidget = {
      id: newNodeId,
      board_id: boardId,
      parent_frame_id: sourceNode.parent_frame_id,
      type: "shape",
      x: sourceNode.x + (direction === "right" ? 240 : -240),
      y: sourceNode.y + idx * 64,
      width: 196,
      height: 54,
      rotation: 0,
      z_index: ++maxZ,
      content: label,
      style: {
        variant: "pill",
        fill: lightenHexBg(branchColor),
        stroke: branchColor,
        strokeWidth: 2,
        textColor: "#050038",
        fontSize: 13.5,
        mindMapNode: {
          rootId,
          parentId,
          branchColor,
          direction,
        },
      },
      is_locked: false,
      created_by: userId,
      author_name: authorName,
    };

    const newConnector: CanvasWidget = {
      id: generateUuid(),
      board_id: boardId,
      parent_frame_id: sourceNode.parent_frame_id,
      type: "connector",
      x: sourceNode.x,
      y: sourceNode.y,
      width: 80,
      height: 10,
      rotation: 0,
      z_index: ++maxZ,
      content: "",
      style: {
        fromId: parentId,
        toId: newNodeId,
        stroke: branchColor,
        strokeWidth: 2.5,
        routing: "curved",
        endArrow: false,
      },
      is_locked: false,
      created_by: userId,
      author_name: authorName,
    };

    working = [...working, newNode, newConnector];
  });

  const relaidOut = relayoutMindMapTree(working, rootId);
  const beforeMap = new Map(allWidgets.map((w) => [w.id, w]));
  const changedWidgets = relaidOut.filter((w) => {
    const prev = beforeMap.get(w.id);
    if (!prev) return true;
    return (
      prev.x !== w.x ||
      prev.y !== w.y ||
      prev.style.mindMapNode?.collapsed !== w.style.mindMapNode?.collapsed
    );
  });

  return { nextWidgets: relaidOut, changedWidgets, createdIds };
}
