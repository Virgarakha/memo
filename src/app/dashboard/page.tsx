import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { generateUuid } from "@/lib/id";
import DashboardClient from "@/components/dashboard/DashboardClient";
import type {
  Board,
  DashboardInboxItem,
  KanbanWidgetData,
  MarketplaceTemplate,
  Space,
  TableWidgetData,
  Team,
} from "@/types/memo";

export default async function DashboardPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const resolvedParams = await searchParams;
  const highlightedTemplateId =
    typeof resolvedParams.template === "string"
      ? resolvedParams.template
      : null;

  const supabase = await createClient();
  const { data: claimsData } = await supabase.auth.getClaims();
  const claims = claimsData?.claims;
  const userId = claims?.sub;
  const userEmail = (claims?.email as string | undefined) || "";

  if (!userId) {
    const nextTarget = highlightedTemplateId
      ? `/dashboard?template=${encodeURIComponent(highlightedTemplateId)}`
      : "/dashboard";
    redirect(`/login?next=${encodeURIComponent(nextTarget)}`);
  }

  // Ensure profile exists (fallback in case auth trigger ran before schema or custom user)
  let { data: profile } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", userId)
    .maybeSingle();

  if (!profile) {
    const defaultName = userEmail.split("@")[0] || "Memo Creator";
    const { data: insertedProfile } = await supabase
      .from("profiles")
      .insert({
        id: userId,
        email: userEmail.toLowerCase(),
        full_name: defaultName,
        avatar_color: "#6366f1",
      })
      .select("*")
      .single();
    profile = insertedProfile;
  }

  // Load user's team memberships
  const { data: memberships } = await supabase
    .from("team_members")
    .select("team_id, role")
    .eq("user_id", userId);

  const teamIds = (memberships ?? []).map((m) => m.team_id);

  let teams: Team[] = [];
  if (teamIds.length > 0) {
    const { data: teamRows } = await supabase
      .from("teams")
      .select("*")
      .in("id", teamIds)
      .order("created_at", { ascending: true });
    teams = teamRows ?? [];
  }

  // Auto-create a default team if empty
  if (teams.length === 0 && profile) {
    const { data: createdTeam } = await supabase
      .from("teams")
      .insert({
        name: `${profile.full_name || "My"}'s Team`,
        slug: `team-${userId.slice(0, 8)}-${generateUuid().slice(0, 6)}`,
        owner_id: userId,
        plan: "free",
      })
      .select("*")
      .single();
    if (createdTeam) {
      teams = [createdTeam];
    }
  }

  const allTeamIds = teams.map((t) => t.id);

  const [
    spacesRes,
    teamBoardsRes,
    starsRes,
    guestInvitesRes,
    recentVisitsRes,
    marketplaceTemplatesRes,
    purchasesRes,
  ] = await Promise.all([
    allTeamIds.length > 0
      ? supabase
          .from("spaces")
          .select("*")
          .in("team_id", allTeamIds)
          .order("created_at", { ascending: true })
      : Promise.resolve({ data: [] as Space[] }),
    allTeamIds.length > 0
      ? supabase
          .from("boards")
          .select("*")
          .in("team_id", allTeamIds)
          .order("created_at", { ascending: false })
      : Promise.resolve({ data: [] as Board[] }),
    supabase.from("board_stars").select("board_id").eq("user_id", userId),
    supabase
      .from("board_members")
      .select("board_id, role")
      .or(
        `user_id.eq.${userId}${userEmail ? `,invited_email.eq.${userEmail.toLowerCase()}` : ""}`
      ),
    supabase
      .from("user_recent_boards")
      .select("board_id, last_visited_at")
      .eq("user_id", userId)
      .order("last_visited_at", { ascending: false })
      .limit(50),
    supabase
      .from("marketplace_templates")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(60),
    supabase
      .from("template_purchases")
      .select("template_id")
      .eq("buyer_id", userId),
  ]);

  const spaces = spacesRes.data ?? [];
  const teamBoards = teamBoardsRes.data ?? [];
  const starredBoardIds = (starsRes.data ?? []).map((s) => s.board_id);
  const marketplaceTemplates: MarketplaceTemplate[] =
    marketplaceTemplatesRes.data ?? [];
  const purchasedTemplateIds = (purchasesRes.data ?? []).map(
    (p) => p.template_id
  );

  // Also load any external Shared / Recently Visited boards not already in user's teams
  const existingBoardIdSet = new Set(teamBoards.map((b) => b.id));
  const externalBoardIds = Array.from(
    new Set([
      ...(recentVisitsRes.data ?? []).map((r) => r.board_id),
      ...(guestInvitesRes.data ?? []).map((g) => g.board_id),
    ])
  ).filter((id) => !existingBoardIdSet.has(id));

  let guestBoards: Board[] = [];
  if (externalBoardIds.length > 0) {
    const { data: gBoards } = await supabase
      .from("boards")
      .select("*")
      .in("id", externalBoardIds)
      .eq("is_archived", false)
      .order("updated_at", { ascending: false });
    guestBoards = gBoards ?? [];
  }

  // Cross-board "My Tasks & @Mentions" Inbox aggregation
  const accessibleBoards = [
    ...teamBoards.filter((b) => !b.is_archived),
    ...guestBoards,
  ];
  const accessibleBoardMap = new Map(accessibleBoards.map((b) => [b.id, b]));
  const accessibleBoardIds = Array.from(accessibleBoardMap.keys()).slice(0, 40);

  const inboxItems: DashboardInboxItem[] = [];
  if (accessibleBoardIds.length > 0) {
    const [commentsRes, taskWidgetsRes] = await Promise.all([
      supabase
        .from("board_comments")
        .select("id, board_id, content, author_name, author_id, resolved, updated_at")
        .in("board_id", accessibleBoardIds)
        .eq("resolved", false)
        .order("updated_at", { ascending: false })
        .limit(45),
      supabase
        .from("board_widgets")
        .select("id, board_id, type, content, style, updated_at")
        .in("board_id", accessibleBoardIds)
        .in("type", ["kanban", "table", "doc"])
        .order("updated_at", { ascending: false })
        .limit(80),
    ]);

    const nameTokens = Array.from(
      new Set(
        [
          profile?.full_name?.trim().toLowerCase() ?? "",
          profile?.full_name?.trim().split(/\s+/)[0]?.toLowerCase() ?? "",
          userEmail.split("@")[0]?.toLowerCase() ?? "",
        ].filter((t) => t.length >= 2)
      )
    );

    const matchesUserText = (txt: string) => {
      const low = txt.toLowerCase();
      return nameTokens.some((tok) => low.includes(`@${tok}`) || low.includes(tok));
    };

    for (const c of commentsRes.data ?? []) {
      const boardRef = accessibleBoardMap.get(c.board_id);
      if (!boardRef) continue;
      const lowContent = (c.content || "").toLowerCase();
      const isDirectMention = nameTokens.some((tok) =>
        lowContent.includes(`@${tok}`)
      );
      if (!isDirectMention && c.author_id === userId) continue;

      inboxItems.push({
        id: `comment-${c.id}`,
        kind: isDirectMention ? "mention" : "comment",
        boardId: c.board_id,
        boardTitle: boardRef.title,
        title: isDirectMention
          ? `${c.author_name || "Teammate"} mentioned you`
          : `Open comment by ${c.author_name || "Teammate"}`,
        preview: (c.content || "").slice(0, 160),
        authorName: c.author_name || "Teammate",
        badge: isDirectMention ? "@Mention" : "Comment",
        commentId: c.id,
        updatedAt: c.updated_at,
      });
    }

    for (const w of taskWidgetsRes.data ?? []) {
      const boardRef = accessibleBoardMap.get(w.board_id);
      if (!boardRef) continue;
      const style = (w.style ?? {}) as {
        kanbanData?: KanbanWidgetData;
        tableData?: TableWidgetData;
        docData?: {
          subtitle?: string;
          blocks?: Array<{
            id?: string;
            kind?: string;
            text?: string;
            checked?: boolean;
          }>;
        };
      };

      if (w.type === "kanban" && style.kanbanData?.columns) {
        let addedForKanban = 0;
        for (const col of style.kanbanData.columns) {
          if (/done|complete|finished|closed/i.test(col.title || "")) continue;
          for (const card of col.cards ?? []) {
            if (!card.text?.trim() || addedForKanban >= 4) continue;
            addedForKanban++;
            inboxItems.push({
              id: `kanban-${w.id}-${card.id}`,
              kind: "kanban",
              boardId: w.board_id,
              boardTitle: boardRef.title,
              title: card.text.trim().slice(0, 90),
              preview: `${w.content || "Kanban"} · ${col.title}`,
              badge: col.title || "Kanban",
              widgetId: w.id,
              updatedAt: w.updated_at,
            });
          }
        }
      } else if (w.type === "table" && style.tableData?.columns && style.tableData?.rows) {
        const cols = style.tableData.columns;
        const primaryCol = cols[0];
        const statusCol = cols.find((c) => c.kind === "status");
        const ownerCol = cols.find((c) => c.kind === "owner");
        let addedForTable = 0;
        for (let rIdx = 0; rIdx < style.tableData.rows.length; rIdx++) {
          if (addedForTable >= 4) break;
          const row = style.tableData.rows[rIdx];
          const statusVal = statusCol ? (row[statusCol.id] || "") : "";
          if (/done|complete|closed/i.test(statusVal)) continue;
          const ownerVal = ownerCol ? (row[ownerCol.id] || "") : "";
          if (ownerCol && ownerVal && !matchesUserText(ownerVal) && boardRef.owner_id !== userId) {
            continue;
          }
          const titleVal = primaryCol ? (row[primaryCol.id] || "").trim() : "";
          if (!titleVal) continue;
          addedForTable++;
          inboxItems.push({
            id: `table-${w.id}-${rIdx}`,
            kind: "table",
            boardId: w.board_id,
            boardTitle: boardRef.title,
            title: titleVal.slice(0, 90),
            preview: `${w.content || "Table"}${ownerVal ? ` · Owner: ${ownerVal}` : ""}`,
            badge: statusVal || "Task",
            widgetId: w.id,
            updatedAt: w.updated_at,
          });
        }
      } else if (w.type === "doc" && Array.isArray(style.docData?.blocks)) {
        let addedChecklist = 0;
        for (let i = 0; i < style.docData.blocks.length; i++) {
          if (addedChecklist >= 4) break;
          const blk = style.docData.blocks[i];
          if (blk.kind !== "todo" || blk.checked) continue;
          const taskText = (blk.text || "").trim();
          if (!taskText) continue;
          addedChecklist++;
          inboxItems.push({
            id: `doc-${w.id}-${blk.id || i}`,
            kind: "checklist",
            boardId: w.board_id,
            boardTitle: boardRef.title,
            title: taskText.slice(0, 90),
            preview: `Checklist in "${w.content || "Doc"}"`,
            badge: "To-do",
            widgetId: w.id,
            updatedAt: w.updated_at,
          });
        }
      }
    }
  }

  inboxItems.sort(
    (a, b) =>
      new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
  );

  return (
    <DashboardClient
      initialProfile={
        profile ?? {
          id: userId,
          email: userEmail,
          full_name: "Creator",
          avatar_color: "#6366f1",
          avatar_url: null,
          role_title: "",
          use_case: "",
          onboarding_completed: true,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        }
      }
      initialTeams={teams}
      initialSpaces={spaces}
      initialBoards={teamBoards}
      initialGuestBoards={guestBoards}
      initialStarredIds={starredBoardIds}
      initialInboxItems={inboxItems.slice(0, 60)}
      initialMarketplaceTemplates={marketplaceTemplates}
      initialPurchasedTemplateIds={purchasedTemplateIds}
      highlightedTemplateId={highlightedTemplateId}
    />
  );
}
