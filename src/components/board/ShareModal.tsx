"use client";

import { useState } from "react";
import { motion } from "motion/react";
import { createClient } from "@/lib/supabase/client";
import { copyTextSafe } from "@/lib/id";
import type {
  AccessLevel,
  Board,
  BoardAccessRequest,
  BoardMember,
} from "@/types/memo";
import { Check, Code2, Copy, Globe, Trash2, Users, X } from "lucide-react";

interface ShareModalProps {
  board: Board;
  isOwnerOrAdmin: boolean;
  actorId?: string | null;
  actorName?: string;
  members: BoardMember[];
  accessRequests: BoardAccessRequest[];
  onClose: () => void;
  onBoardAccessChanged: (patch: Partial<Board>) => void;
  onMembersChanged: (next: BoardMember[]) => void;
  onRequestsChanged: (next: BoardAccessRequest[]) => void;
}

export default function ShareModal({
  board,
  isOwnerOrAdmin,
  actorId = null,
  actorName = "Owner",
  members,
  accessRequests,
  onClose,
  onBoardAccessChanged,
  onMembersChanged,
  onRequestsChanged,
}: ShareModalProps) {
  const supabase = createClient();
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteRole, setInviteRole] = useState<
    "editor" | "commenter" | "viewer"
  >("editor");
  const [copiedLink, setCopiedLink] = useState(false);
  const [copiedEmbed, setCopiedEmbed] = useState(false);
  const [copiedReadmeMd, setCopiedReadmeMd] = useState(false);
  const [copiedSvgUrl, setCopiedSvgUrl] = useState(false);
  const [svgDarkTheme, setSvgDarkTheme] = useState(false);
  const [busy, setBusy] = useState(false);

  const boardUrl =
    typeof window !== "undefined"
      ? `${window.location.origin}/board/${board.id}`
      : `/board/${board.id}`;

  const liveSvgUrl =
    typeof window !== "undefined"
      ? `${window.location.origin}/api/boards/${board.id}/svg${svgDarkTheme ? "?theme=dark" : ""}`
      : `/api/boards/${board.id}/svg${svgDarkTheme ? "?theme=dark" : ""}`;

  const githubReadmeMarkdown = `[![${board.title || "Memo Board"}](${liveSvgUrl})](${boardUrl})`;

  const embedIframe = `<iframe src="${boardUrl}?embedMode=view_only_without_ui" width="960" height="540" style="border:1px solid #e4e4e0;border-radius:10px;" allowfullscreen></iframe>`;

  const pendingRequests = accessRequests.filter((r) => r.status === "pending");

  async function handleUpdatePublicAccess(level: AccessLevel) {
    if (!isOwnerOrAdmin) return;
    onBoardAccessChanged({ public_access: level });
    await supabase
      .from("boards")
      .update({ public_access: level })
      .eq("id", board.id);
  }

  async function handleUpdateTeamAccess(level: AccessLevel) {
    if (!isOwnerOrAdmin) return;
    onBoardAccessChanged({ team_access: level });
    await supabase
      .from("boards")
      .update({ team_access: level })
      .eq("id", board.id);
  }

  async function handleInviteGuest(e: React.FormEvent) {
    e.preventDefault();
    const email = inviteEmail.trim().toLowerCase();
    if (!email || !isOwnerOrAdmin) return;
    setBusy(true);

    const { data } = await supabase
      .from("board_members")
      .upsert(
        {
          board_id: board.id,
          invited_email: email,
          role: inviteRole,
        },
        { onConflict: "board_id,invited_email" }
      )
      .select("*")
      .single();

    setBusy(false);
    if (data) {
      setInviteEmail("");
      const exists = members.some((m) => m.id === data.id);
      onMembersChanged(
        exists
          ? members.map((m) => (m.id === data.id ? data : m))
          : [data, ...members]
      );

      if (actorId) {
        const { data: targetProfile } = await supabase
          .from("profiles")
          .select("id")
          .ilike("email", email)
          .maybeSingle();

        if (targetProfile && targetProfile.id !== actorId) {
          await supabase.from("notifications").insert({
            recipient_id: targetProfile.id,
            actor_id: actorId,
            actor_name: actorName,
            board_id: board.id,
            team_id: board.team_id,
            kind: "team_invite",
            title: `${actorName} shared "${board.title}"`,
            body: `Invited as ${inviteRole}.`,
            link_url: `/board/${board.id}`,
          });
        }
      }
    }
  }

  async function handleChangeMemberRole(memberId: number, role: string) {
    if (!isOwnerOrAdmin) return;
    onMembersChanged(
      members.map((m) => (m.id === memberId ? { ...m, role } : m))
    );
    await supabase
      .from("board_members")
      .update({ role })
      .eq("id", memberId);
  }

  async function handleRemoveMember(memberId: number) {
    if (!isOwnerOrAdmin) return;
    onMembersChanged(members.filter((m) => m.id !== memberId));
    await supabase.from("board_members").delete().eq("id", memberId);
  }

  async function handleResolveRequest(
    req: BoardAccessRequest,
    decision: "approved" | "declined"
  ) {
    if (!isOwnerOrAdmin) return;
    const { data } = await supabase
      .from("board_access_requests")
      .update({ status: decision })
      .eq("id", req.id)
      .select("*")
      .single();

    if (data) {
      onRequestsChanged(
        accessRequests.map((r) => (r.id === req.id ? data : r))
      );
      if (decision === "approved") {
        const { data: refreshedMembers } = await supabase
          .from("board_members")
          .select("*")
          .eq("board_id", board.id)
          .order("created_at", { ascending: false });
        if (refreshedMembers) onMembersChanged(refreshedMembers);

        if (actorId && req.requester_id !== actorId) {
          await supabase.from("notifications").insert({
            recipient_id: req.requester_id,
            actor_id: actorId,
            actor_name: actorName,
            board_id: board.id,
            team_id: board.team_id,
            kind: "access_request",
            title: `Access approved for "${board.title}"`,
            body: `${actorName} granted ${req.requested_role} access.`,
            link_url: `/board/${board.id}`,
          });
        }
      }
    }
  }

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.14 }}
      onClick={onClose}
      className="fixed inset-0 z-[95] bg-black/35 flex items-center justify-center p-3 sm:p-4 select-text"
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.97, y: 8 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.98, y: 6 }}
        transition={{ duration: 0.15 }}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-[480px] max-h-[90dvh] flex flex-col rounded-[14px] sm:rounded-[12px] bg-white border border-[#e4e4e0] shadow-[0_16px_48px_rgba(15,23,42,0.18)] overflow-hidden"
      >
        <div className="px-4 sm:px-5 py-3 sm:py-3.5 border-b border-[#ecece9] flex items-center justify-between gap-3 shrink-0">
          <h3 className="font-semibold text-[15px] text-[#1c1c1e] truncate">
            Share &ldquo;{board.title}&rdquo;
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close share dialog"
            className="w-7 h-7 rounded-[6px] hover:bg-[#f3f3f1] flex items-center justify-center text-[#656871] cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 sm:p-5 space-y-4 overflow-y-auto overflow-x-hidden flex-1 min-h-0">
          {/* Pending Access Requests */}
          {isOwnerOrAdmin && pendingRequests.length > 0 && (
            <div className="p-3 rounded-[8px] bg-[#fafaf9] border border-[#e4e4e0] space-y-2">
              <p className="text-xs font-medium text-[#1c1c1e]">
                Access requests ({pendingRequests.length})
              </p>
              {pendingRequests.map((req) => (
                <div
                  key={req.id}
                  className="pt-2 border-t border-[#ecece9] flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                >
                  <div className="min-w-0">
                    <p className="font-medium text-[#1c1c1e] truncate">
                      {req.requester_email}
                    </p>
                    <p className="text-[11px] text-[#6e6e73] break-words">
                      Requested {req.requested_role}
                      {req.message ? ` · "${req.message}"` : ""}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleResolveRequest(req, "approved")}
                      className="flex-1 sm:flex-none h-7.5 sm:h-7 px-2.5 rounded-[6px] bg-[#4262ff] hover:bg-[#3353ef] text-white font-medium cursor-pointer"
                    >
                      Approve
                    </button>
                    <button
                      type="button"
                      onClick={() => handleResolveRequest(req, "declined")}
                      className="flex-1 sm:flex-none h-7.5 sm:h-7 px-2.5 rounded-[6px] border border-[#e4e4e0] hover:bg-[#f3f3f1] text-[#555861] font-medium cursor-pointer"
                    >
                      Decline
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Invite by Email */}
          {isOwnerOrAdmin && (
            <form
              onSubmit={handleInviteGuest}
              className="flex flex-col sm:flex-row sm:items-center gap-2"
            >
              <input
                type="email"
                required
                value={inviteEmail}
                onChange={(e) => setInviteEmail(e.target.value)}
                placeholder="Invite people by email..."
                className="w-full sm:flex-1 min-w-0 h-9 sm:h-8.5 px-3 text-[13px] sm:text-[12.5px] rounded-[7px] border border-[#dcdcd8] focus:outline-none focus:border-[#4262ff]"
              />
              <div className="flex items-center gap-2 shrink-0">
                <select
                  value={inviteRole}
                  onChange={(e) =>
                    setInviteRole(
                      e.target.value as "editor" | "commenter" | "viewer"
                    )
                  }
                  className="flex-1 sm:flex-none min-w-0 h-9 sm:h-8.5 px-2.5 text-[12.5px] rounded-[7px] border border-[#dcdcd8] bg-white font-medium text-[#1c1c1e]"
                >
                  <option value="editor">Can edit</option>
                  <option value="commenter">Can comment</option>
                  <option value="viewer">Can view</option>
                </select>
                <button
                  type="submit"
                  disabled={busy}
                  className="h-9 sm:h-8.5 px-4 sm:px-3.5 rounded-[7px] bg-[#4262ff] hover:bg-[#3353ef] text-white text-[12.5px] font-medium cursor-pointer shrink-0 disabled:opacity-60"
                >
                  Invite
                </button>
              </div>
            </form>
          )}

          {/* Invited Collaborators */}
          {members.length > 0 && (
            <div className="divide-y divide-[#f1f1ee] border-y border-[#ecece9]">
              {members.map((m) => (
                <div
                  key={m.id}
                  className="py-2 flex items-center justify-between gap-2 text-xs"
                >
                  <span className="font-medium text-[#1c1c1e] truncate min-w-0 flex-1">
                    {m.invited_email}
                  </span>
                  <div className="flex items-center gap-1.5 shrink-0">
                    {isOwnerOrAdmin ? (
                      <>
                        <select
                          value={m.role}
                          onChange={(e) =>
                            handleChangeMemberRole(m.id, e.target.value)
                          }
                          className="h-7 px-2 rounded-[6px] border border-[#dcdcd8] bg-white text-xs text-[#1c1c1e]"
                        >
                          <option value="editor">Can edit</option>
                          <option value="commenter">Can comment</option>
                          <option value="viewer">Can view</option>
                        </select>
                        <button
                          type="button"
                          onClick={() => handleRemoveMember(m.id)}
                          aria-label={`Remove ${m.invited_email}`}
                          className="w-7 h-7 rounded-[6px] flex items-center justify-center text-[#8e8e93] hover:text-rose-600 hover:bg-rose-50 cursor-pointer shrink-0"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </>
                    ) : (
                      <span className="text-[#6e6e73] capitalize">
                        {m.role}
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* General Access Rows */}
          <div className="space-y-3 sm:space-y-2.5">
            <div className="flex items-center justify-between gap-2.5 sm:gap-3">
              <div className="flex items-center gap-2.5 min-w-0 flex-1">
                <Users className="w-4 h-4 text-[#656871] shrink-0" strokeWidth={1.7} />
                <div className="min-w-0 flex-1">
                  <p className="text-[13px] font-medium text-[#1c1c1e] leading-snug">
                    Team members
                  </p>
                  <p className="text-[11px] sm:text-[11.5px] text-[#6e6e73] leading-snug">
                    Everyone in this workspace team
                  </p>
                </div>
              </div>
              <select
                disabled={!isOwnerOrAdmin}
                value={board.team_access}
                onChange={(e) =>
                  handleUpdateTeamAccess(e.target.value as AccessLevel)
                }
                className="h-8 px-2 sm:px-2.5 rounded-[7px] border border-[#dcdcd8] bg-white text-xs font-medium text-[#1c1c1e] shrink-0"
              >
                <option value="edit">Can edit</option>
                <option value="comment">Can comment</option>
                <option value="view">Can view</option>
                <option value="none">No access</option>
              </select>
            </div>

            <div className="flex items-center justify-between gap-2.5 sm:gap-3">
              <div className="flex items-center gap-2.5 min-w-0 flex-1">
                <Globe className="w-4 h-4 text-[#656871] shrink-0" strokeWidth={1.7} />
                <div className="min-w-0 flex-1">
                  <p className="text-[13px] font-medium text-[#1c1c1e] leading-snug">
                    Anyone with the link
                  </p>
                  <p className="text-[11px] sm:text-[11.5px] text-[#6e6e73] leading-snug">
                    Public visitors without an account
                  </p>
                </div>
              </div>
              <select
                disabled={!isOwnerOrAdmin}
                value={board.public_access}
                onChange={(e) =>
                  handleUpdatePublicAccess(e.target.value as AccessLevel)
                }
                className="h-8 px-2 sm:px-2.5 rounded-[7px] border border-[#dcdcd8] bg-white text-xs font-medium text-[#1c1c1e] shrink-0"
              >
                <option value="none">No access</option>
                <option value="view">Can view</option>
                <option value="comment">Can comment</option>
                <option value="edit">Can edit</option>
              </select>
            </div>
          </div>

          {/* GitHub README Live SVG */}
          <div className="pt-3.5 border-t border-[#ecece9] space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[12.5px] font-medium text-[#1c1c1e]">
                GitHub README live SVG
              </span>
              <div className="inline-flex rounded-[6px] bg-[#f3f3f1] p-0.5 text-[11px] font-medium shrink-0">
                <button
                  type="button"
                  onClick={() => setSvgDarkTheme(false)}
                  className={`h-5.5 px-2 rounded-[4px] cursor-pointer ${
                    !svgDarkTheme
                      ? "bg-white text-[#1c1c1e] shadow-[0_1px_2px_rgba(0,0,0,0.06)]"
                      : "text-[#656871]"
                  }`}
                >
                  Light
                </button>
                <button
                  type="button"
                  onClick={() => setSvgDarkTheme(true)}
                  className={`h-5.5 px-2 rounded-[4px] cursor-pointer ${
                    svgDarkTheme
                      ? "bg-white text-[#1c1c1e] shadow-[0_1px_2px_rgba(0,0,0,0.06)]"
                      : "text-[#656871]"
                  }`}
                >
                  Dark
                </button>
              </div>
            </div>

            {board.public_access === "none" && (
              <div className="px-2.5 py-2 rounded-[7px] bg-[#fafaf9] border border-[#e4e4e0] flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-[11.5px] text-[#555861]">
                <span>Set link access to &ldquo;Can view&rdquo; for external SVG embeds.</span>
                {isOwnerOrAdmin && (
                  <button
                    type="button"
                    onClick={() => void handleUpdatePublicAccess("view")}
                    className="h-7 sm:h-6.5 px-2.5 rounded-[5px] bg-[#1c1c1e] text-white font-medium shrink-0 cursor-pointer self-start sm:self-auto"
                  >
                    Enable
                  </button>
                )}
              </div>
            )}

            <div className="flex flex-col sm:flex-row sm:items-center gap-1.5">
              <input
                type="text"
                readOnly
                value={githubReadmeMarkdown}
                className="w-full sm:flex-1 min-w-0 h-8 px-2.5 rounded-[7px] bg-[#fafaf9] border border-[#e4e4e0] text-[11px] font-mono text-[#555861] focus:outline-none"
              />
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    void copyTextSafe(githubReadmeMarkdown);
                    setCopiedReadmeMd(true);
                    setTimeout(() => setCopiedReadmeMd(false), 2000);
                  }}
                  className="flex-1 sm:flex-none h-8 px-2.5 rounded-[7px] border border-[#e4e4e0] bg-white hover:bg-[#f5f5f3] text-[#1c1c1e] text-xs font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer shrink-0"
                >
                  {copiedReadmeMd ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-[#4262ff]" />
                      <span>Copied</span>
                    </>
                  ) : (
                    <span>Markdown</span>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    void copyTextSafe(liveSvgUrl);
                    setCopiedSvgUrl(true);
                    setTimeout(() => setCopiedSvgUrl(false), 2000);
                  }}
                  className="flex-1 sm:flex-none h-8 px-2.5 rounded-[7px] border border-[#e4e4e0] bg-white hover:bg-[#f5f5f3] text-[#1c1c1e] text-xs font-medium inline-flex items-center justify-center gap-1 cursor-pointer shrink-0"
                >
                  {copiedSvgUrl ? (
                    <Check className="w-3.5 h-3.5 text-[#4262ff]" />
                  ) : (
                    <span>.SVG</span>
                  )}
                </button>
              </div>
            </div>
          </div>

          {/* Primary Footer Actions */}
          <div className="pt-3 border-t border-[#ecece9] flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                void copyTextSafe(boardUrl);
                setCopiedLink(true);
                setTimeout(() => setCopiedLink(false), 2000);
              }}
              className="flex-1 min-w-0 h-9 px-3 sm:px-4 rounded-[8px] bg-[#4262ff] hover:bg-[#3353ef] text-white text-[13px] font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              {copiedLink ? (
                <>
                  <Check className="w-3.5 h-3.5 shrink-0" />
                  <span>Link copied</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5 shrink-0" />
                  <span>Copy board link</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => {
                void copyTextSafe(embedIframe);
                setCopiedEmbed(true);
                setTimeout(() => setCopiedEmbed(false), 2000);
              }}
              className="h-9 px-3 rounded-[8px] border border-[#e4e4e0] hover:bg-[#f5f5f3] text-[#1c1c1e] text-[12.5px] font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer shrink-0 whitespace-nowrap"
            >
              {copiedEmbed ? (
                <>
                  <Check className="w-3.5 h-3.5 text-[#4262ff]" />
                  <span>Copied</span>
                </>
              ) : (
                <>
                  <Code2 className="w-3.5 h-3.5 text-[#656871]" />
                  <span>Embed</span>
                </>
              )}
            </button>
          </div>
        </div>
      </motion.div>
    </motion.div>
  );
}
