"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { motion } from "motion/react";
import { createClient } from "@/lib/supabase/client";
import { copyTextSafe } from "@/lib/id";
import type { Profile, Team, TeamInvitation } from "@/types/memo";
import { Check, Copy, Loader2, Trash2, X } from "lucide-react";

interface TeamMemberWithProfile {
  id: number;
  team_id: string;
  user_id: string;
  role: string;
  profile: Pick<
    Profile,
    "id" | "email" | "full_name" | "avatar_color" | "avatar_url"
  > | null;
}

interface TeamMembersModalProps {
  team: Team;
  currentUserId: string;
  currentUserName: string;
  onClose: () => void;
}

export default function TeamMembersModal({
  team,
  currentUserId,
  currentUserName,
  onClose,
}: TeamMembersModalProps) {
  const supabase = useMemo(() => createClient(), []);

  const [members, setMembers] = useState<TeamMemberWithProfile[]>([]);
  const [invitations, setInvitations] = useState<TeamInvitation[]>([]);
  const [loading, setLoading] = useState(true);

  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteRole, setInviteRole] = useState<"member" | "admin">("member");
  const [inviting, setInviting] = useState(false);
  const [statusMsg, setStatusMsg] = useState<{
    kind: "ok" | "err";
    text: string;
  } | null>(null);
  const [copiedInviteLink, setCopiedInviteLink] = useState(false);

  const loadTeamRoster = useCallback(async () => {
    setLoading(true);
    const [memRes, invRes] = await Promise.all([
      supabase
        .from("team_members")
        .select("id, team_id, user_id, role")
        .eq("team_id", team.id)
        .order("created_at", { ascending: true }),
      supabase
        .from("team_invitations")
        .select("*")
        .eq("team_id", team.id)
        .order("created_at", { ascending: false }),
    ]);

    const rawMembers = memRes.data ?? [];
    const userIds = rawMembers.map((m) => m.user_id);

    let profileMap = new Map<
      string,
      Pick<Profile, "id" | "email" | "full_name" | "avatar_color" | "avatar_url">
    >();
    if (userIds.length > 0) {
      const { data: profs } = await supabase
        .from("profiles")
        .select("id, email, full_name, avatar_color, avatar_url")
        .in("id", userIds);
      profileMap = new Map((profs ?? []).map((p) => [p.id, p]));
    }

    setMembers(
      rawMembers.map((m) => ({
        ...m,
        profile: profileMap.get(m.user_id) ?? null,
      }))
    );
    setInvitations(invRes.data ?? []);
    setLoading(false);
  }, [supabase, team.id]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void loadTeamRoster();
    }, 10);
    return () => window.clearTimeout(timer);
  }, [loadTeamRoster]);

  const myMembership = members.find((m) => m.user_id === currentUserId);
  const isTeamAdmin =
    team.owner_id === currentUserId ||
    myMembership?.role === "owner" ||
    myMembership?.role === "admin";

  async function handleInviteSubmit(e: React.FormEvent) {
    e.preventDefault();
    const cleanEmail = inviteEmail.trim().toLowerCase();
    if (!cleanEmail || !isTeamAdmin || inviting) return;

    setInviting(true);
    setStatusMsg(null);
    try {
      const { data: existingProfile } = await supabase
        .from("profiles")
        .select("id, email, full_name, avatar_color, avatar_url")
        .eq("email", cleanEmail)
        .maybeSingle();

      if (existingProfile) {
        const alreadyInTeam = members.some(
          (m) => m.user_id === existingProfile.id
        );
        if (alreadyInTeam) {
          setStatusMsg({
            kind: "err",
            text: `${cleanEmail} is already a member of this team.`,
          });
          setInviting(false);
          return;
        }

        const { data: insertedMem, error: memErr } = await supabase
          .from("team_members")
          .insert({
            team_id: team.id,
            user_id: existingProfile.id,
            role: inviteRole,
          })
          .select("id, team_id, user_id, role")
          .single();

        if (memErr || !insertedMem) {
          throw new Error(memErr?.message || "Failed to add team member.");
        }

        await supabase.from("notifications").insert({
          recipient_id: existingProfile.id,
          actor_id: currentUserId,
          actor_name: currentUserName,
          team_id: team.id,
          kind: "team_invite",
          title: `Added to team "${team.name}"`,
          body: `${currentUserName} added you as ${inviteRole}.`,
          link_url: "/dashboard",
        });

        setMembers((prev) => [
          ...prev,
          { ...insertedMem, profile: existingProfile },
        ]);
        setInviteEmail("");
        setStatusMsg({
          kind: "ok",
          text: `${existingProfile.full_name || cleanEmail} added to the team.`,
        });
      } else {
        const { data: invRow, error: invErr } = await supabase
          .from("team_invitations")
          .upsert(
            {
              team_id: team.id,
              invited_email: cleanEmail,
              role: inviteRole,
              invited_by: currentUserId,
            },
            { onConflict: "team_id,invited_email" }
          )
          .select("*")
          .single();

        if (invErr || !invRow) {
          throw new Error(invErr?.message || "Failed to save invitation.");
        }

        setInvitations((prev) => [
          invRow,
          ...prev.filter((i) => i.id !== invRow.id),
        ]);
        setInviteEmail("");
        setStatusMsg({
          kind: "ok",
          text: `Invitation saved for ${cleanEmail}. They will join automatically on sign-up.`,
        });
      }
    } catch (err) {
      setStatusMsg({
        kind: "err",
        text: err instanceof Error ? err.message : "Failed to invite member.",
      });
    } finally {
      setInviting(false);
    }
  }

  async function handleChangeRole(
    memberId: number,
    nextRole: "admin" | "member"
  ) {
    if (!isTeamAdmin) return;
    setMembers((prev) =>
      prev.map((m) => (m.id === memberId ? { ...m, role: nextRole } : m))
    );
    await supabase
      .from("team_members")
      .update({ role: nextRole })
      .eq("id", memberId);
  }

  async function handleRemoveMember(memberId: number) {
    if (!isTeamAdmin) return;
    setMembers((prev) => prev.filter((m) => m.id !== memberId));
    await supabase.from("team_members").delete().eq("id", memberId);
  }

  async function handleCancelInvitation(invId: number) {
    if (!isTeamAdmin) return;
    setInvitations((prev) => prev.filter((i) => i.id !== invId));
    await supabase.from("team_invitations").delete().eq("id", invId);
  }

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.14 }}
      onPointerDown={(e) => {
        e.stopPropagation();
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-50 bg-black/35 flex items-center justify-center p-4 select-text"
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.97, y: 8 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.98, y: 6 }}
        transition={{ duration: 0.15 }}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-[520px] max-h-[calc(100vh-32px)] flex flex-col rounded-[12px] bg-white border border-[#e4e4e0] shadow-[0_16px_48px_rgba(15,23,42,0.16)] overflow-hidden"
      >
        <div className="px-5 py-3.5 border-b border-[#ecece9] flex items-center justify-between gap-3">
          <h3 className="text-[15px] font-semibold text-[#1c1c1e] truncate">
            Members · {team.name}
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="w-7 h-7 rounded-[6px] hover:bg-[#f3f3f1] flex items-center justify-center text-[#656871] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {isTeamAdmin && (
          <form
            onSubmit={(e) => void handleInviteSubmit(e)}
            className="px-5 py-3 bg-[#fafaf9] border-b border-[#ecece9] space-y-2"
          >
            <div className="flex items-center gap-2">
              <input
                type="email"
                required
                value={inviteEmail}
                onChange={(e) => setInviteEmail(e.target.value)}
                placeholder="Invite by email..."
                className="flex-1 h-8 px-2.5 rounded-[7px] border border-[#dcdcd8] bg-white text-[12.5px] text-[#1c1c1e] focus:outline-none focus:border-[#4262ff]"
              />
              <select
                value={inviteRole}
                onChange={(e) =>
                  setInviteRole(e.target.value as "member" | "admin")
                }
                className="h-8 px-2.5 rounded-[7px] border border-[#dcdcd8] bg-white text-[12.5px] font-medium text-[#1c1c1e] focus:outline-none"
              >
                <option value="member">Member</option>
                <option value="admin">Admin</option>
              </select>
              <button
                type="submit"
                disabled={inviting || !inviteEmail.trim()}
                className="h-8 px-3.5 rounded-[7px] bg-[#4262ff] hover:bg-[#3353ef] disabled:opacity-50 text-white text-[12.5px] font-medium inline-flex items-center justify-center cursor-pointer shrink-0"
              >
                {inviting ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  "Invite"
                )}
              </button>
            </div>

            {statusMsg && (
              <div
                className={`px-2.5 py-2 rounded-[7px] text-xs ${
                  statusMsg.kind === "ok"
                    ? "bg-[#f4f4f2] text-[#1c1c1e]"
                    : "bg-rose-50 text-rose-700"
                }`}
              >
                {statusMsg.text}
              </div>
            )}
          </form>
        )}

        <div className="flex-1 overflow-y-auto px-5 py-3 divide-y divide-[#f1f1ee]">
          {loading ? (
            <div className="py-10 flex items-center justify-center gap-2 text-xs text-[#6e6e73]">
              <Loader2 className="w-4 h-4 animate-spin text-[#4262ff]" />
              <span>Loading members...</span>
            </div>
          ) : (
            <>
              <div className="divide-y divide-[#f1f1ee]">
                {members.map((m) => {
                  const isOwner =
                    m.role === "owner" || m.user_id === team.owner_id;
                  const prof = m.profile;
                  const displayName =
                    prof?.full_name || prof?.email || "Member";
                  return (
                    <div
                      key={m.id}
                      className="py-2.5 flex items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        {prof?.avatar_url ? (
                          /* eslint-disable-next-line @next/next/no-img-element */
                          <img
                            src={prof.avatar_url}
                            alt={displayName}
                            referrerPolicy="no-referrer"
                            className="w-7 h-7 rounded-full object-cover border border-[#e4e4e0] shrink-0"
                          />
                        ) : (
                          <div
                            style={{
                              backgroundColor: prof?.avatar_color || "#1c1c1e",
                            }}
                            className="w-7 h-7 rounded-full text-white text-[11px] font-semibold flex items-center justify-center shrink-0"
                          >
                            {displayName[0]?.toUpperCase() || "U"}
                          </div>
                        )}
                        <div className="min-w-0">
                          <p className="text-[12.5px] font-medium text-[#1c1c1e] truncate">
                            {displayName}
                            {m.user_id === currentUserId ? " (you)" : ""}
                          </p>
                          <p className="text-[11px] text-[#6e6e73] truncate">
                            {prof?.email || ""}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        {isOwner ? (
                          <span className="px-2 py-0.5 rounded-[5px] bg-[#f3f3f1] text-[#555861] text-[11px] font-medium">
                            Owner
                          </span>
                        ) : isTeamAdmin ? (
                          <>
                            <select
                              value={m.role === "admin" ? "admin" : "member"}
                              onChange={(e) =>
                                void handleChangeRole(
                                  m.id,
                                  e.target.value as "admin" | "member"
                                )
                              }
                              className="h-7 px-2 rounded-[6px] border border-[#dcdcd8] bg-white text-xs text-[#1c1c1e]"
                            >
                              <option value="member">Member</option>
                              <option value="admin">Admin</option>
                            </select>
                            <button
                              type="button"
                              onClick={() => void handleRemoveMember(m.id)}
                              title="Remove member"
                              className="w-7 h-7 rounded-[6px] flex items-center justify-center text-[#8e8e93] hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </>
                        ) : (
                          <span className="px-2 py-0.5 rounded-[5px] bg-[#f3f3f1] text-[#555861] text-[11px] font-medium capitalize">
                            {m.role}
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              {invitations.length > 0 && (
                <div className="pt-3 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[11.5px] font-medium text-[#6e6e73]">
                      Pending invitations ({invitations.length})
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        void copyTextSafe(
                          `${window.location.origin}/login?mode=signup`
                        );
                        setCopiedInviteLink(true);
                        setTimeout(() => setCopiedInviteLink(false), 1800);
                      }}
                      className="text-[11.5px] font-medium text-[#4262ff] hover:underline inline-flex items-center gap-1 cursor-pointer"
                    >
                      {copiedInviteLink ? (
                        <>
                          <Check className="w-3 h-3" />
                          <span>Copied</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3 h-3" />
                          <span>Copy sign-up link</span>
                        </>
                      )}
                    </button>
                  </div>
                  {invitations.map((inv) => (
                    <div
                      key={inv.id}
                      className="py-2 flex items-center justify-between gap-2 text-xs"
                    >
                      <div className="min-w-0">
                        <p className="font-medium text-[#1c1c1e] truncate">
                          {inv.invited_email}
                        </p>
                        <p className="text-[11px] text-[#6e6e73] capitalize">
                          {inv.role} · pending sign-up
                        </p>
                      </div>
                      {isTeamAdmin && (
                        <button
                          type="button"
                          onClick={() => void handleCancelInvitation(inv.id)}
                          className="w-7 h-7 rounded-[6px] flex items-center justify-center text-[#8e8e93] hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </>
          )}
        </div>
      </motion.div>
    </motion.div>
  );
}
