import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getTemplateByKey } from "@/lib/templates";

export default async function InstantNewBoardPage({
  searchParams,
}: {
  searchParams: Promise<{
    team?: string;
    space?: string;
    template?: string;
    title?: string;
  }>;
}) {
  const params = await searchParams;
  const supabase = await createClient();

  const { data: claimsData } = await supabase.auth.getClaims();
  const userId = claimsData?.claims?.sub;

  if (!userId) {
    redirect("/login?next=/board/new");
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", userId)
    .maybeSingle();

  let targetTeamId = params.team || null;

  if (!targetTeamId) {
    const { data: memberships } = await supabase
      .from("team_members")
      .select("team_id")
      .eq("user_id", userId)
      .limit(1);

    targetTeamId = memberships?.[0]?.team_id ?? null;
  }

  // Fallback if user has no team yet
  if (!targetTeamId) {
    const fallbackName = profile?.full_name || "My";
    const { data: newTeam } = await supabase
      .from("teams")
      .insert({
        name: `${fallbackName}'s Team`,
        slug: `team-${userId.slice(0, 8)}-${Math.random().toString(36).slice(2, 6)}`,
        owner_id: userId,
        plan: "free",
      })
      .select("id")
      .single();

    targetTeamId = newTeam?.id ?? null;
  }

  if (!targetTeamId) {
    redirect("/dashboard");
  }

  const template = getTemplateByKey(params.template || "blank");
  const boardTitle =
    params.title?.trim() ||
    (template.key === "blank" ? "Untitled Board" : template.name);

  const { data: board, error } = await supabase
    .from("boards")
    .insert({
      team_id: targetTeamId,
      space_id: params.space || null,
      owner_id: userId,
      title: boardTitle,
      description: template.description,
      template_key: template.key,
      thumbnail_accent: template.accent,
    })
    .select("id")
    .single();

  if (error || !board) {
    redirect("/dashboard");
  }

  const widgets = template.buildWidgets(
    board.id,
    userId,
    profile?.full_name || "Creator"
  );

  if (widgets.length > 0) {
    await supabase.from("board_widgets").insert(widgets);
  }

  redirect(`/board/${board.id}`);
}
