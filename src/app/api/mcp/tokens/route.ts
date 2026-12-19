import crypto from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";

export function hashMcpToken(rawToken: string): string {
  return crypto
    .createHash("sha256")
    .update(rawToken.trim(), "utf8")
    .digest("hex");
}

export async function GET() {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { data, error } = await supabase
      .from("mcp_access_tokens")
      .select("id, label, token_prefix, last_used_at, created_at")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ tokens: data ?? [] });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Internal error" },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = (await request.json().catch(() => ({}))) as {
      label?: string;
    };
    const label = (body.label || "Antigravity MCP").trim().slice(0, 64);

    const rawSecret = crypto.randomBytes(24).toString("hex");
    const rawToken = `memo_pat_${rawSecret}`;
    const tokenPrefix = `${rawToken.slice(0, 15)}…${rawToken.slice(-4)}`;
    const tokenHash = hashMcpToken(rawToken);

    const { data, error } = await supabase
      .from("mcp_access_tokens")
      .insert({
        user_id: user.id,
        label,
        token_prefix: tokenPrefix,
        token_hash: tokenHash,
      })
      .select("id, label, token_prefix, last_used_at, created_at")
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({
      token: data,
      rawToken,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Internal error" },
      { status: 500 }
    );
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const id = request.nextUrl.searchParams.get("id");
    if (!id) {
      return NextResponse.json({ error: "Token id required" }, { status: 400 });
    }

    const { error } = await supabase
      .from("mcp_access_tokens")
      .delete()
      .eq("id", id)
      .eq("user_id", user.id);

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Internal error" },
      { status: 500 }
    );
  }
}
