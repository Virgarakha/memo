import crypto from "node:crypto";
import { createClient as createSupabaseJsClient } from "@supabase/supabase-js";
import { NextResponse, type NextRequest } from "next/server";
import { parseMermaidToDiagram } from "@/lib/diagram-engine";
import { parseSqlOrPrismaToDiagramData } from "@/lib/sql-to-diagram";
import { generateUuid } from "@/lib/id";
import { getSupabaseEnv } from "@/lib/supabase/env";
import type { Database, Json } from "@/types/database";

const CORS_HEADERS: Record<string, string> = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers":
    "Content-Type, Authorization, X-Memo-Token, Mcp-Session-Id, Accept",
};

interface JsonRpcRequest {
  jsonrpc?: string;
  id?: string | number | null;
  method?: string;
  params?: Record<string, unknown>;
}

const MCP_TOOLS = [
  {
    name: "memo_list_boards",
    description:
      "List all collaborative Memo boards accessible to this account, including board IDs, titles, descriptions, and widget counts.",
    inputSchema: {
      type: "object",
      properties: {},
      additionalProperties: false,
    },
  },
  {
    name: "memo_get_board",
    description:
      "Read a Memo board's metadata and all canvas widgets (sticky notes, frames, docs, tables, Kanban columns, Mermaid diagrams, and SQL code blocks).",
    inputSchema: {
      type: "object",
      properties: {
        board_id: {
          type: "string",
          description: "UUID of the Memo board to inspect.",
        },
      },
      required: ["board_id"],
      additionalProperties: false,
    },
  },
  {
    name: "memo_create_board",
    description:
      "Create a new blank collaborative Memo board in the user's primary workspace team and return its board_id and URL.",
    inputSchema: {
      type: "object",
      properties: {
        title: {
          type: "string",
          description: "Title for the new Memo board.",
        },
        description: {
          type: "string",
          description: "Optional summary of the board purpose.",
        },
      },
      required: ["title"],
      additionalProperties: false,
    },
  },
  {
    name: "memo_add_sticky_notes",
    description:
      "Add an auto-arranged grid of color-coded sticky notes onto a Memo board (optionally wrapped inside a titled Frame) and broadcast live to open collaborators.",
    inputSchema: {
      type: "object",
      properties: {
        board_id: {
          type: "string",
          description: "UUID of the target Memo board.",
        },
        frame_title: {
          type: "string",
          description:
            "Optional frame container title to group the sticky notes.",
        },
        notes: {
          type: "array",
          description: "Sticky notes to place on the canvas.",
          items: {
            type: "object",
            properties: {
              text: { type: "string" },
              color: {
                type: "string",
                description:
                  "Hex fill color (e.g. #fff9b1 yellow, #dcfce7 green, #dbeafe blue, #fce7f3 pink).",
              },
            },
            required: ["text"],
          },
        },
        origin_x: { type: "number" },
        origin_y: { type: "number" },
      },
      required: ["board_id", "notes"],
      additionalProperties: false,
    },
  },
  {
    name: "memo_create_diagram_from_mermaid",
    description:
      "Compile Mermaid flowchart syntax (e.g. `flowchart TD ...`) into an interactive, editable Memo Diagram widget on the specified board.",
    inputSchema: {
      type: "object",
      properties: {
        board_id: {
          type: "string",
          description: "UUID of the target Memo board.",
        },
        title: {
          type: "string",
          description: "Title of the Diagram card.",
        },
        mermaid_code: {
          type: "string",
          description:
            "Valid Mermaid flowchart code starting with `flowchart TD` or `flowchart LR`.",
        },
        x: { type: "number" },
        y: { type: "number" },
      },
      required: ["board_id", "mermaid_code"],
      additionalProperties: false,
    },
  },
  {
    name: "memo_create_erd_from_sql",
    description:
      "Parse SQL DDL (`CREATE TABLE ...`) or Prisma (`model ...`) schema code into a live interactive Entity-Relationship Diagram (ERD) and companion code block on the Memo board.",
    inputSchema: {
      type: "object",
      properties: {
        board_id: {
          type: "string",
          description: "UUID of the target Memo board.",
        },
        schema_code: {
          type: "string",
          description:
            "SQL CREATE TABLE statements (ending with semicolons) or Prisma schema models.",
        },
        title: {
          type: "string",
          description: "Optional title for the generated ERD diagram.",
        },
        x: { type: "number" },
        y: { type: "number" },
      },
      required: ["board_id", "schema_code"],
      additionalProperties: false,
    },
  },
  {
    name: "memo_create_kanban_or_doc",
    description:
      "Create either a structured Kanban board (`format: 'kanban'`) or a rich PRD/Specification Document (`format: 'doc'`) on a Memo board.",
    inputSchema: {
      type: "object",
      properties: {
        board_id: {
          type: "string",
          description: "UUID of the target Memo board.",
        },
        format: {
          type: "string",
          enum: ["kanban", "doc"],
        },
        title: { type: "string" },
        kanban_columns: {
          type: "array",
          description: "Columns when format is 'kanban'.",
          items: {
            type: "object",
            properties: {
              title: { type: "string" },
              cards: {
                type: "array",
                items: {
                  type: "object",
                  properties: {
                    text: { type: "string" },
                    tag: { type: "string" },
                  },
                  required: ["text"],
                },
              },
            },
            required: ["title", "cards"],
          },
        },
        doc_blocks: {
          type: "array",
          description: "Blocks when format is 'doc'.",
          items: {
            type: "object",
            properties: {
              kind: { type: "string", enum: ["heading", "paragraph", "todo"] },
              text: { type: "string" },
              checked: { type: "boolean" },
            },
            required: ["kind", "text"],
          },
        },
        x: { type: "number" },
        y: { type: "number" },
      },
      required: ["board_id", "format", "title"],
      additionalProperties: false,
    },
  },
];

