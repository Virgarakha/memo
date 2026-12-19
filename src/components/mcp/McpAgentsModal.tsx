"use client";

import React, { useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  Check,
  Copy,
  KeyRound,
  Loader2,
  Play,
  Plus,
  Terminal,
  Trash2,
  X,
} from "lucide-react";

interface McpTokenItem {
  id: string;
  label: string;
  token_prefix: string;
  last_used_at: string | null;
  created_at: string;
}

interface DiscoveredMcpTool {
  name: string;
  description: string;
}

interface McpAgentsModalProps {
  open: boolean;
  onClose: () => void;
  boardId?: string;
  boardTitle?: string;
}

type AgentTab = "antigravity" | "cursor" | "claude" | "codex";

export function AntigravityMark({ className = "w-4 h-4" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 28 28"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <linearGradient
          id="memo-agy-grad"
          x1="3"
          y1="3"
          x2="25"
          y2="25"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor="#4285F4" />
          <stop offset="52%" stopColor="#6366F1" />
          <stop offset="100%" stopColor="#06B6D4" />
        </linearGradient>
      </defs>
      <path
        d="M14 2.5C14.7 8.4 19.6 13.3 25.5 14C19.6 14.7 14.7 19.6 14 25.5C13.3 19.6 8.4 14.7 2.5 14C8.4 13.3 13.3 8.4 14 2.5Z"
        fill="url(#memo-agy-grad)"
      />
      <ellipse
        cx="14"
        cy="14"
        rx="11.5"
        ry="4.6"
        transform="rotate(-28 14 14)"
        stroke="url(#memo-agy-grad)"
        strokeWidth="1.6"
        strokeOpacity="0.72"
      />
      <circle cx="22.4" cy="7.2" r="1.7" fill="#4285F4" />
    </svg>
  );
}

