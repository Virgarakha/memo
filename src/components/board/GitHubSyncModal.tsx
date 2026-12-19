"use client";

import React, { useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Columns3, KeyRound, Loader2, RefreshCw, Table2, X } from "lucide-react";
import type { NormalizedGitHubItem } from "@/app/api/integrations/github/route";
import type { KanbanWidgetData, TableWidgetData } from "@/types/memo";
import { generateUuid } from "@/lib/id";

export function GitHubMark({ className = "w-4 h-4" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="currentColor"
      className={className}
      aria-hidden="true"
    >
      <path
        fillRule="evenodd"
        clipRule="evenodd"
        d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.53 1.032 1.53 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0112 6.844c.85.004 1.705.115 2.504.337 1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.019 10.019 0 0022 12.017C22 6.484 17.522 2 12 2z"
      />
    </svg>
  );
}

export function buildKanbanFromGitHubItems(
  items: NormalizedGitHubItem[]
): KanbanWidgetData {
  const openIssues = items.filter((i) => i.state === "open" && !i.isPr);
  const openPrs = items.filter((i) => i.state === "open" && i.isPr);
  const closedItems = items.filter((i) => i.state === "closed");

  const toCard = (i: NormalizedGitHubItem) => ({
    id: generateUuid(),
    text: `#${i.number} ${i.title}`,
    tag: i.labels[0] || (i.isPr ? "PR" : `@${i.assignee}`),
  });

  return {
    columns: [
      {
        id: "gh-open-issues",
        title: `Open Issues (${openIssues.length})`,
        color: "#e2e8f0",
        cards: openIssues.slice(0, 12).map(toCard),
      },
      {
        id: "gh-open-prs",
        title: `Pull Requests (${openPrs.length})`,
        color: "#dbeafe",
        cards: openPrs.slice(0, 12).map(toCard),
      },
      {
        id: "gh-closed",
        title: `Closed / Merged (${closedItems.length})`,
        color: "#dcfce7",
        cards: closedItems.slice(0, 12).map(toCard),
      },
    ],
  };
}

export function buildTableFromGitHubItems(
  items: NormalizedGitHubItem[]
): TableWidgetData {
  return {
    columns: [
      { id: "c1", name: "Issue / Pull Request", kind: "text" },
      { id: "c2", name: "Assignee", kind: "owner" },
      { id: "c3", name: "Status", kind: "status" },
      { id: "c4", name: "Type", kind: "priority" },
    ],
    rows: items.slice(0, 20).map((i) => ({
      id: generateUuid(),
      c1: `#${i.number} ${i.title}`,
      c2: `@${i.assignee}`,
      c3:
        i.state === "closed"
          ? "Done"
          : i.isPr
            ? "In Progress"
            : "Todo",
      c4: i.isPr ? "High" : i.labels[0] || "Medium",
    })),
  };
}

interface GitHubSyncModalProps {
  open: boolean;
  initialRepo?: string;
  lockedFormat?: "kanban" | "table" | null;
  onSynced: (result: {
    repo: string;
    format: "kanban" | "table";
    items: NormalizedGitHubItem[];
  }) => void;
  onClose: () => void;
}

