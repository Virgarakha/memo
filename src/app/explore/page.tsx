import type { Metadata } from "next";
import { getSupabaseEnv } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";
import { BOARD_TEMPLATES } from "@/lib/templates";
import ExploreHubClient, {
  type ExploreEntry,
} from "@/components/explore/ExploreHubClient";

export const metadata: Metadata = {
  title: "Community Explore | Memo",
  description:
    "Discover open-source visual templates, product blueprints, architecture diagrams, and live public boards shared by the Memo community.",
};

export const dynamic = "force-dynamic";

export default async function ExplorePage() {
  const { configured } = getSupabaseEnv();
  let isLoggedIn = false;
  const entries: ExploreEntry[] = [];

  if (configured) {
    try {
      const supabase = await createClient();
      const [claimsRes, templatesRes, publicBoardsRes] = await Promise.all([
        supabase.auth.getClaims(),
        supabase
          .from("marketplace_templates")
          .select(
            "id, title, description, category, creator_name, thumbnail_accent, thumbnail_url, widget_count, downloads_count, source_board_id, updated_at"
          )
          .eq("is_published", true)
          .order("downloads_count", { ascending: false })
          .limit(60),
        supabase
          .from("boards")
          .select(
            "id, title, description, template_key, thumbnail_accent, updated_at, owner_id"
          )
          .eq("is_archived", false)
          .in("public_access", ["view", "comment", "edit"])
          .order("updated_at", { ascending: false })
          .limit(36),
      ]);

      isLoggedIn = Boolean(claimsRes.data?.claims?.sub);

      for (const tpl of templatesRes.data ?? []) {
        entries.push({
          id: tpl.id,
          kind: "template",
          title: tpl.title,
          description: tpl.description || "",
          category: tpl.category || "Workflow",
          creatorName: tpl.creator_name || "Community Creator",
          thumbnailAccent: tpl.thumbnail_accent || "#eef2ff",
          thumbnailUrl: tpl.thumbnail_url || null,
          widgetCount: tpl.widget_count ?? 0,
          downloadsCount: tpl.downloads_count ?? 0,
          updatedAt: tpl.updated_at,
          embedBoardId: tpl.source_board_id || null,
        });
      }

      const publicBoards = publicBoardsRes.data ?? [];
      if (publicBoards.length > 0) {
        const boardIds = publicBoards.map((b) => b.id);
        const ownerIds = Array.from(
          new Set(publicBoards.map((b) => b.owner_id).filter(Boolean))
        );

        const [widgetsRes, profilesRes] = await Promise.all([
          supabase
            .from("board_widgets")
            .select("board_id")
            .in("board_id", boardIds),
          ownerIds.length > 0
            ? supabase
                .from("profiles")
                .select("id, full_name")
                .in("id", ownerIds)
            : Promise.resolve({ data: [] as Array<{ id: string; full_name: string | null }> }),
        ]);

        const countByBoard = new Map<string, number>();
        for (const w of widgetsRes.data ?? []) {
          countByBoard.set(w.board_id, (countByBoard.get(w.board_id) ?? 0) + 1);
        }

        const nameByOwner = new Map<string, string>();
        for (const p of profilesRes.data ?? []) {
          if (p.full_name) nameByOwner.set(p.id, p.full_name);
        }

        for (const b of publicBoards) {
          const count = countByBoard.get(b.id) ?? 0;
          entries.push({
            id: b.id,
            kind: "board",
            title: b.title || "Untitled Public Board",
            description:
              b.description ||
              "Interactive public Memo board available for live exploration and one-click duplication.",
            category: "Showcase",
            creatorName: nameByOwner.get(b.owner_id) || "Memo Community",
            thumbnailAccent: b.thumbnail_accent || "#f4f4f1",
            thumbnailUrl: null,
            widgetCount: count,
            downloadsCount: 0,
            updatedAt: b.updated_at,
            embedBoardId: b.id,
          });
        }
      }
    } catch {
      // Fall through cleanly to built-in starters if Supabase is unreachable
    }
  }

  // Always include curated built-in Memo starter templates (skipping Blank Canvas)
  for (const starter of BOARD_TEMPLATES) {
    if (starter.key === "blank") continue;
    const previewCount = starter.buildWidgets("preview", null, "Memo").length;
    entries.push({
      id: starter.key,
      kind: "starter",
      title: starter.name,
      description: starter.description,
      category: starter.category,
      creatorName: "Memo Team",
      thumbnailAccent: starter.accent,
      thumbnailUrl: null,
      widgetCount: previewCount,
      downloadsCount: 0,
      updatedAt: "2026-01-01T00:00:00.000Z",
      embedBoardId: null,
    });
  }

  return <ExploreHubClient entries={entries} isLoggedIn={isLoggedIn} />;
}
