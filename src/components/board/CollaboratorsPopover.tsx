"use client";

import { Eye, Navigation, Settings, Users, X } from "lucide-react";
import type { LivePresenceUser } from "@/types/memo";

interface CollaboratorsPopoverProps {
  you: {
    name: string;
    color: string;
    avatarUrl: string | null;
    isVisitor: boolean;
    canEditProfile: boolean;
  };
  peers: LivePresenceUser[];
  followingClientId: string | null;
  canBringEveryone: boolean;
  onFollowPeer: (clientId: string | null) => void;
  onJumpToPeer: (peer: LivePresenceUser) => void;
  onBringEveryoneToMe: () => void;
  onOpenProfileSettings: () => void;
  onClose: () => void;
}

export default function CollaboratorsPopover({
  you,
  peers,
  followingClientId,
  canBringEveryone,
  onFollowPeer,
  onJumpToPeer,
  onBringEveryoneToMe,
  onOpenProfileSettings,
  onClose,
}: CollaboratorsPopoverProps) {
  const totalOnline = 1 + peers.length;

  return (
    <div className="miro-popover w-[292px] max-w-[calc(100vw-24px)] rounded-[14px] p-3 text-[12px] text-[#1c1c1e] shadow-xl">
      <div className="flex items-center justify-between gap-2 pb-2 border-b border-[#ecece9]">
        <div className="flex items-center gap-1.5">
          <span className="w-2 h-2 rounded-full bg-emerald-500" />
          <span className="font-semibold text-[12.5px]">Who&apos;s here</span>
          <span className="text-[11px] text-[#6d7078] tabular-nums">
            ({totalOnline} online)
          </span>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="w-6 h-6 rounded-md hover:bg-[#f2f2f3] flex items-center justify-center text-[#555861] cursor-pointer"
          aria-label="Close online collaborators"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>

      <div className="mt-2 max-h-[260px] overflow-y-auto space-y-1">
        {/* Current User Row */}
        <div className="flex items-center justify-between gap-2 rounded-lg px-2 py-1.5 bg-[#f8f8f6]">
          <div className="flex items-center gap-2 min-w-0">
            <div className="relative w-7 h-7 rounded-full shrink-0">
              {you.avatarUrl ? (
                /* eslint-disable-next-line @next/next/no-img-element */
                <img
                  src={you.avatarUrl}
                  alt={you.name}
                  referrerPolicy="no-referrer"
                  className="w-full h-full rounded-full object-cover border border-black/10"
                />
              ) : (
                <div
                  style={{ backgroundColor: you.color }}
                  className="w-full h-full rounded-full text-white text-[11px] font-bold flex items-center justify-center"
                >
                  {you.name[0]?.toUpperCase()}
                </div>
              )}
              <span className="absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-emerald-500 ring-2 ring-white" />
            </div>
            <div className="min-w-0">
              <p className="text-[12px] font-semibold text-[#1c1c1e] truncate">
                {you.name}{" "}
                <span className="font-normal text-[#6d7078]">(You)</span>
              </p>
              <p className="text-[10.5px] text-[#6d7078]">
                {you.isVisitor ? "Visitor" : "Active on board"}
              </p>
            </div>
          </div>

          {you.canEditProfile && (
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenProfileSettings();
              }}
              title="Edit profile, avatar & preferences"
              className="h-7 px-2 rounded-md border border-[#e0e0dc] bg-white hover:bg-[#f2f2f0] text-[11px] font-medium text-[#3b3e47] inline-flex items-center gap-1 cursor-pointer shrink-0"
            >
              <Settings className="w-3 h-3" />
              <span>Edit</span>
            </button>
          )}
        </div>

        {/* Online Teammates */}
        {peers.length === 0 ? (
          <p className="py-4 text-center text-[11.5px] text-[#6d7078]">
            You&apos;re the only one on this board right now. Share the link to
            collaborate live.
          </p>
        ) : (
          peers.map((peer) => {
            const isFollowing = followingClientId === peer.clientId;
            return (
              <div
                key={peer.clientId}
                className="flex items-center justify-between gap-2 rounded-lg px-2 py-1.5 hover:bg-[#f4f4f1] transition"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <div className="relative w-7 h-7 rounded-full shrink-0">
                    {peer.avatarUrl ? (
                      /* eslint-disable-next-line @next/next/no-img-element */
                      <img
                        src={peer.avatarUrl}
                        alt={peer.name}
                        referrerPolicy="no-referrer"
                        className="w-full h-full rounded-full object-cover border"
                        style={{ borderColor: peer.color }}
                      />
                    ) : (
                      <div
                        style={{ backgroundColor: peer.color }}
                        className="w-full h-full rounded-full text-white text-[11px] font-bold flex items-center justify-center"
                      >
                        {peer.name[0]?.toUpperCase()}
                      </div>
                    )}
                    <span className="absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-emerald-500 ring-2 ring-white" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-[12px] font-medium text-[#1c1c1e] truncate">
                      {peer.name}
                    </p>
                    <p className="text-[10.5px] text-[#6d7078]">
                      {peer.isVisitor ? "Visitor" : "Collaborator"}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      onJumpToPeer(peer);
                      onClose();
                    }}
                    title={`Jump to ${peer.name}`}
                    className="w-7 h-7 rounded-md hover:bg-black/5 flex items-center justify-center text-[#555861] cursor-pointer"
                  >
                    <Navigation className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onFollowPeer(isFollowing ? null : peer.clientId)
                    }
                    className={`h-7 px-2 rounded-md text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer transition ${
                      isFollowing
                        ? "bg-[#3859ff] text-white"
                        : "border border-[#e0e0dc] bg-white hover:bg-[#eef2ff] hover:text-[#3859ff] text-[#3b3e47]"
                    }`}
                  >
                    <Eye className="w-3 h-3" />
                    <span>{isFollowing ? "Following" : "Follow"}</span>
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>

      {canBringEveryone && peers.length > 0 && (
        <div className="mt-2.5 pt-2 border-t border-[#ecece9]">
          <button
            type="button"
            onClick={() => {
              onBringEveryoneToMe();
              onClose();
            }}
            className="w-full h-8 rounded-lg bg-[#1c1c1e] hover:bg-black text-white text-[11.5px] font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer transition"
          >
            <Users className="w-3.5 h-3.5" />
            <span>Bring everyone to me</span>
          </button>
        </div>
      )}
    </div>
  );
}
