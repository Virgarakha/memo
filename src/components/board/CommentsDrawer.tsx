"use client";

import React, { useMemo, useState } from "react";
import { Check, Link2, MessageSquare, RotateCcw, Send, X } from "lucide-react";
import type { BoardComment } from "@/types/memo";

export const COMMENT_REACTION_EMOJIS = ["👍", "❤️", "🔥", "👀"] as const;

export interface MentionCollaborator {
  id: string;
  name: string;
  handle: string;
}

export function renderMentionHighlightedText(text: string): React.ReactNode {
  const parts = text.split(/(@[A-Za-z0-9._-]+)/g);
  return parts.map((part, idx) =>
    part.startsWith("@") && part.length > 1 ? (
      <span
        key={idx}
        className="px-1 py-0.2 rounded bg-[#eef2ff] text-[#3859ff] font-semibold"
      >
        {part}
      </span>
    ) : (
      <React.Fragment key={idx}>{part}</React.Fragment>
    )
  );
}

interface CommentPinPopoverProps {
  comment: BoardComment;
  replies: BoardComment[];
  canComment: boolean;
  collaborators: MentionCollaborator[];
  currentUserId: string | null;
  reactions: Record<string, number>;
  replyText: string;
  onReplyTextChange: (next: string) => void;
  onSubmitReply: (comment: BoardComment, e: React.FormEvent) => void;
  onToggleResolve: (comment: BoardComment) => void;
  onToggleReaction: (commentId: string, emoji: string) => void;
  onCopyCommentLink: (commentId: string) => void;
  onClose: () => void;
}

