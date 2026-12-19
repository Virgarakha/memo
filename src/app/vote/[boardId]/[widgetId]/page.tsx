import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import PublicVoteClient from "@/components/vote/PublicVoteClient";
import MiroBrandLogo from "@/components/brand/MiroBrandLogo";
import type { EngageWidgetData } from "@/types/memo";

export const dynamic = "force-dynamic";

export default async function PublicVotePage({
  params,
}: {
  params: Promise<{ boardId: string; widgetId: string }>;
}) {
  const { boardId, widgetId } = await params;
  const supabase = await createClient();

  const { data } = await supabase.rpc("get_public_engage_widget", {
    p_board_id: boardId,
    p_widget_id: widgetId,
  });

  const parsed = data as {
    ok?: boolean;
    error?: string;
    boardTitle?: string;
    engageData?: EngageWidgetData;
  } | null;

  if (!parsed?.ok || !parsed.engageData) {
    return (
      <div className="min-h-dvh bg-[#f7f7f4] flex flex-col items-center justify-center px-4 text-center space-y-4">
        <MiroBrandLogo size="md" showWordmark />
        <div className="max-w-sm p-6 rounded-2xl bg-white border border-[#e4e4e0] space-y-2">
          <h1 className="text-lg font-bold text-[#1c1c1e]">Poll unavailable</h1>
          <p className="text-xs text-[#656871]">
            {parsed?.error || "This live poll was closed or does not exist."}
          </p>
          <Link
            href="/"
            className="inline-flex items-center justify-center h-9 px-4 mt-2 rounded-lg bg-[#1c1c1e] text-white text-xs font-semibold"
          >
            Back to Memo
          </Link>
        </div>
      </div>
    );
  }

  return (
    <PublicVoteClient
      boardId={boardId}
      widgetId={widgetId}
      boardTitle={parsed.boardTitle || "Memo Board"}
      initialData={parsed.engageData}
    />
  );
}
