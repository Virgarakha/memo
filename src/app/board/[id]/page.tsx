import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import CanvasWorkspace from "@/components/board/CanvasWorkspace";
import RequestAccessScreen from "@/components/board/RequestAccessScreen";
import type {
  Board,
  BoardAccessRequest,
  BoardComment,
  BoardMember,
  BoardSessionInfo,
  CanvasWidget,
  MarketplaceTemplate,
  Profile,
  Space,
  Team,
} from "@/types/memo";

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default async function BoardPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{
    moveToWidget?: string;
    widget?: string;
    frame?: string;
    view?: string;
    comment?: string;
    embedMode?: string;
    mode?: string;
    proto?: string;
  }>;
}) {
  const { id } = await params;
  const query = await searchParams;

  if (!UUID_REGEX.test(id)) {
    return <BoardNotFoundView />;
  }

  const supabase = await createClient();
  const { data: claimsData } = await supabase.auth.getClaims();
  const claims = claimsData?.claims;
  const userId = claims?.sub ?? null;
  const userEmail = ((claims?.email as string | undefined) || "").toLowerCase();

  // Resolve permission & Free-plan 3-board quota status via Postgres SECURITY INVOKER RPC
  const { data: rawSessionInfo } = await supabase.rpc(
    "get_board_session_info",
    {
      p_board_id: id,
    }
  );

  const sessionInfo: BoardSessionInfo = (rawSessionInfo as unknown as BoardSessionInfo) ?? {
    board_exists: false,
    raw_role: "none",
    effective_role: "none",
    is_quota_locked: false,
  };

  if (!sessionInfo.board_exists && sessionInfo.raw_role === "none") {
    return <BoardNotFoundView />;
  }

  // Decision Tree: No Access
  if (sessionInfo.effective_role === "none") {
    if (!userId) {
      redirect(`/login?next=${encodeURIComponent(`/board/${id}`)}`);
    }

    const { data: existingReq } = await supabase
      .from("board_access_requests")
      .select("status")
      .eq("board_id", id)
      .eq("requester_id", userId)
      .maybeSingle();

    return (
      <RequestAccessScreen
        boardId={id}
        userId={userId}
        userEmail={userEmail}
        existingStatus={existingReq?.status ?? null}
      />
    );
  }

  // User (or Visitor) is authorized to view/comment/edit this board!
  const [boardRes, widgetsRes, commentsRes, profileRes] = await Promise.all([
    supabase.from("boards").select("*").eq("id", id).maybeSingle(),
    supabase
      .from("board_widgets")
      .select("*")
      .eq("board_id", id)
      .order("z_index", { ascending: true }),
    supabase
      .from("board_comments")
      .select("*")
      .eq("board_id", id)
      .order("created_at", { ascending: true }),
    userId
      ? supabase.from("profiles").select("*").eq("id", userId).maybeSingle()
      : Promise.resolve({ data: null as Profile | null }),
  ]);

  const board = boardRes.data as Board | null;
  if (!board) {
    return <BoardNotFoundView />;
  }

  // Persist opened/shared board to the signed-in user's recent boards so it stays saved on their Dashboard
  if (userId) {
    await supabase
      .from("user_recent_boards")
      .upsert(
        {
          user_id: userId,
          board_id: board.id,
          last_visited_at: new Date().toISOString(),
        },
        { onConflict: "user_id,board_id" }
      );
  }

  // Fetch contextual Team, Space, sibling boards, Share lists, and Community Templates
  const [
    teamRes,
    spaceRes,
    siblingBoardsRes,
    membersRes,
    requestsRes,
    marketplaceTemplatesRes,
    purchasesRes,
  ] = await Promise.all([
    supabase.from("teams").select("*").eq("id", board.team_id).maybeSingle(),
    board.space_id
      ? supabase
          .from("spaces")
          .select("*")
          .eq("id", board.space_id)
          .maybeSingle()
      : Promise.resolve({ data: null as Space | null }),
    userId
      ? supabase
          .from("boards")
          .select("*")
          .eq("team_id", board.team_id)
          .eq("is_archived", false)
          .order("created_at", { ascending: false })
          .limit(20)
      : Promise.resolve({ data: [] as Board[] }),
    userId
      ? supabase
          .from("board_members")
          .select("*")
          .eq("board_id", id)
          .order("created_at", { ascending: false })
      : Promise.resolve({ data: [] as BoardMember[] }),
    userId
      ? supabase
          .from("board_access_requests")
          .select("*")
          .eq("board_id", id)
          .order("created_at", { ascending: false })
      : Promise.resolve({ data: [] as BoardAccessRequest[] }),
    supabase
      .from("marketplace_templates")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(24),
    userId
      ? supabase
          .from("template_purchases")
          .select("template_id")
          .eq("buyer_id", userId)
      : Promise.resolve({ data: [] as Array<{ template_id: string }> }),
  ]);

  const initialWidgets: CanvasWidget[] = (widgetsRes.data ?? []).map((w) => ({
    ...w,
    type: w.type as CanvasWidget["type"],
    style: (w.style ?? {}) as CanvasWidget["style"],
  }));

  return (
    <CanvasWorkspace
      initialBoard={board}
      initialWidgets={initialWidgets}
      initialComments={(commentsRes.data ?? []) as BoardComment[]}
      sessionInfo={sessionInfo}
      currentProfile={profileRes.data ?? null}
      currentTeam={(teamRes.data as Team | null) ?? null}
      currentSpace={spaceRes.data ?? null}
      siblingBoards={siblingBoardsRes.data ?? []}
      initialMembers={membersRes.data ?? []}
      initialAccessRequests={requestsRes.data ?? []}
      initialMarketplaceTemplates={
        (marketplaceTemplatesRes.data ?? []) as MarketplaceTemplate[]
      }
      initialPurchasedTemplateIds={(purchasesRes.data ?? []).map(
        (p) => p.template_id
      )}
      focusWidgetId={query.moveToWidget ?? query.widget ?? query.frame ?? null}
      focusViewId={query.view ?? null}
      focusCommentId={query.comment ?? null}
      embedViewOnly={query.embedMode === "view_only_without_ui"}
      initialPrototypeMode={query.mode === "prototype"}
      initialPrototypeTargetId={query.proto ?? null}
    />
  );
}

function BoardNotFoundView() {
  return (
    <div className="min-h-screen bg-[#fbfaf8] flex items-center justify-center p-6">
      <div className="max-w-md w-full rounded-3xl bg-white border border-slate-200 p-8 text-center shadow-sm">
        <div className="w-11 h-11 rounded-2xl bg-slate-100 text-slate-600 font-black flex items-center justify-center mx-auto mb-3 text-lg">
          ?
        </div>
        <h1 className="text-xl font-bold text-slate-900">
          Board not found
        </h1>
        <p className="text-xs text-slate-500 mt-1.5">
          This board link may be invalid, moved to Trash, or you may not have access.
        </p>
        <div className="mt-6 flex items-center justify-center gap-3">
          <Link
            href="/dashboard"
            className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold"
          >
            Go to Dashboard
          </Link>
          <Link
            href="/"
            className="px-4 py-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-semibold"
          >
            Home
          </Link>
        </div>
      </div>
    </div>
  );
}
