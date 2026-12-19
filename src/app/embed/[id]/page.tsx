import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import BoardEmbedPlayer from "@/components/board/BoardEmbedPlayer";
import type { Board, BoardSessionInfo, CanvasWidget } from "@/types/memo";

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default async function EmbedBoardPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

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

  const widgets: CanvasWidget[] = (widgetsRes.data ?? []).map((w) => ({
    ...w,
    type: w.type as CanvasWidget["type"],
    style: (w.style ?? {}) as CanvasWidget["style"],
  }));

  return <BoardEmbedPlayer board={board} widgets={widgets} />;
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
