import type { Board, CanvasWidget } from "@/types/memo";

export interface CachedBoardSnapshot {
  boardId: string;
  board: Board;
  widgets: CanvasWidget[];
  widgetCount: number;
  savedAt: string;
}

const DB_NAME = "memo_offline_cache_v1";
const DB_VERSION = 1;
const STORE_NAME = "board_snapshots";

function openSnapshotDb(): Promise<IDBDatabase | null> {
  if (typeof window === "undefined" || !("indexedDB" in window)) {
    return Promise.resolve(null);
  }
  return new Promise((resolve) => {
    try {
      const req = window.indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME, { keyPath: "boardId" });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function saveBoardSnapshotToIndexedDb(
  board: Board,
  widgets: CanvasWidget[]
): Promise<void> {
  const db = await openSnapshotDb();
  if (!db) return;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, "readwrite");
      const store = tx.objectStore(STORE_NAME);
      const record: CachedBoardSnapshot = {
        boardId: board.id,
        board,
        widgets: widgets.filter((w) => !w.style.uploading),
        widgetCount: widgets.length,
        savedAt: new Date().toISOString(),
      };
      store.put(record);
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => {
        db.close();
        resolve();
      };
    } catch {
      db.close();
      resolve();
    }
  });
}

export async function loadBoardSnapshotFromIndexedDb(
  boardId: string
): Promise<CachedBoardSnapshot | null> {
  const db = await openSnapshotDb();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, "readonly");
      const store = tx.objectStore(STORE_NAME);
      const getReq = store.get(boardId);
      getReq.onsuccess = () => {
        const res = (getReq.result as CachedBoardSnapshot | undefined) ?? null;
        db.close();
        resolve(res);
      };
      getReq.onerror = () => {
        db.close();
        resolve(null);
      };
    } catch {
      db.close();
      resolve(null);
    }
  });
}
