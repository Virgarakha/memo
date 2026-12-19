import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export const runtime = "nodejs";

export interface WorkspaceSearchHit {
  kind: "board" | "widget";
  boardId: string;
  boardTitle: string;
  widgetId: string | null;
  widgetType: string | null;
  pageId: string | null;
  title: string;
  snippet: string;
  updatedAt: string;
}

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const teamId = searchParams.get("teamId")?.trim() || "";
    const q = searchParams.get("q")?.trim() || "";

    const supabase = await createClient();
    const { data: userRes } = await supabase.auth.getUser();
    if (!userRes.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // Fetch all non-archived boards accessible to this user (optionally filtered by teamId)
    let boardsQuery = supabase
      .from("boards")
      .select("id, title, description, team_id, updated_at")
      .eq("is_archived", false)
      .order("updated_at", { ascending: false })
      .limit(80);

    if (teamId) {
      boardsQuery = boardsQuery.eq("team_id", teamId);
    }

    const { data: boards, error: bErr } = await boardsQuery;
    if (bErr) {
      return NextResponse.json({ error: bErr.message }, { status: 500 });
    }

    const boardList = boards ?? [];
    if (boardList.length === 0) {
      return NextResponse.json({ hits: [] as WorkspaceSearchHit[], boards: [] });
    }

    const boardIds = boardList.map((b) => b.id);
    const boardMap = new Map(boardList.map((b) => [b.id, b]));
    const hits: WorkspaceSearchHit[] = [];
    const lowerQ = q.toLowerCase();

    // Board title/description matches
    for (const b of boardList) {
      if (
        !lowerQ ||
        b.title.toLowerCase().includes(lowerQ) ||
        (b.description || "").toLowerCase().includes(lowerQ)
      ) {
        hits.push({
          kind: "board",
          boardId: b.id,
          boardTitle: b.title || "Untitled Board",
          widgetId: null,
          widgetType: null,
          pageId: null,
          title: b.title || "Untitled Board",
          snippet: b.description || "Open board canvas",
          updatedAt: b.updated_at,
        });
      }
    }

    // Widget content matches across team boards
    if (lowerQ.length >= 1) {
      const { data: widgets } = await supabase
        .from("board_widgets")
        .select("id, board_id, page_id, type, content, updated_at")
        .in("board_id", boardIds)
        .ilike("content", `%${q.replace(/[%_]/g, "")}%`)
        .order("updated_at", { ascending: false })
        .limit(45);

      for (const w of widgets ?? []) {
        const b = boardMap.get(w.board_id);
        if (!b) continue;
        const clean = (w.content || "").replace(/\s+/g, " ").trim();
        if (!clean) continue;
        hits.push({
          kind: "widget",
          boardId: w.board_id,
          boardTitle: b.title || "Untitled Board",
          widgetId: w.id,
          widgetType: w.type,
          pageId: w.page_id || "main",
          title: clean.slice(0, 84),
          snippet: `${w.type.toUpperCase()} in ${b.title || "Untitled Board"}`,
          updatedAt: w.updated_at,
        });
      }
    }

    return NextResponse.json({
      hits: hits.slice(0, 60),
      boards: boardList.map((b) => ({
        id: b.id,
        title: b.title || "Untitled Board",
        updated_at: b.updated_at,
      })),
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Search failed" },
      { status: 500 }
    );
  }
}
