import { type NextRequest } from "next/server";
import { serializeBoardToSvg } from "@/lib/canvas-geometry";
import { createClient } from "@/lib/supabase/server";
import type { CanvasWidget } from "@/types/memo";

function buildNoticeSvg(title: string, subtitle: string, dark: boolean): string {
  const bg = dark ? "#0d1117" : "#fbfaf8";
  const cardBg = dark ? "#161b22" : "#ffffff";
  const stroke = dark ? "#30363d" : "#e2e8f0";
  const titleFill = dark ? "#f0f6fc" : "#050038";
  const subFill = dark ? "#8b949e" : "#64748b";

  return `<svg xmlns="http://www.w3.org/2000/svg" width="880" height="220" viewBox="0 0 880 220">
  <rect width="880" height="220" rx="18" fill="${bg}"/>
  <rect x="20" y="20" width="840" height="180" rx="14" fill="${cardBg}" stroke="${stroke}" stroke-width="2"/>
  <text x="440" y="98" text-anchor="middle" font-family="system-ui, -apple-system, sans-serif" font-size="18" font-weight="700" fill="${titleFill}">${title}</text>
  <text x="440" y="132" text-anchor="middle" font-family="system-ui, -apple-system, sans-serif" font-size="13" fill="${subFill}">${subtitle}</text>
</svg>`;
}

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const theme = request.nextUrl.searchParams.get("theme");
  const customBg = request.nextUrl.searchParams.get("bg");
  const isPreview = request.nextUrl.searchParams.get("preview") === "1";
  const isDark = theme === "dark";
  let bgColor =
    customBg && /^#[0-9a-fA-F]{6}$/.test(customBg)
      ? customBg
      : isPreview
        ? "transparent"
        : isDark
          ? "#0d1117"
          : "#fbfaf8";

  try {
    const supabase = await createClient();
    const { data: board } = await supabase
      .from("boards")
      .select("id, title, public_access, canvas_theme")
      .eq("id", id)
      .maybeSingle();

    if (isPreview && board?.canvas_theme) {
      if (board.canvas_theme === "dark") bgColor = "#141418";
      else if (board.canvas_theme === "blueprint") bgColor = "#0f2942";
      else if (board.canvas_theme === "sepia") bgColor = "#f5efe0";
      else if (board.canvas_theme === "contrast") bgColor = "#09090b";
    }

    if (!board) {
      const privateSvg = buildNoticeSvg(
        "Memo Open-Source Board Preview",
        "Board not found or still private. Set Visitors to 'Can view' in Share settings to render SVG in GitHub README.",
        isDark
      );
      return new Response(privateSvg, {
        status: 200,
        headers: {
          "Content-Type": "image/svg+xml; charset=utf-8",
          "Cache-Control": "no-store",
        },
      });
    }

    const { data: rawWidgets } = await supabase
      .from("board_widgets")
      .select("*")
      .eq("board_id", board.id)
      .order("z_index", { ascending: true });

    const widgets: CanvasWidget[] = (rawWidgets ?? []).map((row) => ({
      id: row.id,
      board_id: row.board_id,
      parent_frame_id: row.parent_frame_id,
      type: row.type as CanvasWidget["type"],
      x: row.x,
      y: row.y,
      width: row.width,
      height: row.height,
      rotation: row.rotation,
      z_index: row.z_index,
      content: row.content,
      style: (row.style ?? {}) as CanvasWidget["style"],
      is_locked: row.is_locked,
      created_by: row.created_by,
      author_name: row.author_name,
      created_at: row.created_at,
      updated_at: row.updated_at,
    }));

    const { svg } = serializeBoardToSvg(board.title, widgets, bgColor);
    const cacheHeader = isPreview
      ? "private, no-cache, no-store, must-revalidate"
      : board.public_access !== "none"
        ? "public, max-age=15, s-maxage=15, stale-while-revalidate=60"
        : "private, no-store";

    return new Response(svg, {
      status: 200,
      headers: {
        "Content-Type": "image/svg+xml; charset=utf-8",
        "Cache-Control": cacheHeader,
      },
    });
  } catch {
    const errSvg = buildNoticeSvg(
      "Memo Live SVG Preview",
      "Failed to render SVG preview for this board.",
      isDark
    );
    return new Response(errSvg, {
      status: 200,
      headers: {
        "Content-Type": "image/svg+xml; charset=utf-8",
        "Cache-Control": "no-store",
      },
    });
  }
}
