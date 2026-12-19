import type { Json } from "@/types/database";
import type { CanvasWidget, WidgetStyle, WidgetType } from "@/types/memo";
import { generateUuid } from "@/lib/id";

export type DiffStatus = "added" | "modified" | "removed" | "unchanged";

export interface SnapshotWidgetRecord {
  id: string;
  parent_frame_id: string | null;
  type: WidgetType;
  x: number;
  y: number;
  width: number;
  height: number;
  rotation: number;
  z_index: number;
  content: string;
  style: WidgetStyle;
  is_locked: boolean;
}

export interface BoardDiffEntry {
  key: string;
  status: DiffStatus;
  type: WidgetType;
  label: string;
  changes: string[];
  snapshotWidget?: SnapshotWidgetRecord;
  liveWidget?: CanvasWidget;
}

export interface BoardDiffSummary {
  entries: BoardDiffEntry[];
  addedCount: number;
  modifiedCount: number;
  removedCount: number;
  unchangedCount: number;
  highlightByLiveId: Record<string, DiffStatus>;
}

export function parseSnapshotWidgets(raw: Json): SnapshotWidgetRecord[] {
  if (!Array.isArray(raw)) return [];
  const out: SnapshotWidgetRecord[] = [];
  raw.forEach((item, idx) => {
    if (!item || typeof item !== "object" || Array.isArray(item)) return;
    const obj = item as Record<string, unknown>;
    const id =
      typeof obj.id === "string" && obj.id.trim()
        ? obj.id
        : typeof obj.tempId === "string" && obj.tempId.trim()
          ? obj.tempId
          : `snap_${idx}`;
    out.push({
      id,
      parent_frame_id:
        typeof obj.parent_frame_id === "string"
          ? obj.parent_frame_id
          : typeof obj.parentTempId === "string"
            ? obj.parentTempId
            : null,
      type: (typeof obj.type === "string" ? obj.type : "sticky") as WidgetType,
      x: typeof obj.x === "number" ? Math.round(obj.x) : 0,
      y: typeof obj.y === "number" ? Math.round(obj.y) : 0,
      width: typeof obj.width === "number" ? Math.round(obj.width) : 200,
      height: typeof obj.height === "number" ? Math.round(obj.height) : 180,
      rotation: typeof obj.rotation === "number" ? obj.rotation : 0,
      z_index: typeof obj.z_index === "number" ? obj.z_index : idx + 1,
      content: typeof obj.content === "string" ? obj.content : "",
      style:
        obj.style && typeof obj.style === "object" && !Array.isArray(obj.style)
          ? (obj.style as WidgetStyle)
          : {},
      is_locked: Boolean(obj.is_locked),
    });
  });
  return out;
}

function summarizeLabel(type: WidgetType, content: string): string {
  const clean = content.replace(/\s+/g, " ").trim();
  if (clean) return clean.length > 52 ? `${clean.slice(0, 52)}…` : clean;
  return `${type.replace("_", " ").toUpperCase()} widget`;
}

function stableStyleDigest(style: WidgetStyle): string {
  try {
    return JSON.stringify(style ?? {});
  } catch {
    return "";
  }
}

/**
 * Compares a historical snapshot against the current live canvas.
 * - "added": present on live canvas, not in snapshot
 * - "removed": present in snapshot, deleted from live canvas
 * - "modified": present in both with changed content, geometry, or style
 */
