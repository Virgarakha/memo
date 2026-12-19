"use client";

import React, { useMemo, useState } from "react";
import { motion } from "motion/react";
import {
  Activity,
  BarChart3,
  Check,
  Code2,
  Copy,
  ExternalLink,
  Flame,
  MessageSquare,
  ThumbsUp,
  Users,
  X,
} from "lucide-react";
import type { BoardComment, CanvasWidget, HistoryCommand } from "@/types/memo";
import { copyTextSafe } from "@/lib/id";

interface BoardInsightsDrawerProps {
  boardId: string;
  boardTitle: string;
  widgets: CanvasWidget[];
  comments: BoardComment[];
  recentHistory: HistoryCommand[];
  heatmapEnabled: boolean;
  onToggleHeatmap: () => void;
  onFocusWidget: (widgetId: string) => void;
  onFocusComment: (comment: BoardComment) => void;
  onClose: () => void;
}

type InsightsTab = "insights" | "activity" | "embed";

const TYPE_LABELS: Record<string, string> = {
  sticky: "Sticky Notes",
  shape: "Shapes",
  frame: "Frames / Slides",
  diagram: "Diagrams",
  doc: "Documents",
  table: "Tables",
  kanban: "Kanban Boards",
  prototype: "Prototypes",
  flow: "AI Flows",
  text: "Text",
  image: "Images & Stickers",
  code: "Code Blocks",
  connector: "Connectors",
};

