import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { cloneTemplateWidgetsForBoard } from "@/lib/plans-and-templates";
import { BOARD_TEMPLATES } from "@/lib/templates";
import { generateUuid } from "@/lib/id";
import type { Database, Json } from "@/types/database";
import type { CanvasWidget } from "@/types/memo";

export const runtime = "nodejs";

interface DuplicateRequestBody {
  kind: "template" | "board" | "starter";
  sourceId: string;
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as Partial<DuplicateRequestBody>;
    const kind = body.kind;
    const sourceId = typeof body.sourceId === "string" ? body.sourceId.trim() : "";

    if (
      !sourceId ||
      (kind !== "template" && kind !== "board" && kind !== "starter")
    ) {
      return NextResponse.json(
        { error: "Invalid kind or sourceId." },
        { status: 400 }
      );
    }

    const supabase = await createClient();
    const { data: userRes } = await supabase.auth.getUser();
    const user = userRes.user;
    if (!user) {
      return NextResponse.json(
        { error: "Please sign in to duplicate into your workspace." },
        { status: 401 }
      );
    }

    // Resolve user's profile name + default team
    const [{ data: profile }, { data: memberships }] = await Promise.all([
      supabase
        .from("profiles")
        .select("full_name, email")
        .eq("id", user.id)
        .maybeSingle(),
      supabase
        .from("team_members")
        .select("team_id")
        .eq("user_id", user.id)
        .limit(1),
    ]);

    const authorName =
      profile?.full_name ||
      user.email?.split("@")[0] ||
      "Memo Creator";

    let teamId = memberships?.[0]?.team_id ?? null;

    if (!teamId) {
      const slug = `team-${user.id.slice(0, 8)}-${Date.now().toString(36)}`;
      const { data: createdTeam, error: teamErr } = await supabase
        .from("teams")
        .insert({
          name: `${authorName}'s Workspace`,
          slug,
          owner_id: user.id,
        })
        .select("id")
        .single();

      if (teamErr || !createdTeam) {
        return NextResponse.json(
          { error: "Unable to resolve a target workspace team." },
          { status: 500 }
        );
      }
      teamId = createdTeam.id;
      await supabase.from("team_members").insert({
        team_id: teamId,
        user_id: user.id,
        role: "owner",
      });
    }

    const newBoardId = generateUuid();

    // 1. BUILT-IN STARTER TEMPLATE
    if (kind === "starter") {
      const starter = BOARD_TEMPLATES.find((t) => t.key === sourceId);
      if (!starter) {
        return NextResponse.json(
          { error: "Starter template not found." },
          { status: 404 }
        );
      }

      const { error: boardErr } = await supabase.from("boards").insert({
        id: newBoardId,
        team_id: teamId,
        owner_id: user.id,
        title: starter.name,
        description: starter.description,
        template_key: starter.key,
        thumbnail_accent: starter.accent,
        background_style: "grid",
        team_access: "edit",
        public_access: "none",
      });

      if (boardErr) {
        return NextResponse.json({ error: boardErr.message }, { status: 500 });
      }

      const rows = starter.buildWidgets(newBoardId, user.id, authorName);
      const frames = rows.filter((r) => r.type === "frame");
      const rest = rows.filter((r) => r.type !== "frame");

      if (frames.length > 0) {
        await supabase.from("board_widgets").insert(frames);
      }
      if (rest.length > 0) {
        await supabase.from("board_widgets").insert(rest);
      }

      return NextResponse.json({ boardId: newBoardId });
    }

    // 2. COMMUNITY MARKETPLACE TEMPLATE
    if (kind === "template") {
      const { data: tpl, error: tplErr } = await supabase
        .from("marketplace_templates")
        .select("*")
        .eq("id", sourceId)
        .eq("is_published", true)
        .maybeSingle();

      if (tplErr || !tpl) {
        return NextResponse.json(
          { error: "Published template not found." },
          { status: 404 }
        );
      }

      const { error: boardErr } = await supabase.from("boards").insert({
        id: newBoardId,
        team_id: teamId,
        owner_id: user.id,
        title: tpl.title,
        description: tpl.description,
        template_key: `community:${tpl.id}`,
        thumbnail_accent: tpl.thumbnail_accent || "#e8ecff",
        background_style: tpl.background_style || "grid",
        team_access: "edit",
        public_access: "none",
      });

      if (boardErr) {
        return NextResponse.json({ error: boardErr.message }, { status: 500 });
      }

      const { framesInsert, restInsert } = cloneTemplateWidgetsForBoard(
        tpl.widgets_payload,
        newBoardId,
        user.id,
        authorName
      );

      if (framesInsert.length > 0) {
        await supabase.from("board_widgets").insert(framesInsert);
      }
      if (restInsert.length > 0) {
        await supabase.from("board_widgets").insert(restInsert);
      }

      // Increment downloads count atomically via RPC
      await supabase.rpc("increment_template_downloads", {
        p_template_id: tpl.id,
      });

      return NextResponse.json({ boardId: newBoardId });
    }

