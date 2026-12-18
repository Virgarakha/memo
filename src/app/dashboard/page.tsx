import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { generateUuid } from "@/lib/id";
import DashboardClient from "@/components/dashboard/DashboardClient";
import type {
  Board,
  MarketplaceTemplate,
  Space,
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

  // Also load any external Guest boards not already in user's teams
  const existingBoardIdSet = new Set(teamBoards.map((b) => b.id));
  const guestBoardIds = (guestInvitesRes.data ?? [])
    .map((g) => g.board_id)
    .filter((id) => !existingBoardIdSet.has(id));

  let guestBoards: Board[] = [];
  if (guestBoardIds.length > 0) {
    const { data: gBoards } = await supabase
      .from("boards")
      .select("*")
      .in("id", guestBoardIds)
      .eq("is_archived", false)
      .order("updated_at", { ascending: false });
    guestBoards = gBoards ?? [];
  }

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
      initialMarketplaceTemplates={marketplaceTemplates}
      initialPurchasedTemplateIds={purchasedTemplateIds}
      highlightedTemplateId={highlightedTemplateId}
    />
  );
}