function extractRawToken(request: NextRequest): string | null {
  const qToken = request.nextUrl.searchParams.get("token");
  if (qToken && qToken.trim()) return qToken.trim();

  const authHeader = request.headers.get("authorization");
  if (authHeader && /^Bearer\s+/i.test(authHeader)) {
    return authHeader.replace(/^Bearer\s+/i, "").trim();
  }

  const xHeader = request.headers.get("x-memo-token");
  if (xHeader && xHeader.trim()) return xHeader.trim();

  return null;
}

function sha256Hex(input: string): string {
  return crypto.createHash("sha256").update(input, "utf8").digest("hex");
}

async function broadcastRealtimeWidgetsUpsert(
  supabaseUrl: string,
  publishableKey: string,
  boardId: string,
  widgets: unknown[]
) {
  if (!widgets.length) return;
  try {
    await fetch(`${supabaseUrl}/realtime/v1/api/broadcast`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        apikey: publishableKey,
        Authorization: `Bearer ${publishableKey}`,
      },
      body: JSON.stringify({
        messages: [
          {
            topic: `memo-board:${boardId}`,
            event: "widgets_upsert",
            payload: { widgets },
          },
        ],
      }),
    });
  } catch {
    // Best-effort realtime broadcast; database state is already committed.
  }
}