export default function BoardInsightsDrawer({
  boardId,
  boardTitle,
  widgets,
  comments,
  recentHistory,
  heatmapEnabled,
  onToggleHeatmap,
  onFocusWidget,
  onFocusComment,
  onClose,
}: BoardInsightsDrawerProps) {
  const [tab, setTab] = useState<InsightsTab>("insights");
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const origin =
    typeof window !== "undefined"
      ? window.location.origin
      : "http://localhost:3001";
  const embedUrl = `${origin}/embed/${boardId}`;
  const iframeSnippet = `<iframe src="${embedUrl}" width="100%" height="560" style="border:1px solid #e4e4e0;border-radius:12px;" allowfullscreen></iframe>`;
  const markdownBadge = `[![Open ${boardTitle} in Memo](${origin}/api/boards/${boardId}/svg)](${embedUrl})`;

  const analytics = useMemo(() => {
    const typeCounts = new Map<string, number>();
    const authorCounts = new Map<string, number>();
    let totalVotes = 0;

    for (const w of widgets) {
      if (w.style.hidden) continue;
      typeCounts.set(w.type, (typeCounts.get(w.type) ?? 0) + 1);
      const author = w.author_name || "Collaborator";
      authorCounts.set(author, (authorCounts.get(author) ?? 0) + 1);
      if (w.style.votes && w.style.votes > 0) {
        totalVotes += w.style.votes;
      }
    }

    for (const c of comments) {
      const author = c.author_name || "Collaborator";
      authorCounts.set(author, (authorCounts.get(author) ?? 0) + 1);
    }

    const distribution = Array.from(typeCounts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 7);

    const contributors = Array.from(authorCounts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 6);

    const topStickies = widgets
      .filter((w) => w.type === "sticky" && (w.style.votes ?? 0) > 0)
      .sort((a, b) => (b.style.votes ?? 0) - (a.style.votes ?? 0))
      .slice(0, 5);

    const maxTypeCount = Math.max(1, distribution[0]?.[1] ?? 1);

    return {
      totalItems: widgets.filter((w) => !w.style.hidden).length,
      totalVotes,
      openComments: comments.filter((c) => !c.parent_id && !c.resolved).length,
      distribution,
      maxTypeCount,
      contributors,
      topStickies,
    };
  }, [comments, widgets]);

  const activityItems = useMemo(() => {
    interface ActivityFeedEntry {
      id: string;
      kind: "widget" | "comment" | "session";
      actor: string;
      summary: string;
      time: string;
      sortMs: number;
      widgetId?: string;
      comment?: BoardComment;
    }

    const items: ActivityFeedEntry[] = [];

    for (const w of widgets) {
      const ts = w.updated_at || w.created_at;
      const ms = ts ? new Date(ts).getTime() : 0;
      items.push({
        id: `w-${w.id}`,
        kind: "widget",
        actor: w.author_name || "Collaborator",
        summary: `${TYPE_LABELS[w.type] || w.type}: ${
          w.content.trim().slice(0, 48) || "(Untitled)"
        }`,
        time: ts
          ? new Date(ts).toLocaleTimeString([], {
              hour: "2-digit",
              minute: "2-digit",
            })
          : "Saved",
        sortMs: ms,
        widgetId: w.id,
      });
    }

    for (const c of comments) {
      const ms = new Date(c.created_at).getTime();
      items.push({
        id: `c-${c.id}`,
        kind: "comment",
        actor: c.author_name || "Collaborator",
        summary: `${c.parent_id ? "Replied" : "Commented"}: ${c.content.slice(0, 52)}`,
        time: new Date(c.created_at).toLocaleTimeString([], {
          hour: "2-digit",
          minute: "2-digit",
        }),
        sortMs: ms,
        comment: c,
      });
    }

    const sorted = items.sort((a, b) => b.sortMs - a.sortMs).slice(0, 28);

    // Prepend latest local session actions if present
    const sessionEvents: ActivityFeedEntry[] = [...recentHistory]
      .reverse()
      .slice(0, 6)
      .map((cmd, i) => ({
        id: `hist-${i}-${cmd.label}`,
        kind: "session",
        actor: "You (this session)",
        summary: cmd.label,
        time: "Just now",
        sortMs: Number.MAX_SAFE_INTEGER - i,
      }));

    return [...sessionEvents, ...sorted];
  }, [comments, recentHistory, widgets]);

  function handleCopy(key: string, text: string) {
    void copyTextSafe(text);
    setCopiedKey(key);
    window.setTimeout(() => {
      setCopiedKey((cur) => (cur === key ? null : cur));
    }, 1800);
  }

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      onPointerDown={(e) => e.stopPropagation()}
      onClick={onClose}
      className="fixed inset-0 z-50 bg-black/25 flex justify-end"
    >
      <motion.aside
        initial={{ x: 40, opacity: 0.85 }}
        animate={{ x: 0, opacity: 1 }}
        exit={{ x: 40, opacity: 0 }}
        transition={{ type: "spring", stiffness: 450, damping: 34 }}
        onClick={(e) => e.stopPropagation()}
        className="h-full w-full max-w-[420px] bg-white border-l border-[#e4e4e0] shadow-[-16px_0_48px_rgba(15,23,42,0.16)] flex flex-col"
      >
        {/* Header */}
        <header className="px-4 py-3.5 border-b border-[#ecece9] flex items-center justify-between gap-2 bg-[#fafaf9]">
          <div className="flex items-center gap-2 min-w-0">
            <span className="w-7.5 h-7.5 rounded-lg bg-[#eef2ff] text-[#3859ff] flex items-center justify-center shrink-0">
              <BarChart3 className="w-4 h-4" />
            </span>
            <div className="min-w-0">
              <h2 className="text-[14px] font-semibold text-[#1c1c1e] truncate">
                Board Insights &amp; Embed
              </h2>
              <p className="text-[11px] text-[#6e6e73] truncate">
                {boardTitle}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close insights"
            className="w-7.5 h-7.5 rounded-lg hover:bg-[#eeeeeb] text-[#656871] flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </header>

        {/* Tabs */}
        <div className="px-4 pt-3 pb-2 border-b border-[#f0f0ed]">
          <div className="grid grid-cols-3 rounded-lg bg-[#f2f2ef] p-0.5 text-xs font-medium">
            {(
              [
                { id: "insights", label: "Insights", Icon: BarChart3 },
                { id: "activity", label: "Activity", Icon: Activity },
                { id: "embed", label: "Embed", Icon: Code2 },
              ] as const
            ).map((t) => {
              const Icon = t.Icon;
              const active = tab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setTab(t.id)}
                  className={`h-7.5 rounded-md inline-flex items-center justify-center gap-1.5 transition cursor-pointer ${
                    active
                      ? "bg-white text-[#1c1c1e] font-semibold shadow-2xs"
                      : "text-[#656871] hover:text-[#1c1c1e]"
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{t.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {tab === "insights" && (
            <>
              {/* Heatmap Toggle Card */}
              <div className="rounded-xl border border-[#e4e4e0] bg-[#fafaf9] p-3.5 flex items-center justify-between gap-3">
                <div className="flex items-start gap-2.5 min-w-0">
                  <span
                    className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                      heatmapEnabled
                        ? "bg-orange-100 text-orange-600"
                        : "bg-white border border-[#e4e4e0] text-[#656871]"
                    }`}
                  >
                    <Flame className="w-4 h-4" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-[#1c1c1e]">
                      Discussion &amp; Vote Heatmap
                    </p>
                    <p className="text-[11px] text-[#6e6e73] leading-snug">
                      Highlight high-vote ideas &amp; active comment hotspots on
                      canvas
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={onToggleHeatmap}
                  className={`h-7.5 px-3 rounded-lg text-xs font-semibold shrink-0 transition cursor-pointer ${
                    heatmapEnabled
                      ? "bg-orange-600 hover:bg-orange-700 text-white"
                      : "bg-[#1c1c1e] hover:bg-black text-white"
                  }`}
                >
                  {heatmapEnabled ? "On" : "Off"}
                </button>
              </div>

              {/* KPI Grid */}
              <div className="grid grid-cols-2 gap-2.5">
                <div className="rounded-xl border border-[#ecece9] bg-white p-3">
                  <p className="text-[11px] text-[#6e6e73]">Canvas Objects</p>
                  <p className="text-xl font-bold text-[#1c1c1e] tabular-nums mt-0.5">
                    {analytics.totalItems}
                  </p>
                </div>
                <div className="rounded-xl border border-[#ecece9] bg-white p-3">
                  <p className="text-[11px] text-[#6e6e73]">Contributors</p>
                  <p className="text-xl font-bold text-[#1c1c1e] tabular-nums mt-0.5">
                    {analytics.contributors.length}
                  </p>
                </div>
                <div className="rounded-xl border border-[#ecece9] bg-white p-3">
                  <p className="text-[11px] text-[#6e6e73] flex items-center gap-1">
                    <ThumbsUp className="w-3 h-3" /> Total Votes
                  </p>
                  <p className="text-xl font-bold text-[#1c1c1e] tabular-nums mt-0.5">
                    {analytics.totalVotes}
                  </p>
                </div>
                <div className="rounded-xl border border-[#ecece9] bg-white p-3">
                  <p className="text-[11px] text-[#6e6e73] flex items-center gap-1">
                    <MessageSquare className="w-3 h-3" /> Open Threads
                  </p>
                  <p className="text-xl font-bold text-[#1c1c1e] tabular-nums mt-0.5">
                    {analytics.openComments}
                  </p>
                </div>
              </div>

              {/* Format Breakdown */}
              <div className="rounded-xl border border-[#ecece9] bg-white p-3.5 space-y-2.5">
                <h3 className="text-xs font-semibold text-[#1c1c1e]">
                  Object Breakdown
                </h3>
                {analytics.distribution.length === 0 ? (
                  <p className="text-xs text-[#8e8e93]">
                    No objects on this board yet.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {analytics.distribution.map(([type, count]) => (
                      <div key={type} className="space-y-1">
                        <div className="flex items-center justify-between text-[11.5px]">
                          <span className="text-[#3a3a3c] font-medium">
                            {TYPE_LABELS[type] || type}
                          </span>
                          <span className="text-[#6e6e73] tabular-nums font-medium">
                            {count}
                          </span>
                        </div>
                        <div className="h-1.5 rounded-full bg-[#f2f2ef] overflow-hidden">
                          <div
                            style={{
                              width: `${Math.max(8, Math.round((count / analytics.maxTypeCount) * 100))}%`,
                            }}
                            className="h-full rounded-full bg-[#3859ff]"
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Top Voted Stickies */}
              {analytics.topStickies.length > 0 && (
                <div className="rounded-xl border border-[#ecece9] bg-white p-3.5 space-y-2">
                  <h3 className="text-xs font-semibold text-[#1c1c1e]">
                    Top Voted Ideas
                  </h3>
                  <div className="space-y-1.5">
                    {analytics.topStickies.map((st, idx) => (
                      <button
                        key={st.id}
                        type="button"
                        onClick={() => onFocusWidget(st.id)}
                        className="w-full text-left px-2.5 py-2 rounded-lg border border-[#ecece9] hover:border-[#c7d4ff] bg-[#fafaf9] hover:bg-white flex items-center justify-between gap-2 transition cursor-pointer"
                      >
                        <span className="text-xs text-[#1c1c1e] truncate">
                          <strong className="text-[#6e6e73] mr-1.5">
                            #{idx + 1}
                          </strong>
                          {st.content || "(Empty sticky)"}
                        </span>
                        <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 text-[11px] font-bold tabular-nums shrink-0">
                          👍 {st.style.votes}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Contributors */}
              {analytics.contributors.length > 0 && (
                <div className="rounded-xl border border-[#ecece9] bg-white p-3.5 space-y-2">
                  <h3 className="text-xs font-semibold text-[#1c1c1e] flex items-center gap-1.5">
                    <Users className="w-3.5 h-3.5 text-[#656871]" />
                    <span>Top Contributors</span>
                  </h3>
                  <div className="space-y-1.5">
                    {analytics.contributors.map(([name, count]) => (
                      <div
                        key={name}
                        className="flex items-center justify-between text-xs py-1 border-b border-[#f5f5f3] last:border-b-0"
                      >
                        <span className="font-medium text-[#1c1c1e] truncate">
                          {name}
                        </span>
                        <span className="text-[11px] text-[#6e6e73] tabular-nums">
                          {count} contributions
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}

          {tab === "activity" && (
            <div className="space-y-2">
              {activityItems.length === 0 ? (
                <p className="text-xs text-[#8e8e93] py-6 text-center">
                  No activity recorded on this board yet.
                </p>
              ) : (
                activityItems.map((ev) => (
                  <button
                    key={ev.id}
                    type="button"
                    onClick={() => {
                      if (ev.widgetId) onFocusWidget(ev.widgetId);
                      else if (ev.comment) onFocusComment(ev.comment);
                    }}
                    className="w-full text-left rounded-xl border border-[#ecece9] hover:border-[#c7d4ff] bg-white px-3 py-2.5 transition cursor-pointer"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-[#1c1c1e] truncate">
                        {ev.actor}
                      </span>
                      <span className="text-[10.5px] text-[#8e8e93] shrink-0">
                        {ev.time}
                      </span>
                    </div>
                    <p className="text-[11.5px] text-[#555861] mt-0.5 line-clamp-2">
                      {ev.summary}
                    </p>
                  </button>
                ))
              )}
            </div>
          )}

          {tab === "embed" && (
            <div className="space-y-4">
              <div className="rounded-xl border border-[#e4e4e0] bg-[#fafaf9] p-3.5 space-y-2">
                <p className="text-xs font-semibold text-[#1c1c1e]">
                  Public Read-Only Showcase Embed
                </p>
                <p className="text-[11.5px] text-[#656871] leading-relaxed">
                  Embed this lightweight interactive pan/zoom canvas inside
                  Notion, Linear, Confluence, or docs sites. Make sure board
                  public access is set to at least <strong>View</strong> in
                  Share settings for external readers.
                </p>
                <div className="flex items-center gap-2 pt-1">
                  <a
                    href={embedUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="h-8 px-3 rounded-lg bg-[#3859ff] hover:bg-[#2948eb] text-white text-xs font-semibold inline-flex items-center gap-1.5"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    <span>Open /embed preview</span>
                  </a>
                  <button
                    type="button"
                    onClick={() => handleCopy("embed-url", embedUrl)}
                    className="h-8 px-3 rounded-lg border border-[#dcdcd8] bg-white hover:bg-[#f2f2ef] text-xs font-medium text-[#1c1c1e] inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    {copiedKey === "embed-url" ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-600" />
                        <span>Copied</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        <span>Copy URL</span>
                      </>
                    )}
                  </button>
                </div>
              </div>

              {/* Iframe Code */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-[#1c1c1e]">
                    HTML &lt;iframe&gt; Snippet
                  </span>
                  <button
                    type="button"
                    onClick={() => handleCopy("iframe", iframeSnippet)}
                    className="text-[11px] font-semibold text-[#3859ff] hover:underline inline-flex items-center gap-1 cursor-pointer"
                  >
                    {copiedKey === "iframe" ? (
                      <>
                        <Check className="w-3 h-3" /> Copied
                      </>
                    ) : (
                      <>
                        <Copy className="w-3 h-3" /> Copy
                      </>
                    )}
                  </button>
                </div>
                <pre className="p-3 rounded-xl bg-[#16171a] text-slate-200 font-mono text-[11px] overflow-x-auto leading-relaxed">
                  <code>{iframeSnippet}</code>
                </pre>
              </div>

              {/* Markdown / GitHub README Preview */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-[#1c1c1e]">
                    GitHub README Live SVG Preview
                  </span>
                  <button
                    type="button"
                    onClick={() => handleCopy("md-badge", markdownBadge)}
                    className="text-[11px] font-semibold text-[#3859ff] hover:underline inline-flex items-center gap-1 cursor-pointer"
                  >
                    {copiedKey === "md-badge" ? (
                      <>
                        <Check className="w-3 h-3" /> Copied
                      </>
                    ) : (
                      <>
                        <Copy className="w-3 h-3" /> Copy
                      </>
                    )}
                  </button>
                </div>
                <pre className="p-3 rounded-xl bg-[#16171a] text-slate-200 font-mono text-[11px] overflow-x-auto leading-relaxed">
                  <code>{markdownBadge}</code>
                </pre>
              </div>
            </div>
          )}
        </div>
      </motion.aside>
    </motion.div>
  );
}