export function CommentPinPopover({
  comment,
  replies,
  canComment,
  collaborators,
  currentUserId,
  reactions,
  replyText,
  onReplyTextChange,
  onSubmitReply,
  onToggleResolve,
  onToggleReaction,
  onCopyCommentLink,
  onClose,
}: CommentPinPopoverProps) {
  const [copiedLink, setCopiedLink] = useState(false);

  const otherCollaborators = useMemo(
    () => collaborators.filter((c) => c.id !== currentUserId),
    [collaborators, currentUserId]
  );

  // Detect live `@query` at the end of replyText for inline autocomplete
  const mentionMatch = replyText.match(/(?:^|\s)@([A-Za-z0-9._-]*)$/);
  const mentionQuery = mentionMatch ? mentionMatch[1].toLowerCase() : null;
  const filteredMentions = useMemo(() => {
    if (mentionQuery === null) return [];
    return otherCollaborators
      .filter(
        (c) =>
          c.handle.toLowerCase().includes(mentionQuery) ||
          c.name.toLowerCase().includes(mentionQuery)
      )
      .slice(0, 5);
  }, [mentionQuery, otherCollaborators]);

  function applyMentionHandle(handle: string) {
    if (mentionMatch) {
      const prefix = replyText.slice(0, replyText.length - mentionMatch[1].length - 1);
      onReplyTextChange(`${prefix}@${handle} `);
    } else {
      onReplyTextChange(
        `${replyText ? `${replyText.trimEnd()} ` : ""}@${handle} `
      );
    }
  }

  return (
    <div className="mt-2 w-76 rounded-2xl bg-white border border-[#e4e4e0] shadow-[0_16px_44px_rgba(15,23,42,0.18)] p-3.5 text-xs space-y-2.5">
      <div className="flex items-center justify-between gap-2 border-b border-[#ecece9] pb-2">
        <div className="min-w-0">
          <p className="font-semibold text-[#1c1c1e] truncate">
            {comment.author_name}
          </p>
          <p className="text-[10.5px] text-[#8e8e93]">
            {new Date(comment.created_at).toLocaleTimeString([], {
              hour: "2-digit",
              minute: "2-digit",
            })}
            {replies.length > 0
              ? ` · ${replies.length} ${replies.length === 1 ? "reply" : "replies"}`
              : ""}
          </p>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => {
              onCopyCommentLink(comment.id);
              setCopiedLink(true);
              window.setTimeout(() => setCopiedLink(false), 1600);
            }}
            title="Copy deep link to this comment"
            className="w-6 h-6 rounded-md hover:bg-[#f3f3f1] text-[#656871] flex items-center justify-center cursor-pointer"
          >
            {copiedLink ? (
              <Check className="w-3.5 h-3.5 text-emerald-600" />
            ) : (
              <Link2 className="w-3.5 h-3.5" />
            )}
          </button>
          {canComment && (
            <button
              type="button"
              onClick={() => onToggleResolve(comment)}
              title={comment.resolved ? "Reopen thread" : "Resolve thread"}
              className={`px-2 py-0.5 rounded-md font-semibold text-[11px] cursor-pointer ${
                comment.resolved
                  ? "bg-amber-50 hover:bg-amber-100 text-amber-800"
                  : "bg-emerald-50 hover:bg-emerald-100 text-emerald-700"
              }`}
            >
              {comment.resolved ? "Reopen" : "Resolve ✓"}
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            className="w-6 h-6 rounded-md hover:bg-[#f3f3f1] text-[#8e8e93] hover:text-[#1c1c1e] flex items-center justify-center cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Root comment text */}
      {comment.content !== "Tulis komentar..." && (
        <p className="text-[#2c2c2e] leading-relaxed whitespace-pre-wrap break-words">
          {renderMentionHighlightedText(comment.content)}
        </p>
      )}

      {/* Quick Emoji Reactions Bar */}
      <div className="flex items-center gap-1 flex-wrap">
        {COMMENT_REACTION_EMOJIS.map((emoji) => {
          const count = reactions[emoji] || 0;
          return (
            <button
              key={emoji}
              type="button"
              onClick={() => onToggleReaction(comment.id, emoji)}
              className={`h-6 px-1.5 rounded-full border text-[11px] inline-flex items-center gap-1 transition cursor-pointer ${
                count > 0
                  ? "border-[#c7d4ff] bg-[#eef2ff] text-[#1c1c1e] font-semibold"
                  : "border-[#ecece9] bg-[#fafaf9] hover:bg-[#f2f2ef] text-[#656871]"
              }`}
            >
              <span>{emoji}</span>
              {count > 0 && <span className="tabular-nums">{count}</span>}
            </button>
          );
        })}
      </div>

      {/* Threaded Replies */}
      {replies.length > 0 && (
        <div className="max-h-40 overflow-y-auto space-y-2 pt-1 border-t border-[#f2f2ef]">
          {replies.map((rep) => (
            <div
              key={rep.id}
              className="pl-2.5 border-l-2 border-[#e4e4e0] space-y-0.5"
            >
              <div className="flex items-center justify-between gap-1">
                <p className="font-semibold text-[11px] text-[#1c1c1e]">
                  {rep.author_name}
                </p>
                <span className="text-[10px] text-[#8e8e93]">
                  {new Date(rep.created_at).toLocaleTimeString([], {
                    hour: "2-digit",
                    minute: "2-digit",
                  })}
                </span>
              </div>
              <p className="text-[#48484d] leading-relaxed break-words">
                {renderMentionHighlightedText(rep.content)}
              </p>
            </div>
          ))}
        </div>
      )}

      {/* Reply Composer with Live @Mention Autocomplete */}
      {canComment && (
        <div className="relative space-y-1.5 pt-1">
          {filteredMentions.length > 0 && (
            <div className="absolute left-0 right-0 bottom-full mb-1 z-30 rounded-xl bg-white border border-[#e4e4e0] shadow-lg p-1 space-y-0.5">
              <p className="px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-[#8e8e93]">
                Mention teammate
              </p>
              {filteredMentions.map((col) => (
                <button
                  key={col.id}
                  type="button"
                  onMouseDown={(e) => {
                    e.preventDefault();
                    applyMentionHandle(col.handle);
                  }}
                  className="w-full px-2 py-1 rounded-lg hover:bg-[#eef2ff] text-left flex items-center justify-between gap-2 cursor-pointer"
                >
                  <span className="font-medium text-[#1c1c1e] truncate">
                    {col.name}
                  </span>
                  <span className="text-[10.5px] font-mono text-[#3859ff] shrink-0">
                    @{col.handle}
                  </span>
                </button>
              ))}
            </div>
          )}

          {otherCollaborators.length > 0 && mentionQuery === null && (
            <div className="flex items-center gap-1 flex-wrap">
              <span className="text-[10px] font-medium text-[#8e8e93]">
                @mention:
              </span>
              {otherCollaborators.slice(0, 4).map((col) => (
                <button
                  key={col.id}
                  type="button"
                  onClick={() => applyMentionHandle(col.handle)}
                  className="px-1.5 py-0.5 rounded bg-[#eef2ff] hover:bg-[#e0e7ff] text-[#3859ff] text-[10px] font-semibold cursor-pointer"
                >
                  @{col.handle}
                </button>
              ))}
            </div>
          )}

          <form
            onSubmit={(e) => onSubmitReply(comment, e)}
            className="flex gap-1.5"
          >
            <input
              type="text"
              autoFocus
              value={replyText}
              onChange={(e) => onReplyTextChange(e.target.value)}
              placeholder={
                comment.content === "Tulis komentar..."
                  ? "Write a comment... (@mention)"
                  : "Reply or @mention..."
              }
              className="flex-1 px-2.5 py-1.5 rounded-[7px] border border-[#dcdcd8] text-[#1c1c1e] focus:outline-none focus:border-[#3859ff]"
            />
            <button
              type="submit"
              aria-label="Send comment"
              className="px-2.5 py-1.5 rounded-[7px] bg-[#3859ff] hover:bg-[#2948eb] text-white font-medium inline-flex items-center justify-center cursor-pointer"
            >
              <Send className="w-3.5 h-3.5" />
            </button>
          </form>
        </div>
      )}
    </div>
  );
}

interface CommentsDrawerProps {
  allComments: BoardComment[];
  canComment: boolean;
  onFocusComment: (comment: BoardComment) => void;
  onToggleResolve: (comment: BoardComment) => void;
  onClose: () => void;
}

export default function CommentsDrawer({
  allComments,
  canComment,
  onFocusComment,
  onToggleResolve,
  onClose,
}: CommentsDrawerProps) {
  const [filter, setFilter] = useState<"open" | "resolved">("open");

  const { openRoots, resolvedRoots, replyCountMap } = useMemo(() => {
    const repliesCount = new Map<string, number>();
    for (const c of allComments) {
      if (c.parent_id) {
        repliesCount.set(c.parent_id, (repliesCount.get(c.parent_id) ?? 0) + 1);
      }
    }
    const roots = allComments.filter((c) => !c.parent_id);
    return {
      openRoots: roots.filter((c) => !c.resolved),
      resolvedRoots: roots.filter((c) => c.resolved),
      replyCountMap: repliesCount,
    };
  }, [allComments]);

  const list = filter === "open" ? openRoots : resolvedRoots;

  return (
    <div className="w-[min(288px,calc(100vw-16px))] rounded-2xl bg-white/95 backdrop-blur-md border border-[#e4e4e0] shadow-xl p-3 space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-semibold text-[#1c1c1e] inline-flex items-center gap-1.5">
          <MessageSquare className="w-3.5 h-3.5 text-[#3859ff]" />
          <span>Comments</span>
        </span>
        <button
          type="button"
          onClick={onClose}
          className="p-1 rounded-md hover:bg-[#f2f2ef] text-[#8e8e93] hover:text-[#1c1c1e] cursor-pointer"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Open vs Resolved Filter Tabs */}
      <div className="grid grid-cols-2 rounded-lg bg-[#f2f2ef] p-0.5 text-[11px] font-semibold">
        <button
          type="button"
          onClick={() => setFilter("open")}
          className={`py-1 rounded-md transition cursor-pointer ${
            filter === "open"
              ? "bg-white text-[#1c1c1e] shadow-2xs"
              : "text-[#656871] hover:text-[#1c1c1e]"
          }`}
        >
          Open ({openRoots.length})
        </button>
        <button
          type="button"
          onClick={() => setFilter("resolved")}
          className={`py-1 rounded-md transition cursor-pointer ${
            filter === "resolved"
              ? "bg-white text-[#1c1c1e] shadow-2xs"
              : "text-[#656871] hover:text-[#1c1c1e]"
          }`}
        >
          Resolved ({resolvedRoots.length})
        </button>
      </div>

      {list.length === 0 ? (
        <p className="text-[11.5px] text-[#6e6e73] py-3 text-center">
          {filter === "open"
            ? "No open comments. Press M to drop a pin."
            : "No resolved threads yet."}
        </p>
      ) : (
        <div className="max-h-60 overflow-y-auto space-y-1.5 pr-0.5">
          {list.map((c, idx) => {
            const rCount = replyCountMap.get(c.id) ?? 0;
            return (
              <div
                key={c.id}
                className="rounded-xl border border-[#ecece9] bg-[#fafaf9] hover:border-[#c7d4ff] hover:bg-white p-2.5 transition"
              >
                <div className="flex items-start justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => onFocusComment(c)}
                    className="text-left min-w-0 flex-1 cursor-pointer"
                  >
                    <div className="flex items-center gap-1.5">
                      <span
                        style={{ backgroundColor: c.author_color }}
                        className="w-4 h-4 rounded-full text-white text-[9.5px] font-bold flex items-center justify-center shrink-0"
                      >
                        {idx + 1}
                      </span>
                      <p className="text-xs font-semibold text-[#1c1c1e] truncate">
                        {c.author_name}
                      </p>
                      {rCount > 0 && (
                        <span className="px-1.5 py-0.2 rounded-full bg-[#eef2ff] text-[#3859ff] text-[10px] font-semibold shrink-0">
                          {rCount}
                        </span>
                      )}
                    </div>
                    <p className="text-[11.5px] text-[#555861] line-clamp-2 mt-1 leading-snug">
                      {c.content === "Tulis komentar..."
                        ? "(Draft comment)"
                        : c.content}
                    </p>
                  </button>

                  {canComment && filter === "resolved" && (
                    <button
                      type="button"
                      onClick={() => onToggleResolve(c)}
                      title="Reopen thread"
                      className="w-6 h-6 rounded-md hover:bg-amber-50 text-[#656871] hover:text-amber-700 flex items-center justify-center shrink-0 cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