export default function GitHubSyncModal({
  open,
  initialRepo = "",
  lockedFormat = null,
  onSynced,
  onClose,
}: GitHubSyncModalProps) {
  const [repoInput, setRepoInput] = useState(
    initialRepo || "Virgarakha/memo"
  );
  const [tokenInput, setTokenInput] = useState("");
  const [format, setFormat] = useState<"kanban" | "table">(
    lockedFormat || "kanban"
  );
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const effectiveFormat = lockedFormat || format;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!repoInput.trim() || busy) return;
    setBusy(true);
    setErrorMsg(null);
    try {
      const res = await fetch("/api/integrations/github", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          repo: repoInput.trim(),
          token: tokenInput.trim() || undefined,
          limit: 24,
        }),
      });
      const data = (await res.json()) as {
        repo?: string;
        items?: NormalizedGitHubItem[];
        error?: string;
      };
      if (!res.ok || !data.repo || !data.items) {
        setErrorMsg(data.error || "Failed to fetch GitHub repository.");
        return;
      }
      onSynced({
        repo: data.repo,
        format: effectiveFormat,
        items: data.items,
      });
      onClose();
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Network error contacting GitHub."
      );
    } finally {
      setBusy(false);
    }
  }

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
            className="w-full max-w-[460px] rounded-2xl bg-white border border-[#e4e4e0] shadow-[0_20px_56px_rgba(15,23,42,0.2)] overflow-hidden"
          >
            <div className="px-5 py-4 border-b border-[#ecece9] flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-[#1c1c1e] text-white flex items-center justify-center shrink-0">
                  <GitHubMark className="w-4.5 h-4.5" />
                </div>
                <div>
                  <h3 className="text-[15px] font-semibold text-[#1c1c1e]">
                    Sync GitHub Issues &amp; Pull Requests
                  </h3>
                  <p className="text-[11.5px] text-[#656871]">
                    Pull live repository issues &amp; PRs into your canvas
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="w-7 h-7 rounded-lg hover:bg-[#f3f3f1] text-[#656871] flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form
              onSubmit={(e) => void handleSubmit(e)}
              className="p-5 space-y-4"
            >
              {errorMsg && (
                <div className="px-3 py-2 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium">
                  {errorMsg}
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-[#3a3a3c] mb-1.5">
                  Repository (`owner/repo` or URL)
                </label>
                <input
                  type="text"
                  value={repoInput}
                  onChange={(e) => setRepoInput(e.target.value)}
                  placeholder="e.g. vercel/next.js or Virgarakha/memo"
                  className="w-full h-9.5 rounded-lg border border-[#dcdcd8] bg-white px-3 text-[16px] sm:text-[13px] text-[#1c1c1e] placeholder:text-[#8e8e93] focus:outline-none focus:border-[#3859ff]"
                />
              </div>

              {!lockedFormat && (
                <div>
                  <label className="block text-xs font-medium text-[#3a3a3c] mb-1.5">
                    Target Canvas Format
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setFormat("kanban")}
                      className={`h-9.5 px-3 rounded-lg border text-xs font-medium inline-flex items-center justify-center gap-1.5 transition cursor-pointer ${
                        effectiveFormat === "kanban"
                          ? "border-[#3859ff] bg-[#eef2ff] text-[#3859ff]"
                          : "border-[#e4e4e0] hover:bg-[#f5f5f3] text-[#1c1c1e]"
                      }`}
                    >
                      <Columns3 className="w-3.5 h-3.5" />
                      <span>Kanban Board</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setFormat("table")}
                      className={`h-9.5 px-3 rounded-lg border text-xs font-medium inline-flex items-center justify-center gap-1.5 transition cursor-pointer ${
                        effectiveFormat === "table"
                          ? "border-[#3859ff] bg-[#eef2ff] text-[#3859ff]"
                          : "border-[#e4e4e0] hover:bg-[#f5f5f3] text-[#1c1c1e]"
                      }`}
                    >
                      <Table2 className="w-3.5 h-3.5" />
                      <span>Tracker Table</span>
                    </button>
                  </div>
                </div>
              )}

              <div>
                <label className="flex items-center gap-1.5 text-xs font-medium text-[#3a3a3c] mb-1.5">
                  <KeyRound className="w-3.5 h-3.5 text-[#6e6e73]" />
                  <span>GitHub Token (optional, for private repos)</span>
                </label>
                <input
                  type="password"
                  value={tokenInput}
                  onChange={(e) => setTokenInput(e.target.value)}
                  placeholder="ghp_... or github_pat_..."
                  className="w-full h-9.5 rounded-lg border border-[#dcdcd8] bg-white px-3 text-[16px] sm:text-[13px] text-[#1c1c1e] placeholder:text-[#8e8e93] focus:outline-none focus:border-[#3859ff]"
                />
              </div>

              <div className="pt-1 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="h-9 px-3.5 rounded-lg border border-[#e4e4e0] hover:bg-[#f5f5f3] text-xs font-medium text-[#555861] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={busy || !repoInput.trim()}
                  className="h-9 px-4 rounded-lg bg-[#1c1c1e] hover:bg-black disabled:opacity-60 text-white text-xs font-semibold inline-flex items-center gap-1.5 transition cursor-pointer"
                >
                  {busy ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <RefreshCw className="w-3.5 h-3.5" />
                  )}
                  <span>
                    {lockedFormat ? "Sync Widget" : "Import to Canvas"}
                  </span>
                </button>
              </div>
            </form>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
