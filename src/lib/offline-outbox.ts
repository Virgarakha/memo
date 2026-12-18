import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database, Json } from "@/types/database";
import type { CanvasWidget } from "@/types/memo";

export interface BoardOutboxEnvelope {
  upserts: Record<string, CanvasWidget>;
  deletes: string[];
  updatedAt: string;
}

const OUTBOX_PREFIX = "memo:offline-outbox-v1:";

function getStorageKey(boardId: string): string {
  return `${OUTBOX_PREFIX}${boardId}`;
}

export function loadBoardOutbox(boardId: string): BoardOutboxEnvelope {
  if (typeof window === "undefined") {
    return { upserts: {}, deletes: [], updatedAt: "" };
  }
  try {
    const raw = window.localStorage.getItem(getStorageKey(boardId));
    if (!raw) return { upserts: {}, deletes: [], updatedAt: "" };
    const parsed = JSON.parse(raw) as Partial<BoardOutboxEnvelope>;
    return {
      upserts:
        parsed.upserts && typeof parsed.upserts === "object"
          ? parsed.upserts
          : {},
      deletes: Array.isArray(parsed.deletes) ? parsed.deletes : [],
      updatedAt: typeof parsed.updatedAt === "string" ? parsed.updatedAt : "",
    };
  } catch {
    return { upserts: {}, deletes: [], updatedAt: "" };
  }
}

export function saveBoardOutbox(
  boardId: string,
  envelope: BoardOutboxEnvelope
): number {
  const count =
    Object.keys(envelope.upserts).length + envelope.deletes.length;
  if (typeof window === "undefined") return count;
  try {
    if (count === 0) {
      window.localStorage.removeItem(getStorageKey(boardId));
    } else {
      window.localStorage.setItem(
        getStorageKey(boardId),
        JSON.stringify(envelope)
      );
    }
  } catch {
    // Ignore storage quota limits
  }
  return count;
}

export function getOutboxPendingCount(boardId: string): number {
  const env = loadBoardOutbox(boardId);
  return Object.keys(env.upserts).length + env.deletes.length;
}

export function enqueueOutboxUpserts(
  boardId: string,
  items: CanvasWidget[]
): number {
  if (items.length === 0) return getOutboxPendingCount(boardId);
  const env = loadBoardOutbox(boardId);
  const deleteSet = new Set(env.deletes);
  for (const item of items) {
    if (item.style.uploading) continue;
    deleteSet.delete(item.id);
    env.upserts[item.id] = item;
  }
  env.deletes = Array.from(deleteSet);
  env.updatedAt = new Date().toISOString();
  return saveBoardOutbox(boardId, env);
}

export function enqueueOutboxDeletes(
  boardId: string,
  widgetIds: string[]
): number {
  if (widgetIds.length === 0) return getOutboxPendingCount(boardId);
  const env = loadBoardOutbox(boardId);
  const deleteSet = new Set(env.deletes);
  for (const id of widgetIds) {
    delete env.upserts[id];
    deleteSet.add(id);
  }
  env.deletes = Array.from(deleteSet);
  env.updatedAt = new Date().toISOString();
  return saveBoardOutbox(boardId, env);
}

export async function flushBoardOutboxToSupabase(
  supabase: SupabaseClient<Database>,
  boardId: string
): Promise<{ flushed: boolean; remaining: number }> {
  const env = loadBoardOutbox(boardId);
  const upsertList = Object.values(env.upserts);
  const deleteList = env.deletes;

  if (upsertList.length === 0 && deleteList.length === 0) {
    return { flushed: false, remaining: 0 };
  }

  // 1. Insert/upsert frames first so parent_frame_id foreign keys succeed
  const toPayload = (w: CanvasWidget) => ({
    id: w.id,
    board_id: w.board_id,
    parent_frame_id: w.parent_frame_id,
    type: w.type,
    x: Math.round(w.x),
    y: Math.round(w.y),
    width: Math.round(w.width),
    height: Math.round(w.height),
    rotation: w.rotation,
    z_index: w.z_index,
    content: w.content,
    style: w.style as unknown as NonNullable<Json>,
    is_locked: w.is_locked,
    created_by: w.created_by,
    author_name: w.author_name,
  });

  const frameRows = upsertList
    .filter((w) => w.type === "frame")
    .map(toPayload);
  const childRows = upsertList
    .filter((w) => w.type !== "frame")
    .map(toPayload);

  if (frameRows.length > 0) {
    const { error } = await supabase
      .from("board_widgets")
      .upsert(frameRows, { onConflict: "id" });
    if (error) {
      return {
        flushed: false,
        remaining: upsertList.length + deleteList.length,
      };
    }
  }

  if (childRows.length > 0) {
    const { error } = await supabase
      .from("board_widgets")
      .upsert(childRows, { onConflict: "id" });
    if (error) {
      return {
        flushed: false,
        remaining: upsertList.length + deleteList.length,
      };
    }
  }

  if (deleteList.length > 0) {
    const { error } = await supabase
      .from("board_widgets")
      .delete()
      .in("id", deleteList);
    if (error) {
      return {
        flushed: false,
        remaining: deleteList.length,
      };
    }
  }

  saveBoardOutbox(boardId, { upserts: {}, deletes: [], updatedAt: "" });
  return { flushed: true, remaining: 0 };
}
