"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { motion } from "motion/react";
import { createClient } from "@/lib/supabase/client";
import { copyTextSafe } from "@/lib/id";
import type { Profile, Team, TeamInvitation } from "@/types/memo";
import {
  Check,
  Copy,
  Loader2,
  MailPlus,
  Shield,
  Trash2,
  Users,
  X,
} from "lucide-react";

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
      // 1. Check if this email already has a Memo Profile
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
            text: `${cleanEmail} sudah menjadi anggota Team ini.`,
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
          throw new Error(memErr?.message || "Gagal menambahkan anggota tim.");
        }

        // Send instant in-app notification to the invited teammate
        await supabase.from("notifications").insert({
          recipient_id: existingProfile.id,
          actor_id: currentUserId,
          actor_name: currentUserName,
          team_id: team.id,
          kind: "team_invite",
          title: `Anda ditambahkan ke Team "${team.name}"`,
          body: `${currentUserName} mengundang Anda sebagai ${inviteRole.toUpperCase()}.`,
          link_url: "/dashboard",
        });

        setMembers((prev) => [
          ...prev,
          { ...insertedMem, profile: existingProfile },
        ]);
        setInviteEmail("");
        setStatusMsg({
          kind: "ok",
          text: `${existingProfile.full_name || cleanEmail} langsung bergabung ke Team & menerima notifikasi!`,
        });
      } else {
        // 2. Email not registered yet -> store pending invitation (auto-joins upon signup!)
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
          throw new Error(invErr?.message || "Gagal membuat undangan email.");
        }

        setInvitations((prev) => [
          invRow,
          ...prev.filter((i) => i.id !== invRow.id),
        ]);
        setInviteEmail("");
        setStatusMsg({
          kind: "ok",
          text: `Undangan untuk ${cleanEmail} tersimpan! Saat mereka mendaftar di Memo, mereka otomatis masuk ke Team "${team.name}".`,
        });
      }
    } catch (err) {
      setStatusMsg({
        kind: "err",
        text: err instanceof Error ? err.message : "Gagal mengundang anggota.",
      });
    } finally {
      setInviting(false);
    }
  }

  async function handleChangeRole(memberId: number, nextRole: "admin" | "member") {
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
      transition={{ duration: 0.16 }}
      onPointerDown={(e) => {
        e.stopPropagation();
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-50 bg-[#050038]/40 backdrop-blur-[2px] flex items-center justify-center p-4 select-text"
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.94, y: 12 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.96, y: 8 }}
        transition={{ type: "spring", stiffness: 460, damping: 30 }}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-[600px] max-h-[calc(100vh-32px)] flex flex-col rounded-[22px] bg-white border border-[#e6e6e2] shadow-[0_24px_64px_rgba(5,0,56,0.24)] overflow-hidden"
      >
        {/* Header */}
        <div className="px-6 py-4 border-b border-[#ecece8] flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#eef2ff] text-[#4262ff] flex items-center justify-center">
              <Users className="w-4.5 h-4.5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-[#050038]">
                Anggota Team • {team.name}
              </h3>
              <p className="text-xs text-[#656b81]">
                Kelola akses anggota tetap ke seluruh Space & Board dalam Team ini.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full hover:bg-[#f2f2f0] flex items-center justify-center text-[#4a4d57] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Invite Form */}
        {isTeamAdmin && (
          <form
            onSubmit={(e) => void handleInviteSubmit(e)}
            className="px-6 py-3.5 bg-[#fafbfe] border-b border-[#ecece8] space-y-2.5"
          >
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
              <input
                type="email"
                required
                value={inviteEmail}
                onChange={(e) => setInviteEmail(e.target.value)}
                placeholder="Undang anggota via email (contoh: rekan@kantor.com)..."
                className="flex-1 px-3 py-2 rounded-xl border border-[#dce0ea] bg-white text-xs text-[#1c1c1e] focus:outline-none focus:border-[#4262ff]"
              />
              <select
                value={inviteRole}
                onChange={(e) =>
                  setInviteRole(e.target.value as "member" | "admin")
                }
                className="px-3 py-2 rounded-xl border border-[#dce0ea] bg-white text-xs font-semibold text-[#1c1c1e] focus:outline-none"
              >
                <option value="member">Member</option>
                <option value="admin">Admin</option>
              </select>
              <button
                type="submit"
                disabled={inviting || !inviteEmail.trim()}
                className="px-4 py-2 rounded-xl bg-[#4262ff] hover:bg-[#3353ef] disabled:opacity-60 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer shrink-0"
              >
                {inviting ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <MailPlus className="w-3.5 h-3.5" />
                )}
                <span>Undang</span>
              </button>
            </div>

            {statusMsg && (
              <div
                className={`p-2.5 rounded-xl text-xs font-medium ${
                  statusMsg.kind === "ok"
                    ? "bg-emerald-50 border border-emerald-200 text-emerald-800"
                    : "bg-rose-50 border border-rose-200 text-rose-700"
                }`}
              >
                {statusMsg.text}
              </div>
            )}
          </form>
        )}

        {/* Members & Pending Invites List */}
        <div className="flex-1 overflow-y-auto p-6 space-y-4">
          {loading ? (
            <div className="py-10 flex items-center justify-center gap-2 text-xs text-[#656b81]">
              <Loader2 className="w-4 h-4 animate-spin text-[#4262ff]" />
              <span>Memuat daftar anggota...</span>
            </div>
          ) : (
            <>
              <div className="space-y-2">
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#787b86]">
                  Anggota Aktif ({members.length})
                </p>
                {members.map((m) => {
                  const isOwner =
                    m.role === "owner" || m.user_id === team.owner_id;
                  const prof = m.profile;
                  const displayName =
                    prof?.full_name || prof?.email || "Team Member";
                  return (
                    <div
                      key={m.id}
                      className="rounded-xl border border-[#ecece8] p-3 flex items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        {prof?.avatar_url ? (
                          /* eslint-disable-next-line @next/next/no-img-element */
                          <img
                            src={prof.avatar_url}
                            alt={displayName}
                            referrerPolicy="no-referrer"
                            className="w-8 h-8 rounded-full object-cover border border-slate-200 shrink-0"
                          />
                        ) : (
                          <div
                            style={{
                              backgroundColor: prof?.avatar_color || "#6366f1",
                            }}
                            className="w-8 h-8 rounded-full text-white text-xs font-bold flex items-center justify-center shrink-0"
                          >
                            {displayName[0]?.toUpperCase() || "U"}
                          </div>
                        )}
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-[#050038] truncate">
                            {displayName}
                            {m.user_id === currentUserId ? " (Anda)" : ""}
                          </p>
                          <p className="text-[11px] text-[#656b81] truncate">
                            {prof?.email || ""}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        {isOwner ? (
                          <span className="px-2.5 py-1 rounded-lg bg-[#fff8db] border border-[#fde68a] text-[#78350f] text-[11px] font-bold inline-flex items-center gap-1">
                            <Shield className="w-3 h-3 text-amber-600" />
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
                              className="px-2.5 py-1 rounded-lg border border-[#dce0ea] bg-white text-xs font-semibold text-[#1c1c1e]"
                            >
                              <option value="member">Member</option>
                              <option value="admin">Admin</option>
                            </select>
                            <button
                              type="button"
                              onClick={() => void handleRemoveMember(m.id)}
                              title="Keluarkan dari Team"
                              className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </>
                        ) : (
                          <span className="px-2.5 py-1 rounded-lg bg-[#f2f2f3] text-[#4a4d57] text-[11px] font-semibold capitalize">
                            {m.role}
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              {invitations.length > 0 && (
                <div className="space-y-2 pt-2 border-t border-[#ecece8]">
                  <div className="flex items-center justify-between">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-[#787b86]">
                      Menunggu Pendaftaran ({invitations.length})
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        void copyTextSafe(
                          `${window.location.origin}/login?mode=signup`
                        );
                        setCopiedInviteLink(true);
                        setTimeout(() => setCopiedInviteLink(false), 1800);
                      }}
                      className="text-[11px] font-semibold text-[#4262ff] hover:underline inline-flex items-center gap-1 cursor-pointer"
                    >
                      {copiedInviteLink ? (
                        <>
                          <Check className="w-3 h-3 text-emerald-600" />
                          <span>Link Daftar Tersalin</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3 h-3" />
                          <span>Salin Link Pendaftaran</span>
                        </>
                      )}
                    </button>
                  </div>
                  {invitations.map((inv) => (
                    <div
                      key={inv.id}
                      className="rounded-xl border border-dashed border-[#d5d8e2] bg-[#fafbfe] p-3 flex items-center justify-between gap-2 text-xs"
                    >
                      <div className="min-w-0">
                        <p className="font-semibold text-[#050038] truncate">
                          {inv.invited_email}
                        </p>
                        <p className="text-[11px] text-[#656b81]">
                          Role: <strong className="uppercase">{inv.role}</strong> • Otomatis bergabung saat daftar
                        </p>
                      </div>
                      {isTeamAdmin && (
                        <button
                          type="button"
                          onClick={() => void handleCancelInvitation(inv.id)}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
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