async function executeMcpToolCall(
  toolName: string,
  args: Record<string, unknown>,
  tokenHash: string,
  origin: string
) {
  const { url, publishableKey, configured } = getSupabaseEnv();
  if (!configured) {
    throw new Error("Supabase environment is not configured on this server.");
  }

  const supabase = createSupabaseJsClient<Database>(url, publishableKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  async function callRpc(action: string, payload: Record<string, unknown> = {}) {
    const { data, error } = await supabase.rpc("mcp_execute_action", {
      p_token_hash: tokenHash,
      p_action: action,
      p_payload: payload as unknown as Json,
    });
    if (error) {
      throw new Error(error.message);
    }
    return (data ?? {}) as Record<string, unknown>;
  }

  if (toolName === "memo_list_boards") {
    const res = await callRpc("list_boards");
    return {
      ...res,
      origin,
    };
  }

  if (toolName === "memo_get_board") {
    const boardId = String(args.board_id || "").trim();
    const res = await callRpc("get_board", { board_id: boardId });
    return {
      ...res,
      board_url: `${origin}/board/${boardId}`,
    };
  }

  if (toolName === "memo_create_board") {
    const title = String(args.title || "Untitled AI Board").trim();
    const description = String(args.description || "").trim();
    const res = await callRpc("create_board", { title, description });
    const board = (res.board ?? {}) as { id?: string };
    return {
      board,
      board_url: board.id ? `${origin}/board/${board.id}` : origin,
    };
  }

  if (toolName === "memo_add_sticky_notes") {
    const boardId = String(args.board_id || "").trim();
    const rawNotes = Array.isArray(args.notes) ? args.notes : [];
    const frameTitle =
      typeof args.frame_title === "string" ? args.frame_title.trim() : "";
    const originX = Number.isFinite(Number(args.origin_x))
      ? Number(args.origin_x)
      : 140;
    const originY = Number.isFinite(Number(args.origin_y))
      ? Number(args.origin_y)
      : 140;

    const cols = Math.min(4, Math.max(1, Math.ceil(Math.sqrt(rawNotes.length))));
    const stickyW = 210;
    const stickyH = 195;
    const gap = 24;
    const pad = 44;

    const frameId = frameTitle ? generateUuid() : null;
    const widgetsToInsert: Array<Record<string, unknown>> = [];

    if (frameId) {
      const rowsCount = Math.max(1, Math.ceil(rawNotes.length / cols));
      const frameW = pad * 2 + cols * stickyW + Math.max(0, cols - 1) * gap;
      const frameH =
        pad * 2 + 24 + rowsCount * stickyH + Math.max(0, rowsCount - 1) * gap;
      widgetsToInsert.push({
        id: frameId,
        type: "frame",
        x: originX,
        y: originY,
        width: frameW,
        height: frameH,
        content: frameTitle,
        style: {
          fill: "#ffffff",
          stroke: "#d8dae2",
          framePadding: pad,
          frameRadius: 16,
        },
      });
    }

    const palette = ["#fff9b1", "#dcfce7", "#dbeafe", "#fce7f3", "#fef08a"];
    rawNotes.forEach((item, idx) => {
      const obj = (item ?? {}) as { text?: string; color?: string };
      const col = idx % cols;
      const row = Math.floor(idx / cols);
      const sx =
        (frameId ? originX + pad : originX) + col * (stickyW + gap);
      const sy =
        (frameId ? originY + pad + 20 : originY) + row * (stickyH + gap);
      widgetsToInsert.push({
        id: generateUuid(),
        parent_frame_id: frameId,
        type: "sticky",
        x: sx,
        y: sy,
        width: stickyW,
        height: stickyH,
        content: String(obj.text || "").trim(),
        style: {
          fill:
            typeof obj.color === "string" && obj.color.startsWith("#")
              ? obj.color
              : palette[idx % palette.length],
          textColor: "#1e293b",
          fontSize: 15,
          votes: 0,
        },
      });
    });

    const res = await callRpc("upsert_widgets", {
      board_id: boardId,
      widgets: widgetsToInsert,
    });
    const committed = Array.isArray(res.widgets) ? res.widgets : [];
    await broadcastRealtimeWidgetsUpsert(url, publishableKey, boardId, committed);

    return {
      inserted_count: committed.length,
      board_url: `${origin}/board/${boardId}`,
      widgets: committed,
    };
  }

  if (toolName === "memo_create_diagram_from_mermaid") {
    const boardId = String(args.board_id || "").trim();
    const title = String(args.title || "System Architecture Diagram").trim();
    const mermaidCode = String(args.mermaid_code || "").trim();
    const x = Number.isFinite(Number(args.x)) ? Number(args.x) : 180;
    const y = Number.isFinite(Number(args.y)) ? Number(args.y) : 160;

    const parsed = parseMermaidToDiagram(mermaidCode);
    const widgetRow = {
      id: generateUuid(),
      type: "diagram",
      x,
      y,
      width: 680,
      height: 460,
      content: title,
      style: {
        diagramData: {
          direction: parsed.direction,
          mermaidCode,
          nodes: parsed.nodes,
          edges: parsed.edges,
        },
      },
    };

    const res = await callRpc("upsert_widgets", {
      board_id: boardId,
      widgets: [widgetRow],
    });
    const committed = Array.isArray(res.widgets) ? res.widgets : [];
    await broadcastRealtimeWidgetsUpsert(url, publishableKey, boardId, committed);

    return {
      node_count: parsed.nodes.length,
      edge_count: parsed.edges.length,
      board_url: `${origin}/board/${boardId}`,
      widgets: committed,
    };
  }

  if (toolName === "memo_create_erd_from_sql") {
    const boardId = String(args.board_id || "").trim();
    const schemaCode = String(args.schema_code || "").trim();
    const x = Number.isFinite(Number(args.x)) ? Number(args.x) : 160;
    const y = Number.isFinite(Number(args.y)) ? Number(args.y) : 160;

    const erd = parseSqlOrPrismaToDiagramData(schemaCode);
    if (!erd) {
      throw new Error(
        "No SQL CREATE TABLE statements (ending with ;) or Prisma models found in schema_code."
      );
    }

    const title = String(args.title || erd.title).trim();
    const isPrisma = /\bmodel\s+[A-Za-z0-9_]+\s*\{/.test(schemaCode);

    const codeWidget = {
      id: generateUuid(),
      type: "code",
      x,
      y,
      width: 440,
      height: 360,
      content: isPrisma ? "schema.prisma" : "schema.sql",
      style: {
        codeData: {
          language: isPrisma ? "prisma" : "sql",
          code: schemaCode,
        },
      },
    };

    const erdWidget = {
      id: generateUuid(),
      type: "diagram",
      x: x + 480,
      y,
      width: 720,
      height: 480,
      content: title,
      style: {
        diagramData: erd.diagramData,
      },
    };

    const res = await callRpc("upsert_widgets", {
      board_id: boardId,
      widgets: [codeWidget, erdWidget],
    });
    const committed = Array.isArray(res.widgets) ? res.widgets : [];
    await broadcastRealtimeWidgetsUpsert(url, publishableKey, boardId, committed);

    return {
      table_count: erd.tableCount,
      board_url: `${origin}/board/${boardId}`,
      widgets: committed,
    };
  }

  if (toolName === "memo_create_kanban_or_doc") {
    const boardId = String(args.board_id || "").trim();
    const format = args.format === "doc" ? "doc" : "kanban";
    const title = String(args.title || "AI Workspace Artifact").trim();
    const x = Number.isFinite(Number(args.x)) ? Number(args.x) : 180;
    const y = Number.isFinite(Number(args.y)) ? Number(args.y) : 160;

    let widgetRow: Record<string, unknown>;

    if (format === "kanban") {
      const colColors = ["#dbeafe", "#fef3c7", "#dcfce7", "#f3e8ff"];
      const rawCols = Array.isArray(args.kanban_columns)
        ? args.kanban_columns
        : [
            { title: "To Do", cards: [{ text: "Initial task", tag: "Plan" }] },
            { title: "In Progress", cards: [] },
            { title: "Done", cards: [] },
          ];

      const columns = rawCols.map((c, idx) => {
        const colObj = (c ?? {}) as {
          title?: string;
          cards?: Array<{ text?: string; tag?: string }>;
        };
        return {
          id: generateUuid(),
          title: String(colObj.title || `Column ${idx + 1}`),
          color: colColors[idx % colColors.length],
          cards: (Array.isArray(colObj.cards) ? colObj.cards : []).map(
            (card) => ({
              id: generateUuid(),
              text: String(card?.text || ""),
              tag: String(card?.tag || "Task"),
            })
          ),
        };
      });

      widgetRow = {
        id: generateUuid(),
        type: "kanban",
        x,
        y,
        width: 740,
        height: 430,
        content: title,
        style: {
          kanbanData: { columns },
        },
      };
    } else {
      const rawBlocks = Array.isArray(args.doc_blocks)
        ? args.doc_blocks
        : [{ kind: "paragraph", text: title }];
      const blocks = rawBlocks.map((b) => {
        const bObj = (b ?? {}) as {
          kind?: string;
          text?: string;
          checked?: boolean;
        };
        const kind =
          bObj.kind === "heading" || bObj.kind === "todo"
            ? bObj.kind
            : "paragraph";
        return {
          id: generateUuid(),
          kind,
          text: String(bObj.text || ""),
          ...(kind === "todo" ? { checked: Boolean(bObj.checked) } : {}),
        };
      });

      widgetRow = {
        id: generateUuid(),
        type: "doc",
        x,
        y,
        width: 560,
        height: 480,
        content: title,
        style: {
          docData: {
            subtitle: "Generated via Memo MCP Server",
            blocks,
          },
        },
      };
    }

    const res = await callRpc("upsert_widgets", {
      board_id: boardId,
      widgets: [widgetRow],
    });
    const committed = Array.isArray(res.widgets) ? res.widgets : [];
    await broadcastRealtimeWidgetsUpsert(url, publishableKey, boardId, committed);

    return {
      format,
      board_url: `${origin}/board/${boardId}`,
      widgets: committed,
    };
  }

  throw new Error(`Unknown MCP tool: ${toolName}`);
}

async function handleSingleRpc(
  rpc: JsonRpcRequest,
  rawToken: string | null,
  origin: string
) {
  const id = rpc.id ?? null;
  const method = rpc.method || "";

  // Notification methods (no id) require no response object
  if (method.startsWith("notifications/")) {
    return null;
  }

  if (method === "initialize") {
    const clientVersion =
      (rpc.params?.protocolVersion as string | undefined) || "2025-03-26";
    const negotiated =
      clientVersion === "2024-11-05" ? "2024-11-05" : "2025-03-26";
    return {
      jsonrpc: "2.0",
      id,
      result: {
        protocolVersion: negotiated,
        capabilities: {
          tools: { listChanged: false },
        },
        serverInfo: {
          name: "memo-intelligent-canvas-mcp",
          version: "1.0.0",
        },
        instructions:
          "Memo Intelligent Canvas MCP Server. Use memo_list_boards to discover boards, memo_get_board to read canvas context, and memo_add_sticky_notes / memo_create_diagram_from_mermaid / memo_create_erd_from_sql / memo_create_kanban_or_doc to collaborate live on the canvas.",
      },
    };
  }

  if (method === "ping") {
    return { jsonrpc: "2.0", id, result: {} };
  }

  if (method === "tools/list") {
    return {
      jsonrpc: "2.0",
      id,
      result: {
        tools: MCP_TOOLS,
      },
    };
  }

  if (method === "resources/list") {
    return { jsonrpc: "2.0", id, result: { resources: [] } };
  }

  if (method === "prompts/list") {
    return { jsonrpc: "2.0", id, result: { prompts: [] } };
  }

  if (method === "tools/call") {
    if (!rawToken) {
      return {
        jsonrpc: "2.0",
        id,
        error: {
          code: -32001,
          message:
            "Missing Memo Personal Access Token. Pass ?token=memo_pat_... in the MCP URL or Authorization: Bearer memo_pat_... header.",
        },
      };
    }

    const toolName = String(rpc.params?.name || "");
    const toolArgs =
      (rpc.params?.arguments as Record<string, unknown> | undefined) ?? {};
    const tokenHash = sha256Hex(rawToken);

    try {
      const output = await executeMcpToolCall(
        toolName,
        toolArgs,
        tokenHash,
        origin
      );
      return {
        jsonrpc: "2.0",
        id,
        result: {
          content: [
            {
              type: "text",
              text: JSON.stringify(output, null, 2),
            },
          ],
          isError: false,
        },
      };
    } catch (err) {
      return {
        jsonrpc: "2.0",
        id,
        result: {
          content: [
            {
              type: "text",
              text:
                err instanceof Error ? err.message : "Failed executing MCP tool",
            },
          ],
          isError: true,
        },
      };
    }
  }

  return {
    jsonrpc: "2.0",
    id,
    error: {
      code: -32601,
      message: `Method not found: ${method}`,
    },
  };
}

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: CORS_HEADERS });
}

