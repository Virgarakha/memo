"use client";

import { useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { createClient } from "@/lib/supabase/client";
import type { BoardWebhook, CanvasWidget } from "@/types/memo";
import { GitHubMark } from "@/components/board/GitHubSyncModal";
import {
  Check,
  ExternalLink,
  Loader2,
  Plus,
  Send,
  Trash2,
  Webhook,
  X,
} from "lucide-react";

const WEBHOOK_EVENTS = [
  { id: "comment.created", label: "New comment" },
  { id: "widget.created", label: "Canvas item added" },
  { id: "flow.completed", label: "AI Flow completed" },
  { id: "github.pushed", label: "GitHub Issue pushed" },
] as const;

interface BoardWebhooksModalProps {
  open: boolean;
  initialTab?: "webhooks" | "github_push";
  boardId: string;
  boardTitle: string;
  userId: string | null;
  actorName: string;
  selectedWidgets: CanvasWidget[];
  onStampGitHubIssues: (
    created: Array<{ widgetId: string; issueNumber: number; htmlUrl: string }>,
    repo: string
  ) => void;
  onNotify: (msg: string) => void;
  onClose: () => void;
}

export default function BoardWebhooksModal({
  open,
  initialTab = "webhooks",
  boardId,
  boardTitle,
  userId,
  actorName,
  selectedWidgets,
  onStampGitHubIssues,
  onNotify,
  onClose,
}: BoardWebhooksModalProps) {
  const supabase = useMemo(() => createClient(), []);
  const [tab, setTab] = useState<"webhooks" | "github_push">(initialTab);

  // Webhooks state
  const [hooks, setHooks] = useState<BoardWebhook[]>([]);
  const [loadingHooks, setLoadingHooks] = useState(false);
  const [name, setName] = useState("");
  const [provider, setProvider] = useState<"slack" | "discord" | "n8n" | "generic">(
    "slack"
  );
  const [targetUrl, setTargetUrl] = useState("");
  const [secret, setSecret] = useState("");
  const [events, setEvents] = useState<string[]>([
    "comment.created",
    "flow.completed",
    "github.pushed",
  ]);
  const [savingHook, setSavingHook] = useState(false);
  const [testingId, setTestingId] = useState<string | null>(null);

  // GitHub 2-Way Issue Push state
  const [ghRepo, setGhRepo] = useState("");
  const [ghToken, setGhToken] = useState("");
  const [ghLabels, setGhLabels] = useState("memo, triage");
  const [pushingGh, setPushingGh] = useState(false);
  const [ghError, setGhError] = useState<string | null>(null);
  const [pushedResults, setPushedResults] = useState<
    Array<{ widgetId: string; issueNumber: number; htmlUrl: string; title: string }>
  >([]);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    async function load() {
      setLoadingHooks(true);
      const { data } = await supabase
        .from("board_webhooks")
        .select("*")
        .eq("board_id", boardId)
        .order("created_at", { ascending: false });
      if (!cancelled) {
        setHooks((data as BoardWebhook[] | null) ?? []);
        setLoadingHooks(false);
      }
    }
    void load();
    return () => {
      cancelled = true;
    };
  }, [open, boardId, supabase]);

  async function handleAddWebhook(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim() || !targetUrl.trim() || savingHook) return;
    setSavingHook(true);
    try {
      const { data, error } = await supabase
        .from("board_webhooks")
        .insert({
          board_id: boardId,
          created_by: userId,
          name: name.trim(),
          provider,
          target_url: targetUrl.trim(),
          secret: secret.trim(),
          events: events.length > 0 ? events : ["comment.created"],
          is_active: true,
        })
        .select("*")
        .single();

      if (!error && data) {
        setHooks((prev) => [data as BoardWebhook, ...prev]);
        setName("");
        setTargetUrl("");
        setSecret("");
        onNotify("Webhook connected ✓");
      } else {
        onNotify(error?.message || "Failed to save webhook.");
      }
    } finally {
      setSavingHook(false);
    }
  }

  async function handleTestWebhook(hook: BoardWebhook) {
    setTestingId(hook.id);
    try {
      const res = await fetch("/api/webhooks/dispatch", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          boardId,
          boardTitle,
          boardUrl:
            typeof window !== "undefined" ? window.location.href : undefined,
          event: "test.ping",
          actorName,
          summary: `Test notification from "${boardTitle}"`,
          webhookId: hook.id,
        }),
      });
      const json = (await res.json()) as {
        results?: Array<{ id: string; ok: boolean; status: number }>;
      };
      const first = json.results?.[0];
      if (first) {
        setHooks((prev) =>
          prev.map((h) =>
            h.id === hook.id
              ? {
                  ...h,
                  last_status_code: first.status || null,
                  last_triggered_at: new Date().toISOString(),
                }
              : h
          )
        );
        onNotify(
          first.ok
            ? `Webhook "${hook.name}" delivered (HTTP ${first.status}) ✓`
            : `Webhook "${hook.name}" failed (HTTP ${first.status || "network error"})`
        );
      }
    } finally {
      setTestingId(null);
    }
  }

  async function handleToggleWebhook(hook: BoardWebhook) {
    const nextActive = !hook.is_active;
    setHooks((prev) =>
      prev.map((h) => (h.id === hook.id ? { ...h, is_active: nextActive } : h))
    );
    await supabase
      .from("board_webhooks")
      .update({ is_active: nextActive })
      .eq("id", hook.id);
  }

  async function handleDeleteWebhook(hookId: string) {
    setHooks((prev) => prev.filter((h) => h.id !== hookId));
    await supabase.from("board_webhooks").delete().eq("id", hookId);
  }

  async function handlePushGitHubIssues(e: React.FormEvent) {
    e.preventDefault();
    if (selectedWidgets.length === 0 || pushingGh) return;
    setPushingGh(true);
    setGhError(null);
    try {
      const items = selectedWidgets.map((w) => ({
        widgetId: w.id,
        title: w.content?.trim() || `Memo ${w.type}`,
        body: w.content?.trim() || "",
      }));
      const res = await fetch("/api/integrations/github/push", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          repo: ghRepo.trim(),
          token: ghToken.trim(),
          labels: ghLabels
            .split(",")
            .map((l) => l.trim())
            .filter(Boolean),
          boardTitle,
          boardUrl:
            typeof window !== "undefined" ? window.location.href : undefined,
          items,
        }),
      });
      const json = (await res.json()) as {
        repo?: string;
        created?: Array<{
          widgetId: string;
          issueNumber: number;
          htmlUrl: string;
          title: string;
        }>;
        error?: string;
      };
      if (!res.ok || !json.created) {
        throw new Error(json.error || "Failed to create GitHub issues.");
      }
      setPushedResults(json.created);
      onStampGitHubIssues(json.created, json.repo || ghRepo.trim());
      onNotify(
        `Pushed ${json.created.length} GitHub issue${json.created.length === 1 ? "" : "s"} ✓`
      );
    } catch (err) {
      setGhError(
        err instanceof Error ? err.message : "Failed to push to GitHub."
      );
    } finally {
      setPushingGh(false);
    }
  }

  if (!open) return null;

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onPointerDown={(e) => {
          e.stopPropagation();
          if (e.target === e.currentTarget) onClose();
        }}
        className="fixed inset-0 z-50 bg-black/35 backdrop-blur-2xs flex items-end sm:items-center justify-center p-2 sm:p-4"
      >
        <motion.div
          initial={{ opacity: 0, y: 16, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 12, scale: 0.98 }}
          transition={{ type: "spring", stiffness: 460, damping: 32 }}
          onPointerDown={(e) => e.stopPropagation()}
          onWheel={(e) => e.stopPropagation()}
          className="w-full max-w-xl max-h-[88dvh] rounded-2xl bg-white border border-[#e4e4e0] shadow-2xl flex flex-col overflow-hidden"
        >
          <div className="px-4 py-3 border-b border-[#ecece9] bg-[#fafaf9] flex items-center justify-between gap-2 shrink-0">
            <div className="flex items-center gap-2">
              <span className="w-7 h-7 rounded-lg bg-[#eef2ff] text-[#3859ff] flex items-center justify-center">
                <Webhook className="w-4 h-4" />
              </span>
              <div>
                <h2 className="text-sm font-semibold text-[#1c1c1e]">
                  Automations, Webhooks &amp; 2-Way GitHub
                </h2>
                <p className="text-[11px] text-[#656871]">
                  Notify Slack / Discord / n8n or push selected canvas cards to
                  GitHub Issues
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="w-7 h-7 rounded-lg hover:bg-[#eeeeeb] text-[#656871] flex items-center justify-center cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="px-4 pt-3 pb-2 border-b border-[#ecece9] flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => setTab("webhooks")}
              className={`flex-1 h-8 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer ${
                tab === "webhooks"
                  ? "bg-[#1c1c1e] text-white"
                  : "bg-[#f4f4f2] text-[#555861] hover:bg-[#eaeae7]"
              }`}
            >
              <Webhook className="w-3.5 h-3.5" />
              <span>Board Webhooks ({hooks.length})</span>
            </button>
            <button
              type="button"
              onClick={() => setTab("github_push")}
              className={`flex-1 h-8 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer ${
                tab === "github_push"
                  ? "bg-[#1c1c1e] text-white"
                  : "bg-[#f4f4f2] text-[#555861] hover:bg-[#eaeae7]"
              }`}
            >
              <GitHubMark className="w-3.5 h-3.5" />
              <span>Push to GitHub Issues</span>
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-4 space-y-4 text-xs">
            {tab === "webhooks" ? (
              <>
                <form
                  onSubmit={(e) => void handleAddWebhook(e)}
                  className="p-3.5 rounded-xl bg-[#f8f9fc] border border-[#e6e9f5] space-y-2.5"
                >
                  <p className="font-semibold text-[#1c1c1e]">
                    Add Outgoing Webhook
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    <input
                      type="text"
                      required
                      value={name}
                      onKeyDown={(e) => e.stopPropagation()}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Label (e.g. #product-updates)"
                      className="sm:col-span-2 h-8.5 px-2.5 rounded-lg bg-white border border-[#dcdce5] focus:border-[#3859ff] focus:outline-none select-text"
                    />
                    <select
                      value={provider}
                      onChange={(e) =>
                        setProvider(
                          e.target.value as "slack" | "discord" | "n8n" | "generic"
                        )
                      }
                      className="h-8.5 px-2 rounded-lg bg-white border border-[#dcdce5] font-medium"
                    >
                      <option value="slack">Slack Webhook</option>
                      <option value="discord">Discord Webhook</option>
                      <option value="n8n">n8n Workflow</option>
                      <option value="generic">Generic JSON</option>
                    </select>
                  </div>
                  <input
                    type="url"
                    required
                    value={targetUrl}
                    onKeyDown={(e) => e.stopPropagation()}
                    onChange={(e) => setTargetUrl(e.target.value)}
                    placeholder="https://hooks.slack.com/services/... or Discord / n8n webhook URL"
                    className="w-full h-8.5 px-2.5 rounded-lg bg-white border border-[#dcdce5] focus:border-[#3859ff] focus:outline-none select-text"
                  />
                  <input
                    type="password"
                    value={secret}
                    onKeyDown={(e) => e.stopPropagation()}
                    onChange={(e) => setSecret(e.target.value)}
                    placeholder="Optional HMAC signing secret (X-Memo-Signature)"
                    className="w-full h-8.5 px-2.5 rounded-lg bg-white border border-[#dcdce5] focus:border-[#3859ff] focus:outline-none select-text"
                  />
                  <div className="flex flex-wrap gap-1.5">
                    {WEBHOOK_EVENTS.map((ev) => {
                      const active = events.includes(ev.id);
                      return (
                        <button
                          key={ev.id}
                          type="button"
                          onClick={() =>
                            setEvents((prev) =>
                              prev.includes(ev.id)
                                ? prev.filter((x) => x !== ev.id)
                                : [...prev, ev.id]
                            )
                          }
                          className={`px-2 py-1 rounded-md border text-[11px] font-medium cursor-pointer ${
                            active
                              ? "bg-[#eef2ff] border-[#3859ff] text-[#3859ff]"
                              : "bg-white border-[#e4e4e0] text-[#656871]"
                          }`}
                        >
                          {ev.label}
                        </button>
                      );
                    })}
                  </div>
                  <div className="flex justify-end">
                    <button
                      type="submit"
                      disabled={savingHook || !name.trim() || !targetUrl.trim()}
                      className="h-8 px-3.5 rounded-lg bg-[#3859ff] hover:bg-[#2a47e5] disabled:opacity-45 text-white font-semibold inline-flex items-center gap-1 cursor-pointer"
                    >
                      {savingHook ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Plus className="w-3.5 h-3.5" />
                      )}
                      <span>Save Webhook</span>
                    </button>
                  </div>
                </form>

                {/* Active Webhooks List */}
                <div className="space-y-2">
                  {loadingHooks ? (
                    <div className="py-6 flex justify-center text-[#8e8e93]">
                      <Loader2 className="w-4 h-4 animate-spin" />
                    </div>
                  ) : hooks.length === 0 ? (
                    <p className="py-4 text-center text-[#8e8e93]">
                      No webhooks configured for this board yet.
                    </p>
                  ) : (
                    hooks.map((h) => (
                      <div
                        key={h.id}
                        className="p-3 rounded-xl border border-[#e6e6e2] bg-white flex items-start justify-between gap-2"
                      >
                        <div className="min-w-0 flex-1 space-y-1">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="font-semibold text-[#1c1c1e]">
                              {h.name}
                            </span>
                            <span className="px-1.5 py-0.2 rounded bg-[#f4f4f2] text-[10px] font-bold uppercase text-[#555861]">
                              {h.provider}
                            </span>
                            {h.last_status_code && (
                              <span
                                className={`px-1.5 py-0.2 rounded text-[10px] font-mono font-semibold ${
                                  h.last_status_code >= 200 &&
                                  h.last_status_code < 300
                                    ? "bg-emerald-50 text-emerald-700"
                                    : "bg-rose-50 text-rose-700"
                                }`}
                              >
                                HTTP {h.last_status_code}
                              </span>
                            )}
                          </div>
                          <p className="text-[11px] font-mono text-[#8e8e93] truncate">
                            {h.target_url}
                          </p>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            disabled={testingId === h.id}
                            onClick={() => void handleTestWebhook(h)}
                            title="Send Test Ping"
                            className="h-7 px-2 rounded-lg bg-[#f4f4f2] hover:bg-[#eaeae7] text-[#1c1c1e] text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                          >
                            {testingId === h.id ? (
                              <Loader2 className="w-3 h-3 animate-spin" />
                            ) : (
                              <Send className="w-3 h-3" />
                            )}
                            <span>Test</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleToggleWebhook(h)}
                            className={`h-7 px-2 rounded-lg text-[11px] font-semibold cursor-pointer ${
                              h.is_active
                                ? "bg-emerald-50 text-emerald-700"
                                : "bg-slate-100 text-slate-500"
                            }`}
                          >
                            {h.is_active ? "Active" : "Paused"}
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleDeleteWebhook(h.id)}
                            title="Delete webhook"
                            className="w-7 h-7 rounded-lg hover:bg-rose-50 text-[#8e8e93] hover:text-rose-600 flex items-center justify-center cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </>
            ) : (
              /* Two-Way GitHub Issue Creator */
              <form
                onSubmit={(e) => void handlePushGitHubIssues(e)}
                className="space-y-3"
              >
                <div className="p-3 rounded-xl bg-[#f8f9fc] border border-[#e6e9f5] space-y-1">
                  <p className="font-semibold text-[#1c1c1e]">
                    Push Selected Canvas Items → GitHub Issues
                  </p>
                  <p className="text-[11px] text-[#555861]">
                    {selectedWidgets.length > 0
                      ? `${selectedWidgets.length} selected item(s) will be created as real GitHub Issues and stamped with live #issue badges.`
                      : "Select one or more Sticky Notes or Shapes on the canvas first, then open this tab to push them directly to GitHub."}
                  </p>
                </div>

                {selectedWidgets.length > 0 && (
                  <div className="max-h-32 overflow-y-auto space-y-1 rounded-xl border border-[#ecece9] p-2 bg-[#fafaf9]">
                    {selectedWidgets.map((w) => (
                      <div
                        key={w.id}
                        className="px-2 py-1 rounded-md bg-white border border-[#ecece9] flex items-center justify-between gap-2"
                      >
                        <span className="truncate font-medium text-[#1c1c1e]">
                          {w.content?.trim() || `Untitled ${w.type}`}
                        </span>
                        {w.style.githubIssueNumber && (
                          <span className="text-[10.5px] font-mono text-emerald-700 shrink-0">
                            #{w.style.githubIssueNumber}
                          </span>
                        )}
                      </div>
                    ))}
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <div className="space-y-1">
                    <label className="text-[11px] font-semibold text-[#555861]">
                      Repository (owner/repo)
                    </label>
                    <input
                      type="text"
                      required
                      value={ghRepo}
                      onKeyDown={(e) => e.stopPropagation()}
                      onChange={(e) => setGhRepo(e.target.value)}
                      placeholder="Virgarakha/memo"
                      className="w-full h-9 px-3 rounded-lg border border-[#e4e4e0] focus:border-[#3859ff] focus:outline-none select-text"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[11px] font-semibold text-[#555861]">
                      Labels (comma-separated)
                    </label>
                    <input
                      type="text"
                      value={ghLabels}
                      onKeyDown={(e) => e.stopPropagation()}
                      onChange={(e) => setGhLabels(e.target.value)}
                      placeholder="memo, backlog"
                      className="w-full h-9 px-3 rounded-lg border border-[#e4e4e0] focus:border-[#3859ff] focus:outline-none select-text"
                    />
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="text-[11px] font-semibold text-[#555861]">
                    GitHub Personal Access Token (PAT with issues:write)
                  </label>
                  <input
                    type="password"
                    required
                    value={ghToken}
                    onKeyDown={(e) => e.stopPropagation()}
                    onChange={(e) => setGhToken(e.target.value)}
                    placeholder="ghp_... or github_pat_..."
                    className="w-full h-9 px-3 rounded-lg border border-[#e4e4e0] focus:border-[#3859ff] focus:outline-none select-text"
                  />
                </div>

                {ghError && (
                  <p className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-[11.5px]">
                    {ghError}
                  </p>
                )}

                {pushedResults.length > 0 && (
                  <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 space-y-1.5">
                    <p className="font-semibold text-emerald-900 inline-flex items-center gap-1">
                      <Check className="w-3.5 h-3.5" />
                      Created {pushedResults.length} GitHub issue(s):
                    </p>
                    {pushedResults.map((r) => (
                      <a
                        key={r.issueNumber}
                        href={r.htmlUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="flex items-center justify-between gap-2 text-emerald-800 hover:underline"
                      >
                        <span className="truncate">
                          #{r.issueNumber} — {r.title}
                        </span>
                        <ExternalLink className="w-3 h-3 shrink-0" />
                      </a>
                    ))}
                  </div>
                )}

                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={
                      pushingGh ||
                      selectedWidgets.length === 0 ||
                      !ghRepo.trim() ||
                      !ghToken.trim()
                    }
                    className="h-9 px-4 rounded-xl bg-[#1c1c1e] hover:bg-black disabled:opacity-45 text-white font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    {pushingGh ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <GitHubMark className="w-3.5 h-3.5" />
                    )}
                    <span>
                      {pushingGh
                        ? "Creating Issues..."
                        : `Create ${selectedWidgets.length || ""} GitHub Issue${selectedWidgets.length === 1 ? "" : "s"}`}
                    </span>
                  </button>
                </div>
              </form>
            )}
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
}