    // 3. PUBLIC COMMUNITY SHOWCASE BOARD
    const { data: sourceBoard, error: sbErr } = await supabase
      .from("boards")
      .select("*")
      .eq("id", sourceId)
      .eq("is_archived", false)
      .in("public_access", ["view", "comment", "edit"])
      .maybeSingle();

    if (sbErr || !sourceBoard) {
      return NextResponse.json(
        { error: "Public board not found or no longer shared." },
        { status: 404 }
      );
    }

    const { data: sourceWidgets } = await supabase
      .from("board_widgets")
      .select("*")
      .eq("board_id", sourceBoard.id)
      .order("z_index", { ascending: true });

    const { error: createErr } = await supabase.from("boards").insert({
      id: newBoardId,
      team_id: teamId,
      owner_id: user.id,
      title: `${sourceBoard.title} (Copy)`,
      description: sourceBoard.description || "",
      template_key: sourceBoard.template_key || "blank",
      thumbnail_accent: sourceBoard.thumbnail_accent || "#e8ecff",
      background_style: sourceBoard.background_style || "grid",
      pages: (sourceBoard.pages ?? [
        { id: "main", name: "Page 1" },
      ]) as NonNullable<Json>,
      team_access: "edit",
      public_access: "none",
    });

    if (createErr) {
      return NextResponse.json({ error: createErr.message }, { status: 500 });
    }

    const rawWidgets = sourceWidgets ?? [];
    if (rawWidgets.length > 0) {
      const idMap = new Map<string, string>();
      for (const w of rawWidgets) {
        idMap.set(w.id, generateUuid());
      }

      const framesInsert: Database["public"]["Tables"]["board_widgets"]["Insert"][] =
        [];
      const restInsert: Database["public"]["Tables"]["board_widgets"]["Insert"][] =
        [];

      for (const w of rawWidgets) {
        const nextStyle: CanvasWidget["style"] = {
          ...((w.style as CanvasWidget["style"]) ?? {}),
        };
        if (nextStyle.fromId && idMap.has(nextStyle.fromId)) {
          nextStyle.fromId = idMap.get(nextStyle.fromId)!;
        }
        if (nextStyle.toId && idMap.has(nextStyle.toId)) {
          nextStyle.toId = idMap.get(nextStyle.toId)!;
        }
        if (nextStyle.nextFrameId) {
          nextStyle.nextFrameId = idMap.get(nextStyle.nextFrameId) ?? null;
        }
        if (nextStyle.prototypeTargetFrameId) {
          nextStyle.prototypeTargetFrameId =
            idMap.get(nextStyle.prototypeTargetFrameId) ?? null;
        }

        const insertRow: Database["public"]["Tables"]["board_widgets"]["Insert"] =
          {
            id: idMap.get(w.id)!,
            board_id: newBoardId,
            page_id: w.page_id || "main",
            parent_frame_id:
              w.parent_frame_id && idMap.has(w.parent_frame_id)
                ? idMap.get(w.parent_frame_id)!
                : null,
            type: w.type,
            x: w.x,
            y: w.y,
            width: w.width,
            height: w.height,
            rotation: w.rotation,
            z_index: w.z_index,
            content: w.content,
            style: nextStyle as unknown as NonNullable<Json>,
            is_locked: false,
            created_by: user.id,
            author_name: authorName,
          };

        if (w.type === "frame") {
          framesInsert.push(insertRow);
        } else {
          restInsert.push(insertRow);
        }
      }

      if (framesInsert.length > 0) {
        await supabase.from("board_widgets").insert(framesInsert);
      }
      if (restInsert.length > 0) {
        await supabase.from("board_widgets").insert(restInsert);
      }
    }

    return NextResponse.json({ boardId: newBoardId });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Failed to duplicate community board.",
      },
      { status: 500 }
    );
  }
}