export async function GET(request: NextRequest) {
  const accept = request.headers.get("accept") || "";
  // Per MCP Streamable HTTP spec (2025-03-26), if client probes GET for server-initiated SSE stream
  // and server operates stateless request/response, 405 tells the client not to hold an idle SSE socket,
  // while direct browser/JSON inspection returns helpful MCP server discovery info.
  if (accept.includes("text/event-stream") && !accept.includes("application/json")) {
    return new NextResponse(null, { status: 405, headers: CORS_HEADERS });
  }

  return NextResponse.json(
    {
      name: "memo-intelligent-canvas-mcp",
      version: "1.0.0",
      transport: "streamable-http",
      protocolVersion: "2025-03-26",
      supportedClients: [
        "Google Antigravity",
        "Cursor",
        "Claude Code",
        "Codex",
        "Windsurf",
      ],
      tools: MCP_TOOLS.map((t) => t.name),
    },
    { headers: CORS_HEADERS }
  );
}

export async function POST(request: NextRequest) {
  try {
    const rawToken = extractRawToken(request);
    const origin = request.nextUrl.origin;
    const body = (await request.json()) as JsonRpcRequest | JsonRpcRequest[];

    if (Array.isArray(body)) {
      const results = (
        await Promise.all(
          body.map((item) => handleSingleRpc(item, rawToken, origin))
        )
      ).filter((r) => r !== null);

      if (results.length === 0) {
        return new NextResponse(null, { status: 202, headers: CORS_HEADERS });
      }
      return NextResponse.json(results, { headers: CORS_HEADERS });
    }

    const single = await handleSingleRpc(body, rawToken, origin);
    if (single === null) {
      return new NextResponse(null, { status: 202, headers: CORS_HEADERS });
    }

    return NextResponse.json(single, { headers: CORS_HEADERS });
  } catch (err) {
    return NextResponse.json(
      {
        jsonrpc: "2.0",
        id: null,
        error: {
          code: -32700,
          message: err instanceof Error ? err.message : "Invalid JSON-RPC payload",
        },
      },
      { status: 400, headers: CORS_HEADERS }
    );
  }
}