export function computeBoardVisualDiff(
  snapshotRaw: Json,
  liveWidgets: CanvasWidget[]
): BoardDiffSummary {
  const snapList = parseSnapshotWidgets(snapshotRaw);

  // Match by exact id first, then fallback by (type + close position/content) for template-serialized snapshots
  const unmatchedLive = new Map<string, CanvasWidget>();
  for (const lw of liveWidgets) {
    unmatchedLive.set(lw.id, lw);
  }

  const entries: BoardDiffEntry[] = [];
  const highlightByLiveId: Record<string, DiffStatus> = {};
  let addedCount = 0;
  let modifiedCount = 0;
  let removedCount = 0;
  let unchangedCount = 0;

  for (const sw of snapList) {
    let matchedLive = unmatchedLive.get(sw.id);

    if (!matchedLive) {
      // Fallback heuristic match when snapshot used tempId instead of UUID
      for (const candidate of unmatchedLive.values()) {
        if (candidate.type !== sw.type) continue;
        const closePos =
          Math.abs(candidate.x - sw.x) <= 4 &&
          Math.abs(candidate.y - sw.y) <= 4;
        const sameContent =
          sw.content.trim().length > 0 &&
          candidate.content.trim() === sw.content.trim();
        if (closePos || (sameContent && Math.abs(candidate.x - sw.x) < 160)) {
          matchedLive = candidate;
          break;
        }
      }
    }

    if (!matchedLive) {
      removedCount += 1;
      entries.push({
        key: `rem_${sw.id}`,
        status: "removed",
        type: sw.type,
        label: summarizeLabel(sw.type, sw.content),
        changes: ["Deleted from live canvas"],
        snapshotWidget: sw,
      });
      continue;
    }

    unmatchedLive.delete(matchedLive.id);

    const changes: string[] = [];
    if (matchedLive.content !== sw.content) {
      changes.push("Text / content updated");
    }
    if (
      Math.abs(matchedLive.x - sw.x) > 2 ||
      Math.abs(matchedLive.y - sw.y) > 2
    ) {
      changes.push(`Moved (${sw.x},${sw.y} → ${Math.round(matchedLive.x)},${Math.round(matchedLive.y)})`);
    }
    if (
      Math.abs(matchedLive.width - sw.width) > 2 ||
      Math.abs(matchedLive.height - sw.height) > 2
    ) {
      changes.push(`Resized (${sw.width}×${sw.height} → ${Math.round(matchedLive.width)}×${Math.round(matchedLive.height)})`);
    }
    if (stableStyleDigest(matchedLive.style) !== stableStyleDigest(sw.style)) {
      changes.push("Style / data changed");
    }

    if (changes.length > 0) {
      modifiedCount += 1;
      highlightByLiveId[matchedLive.id] = "modified";
      entries.push({
        key: `mod_${matchedLive.id}`,
        status: "modified",
        type: matchedLive.type,
        label: summarizeLabel(matchedLive.type, matchedLive.content || sw.content),
        changes,
        snapshotWidget: sw,
        liveWidget: matchedLive,
      });
    } else {
      unchangedCount += 1;
    }
  }

  for (const remainingLive of unmatchedLive.values()) {
    addedCount += 1;
    highlightByLiveId[remainingLive.id] = "added";
    entries.push({
      key: `add_${remainingLive.id}`,
      status: "added",
      type: remainingLive.type,
      label: summarizeLabel(remainingLive.type, remainingLive.content),
      changes: ["Added after this snapshot"],
      liveWidget: remainingLive,
    });
  }

  // Sort: removed first (most useful for cherry-pick), then modified, then added
  const order: Record<DiffStatus, number> = {
    removed: 0,
    modified: 1,
    added: 2,
    unchanged: 3,
  };
  entries.sort((a, b) => order[a.status] - order[b.status]);

  return {
    entries,
    addedCount,
    modifiedCount,
    removedCount,
    unchangedCount,
    highlightByLiveId,
  };
}

export function buildCherryPickedWidget(
  entry: BoardDiffEntry,
  boardId: string,
  userId: string | null,
  authorName: string,
  maxZ: number
): CanvasWidget | null {
  const sw = entry.snapshotWidget;
  if (!sw) return null;

  return {
    id: entry.liveWidget?.id ?? generateUuid(),
    board_id: boardId,
    parent_frame_id: entry.liveWidget?.parent_frame_id ?? null,
    type: sw.type,
    x: sw.x,
    y: sw.y,
    width: sw.width,
    height: sw.height,
    rotation: sw.rotation,
    z_index: entry.liveWidget?.z_index ?? maxZ + 1,
    content: sw.content,
    style: sw.style,
    is_locked: sw.is_locked,
    created_by: userId,
    author_name: authorName,
  };
}
