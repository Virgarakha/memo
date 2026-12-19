import type { SupabaseClient } from "@supabase/supabase-js";
import { generateUuid } from "@/lib/id";
import type { Database, Json } from "@/types/database";
import type { CanvasWidget } from "@/types/memo";

export interface MemoWorkspaceBackupBundle {
  format: "memo-workspace-backup-v1";
  exportedAt: string;
  teamName: string;
  spaces: Array<{
    id: string;
    name: string;
    description: string;
    color: string;
  }>;
  boards: Array<{
    id: string;
    space_id: string | null;
    title: string;
    description: string;
    background_style: string;
    thumbnail_accent: string;
    pages: unknown;
    widgets: Array<{
      id: string;
      page_id: string;
      parent_frame_id: string | null;
      type: string;
      x: number;
      y: number;
      width: number;
      height: number;
      rotation: number;
      z_index: number;
      content: string;
      style: unknown;
      is_locked: boolean;
    }>;
  }>;
}

export async function exportFullTeamBackup(
  supabase: SupabaseClient<Database>,
  teamId: string,
  teamName: string
): Promise<MemoWorkspaceBackupBundle> {
  const [{ data: spaces }, { data: boards }] = await Promise.all([
    supabase
      .from("spaces")
      .select("id, name, description, color")
      .eq("team_id", teamId),
    supabase
      .from("boards")
      .select(
        "id, space_id, title, description, background_style, thumbnail_accent, pages"
      )
      .eq("team_id", teamId)
      .eq("is_archived", false),
  ]);

  const boardList = boards ?? [];
  const boardIds = boardList.map((b) => b.id);

  type BackupWidgetRow = {
    id: string;
    board_id: string;
    page_id: string;
    parent_frame_id: string | null;
    type: string;
    x: number;
    y: number;
    width: number;
    height: number;
    rotation: number;
    z_index: number;
    content: string;
    style: NonNullable<Json>;
    is_locked: boolean;
  };

  let allWidgets: BackupWidgetRow[] = [];
  if (boardIds.length > 0) {
    const { data } = await supabase
      .from("board_widgets")
      .select(
        "id, board_id, page_id, parent_frame_id, type, x, y, width, height, rotation, z_index, content, style, is_locked"
      )
      .in("board_id", boardIds)
      .order("z_index", { ascending: true });
    allWidgets = (data ?? []) as BackupWidgetRow[];
  }

  const widgetsByBoard = new Map<string, BackupWidgetRow[]>();
  for (const w of allWidgets) {
    const arr = widgetsByBoard.get(w.board_id) ?? [];
    arr.push(w);
    widgetsByBoard.set(w.board_id, arr);
  }

  return {
    format: "memo-workspace-backup-v1",
    exportedAt: new Date().toISOString(),
    teamName,
    spaces: (spaces ?? []).map((s) => ({
      id: s.id,
      name: s.name,
      description: s.description || "",
      color: s.color || "#3859ff",
    })),
    boards: boardList.map((b) => ({
      id: b.id,
      space_id: b.space_id,
      title: b.title,
      description: b.description || "",
      background_style: b.background_style || "grid",
      thumbnail_accent: b.thumbnail_accent || "#eef2ff",
      pages: b.pages ?? [{ id: "main", name: "Page 1" }],
      widgets: (widgetsByBoard.get(b.id) ?? []).map((w) => ({
        id: w.id,
        page_id: w.page_id || "main",
        parent_frame_id: w.parent_frame_id,
        type: w.type,
        x: w.x,
        y: w.y,
        width: w.width,
        height: w.height,
        rotation: w.rotation,
        z_index: w.z_index,
        content: w.content,
        style: w.style,
        is_locked: w.is_locked,
      })),
    })),
  };
}

export async function importTeamBackupBundle(
  supabase: SupabaseClient<Database>,
  bundle: MemoWorkspaceBackupBundle,
  teamId: string,
  userId: string,
  authorName: string
): Promise<{ importedBoards: number; importedWidgets: number }> {
  if (bundle.format !== "memo-workspace-backup-v1" || !Array.isArray(bundle.boards)) {
    throw new Error("Invalid .memo-workspace.json backup file.");
  }

  const spaceIdMap = new Map<string, string>();
  for (const sp of bundle.spaces ?? []) {
    const newSpaceId = generateUuid();
    const { error } = await supabase.from("spaces").insert({
      id: newSpaceId,
      team_id: teamId,
      name: `${sp.name} (Restored)`,
      description: sp.description || "",
      color: sp.color || "#3859ff",
      created_by: userId,
    });
    if (!error) {
      spaceIdMap.set(sp.id, newSpaceId);
    }
  }

  let importedBoards = 0;
  let importedWidgets = 0;

  for (const b of bundle.boards) {
    const newBoardId = generateUuid();
    const { error: bErr } = await supabase.from("boards").insert({
      id: newBoardId,
      team_id: teamId,
      owner_id: userId,
      space_id: b.space_id ? (spaceIdMap.get(b.space_id) ?? null) : null,
      title: `${b.title || "Restored Board"} (Backup)`,
      description: b.description || "",
      background_style: b.background_style || "grid",
      thumbnail_accent: b.thumbnail_accent || "#eef2ff",
      pages: (b.pages ?? [{ id: "main", name: "Page 1" }]) as NonNullable<Json>,
      team_access: "edit",
      public_access: "none",
    });

    if (bErr) continue;
    importedBoards++;

    const rawWidgets = b.widgets ?? [];
    if (rawWidgets.length === 0) continue;

    const idMap = new Map<string, string>();
    for (const w of rawWidgets) {
      idMap.set(w.id, generateUuid());
    }

    const frames: Database["public"]["Tables"]["board_widgets"]["Insert"][] = [];
    const rest: Database["public"]["Tables"]["board_widgets"]["Insert"][] = [];

    for (const w of rawWidgets) {
      const styleObj =
        w.style && typeof w.style === "object"
          ? { ...(w.style as CanvasWidget["style"]) }
          : {};
      if (styleObj.fromId && idMap.has(styleObj.fromId)) {
        styleObj.fromId = idMap.get(styleObj.fromId)!;
      }
      if (styleObj.toId && idMap.has(styleObj.toId)) {
        styleObj.toId = idMap.get(styleObj.toId)!;
      }
      if (styleObj.nextFrameId) {
        styleObj.nextFrameId = idMap.get(styleObj.nextFrameId) ?? null;
      }

      const row: Database["public"]["Tables"]["board_widgets"]["Insert"] = {
        id: idMap.get(w.id)!,
        board_id: newBoardId,
        page_id: w.page_id || "main",
        parent_frame_id:
          w.parent_frame_id && idMap.has(w.parent_frame_id)
            ? idMap.get(w.parent_frame_id)!
            : null,
        type: w.type,
        x: w.x,
        y: w.y,
        width: w.width,
        height: w.height,
        rotation: w.rotation || 0,
        z_index: w.z_index || 1,
        content: w.content || "",
        style: styleObj as unknown as NonNullable<Json>,
        is_locked: Boolean(w.is_locked),
        created_by: userId,
        author_name: authorName,
      };

      if (w.type === "frame") frames.push(row);
      else rest.push(row);
    }

    if (frames.length > 0) {
      await supabase.from("board_widgets").insert(frames);
    }
    if (rest.length > 0) {
      await supabase.from("board_widgets").insert(rest);
    }
    importedWidgets += rawWidgets.length;
  }

  return { importedBoards, importedWidgets };
}
