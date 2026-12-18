import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import PresentationPlayerClient from "@/components/board/PresentationPlayerClient";
import RequestAccessScreen from "@/components/board/RequestAccessScreen";
import type {
  Board,
  BoardSessionInfo,
  CanvasWidget,
  Profile,
} from "@/types/memo";

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default async function PresentationPlayerPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{
    flow?: string;
    frame?: string;
  }>;
}) {
  const { id } = await params;
  const query = await searchParams;

  if (!UUID_REGEX.test(id)) {
    return <PresentationNotFoundView />;
  }

  const supabase = await createClient();
  const { data: claimsData } = await supabase.auth.getClaims();
  const claims = claimsData?.claims;
  const userId = claims?.sub ?? null;
  const userEmail = ((claims?.email as string | undefined) || "").toLowerCase();

  const { data: rawSessionInfo } = await supabase.rpc(
    "get_board_session_info",
    {
      p_board_id: id,
    }
  );

  const sessionInfo: BoardSessionInfo =
    (rawSessionInfo as unknown as BoardSessionInfo) ?? {
      board_exists: false,
      raw_role: "none",
      effective_role: "none",
      is_quota_locked: false,
    };

  if (!sessionInfo.board_exists && sessionInfo.raw_role === "none") {
    return <PresentationNotFoundView />;
  }

  if (sessionInfo.effective_role === "none") {
    const qs = new URLSearchParams();
    if (query.flow) qs.set("flow", query.flow);
    if (query.frame) qs.set("frame", query.frame);
    const returnPath = `/present/${id}${qs.toString() ? `?${qs.toString()}` : ""}`;

    if (!userId) {
      redirect(`/login?next=${encodeURIComponent(returnPath)}`);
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

  const [boardRes, widgetsRes, profileRes] = await Promise.all([
    supabase.from("boards").select("*").eq("id", id).maybeSingle(),
    supabase
      .from("board_widgets")
      .select("*")
      .eq("board_id", id)
      .order("z_index", { ascending: true }),
    userId
      ? supabase.from("profiles").select("*").eq("id", userId).maybeSingle()
      : Promise.resolve({ data: null as Profile | null }),
  ]);

  const board = boardRes.data as Board | null;
  if (!board) {
    return <PresentationNotFoundView />;
  }

  const initialWidgets: CanvasWidget[] = (widgetsRes.data ?? []).map((w) => ({
    ...w,
    type: w.type as CanvasWidget["type"],
    style: (w.style ?? {}) as CanvasWidget["style"],
  }));

  const parsedFlow = query.flow ? Number.parseInt(query.flow, 10) : NaN;

  return (
    <PresentationPlayerClient
      board={board}
      initialWidgets={initialWidgets}
      sessionInfo={sessionInfo}
      currentProfile={profileRes.data ?? null}
      initialFlowNumber={
        Number.isFinite(parsedFlow) && parsedFlow >= 1 ? parsedFlow : null
      }
      initialFrameId={query.frame ?? null}
    />
  );
}

function PresentationNotFoundView() {
  return (
    <div className="min-h-screen bg-black text-white flex items-center justify-center p-6">
      <div className="max-w-md w-full rounded-3xl bg-[#111113] border border-white/10 p-8 text-center">
        <div className="w-11 h-11 rounded-2xl bg-white/10 text-neutral-300 font-black flex items-center justify-center mx-auto mb-3 text-lg">
          ?
        </div>
        <h1 className="text-xl font-bold">Presentasi tidak ditemukan</h1>
        <p className="text-xs text-neutral-400 mt-1.5">
          Tautan presentasi mungkin salah, telah dihapus, atau tidak tersedia.
        </p>
        <div className="mt-6 flex items-center justify-center gap-3">
          <Link
            href="/dashboard"
            className="px-4 py-2 rounded-xl bg-[#4262ff] hover:bg-[#3353ef] text-white text-xs font-semibold"
          >
            Ke Dashboard
          </Link>
          <Link
            href="/"
            className="px-4 py-2 rounded-xl border border-white/15 hover:bg-white/10 text-neutral-200 text-xs font-semibold"
          >
            Beranda
          </Link>
        </div>
      </div>
    </div>
  );
}