export default function McpAgentsModal({
  open,
  onClose,
  boardId,
  boardTitle,
}: McpAgentsModalProps) {
  const [activeTab, setActiveTab] = useState<AgentTab>("antigravity");
  const [tokens, setTokens] = useState<McpTokenItem[]>([]);
  const [loadingTokens, setLoadingTokens] = useState(false);
  const [creatingToken, setCreatingToken] = useState(false);
  const [newLabel, setNewLabel] = useState("Antigravity MCP");
  const [latestRawToken, setLatestRawToken] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [showTutorial, setShowTutorial] = useState(false);

  const [testingServer, setTestingServer] = useState(false);
  const [testResult, setTestResult] = useState<{
    protocolVersion: string;
    tools: DiscoveredMcpTool[];
  } | null>(null);

  const origin =
    typeof window !== "undefined"
      ? window.location.origin
      : "http://localhost:3001";

  useEffect(() => {
    if (!open) return;
    let cancelled = false;

    fetch("/api/mcp/tokens", { cache: "no-store" })
      .then(async (res) => {
        const data = (await res.json()) as {
          tokens?: McpTokenItem[];
          error?: string;
        };
        if (cancelled) return;
        if (!res.ok) {
          setErrorMsg(data.error || "Sign in to manage MCP access tokens.");
          return;
        }
        setErrorMsg(null);
        setTokens(data.tokens ?? []);
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        setErrorMsg(
          err instanceof Error ? err.message : "Failed to load tokens."
        );
      })
      .finally(() => {
        if (!cancelled) setLoadingTokens(false);
      });

    return () => {
      cancelled = true;
    };
  }, [open]);

  function copyWithFeedback(key: string, text: string) {
    if (typeof navigator !== "undefined" && navigator.clipboard) {
      void navigator.clipboard.writeText(text);
    }
    setCopiedKey(key);
    setTimeout(() => {
      setCopiedKey((prev) => (prev === key ? null : prev));
    }, 2000);
  }

  async function handleCreateToken(e: React.FormEvent) {
    e.preventDefault();
    setCreatingToken(true);
    setErrorMsg(null);
    try {
      const res = await fetch("/api/mcp/tokens", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          label: newLabel.trim() || "Antigravity MCP",
        }),
      });
      const data = (await res.json()) as {
        token?: McpTokenItem;
        rawToken?: string;
        error?: string;
      };
      if (!res.ok || !data.token || !data.rawToken) {
        setErrorMsg(data.error || "Could not create MCP token.");
        return;
      }
      setTokens((prev) => [data.token!, ...prev]);
      setLatestRawToken(data.rawToken);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Could not create MCP token."
      );
    } finally {
      setCreatingToken(false);
    }
  }

  async function handleRevokeToken(id: string) {
    try {
      const res = await fetch(`/api/mcp/tokens?id=${encodeURIComponent(id)}`, {
        method: "DELETE",
      });
      if (res.ok) {
        setTokens((prev) => prev.filter((t) => t.id !== id));
      }
    } catch {
      // ignore network error
    }
  }

  async function handleTestMcpServer() {
    setTestingServer(true);
    setErrorMsg(null);
    try {
      const initRes = await fetch("/api/mcp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          jsonrpc: "2.0",
          id: 1,
          method: "initialize",
          params: {
            protocolVersion: "2025-03-26",
            clientInfo: { name: "memo-inspector", version: "1.0.0" },
          },
        }),
      });
      const initJson = (await initRes.json()) as {
        result?: { protocolVersion?: string };
      };

      const toolsRes = await fetch("/api/mcp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          jsonrpc: "2.0",
          id: 2,
          method: "tools/list",
        }),
      });
      const toolsJson = (await toolsRes.json()) as {
        result?: { tools?: DiscoveredMcpTool[] };
      };

      setTestResult({
        protocolVersion: initJson.result?.protocolVersion || "2025-03-26",
        tools: toolsJson.result?.tools ?? [],
      });
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "MCP endpoint check failed."
      );
    } finally {
      setTestingServer(false);
    }
  }

  const tokenPlaceholder = latestRawToken || "memo_pat_YOUR_TOKEN_HERE";
  const streamableMcpUrl = `${origin}/api/mcp?token=${tokenPlaceholder}`;

  const samplePrompt = useMemo(() => {
    if (boardId) {
      return `Use the memo-canvas MCP server on board "${boardTitle || "Current Board"}" (boardId: "${boardId}") to create a Mermaid architecture diagram of this project and add 4 sticky notes summarizing next engineering steps.`;
    }
    return `Use the memo-canvas MCP server to list my Memo boards, create a new board for this repository, and generate a Mermaid system architecture diagram plus a Kanban sprint backlog.`;
  }, [boardId, boardTitle]);

  const snippetByTab: Record<
    AgentTab,
    { title: string; configPath: string; code: string; steps: string[] }
  > = {
    antigravity: {
      title: "Google Antigravity (Streamable HTTP MCP)",
      configPath: "~/.gemini/config/mcp_config.json",
      code: JSON.stringify(
        {
          mcpServers: {
            "memo-canvas": {
              url: streamableMcpUrl,
            },
          },
        },
        null,
        2
      ),
      steps: [
        "Generate a Personal Access Token above (it is automatically injected into the URL below).",
        "Paste into ~/.gemini/config/mcp_config.json, or open Additional Options (⋯) → MCP Servers in Antigravity.",
        "Antigravity immediately discovers all 7 Memo canvas tools over Streamable HTTP (MCP 2025-03-26) with live Realtime sync.",
      ],
    },
    cursor: {
      title: "Cursor IDE",
      configPath: ".cursor/mcp.json",
      code: JSON.stringify(
        {
          mcpServers: {
            "memo-canvas": {
              url: `${origin}/api/mcp`,
              headers: {
                Authorization: `Bearer ${tokenPlaceholder}`,
              },
            },
          },
        },
        null,
        2
      ),
      steps: [
        "Generate a Personal Access Token above.",
        "Save this configuration in .cursor/mcp.json (workspace) or ~/.cursor/mcp.json (global).",
        "Enable memo-canvas under Cursor Settings → MCP.",
      ],
    },
    claude: {
      title: "Claude Code CLI",
      configPath: "Terminal command",
      code: `claude mcp add --transport http memo-canvas "${streamableMcpUrl}"`,
      steps: [
        "Generate a Personal Access Token above.",
        "Run the command in your project terminal to register Memo over HTTP transport.",
        "Verify with `claude mcp list` and prompt Claude Code to draw diagrams or Kanban boards.",
      ],
    },
    codex: {
      title: "Codex / Direct JSON-RPC & REST",
      configPath: "POST /api/mcp",
      code: `curl -X POST "${origin}/api/mcp" \\
  -H "Authorization: Bearer ${tokenPlaceholder}" \\
  -H "Content-Type: application/json" \\
  -d '{
    "jsonrpc": "2.0",
    "id": 1,
    "method": "tools/call",
    "params": {
      "name": "${boardId ? "memo_get_board" : "memo_list_boards"}",
      "arguments": ${boardId ? JSON.stringify({ boardId }) : "{}"}
    }
  }'`,
      steps: [
        "Authenticate with `Authorization: Bearer memo_pat_...`, `X-Memo-Token`, or `?token=memo_pat_...`.",
        "Call `tools/list` to inspect JSON schemas or `tools/call` to push live widgets directly onto any board.",
        "Connected collaborators see widgets appear on the canvas immediately via Supabase Realtime broadcast.",
      ],
    },
  };

  const activeSnippet = snippetByTab[activeTab];

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          className="fixed inset-0 z-50 bg-black/45 backdrop-blur-[2px] flex items-center justify-center p-3 sm:p-4"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.97, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.98, y: 8 }}
            transition={{ type: "spring", stiffness: 460, damping: 34 }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[680px] max-h-[90vh] rounded-2xl bg-white border border-[#e4e4e0] shadow-[0_24px_64px_rgba(15,23,42,0.22)] flex flex-col overflow-hidden"
          >
            {/* Header */}
            <div className="px-4 sm:px-6 py-4 border-b border-[#ecece9] flex items-start justify-between gap-3">
              <div className="flex items-start gap-3 min-w-0">
                <div className="w-9 h-9 rounded-xl bg-[#f3f5ff] border border-[#dce2ff] flex items-center justify-center shrink-0 mt-0.5">
                  <AntigravityMark className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h2 className="text-[15.5px] sm:text-[16.5px] font-semibold text-[#1c1c1e]">
                      Connect AI Agents via MCP
                    </h2>
                    <span className="px-2 py-0.5 rounded-full bg-[#eef2ff] text-[#3859ff] text-[10.5px] font-semibold">
                      Streamable HTTP · 2025-03-26
                    </span>
                  </div>
                  <p className="text-[12.5px] text-[#656871] mt-0.5 leading-snug">
                    Connect Google Antigravity, Cursor, Claude Code, or Codex to
                    read boards and generate live diagrams, ERDs, docs, and
                    Kanban cards on your canvas.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close MCP modal"
                className="w-8 h-8 rounded-lg hover:bg-[#f3f3f1] text-[#656871] flex items-center justify-center shrink-0 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Body */}
            <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-5">
              {errorMsg && (
                <div className="px-3.5 py-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium">
                  {errorMsg}
                </div>
              )}

              {/* 60-second motion graphic tutorial */}
              <div className="rounded-xl border border-[#dce2ff] bg-[#f6f8ff] overflow-hidden">
                <button
                  type="button"
                  onClick={() => setShowTutorial((v) => !v)}
                  className="w-full px-3.5 py-2.5 flex items-center justify-between gap-3 text-left cursor-pointer"
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <span className="w-7 h-7 rounded-lg bg-[#3859ff] text-white flex items-center justify-center shrink-0">
                      <Play className="w-3 h-3 fill-current" />
                    </span>
                    <span className="min-w-0">
                      <span className="block text-[12.5px] font-semibold text-[#1c1c1e]">
                        Watch the 60-second setup tutorial
                      </span>
                      <span className="block text-[11px] text-[#656871] truncate">
                        Token → config → Antigravity → live diagram on your board
                      </span>
                    </span>
                  </span>
                  <span className="text-[11.5px] font-semibold text-[#3859ff] shrink-0">
                    {showTutorial ? "Hide" : "Play"}
                  </span>
                </button>
                {showTutorial && (
                  <video
                    src="/tutorials/memo-connect-mcp.mp4"
                    controls
                    autoPlay
                    playsInline
                    className="w-full aspect-video bg-black block"
                  />
                )}
              </div>

              {/* Step 1: Personal Access Token Manager */}
              <div className="rounded-xl border border-[#e4e4e0] bg-[#fafaf9] p-3.5 sm:p-4 space-y-3">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div className="flex items-center gap-2">
                    <KeyRound className="w-4 h-4 text-[#3859ff]" />
                    <span className="text-[13px] font-semibold text-[#1c1c1e]">
                      1. Personal Access Token
                    </span>
                  </div>
                  <span className="text-[11px] text-[#6e6e73]">
                    SHA-256 hashed in Supabase · Revoke anytime
                  </span>
                </div>

                <form
                  onSubmit={(e) => void handleCreateToken(e)}
                  className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2"
                >
                  <input
                    type="text"
                    value={newLabel}
                    onChange={(e) => setNewLabel(e.target.value)}
                    placeholder="Token label (e.g. Antigravity Laptop)"
                    className="flex-1 h-9 rounded-lg border border-[#dcdcd8] bg-white px-3 text-[16px] sm:text-[12.5px] text-[#1c1c1e] placeholder:text-[#8e8e93] focus:outline-none focus:border-[#3859ff]"
                  />
                  <button
                    type="submit"
                    disabled={creatingToken}
                    className="h-9 px-3.5 rounded-lg bg-[#1c1c1e] hover:bg-black disabled:opacity-60 text-white text-[12.5px] font-medium inline-flex items-center justify-center gap-1.5 shrink-0 transition cursor-pointer"
                  >
                    {creatingToken ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Plus className="w-3.5 h-3.5" />
                    )}
                    <span>Generate token</span>
                  </button>
                </form>

                {latestRawToken && (
                  <div className="rounded-lg bg-emerald-50 border border-emerald-200 p-2.5 flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-[11px] font-semibold text-emerald-900">
                        Token ready & injected into config below (copy now — shown once):
                      </p>
                      <code className="block text-[11.5px] font-mono text-emerald-800 truncate mt-0.5">
                        {latestRawToken}
                      </code>
                    </div>
                    <button
                      type="button"
                      onClick={() => copyWithFeedback("raw-token", latestRawToken)}
                      className="h-7.5 px-2.5 rounded-md bg-emerald-700 hover:bg-emerald-800 text-white text-[11.5px] font-medium inline-flex items-center gap-1 shrink-0 cursor-pointer"
                    >
                      {copiedKey === "raw-token" ? (
                        <>
                          <Check className="w-3.5 h-3.5" />
                          <span>Copied</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5" />
                          <span>Copy</span>
                        </>
                      )}
                    </button>
                  </div>
                )}

                {loadingTokens ? (
                  <div className="text-xs text-[#6e6e73] flex items-center gap-1.5 py-1">
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>Loading tokens…</span>
                  </div>
                ) : tokens.length > 0 ? (
                  <div className="space-y-1.5 pt-1">
                    {tokens.map((tok) => (
                      <div
                        key={tok.id}
                        className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-white border border-[#e8e8e4] text-xs"
                      >
                        <div className="min-w-0 flex items-center gap-2 flex-wrap">
                          <span className="font-medium text-[#1c1c1e] truncate">
                            {tok.label}
                          </span>
                          <code className="px-1.5 py-0.5 rounded bg-[#f3f3f1] text-[11px] text-[#555861] font-mono">
                            {tok.token_prefix}
                          </code>
                          <span className="text-[11px] text-[#8e8e93]">
                            {tok.last_used_at
                              ? `Last used ${new Date(tok.last_used_at).toLocaleDateString()}`
                              : "Ready"}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => void handleRevokeToken(tok.id)}
                          title="Revoke token"
                          className="p-1 rounded-md hover:bg-rose-50 text-[#8e8e93] hover:text-rose-600 transition cursor-pointer shrink-0"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-[11.5px] text-[#6e6e73]">
                    No active tokens yet. Generate one above to authenticate
                    Antigravity or other MCP agents.
                  </p>
                )}
              </div>

              {/* Step 2: Agent Selector Tabs */}
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <span className="text-[13px] font-semibold text-[#1c1c1e]">
                    2. Configure Your Coding Agent
                  </span>
                  <div className="inline-flex items-center rounded-lg bg-[#f2f2ef] p-0.5 gap-0.5 overflow-x-auto max-w-full">
                    {(
                      [
                        { id: "antigravity", label: "Antigravity", featured: true },
                        { id: "cursor", label: "Cursor", featured: false },
                        { id: "claude", label: "Claude Code", featured: false },
                        { id: "codex", label: "Codex / cURL", featured: false },
                      ] as const
                    ).map((tab) => {
                      const active = activeTab === tab.id;
                      return (
                        <button
                          key={tab.id}
                          type="button"
                          onClick={() => setActiveTab(tab.id)}
                          className={`h-7.5 px-2.5 rounded-md text-[12px] font-medium inline-flex items-center gap-1.5 whitespace-nowrap transition cursor-pointer ${
                            active
                              ? "bg-white text-[#1c1c1e] shadow-2xs"
                              : "text-[#555861] hover:text-[#1c1c1e]"
                          }`}
                        >
                          {tab.featured && (
                            <AntigravityMark className="w-3.5 h-3.5" />
                          )}
                          <span>{tab.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Config Code Card */}
                <div className="rounded-xl border border-[#e4e4e0] overflow-hidden bg-[#16171a] text-slate-100">
                  <div className="px-3.5 py-2 bg-[#1f2024] border-b border-white/10 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <Terminal className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      <span className="text-[11.5px] font-medium text-slate-200 truncate">
                        {activeSnippet.title}
                      </span>
                      <code className="hidden sm:inline px-1.5 py-0.5 rounded bg-white/10 text-[10.5px] text-slate-300 font-mono">
                        {activeSnippet.configPath}
                      </code>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        copyWithFeedback(`cfg-${activeTab}`, activeSnippet.code)
                      }
                      className="h-7 px-2.5 rounded-md bg-white/10 hover:bg-white/15 text-white text-[11px] font-medium inline-flex items-center gap-1 shrink-0 cursor-pointer"
                    >
                      {copiedKey === `cfg-${activeTab}` ? (
                        <>
                          <Check className="w-3 h-3 text-emerald-400" />
                          <span>Copied</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3 h-3" />
                          <span>Copy config</span>
                        </>
                      )}
                    </button>
                  </div>
                  <pre className="p-3.5 text-[11.5px] leading-relaxed font-mono overflow-x-auto text-slate-200">
                    <code>{activeSnippet.code}</code>
                  </pre>
                </div>

                <ol className="space-y-1 text-[12px] text-[#555861] list-decimal list-inside pl-0.5">
                  {activeSnippet.steps.map((step, idx) => (
                    <li key={idx} className="leading-relaxed">
                      {step}
                    </li>
                  ))}
                </ol>
              </div>

              {/* Step 3: Sample Agent Prompt + Live Diagnostics */}
              <div className="rounded-xl border border-[#e4e4e0] bg-white p-3.5 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[12.5px] font-semibold text-[#1c1c1e]">
                    Try this prompt in Antigravity
                  </span>
                  <button
                    type="button"
                    onClick={() => copyWithFeedback("prompt", samplePrompt)}
                    className="h-7 px-2.5 rounded-md border border-[#e4e4e0] hover:bg-[#f5f5f3] text-[11.5px] font-medium text-[#1c1c1e] inline-flex items-center gap-1 cursor-pointer"
                  >
                    {copiedKey === "prompt" ? (
                      <>
                        <Check className="w-3 h-3 text-emerald-600" />
                        <span>Copied</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3 h-3" />
                        <span>Copy prompt</span>
                      </>
                    )}
                  </button>
                </div>
                <p className="text-[12px] text-[#3a3a3c] bg-[#fafaf9] border border-[#ecece9] rounded-lg px-3 py-2 leading-relaxed">
                  &ldquo;{samplePrompt}&rdquo;
                </p>

                <div className="pt-1 flex items-center justify-between gap-2 flex-wrap border-t border-[#f0f0ed]">
                  <div className="text-[11.5px] text-[#656871]">
                    {testResult ? (
                      <span className="text-emerald-700 font-medium">
                        ✓ {testResult.tools.length} MCP tools online (protocol{" "}
                        {testResult.protocolVersion})
                      </span>
                    ) : (
                      <span>
                        Verify Streamable HTTP endpoint & inspect registered MCP
                        tools
                      </span>
                    )}
                  </div>
                  <button
                    type="button"
                    disabled={testingServer}
                    onClick={() => void handleTestMcpServer()}
                    className="h-7.5 px-3 rounded-lg bg-[#eef2ff] hover:bg-[#e0e7ff] text-[#3859ff] text-[11.5px] font-semibold inline-flex items-center gap-1.5 transition cursor-pointer"
                  >
                    {testingServer ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Play className="w-3 h-3 fill-current" />
                    )}
                    <span>Test MCP Server</span>
                  </button>
                </div>

                {testResult && testResult.tools.length > 0 && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 pt-1">
                    {testResult.tools.map((tool) => (
                      <div
                        key={tool.name}
                        className="px-2.5 py-1.5 rounded-lg bg-[#fafaf9] border border-[#ecece9]"
                      >
                        <code className="text-[11px] font-semibold text-[#3859ff] font-mono">
                          {tool.name}
                        </code>
                        <p className="text-[10.5px] text-[#656871] line-clamp-1 mt-0.5">
                          {tool.description}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
