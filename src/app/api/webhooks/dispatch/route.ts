import crypto from "crypto";
import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import type { BoardWebhook } from "@/types/memo";

function isSafeWebhookUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
      return false;
    }
    const host = parsed.hostname.toLowerCase();
    // Block obvious internal metadata / loopback addresses
    if (
      host === "localhost" ||
      host === "127.0.0.1" ||
      host === "0.0.0.0" ||
      host === "::1" ||
      host === "169.254.169.254"
    ) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

function buildProviderPayload(
  provider: BoardWebhook["provider"],
  event: string,
  boardTitle: string,
  actorName: string,
  summary: string,
  boardUrl?: string,
  meta?: Record<string, unknown>
): Record<string, unknown> {
  const headline = `[Memo · ${boardTitle}] ${summary}`;

  if (provider === "slack") {
    return {
      text: headline,
      blocks: [
        {
          type: "section",
          text: {
            type: "mrkdwn",
            text: `*${boardTitle}* · \`${event}\`\n${summary}\n_Triggered by ${actorName}_${boardUrl ? ` · <${boardUrl}|Open Board>` : ""}`,
          },
        },
      ],
    };
  }

  if (provider === "discord") {
    return {
      content: headline,
      embeds: [
        {
          title: `${boardTitle} (${event})`,
          description: summary,
          url: boardUrl || undefined,
          color: 0x3859ff,
          footer: { text: `Memo · by ${actorName}` },
          timestamp: new Date().toISOString(),
        },
      ],
    };
  }

  return {
    source: "memo",
    event,
    boardTitle,
    boardUrl: boardUrl || null,
    actorName,
    summary,
    meta: meta ?? {},
    timestamp: new Date().toISOString(),
  };
}

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as {
      boardId?: string;
      boardTitle?: string;
      boardUrl?: string;
      event?: string;
      actorName?: string;
      summary?: string;
      webhookId?: string;
      meta?: Record<string, unknown>;
    };

    const boardId = body.boardId?.trim();
    const event = body.event?.trim() || "test.ping";
    if (!boardId) {
      return NextResponse.json({ error: "Missing boardId" }, { status: 400 });
    }

    const supabase = await createClient();
    let query = supabase
      .from("board_webhooks")
      .select("*")
      .eq("board_id", boardId)
      .eq("is_active", true);

    if (body.webhookId) {
      query = supabase
        .from("board_webhooks")
        .select("*")
        .eq("board_id", boardId)
        .eq("id", body.webhookId);
    }

    const { data: hooks, error } = await query;
    if (error) {
      return NextResponse.json({ error: error.message }, { status: 403 });
    }

    const matching = ((hooks as BoardWebhook[] | null) ?? []).filter((h) => {
      if (body.webhookId || event === "test.ping") return true;
      return Array.isArray(h.events) && h.events.includes(event);
    });

    if (matching.length === 0) {
      return NextResponse.json({ delivered: 0, results: [] });
    }

    const results = await Promise.all(
      matching.map(async (hook) => {
        if (!isSafeWebhookUrl(hook.target_url)) {
          return { id: hook.id, ok: false, status: 400, error: "Unsafe URL" };
        }
        const payload = buildProviderPayload(
          hook.provider as BoardWebhook["provider"],
          event,
          body.boardTitle || "Memo Board",
          body.actorName || "Collaborator",
          body.summary || `Event ${event} fired`,
          body.boardUrl,
          body.meta
        );
        const rawBody = JSON.stringify(payload);
        const headers: Record<string, string> = {
          "Content-Type": "application/json",
          "User-Agent": "Memo-Webhook-Dispatcher/1.0",
          "X-Memo-Event": event,
        };
        if (hook.secret?.trim()) {
          const sig = crypto
            .createHmac("sha256", hook.secret.trim())
            .update(rawBody)
            .digest("hex");
          headers["X-Memo-Signature"] = `sha256=${sig}`;
        }

        const ctrl = new AbortController();
        const timer = setTimeout(() => ctrl.abort(), 6000);
        let statusCode = 0;
        let ok = false;
        try {
          const res = await fetch(hook.target_url, {
            method: "POST",
            headers,
            body: rawBody,
            signal: ctrl.signal,
          });
          statusCode = res.status;
          ok = res.ok;
        } catch {
          statusCode = 0;
          ok = false;
        } finally {
          clearTimeout(timer);
        }

        await supabase
          .from("board_webhooks")
          .update({
            last_status_code: statusCode || null,
            last_triggered_at: new Date().toISOString(),
          })
          .eq("id", hook.id);

        return { id: hook.id, ok, status: statusCode };
      })
    );

    return NextResponse.json({
      delivered: results.filter((r) => r.ok).length,
      results,
    });
  } catch {
    return NextResponse.json(
      { error: "Webhook dispatch failed" },
      { status: 500 }
    );
  }
}
