import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import BoardEmbedPlayer from "@/components/board/BoardEmbedPlayer";
import type { Board, BoardSessionInfo, CanvasWidget } from "@/types/memo";

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default async function EmbedBoardPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ frame?: string; widget?: string; theme?: string }>;
}) {
  const [{ id }, query] = await Promise.all([params, searchParams]);

  if (!UUID_REGEX.test(id)) {
    return <EmbedUnavailableView message="Invalid board link." />;
  }

  const supabase = await createClient();
  const { data: rawSession } = await supabase.rpc("get_board_session_info", {
    p_board_id: id,
  });

  const sessionInfo = (rawSession as unknown as BoardSessionInfo) ?? {
    board_exists: false,
    raw_role: "none",
    effective_role: "none",
    is_quota_locked: false,
  };

  if (!sessionInfo.board_exists || sessionInfo.effective_role === "none") {
    return (
      <EmbedUnavailableView
        message="This Memo board is private or unavailable for public embedding."
        boardId={id}
      />
    );
  }

  const [boardRes, widgetsRes] = await Promise.all([
    supabase.from("boards").select("*").eq("id", id).maybeSingle(),
    supabase
      .from("board_widgets")
      .select("*")
      .eq("board_id", id)
      .order("z_index", { ascending: true }),
  ]);

  const board = boardRes.data as Board | null;
  if (!board) {
    return <EmbedUnavailableView message="Board not found." />;
  }

  const allWidgets: CanvasWidget[] = (widgetsRes.data ?? []).map((w) => ({
    ...w,
    type: w.type as CanvasWidget["type"],
    style: (w.style ?? {}) as CanvasWidget["style"],
  }));

  const frameParam = typeof query.frame === "string" ? query.frame.trim() : "";
  const widgetParam = typeof query.widget === "string" ? query.widget.trim() : "";
  const themeOverride = typeof query.theme === "string" ? query.theme.trim() : "";

  let filteredWidgets = allWidgets;
  let focusLabel: string | undefined;
  let focusFrameId: string | undefined;
  let focusWidgetId: string | undefined;

  if (frameParam) {
    const targetFrame = allWidgets.find(
      (w) => w.id === frameParam && w.type === "frame"
    );
    if (targetFrame) {
      focusFrameId = targetFrame.id;
      focusLabel = targetFrame.content || "Frame";
      const includedIds = new Set<string>([targetFrame.id]);
      for (const w of allWidgets) {
        if (w.id === targetFrame.id || w.type === "connector") continue;
        if (w.parent_frame_id === targetFrame.id) {
          includedIds.add(w.id);
          continue;
        }
        const cx = w.x + w.width / 2;
        const cy = w.y + w.height / 2;
        if (
          cx >= targetFrame.x &&
          cx <= targetFrame.x + targetFrame.width &&
          cy >= targetFrame.y &&
          cy <= targetFrame.y + targetFrame.height
        ) {
          includedIds.add(w.id);
        }
      }
      filteredWidgets = allWidgets.filter((w) => {
        if (includedIds.has(w.id)) return true;
        if (w.type === "connector") {
          return (
            Boolean(w.style.fromId && includedIds.has(w.style.fromId)) &&
            Boolean(w.style.toId && includedIds.has(w.style.toId))
          );
        }
        return false;
      });
    }
  } else if (widgetParam) {
    const targetWidget = allWidgets.find((w) => w.id === widgetParam);
    if (targetWidget) {
      focusWidgetId = targetWidget.id;
      focusLabel =
        targetWidget.content?.slice(0, 42) || targetWidget.type.toUpperCase();
      filteredWidgets = [targetWidget];
    }
  }

  return (
    <BoardEmbedPlayer
      board={board}
      widgets={filteredWidgets}
      focusLabel={focusLabel}
      focusFrameId={focusFrameId}
      focusWidgetId={focusWidgetId}
      themeOverride={themeOverride || undefined}
    />
  );
}

function EmbedUnavailableView({
  message,
  boardId,
}: {
  message: string;
  boardId?: string;
}) {
  return (
    <div className="min-h-screen bg-[#fbfaf7] flex items-center justify-center p-6">
      <div className="max-w-sm w-full rounded-2xl bg-white border border-[#e4e4e0] p-6 text-center shadow-xs space-y-3">
        <p className="text-sm font-semibold text-[#1c1c1e]">
          Memo Embed Showcase
        </p>
        <p className="text-xs text-[#656871] leading-relaxed">{message}</p>
        {boardId && (
          <Link
            href={`/board/${boardId}`}
            target="_blank"
            className="inline-flex h-8.5 px-4 rounded-lg bg-[#3859ff] hover:bg-[#2948eb] text-white text-xs font-semibold items-center justify-center"
          >
            Open in Memo
          </Link>
        )}
      </div>
    </div>
  );
}
