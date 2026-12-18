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
import {
  Check,
  Code2,
  Copy,
  Globe,
  MailPlus,
  Trash2,
  UserCheck,
  Users,
  X,
} from "lucide-react";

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
  const [busy, setBusy] = useState(false);

  const boardUrl =
    typeof window !== "undefined"
      ? `${window.location.origin}/board/${board.id}`
      : `/board/${board.id}`;

  const embedIframe = `<iframe src="${boardUrl}?embedMode=view_only_without_ui" width="960" height="540" style="border:1px solid #e2e8f0;border-radius:12px;" allowfullscreen></iframe>`;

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
            title: `${actorName} membagikan board "${board.title}"`,
            body: `Anda diundang sebagai ${inviteRole} di board ini.`,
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
            title: `Akses ke "${board.title}" disetujui`,
            body: `${actorName} menyetujui permintaan akses ${req.requested_role} Anda.`,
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
      transition={{ duration: 0.16 }}
      onClick={onClose}
      className="fixed inset-0 z-50 bg-slate-950/45 backdrop-blur-xs flex items-center justify-center p-4"
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.94, y: 12 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.96, y: 8 }}
        transition={{ type: "spring", stiffness: 460, damping: 30 }}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg rounded-[16px] miro-popover overflow-hidden"
      >
        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
          <div>
            <h3 className="font-bold text-base text-slate-900">
              Share &ldquo;{board.title}&rdquo;
            </h3>
            <p className="text-xs text-slate-500">
              Atur akses Visitor (link publik), Guest (email), dan anggota Team.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-xl hover:bg-slate-100 text-slate-400 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-5 max-h-[75vh] overflow-y-auto">
          {/* Pending Access Requests Inbox */}
          {isOwnerOrAdmin && pendingRequests.length > 0 && (
            <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-200 space-y-2.5">
              <div className="flex items-center gap-2 text-xs font-bold text-amber-950">
                <UserCheck className="w-4 h-4 text-amber-600" />
                Permintaan Akses Menunggu ({pendingRequests.length})
              </div>
              {pendingRequests.map((req) => (
                <div
                  key={req.id}
                  className="p-2.5 rounded-xl bg-white border border-amber-200/80 flex items-center justify-between gap-2 text-xs"
                >
                  <div className="min-w-0">
                    <p className="font-semibold text-slate-900 truncate">
                      {req.requester_email}
                    </p>
                    <p className="text-[11px] text-slate-500">
                      Meminta akses <strong>{req.requested_role}</strong>
                      {req.message ? ` — "${req.message}"` : ""}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleResolveRequest(req, "approved")}
                      className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-semibold cursor-pointer"
                    >
                      Approve
                    </button>
                    <button
                      type="button"
                      onClick={() => handleResolveRequest(req, "declined")}
                      className="px-2 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-600 font-semibold cursor-pointer"
                    >
                      Tolak
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Tier 3: Invite Guest by Email */}
          {isOwnerOrAdmin && (
            <form onSubmit={handleInviteGuest} className="space-y-2">
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-500">
                Undang Guest / Kolaborator via Email
              </label>
              <div className="flex gap-2">
                <input
                  type="email"
                  required
                  value={inviteEmail}
                  onChange={(e) => setInviteEmail(e.target.value)}
                  placeholder="klien@perusahaan.com"
                  className="flex-1 px-3 py-2 text-xs rounded-xl border border-slate-200 focus:outline-none focus:border-indigo-500"
                />
                <select
                  value={inviteRole}
                  onChange={(e) =>
                    setInviteRole(
                      e.target.value as "editor" | "commenter" | "viewer"
                    )
                  }
                  className="px-2.5 py-2 text-xs rounded-xl border border-slate-200 bg-slate-50 font-semibold"
                >
                  <option value="editor">Can edit</option>
                  <option value="commenter">Can comment</option>
                  <option value="viewer">Can view</option>
                </select>
                <button
                  type="submit"
                  disabled={busy}
                  className="px-3.5 py-2 rounded-[8px] bg-[#4262ff] hover:bg-[#3353ef] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <MailPlus className="w-3.5 h-3.5" />
                  Invite
                </button>
              </div>
            </form>
          )}

          {/* Explicit Guest / Board Members List */}
          {members.length > 0 && (
            <div className="space-y-1.5">
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                Invited Collaborators ({members.length})
              </p>
              <div className="divide-y divide-slate-100 rounded-2xl border border-slate-200 px-3">
                {members.map((m) => (
                  <div
                    key={m.id}
                    className="py-2.5 flex items-center justify-between gap-2 text-xs"
                  >
                    <span className="font-medium text-slate-800 truncate">
                      {m.invited_email}
                    </span>
                    <div className="flex items-center gap-1.5">
                      {isOwnerOrAdmin ? (
                        <>
                          <select
                            value={m.role}
                            onChange={(e) =>
                              handleChangeMemberRole(m.id, e.target.value)
                            }
                            className="px-2 py-1 rounded-lg border border-slate-200 text-xs font-medium"
                          >
                            <option value="editor">Editor</option>
                            <option value="commenter">Commenter</option>
                            <option value="viewer">Viewer</option>
                          </select>
                          <button
                            type="button"
                            onClick={() => handleRemoveMember(m.id)}
                            className="p-1 text-slate-400 hover:text-rose-600 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </>
                      ) : (
                        <span className="text-slate-500 capitalize">
                          {m.role}
                        </span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Tier 2: Team Access */}
          <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200/80 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-indigo-100 text-indigo-700 flex items-center justify-center shrink-0">
                <Users className="w-4 h-4" />
              </div>
              <div>
                <p className="text-xs font-bold text-slate-900">
                  Anggota di Team Ini
                </p>
                <p className="text-[11px] text-slate-500">
                  Hak akses default untuk seluruh anggota internal Team.
                </p>
              </div>
            </div>
            <select
              disabled={!isOwnerOrAdmin}
              value={board.team_access}
              onChange={(e) =>
                handleUpdateTeamAccess(e.target.value as AccessLevel)
              }
              className="px-2.5 py-1.5 rounded-xl border border-slate-200 bg-white text-xs font-semibold"
            >
              <option value="edit">Can edit</option>
              <option value="comment">Can comment</option>
              <option value="view">Can view</option>
              <option value="none">No access</option>
            </select>
          </div>

          {/* Tier 1: Visitors / Public Link */}
          <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200/80 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
                <Globe className="w-4 h-4" />
              </div>
              <div>
                <p className="text-xs font-bold text-slate-900">
                  Visitors (Anyone with the link)
                </p>
                <p className="text-[11px] text-slate-500">
                  Akses langsung via link tanpa harus login akun Memo.
                </p>
              </div>
            </div>
            <select
              disabled={!isOwnerOrAdmin}
              value={board.public_access}
              onChange={(e) =>
                handleUpdatePublicAccess(e.target.value as AccessLevel)
              }
              className="px-2.5 py-1.5 rounded-xl border border-slate-200 bg-white text-xs font-semibold"
            >
              <option value="none">No access</option>
              <option value="view">Can view</option>
              <option value="comment">Can comment</option>
              <option value="edit">Can edit</option>
            </select>
          </div>

          {/* Copy Link & Live Embed Buttons */}
          <div className="flex flex-wrap items-center gap-2 pt-1">
            <button
              type="button"
              onClick={() => {
                void copyTextSafe(boardUrl);
                setCopiedLink(true);
                setTimeout(() => setCopiedLink(false), 2000);
              }}
              className="flex-1 py-2.5 px-4 rounded-[8px] bg-[#4262ff] hover:bg-[#3353ef] text-white text-xs font-semibold inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              {copiedLink ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-400" />
                  Link Board Tersalin!
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" />
                  Copy Board Link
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
              className="py-2.5 px-3.5 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              {copiedEmbed ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-600" />
                  Iframe Tersalin
                </>
              ) : (
                <>
                  <Code2 className="w-3.5 h-3.5" />
                  Copy Live Embed
                </>
              )}
            </button>
          </div>
        </div>
      </motion.div>
    </motion.div>
  );
}
