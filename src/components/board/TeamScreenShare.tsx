"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "motion/react";
import { createClient } from "@/lib/supabase/client";
import {
  Eye,
  Loader2,
  Maximize2,
  Minimize2,
  MonitorOff,
  MonitorUp,
  PictureInPicture2,
  Radio,
  Users,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";

interface ScreenSharePresence {
  clientId: string;
  userId: string | null;
  name: string;
  color: string;
  isSharing: boolean;
  hasAudio: boolean;
  shareSessionId: string | null;
  watchingSessionId: string | null;
}

interface ScreenSignalPayload {
  kind: "request_stream" | "offer" | "answer" | "ice" | "share_stopped";
  from: string;
  to?: string;
  sessionId: string;
  sdp?: RTCSessionDescriptionInit;
  candidate?: RTCIceCandidateInit;
}

interface TeamScreenShareProps {
  boardId: string;
  persona: {
    clientId: string;
    userId: string | null;
    name: string;
    color: string;
  };
  lockedOnPlan?: boolean;
  onRequireUpgrade?: () => void;
  externalStartTick?: number;
  onNotify?: (msg: string) => void;
}

const RTC_ICE_SERVERS: RTCIceServer[] = [
  { urls: "stun:stun.l.google.com:19302" },
  { urls: "stun:stun1.l.google.com:19302" },
  { urls: "stun:stun2.l.google.com:19302" },
];

export default function TeamScreenShare({
  boardId,
  persona,
  lockedOnPlan = false,
  onRequireUpgrade,
  externalStartTick = 0,
  onNotify,
}: TeamScreenShareProps) {
  const supabase = useMemo(() => createClient(), []);

  // Local sharer state
  const [isSharingLocal, setIsSharingLocal] = useState(false);
  const [startingShare, setStartingShare] = useState(false);
  const [showSelfPreview, setShowSelfPreview] = useState(false);
  const [localSessionId, setLocalSessionId] = useState<string | null>(null);
  const [localHasAudio, setLocalHasAudio] = useState(false);

  // Remote sharer & viewer layout state
  const [presenceMap, setPresenceMap] = useState<
    Record<string, ScreenSharePresence>
  >({});
  const [remoteStream, setRemoteStream] = useState<MediaStream | null>(null);
  const [viewMode, setViewMode] = useState<"theater" | "pip" | "minimized">(
    "theater"
  );
  const [dismissedSessionId, setDismissedSessionId] = useState<string | null>(
    null
  );
  const [viewerMuted, setViewerMuted] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);

  // Refs for WebRTC & Realtime signaling without stale closures
  const channelRef = useRef<ReturnType<typeof supabase.channel> | null>(null);
  const isChannelJoinedRef = useRef(false);
  const localStreamRef = useRef<MediaStream | null>(null);
  const isSharingLocalRef = useRef(false);
  const localSessionIdRef = useRef<string | null>(null);
  const localHasAudioRef = useRef(false);
  const watchingSessionIdRef = useRef<string | null>(null);

  // Sharer maintains 1 RTCPeerConnection per viewerClientId
  const sharerPcsRef = useRef<Map<string, RTCPeerConnection>>(new Map());
  const sharerPendingIceRef = useRef<Map<string, RTCIceCandidateInit[]>>(
    new Map()
  );

  // Viewer maintains 1 RTCPeerConnection to the active sharer
  const viewerPcRef = useRef<RTCPeerConnection | null>(null);
  const viewerPendingIceRef = useRef<RTCIceCandidateInit[]>([]);
  const viewerStageRef = useRef<HTMLDivElement | null>(null);
  const remoteVideoRef = useRef<HTMLVideoElement | null>(null);
  const selfVideoRef = useRef<HTMLVideoElement | null>(null);
  const handledExternalTickRef = useRef(externalStartTick);

  const activeRemoteSharer = useMemo(() => {
    const sharers = Object.values(presenceMap).filter(
      (p) => p.isSharing && p.clientId !== persona.clientId && p.shareSessionId
    );
    return sharers[0] ?? null;
  }, [persona.clientId, presenceMap]);

  const activeSessionToWatch =
    !isSharingLocal && activeRemoteSharer?.shareSessionId
      ? activeRemoteSharer.shareSessionId
      : null;

  const isWatchingRemote =
    Boolean(activeSessionToWatch) &&
    dismissedSessionId !== activeSessionToWatch &&
    viewMode !== "minimized";

  const viewerCountForLocalShare = useMemo(() => {
    if (!isSharingLocal || !localSessionId) return 0;
    return Object.values(presenceMap).filter(
      (p) =>
        p.clientId !== persona.clientId &&
        p.watchingSessionId === localSessionId
    ).length;
  }, [isSharingLocal, localSessionId, persona.clientId, presenceMap]);

  const viewerCountForRemoteShare = useMemo(() => {
    if (!activeRemoteSharer?.shareSessionId) return 0;
    return Object.values(presenceMap).filter(
      (p) => p.watchingSessionId === activeRemoteSharer.shareSessionId
    ).length;
  }, [activeRemoteSharer, presenceMap]);

  const syncOwnPresence = useCallback(async () => {
    const ch = channelRef.current;
    if (!ch || !isChannelJoinedRef.current) return;
    const payload: ScreenSharePresence = {
      clientId: persona.clientId,
      userId: persona.userId,
      name: persona.name,
      color: persona.color,
      isSharing: isSharingLocalRef.current,
      hasAudio: localHasAudioRef.current,
      shareSessionId: localSessionIdRef.current,
      watchingSessionId: watchingSessionIdRef.current,
    };
    await ch.track(payload);
  }, [persona.clientId, persona.color, persona.name, persona.userId]);

  const sendSignal = useCallback((payload: ScreenSignalPayload) => {
    const ch = channelRef.current;
    if (!ch || !isChannelJoinedRef.current) return;
    void ch.send({
      type: "broadcast",
      event: "screenshare_signal",
      payload,
    });
  }, []);

  const closeSharerPeer = useCallback((viewerClientId: string) => {
    const pc = sharerPcsRef.current.get(viewerClientId);
    if (pc) {
      pc.onicecandidate = null;
      pc.onconnectionstatechange = null;
      try {
        pc.close();
      } catch {
        // Ignore already-closed peer connection
      }
      sharerPcsRef.current.delete(viewerClientId);
    }
    sharerPendingIceRef.current.delete(viewerClientId);
  }, []);

  const closeAllSharerPeers = useCallback(() => {
    Array.from(sharerPcsRef.current.keys()).forEach((vid) =>
      closeSharerPeer(vid)
    );
  }, [closeSharerPeer]);

  const disposeViewerPc = useCallback(() => {
    const pc = viewerPcRef.current;
    if (pc) {
      pc.onicecandidate = null;
      pc.ontrack = null;
      pc.onconnectionstatechange = null;
      try {
        pc.close();
      } catch {
        // Ignore already-closed peer connection
      }
      viewerPcRef.current = null;
    }
    viewerPendingIceRef.current = [];
  }, []);

  const closeViewerPeer = useCallback(() => {
    disposeViewerPc();
    setRemoteStream(null);
  }, [disposeViewerPc]);

  const handleStopSharing = useCallback(async () => {
    const endedSession = localSessionIdRef.current;
    isSharingLocalRef.current = false;
    localSessionIdRef.current = null;
    localHasAudioRef.current = false;

    setIsSharingLocal(false);
    setLocalSessionId(null);
    setLocalHasAudio(false);
    setShowSelfPreview(false);

    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach((t) => t.stop());
      localStreamRef.current = null;
    }

    closeAllSharerPeers();

    if (endedSession) {
      sendSignal({
        kind: "share_stopped",
        from: persona.clientId,
        sessionId: endedSession,
      });
    }
    await syncOwnPresence();
    onNotify?.("Share Screen dihentikan.");
  }, [closeAllSharerPeers, onNotify, persona.clientId, sendSignal, syncOwnPresence]);

  const handleStartSharing = useCallback(async () => {
    if (startingShare || isSharingLocalRef.current) return;
    if (lockedOnPlan) {
      onRequireUpgrade?.();
      return;
    }

    if (
      typeof navigator === "undefined" ||
      !navigator.mediaDevices ||
      typeof navigator.mediaDevices.getDisplayMedia !== "function"
    ) {
      onNotify?.(
        "Browser/perangkat ini tidak mendukung tangkapan layar (gunakan browser Desktop HTTPS/localhost)."
      );
      return;
    }

    setStartingShare(true);
    try {
      const stream = await navigator.mediaDevices.getDisplayMedia({
        video: {
          frameRate: { ideal: 30, max: 30 },
          width: { ideal: 1920 },
          height: { ideal: 1080 },
        },
        audio: true,
      });

      const videoTrack = stream.getVideoTracks()[0];
      if (!videoTrack) {
        stream.getTracks().forEach((t) => t.stop());
        setStartingShare(false);
        return;
      }

      // Close any viewer connection if we were watching someone else
      closeViewerPeer();
      watchingSessionIdRef.current = null;

      const sessionId = `${persona.clientId}-${Date.now()}`;
      const hasAudio = stream.getAudioTracks().length > 0;

      localStreamRef.current = stream;
      isSharingLocalRef.current = true;
      localSessionIdRef.current = sessionId;
      localHasAudioRef.current = hasAudio;

      setIsSharingLocal(true);
      setLocalSessionId(sessionId);
      setLocalHasAudio(hasAudio);

      videoTrack.onended = () => {
        void handleStopSharing();
      };

      await syncOwnPresence();
      onNotify?.("Share Screen aktif! Seluruh rekan di board dapat menonton layar Anda.");
    } catch (err) {
      // User cancelled native screen picker dialog -> silent cancel
      const msg = err instanceof Error ? err.message : "";
      if (msg && !/permission denied|notallowederror|abort/i.test(msg)) {
        onNotify?.("Gagal memulai Share Screen.");
      }
    } finally {
      setStartingShare(false);
    }
  }, [
    closeViewerPeer,
    handleStopSharing,
    lockedOnPlan,
    onNotify,
    onRequireUpgrade,
    persona.clientId,
    startingShare,
    syncOwnPresence,
  ]);

  // Allow external trigger (e.g., from Presentation Overlay)
  useEffect(() => {
    if (externalStartTick > handledExternalTickRef.current) {
      handledExternalTickRef.current = externalStartTick;
      void handleStartSharing();
    }
  }, [externalStartTick, handleStartSharing]);

  // Attach MediaStream to <video> elements cleanly
  useEffect(() => {
    const el = remoteVideoRef.current;
    if (!el) return;
    if (remoteStream) {
      el.srcObject = remoteStream;
      void el.play().catch(() => {});
    } else {
      el.srcObject = null;
    }
  }, [remoteStream, viewMode]);

  useEffect(() => {
    const el = selfVideoRef.current;
    if (!el) return;
    if (showSelfPreview && localStreamRef.current) {
      el.srcObject = localStreamRef.current;
      void el.play().catch(() => {});
    } else {
      el.srcObject = null;
    }
  }, [showSelfPreview, isSharingLocal]);

  // Track browser fullscreen changes on viewer stage
  useEffect(() => {
    const onFs = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener("fullscreenchange", onFs);
    return () => document.removeEventListener("fullscreenchange", onFs);
  }, []);

  const lastSeenRemoteSessionRef = useRef<string | null>(null);

  // Sync viewer's watchingSessionId in Presence & request WebRTC stream from sharer
  useEffect(() => {
    const targetSharer = activeRemoteSharer;
    const shouldWatch =
      !isSharingLocal &&
      Boolean(targetSharer?.shareSessionId) &&
      isWatchingRemote;

    const nextWatchingId =
      shouldWatch && targetSharer?.shareSessionId
        ? targetSharer.shareSessionId
        : null;

    watchingSessionIdRef.current = nextWatchingId;
    void syncOwnPresence();

    if (!shouldWatch || !targetSharer?.shareSessionId) {
      disposeViewerPc();
      return;
    }

    const requestStreamNow = () => {
      sendSignal({
        kind: "request_stream",
        from: persona.clientId,
        to: targetSharer.clientId,
        sessionId: targetSharer.shareSessionId!,
      });
    };

    requestStreamNow();

    // Retry request once if stream hasn't arrived within 3.5s
    const retryTimer = window.setTimeout(() => {
      if (!viewerPcRef.current || viewerPcRef.current.connectionState !== "connected") {
        requestStreamNow();
      }
    }, 3500);

    return () => {
      window.clearTimeout(retryTimer);
      disposeViewerPc();
    };
  }, [
    activeRemoteSharer,
    disposeViewerPc,
    isSharingLocal,
    isWatchingRemote,
    persona.clientId,
    sendSignal,
    syncOwnPresence,
  ]);

  // Dedicated Supabase Realtime Screen Share Channel (Presence + WebRTC Signaling)
  useEffect(() => {
    let cancelled = false;
    let activeChannel: ReturnType<typeof supabase.channel> | null = null;
    const topicName = `memo-screenshare:${boardId}`;

    async function flushSharerPendingIce(
      viewerClientId: string,
      pc: RTCPeerConnection
    ) {
      const list = sharerPendingIceRef.current.get(viewerClientId);
      if (!list || list.length === 0) return;
      sharerPendingIceRef.current.delete(viewerClientId);
      for (const c of list) {
        try {
          await pc.addIceCandidate(new RTCIceCandidate(c));
        } catch {
          // Ignore stale ICE
        }
      }
    }

    async function flushViewerPendingIce(pc: RTCPeerConnection) {
      const list = viewerPendingIceRef.current;
      if (list.length === 0) return;
      viewerPendingIceRef.current = [];
      for (const c of list) {
        try {
          await pc.addIceCandidate(new RTCIceCandidate(c));
        } catch {
          // Ignore stale ICE
        }
      }
    }

    async function setupChannel() {
      const stale = supabase
        .getChannels()
        .filter((c) => c.topic === `realtime:${topicName}`);
      for (const ch of stale) {
        await supabase.removeChannel(ch);
      }
      if (cancelled) return;

      const channel = supabase.channel(topicName, {
        config: {
          presence: { key: persona.clientId },
          broadcast: { self: false, ack: false },
        },
      });
      activeChannel = channel;
      channelRef.current = channel;

      channel
        .on("presence", { event: "sync" }, () => {
          if (cancelled) return;
          const raw = channel.presenceState<ScreenSharePresence>();
          const nextMap: Record<string, ScreenSharePresence> = {};
          Object.entries(raw).forEach(([key, arr]) => {
            if (arr?.[0]) {
              nextMap[key] = arr[0];
            }
          });
          setPresenceMap(nextMap);

          // Auto-open Theater Mode whenever a brand-new remote share session starts
          const remoteSharer = Object.values(nextMap).find(
            (p) =>
              p.isSharing &&
              p.clientId !== persona.clientId &&
              Boolean(p.shareSessionId)
          );
          const sid = remoteSharer?.shareSessionId ?? null;
          if (sid && sid !== lastSeenRemoteSessionRef.current) {
            lastSeenRemoteSessionRef.current = sid;
            setDismissedSessionId(null);
            setViewMode("theater");
          } else if (!sid && lastSeenRemoteSessionRef.current !== null) {
            lastSeenRemoteSessionRef.current = null;
            closeViewerPeer();
          }

          // Cleanup sharer peer connections for viewers who disconnected
          Array.from(sharerPcsRef.current.keys()).forEach((vid) => {
            if (!nextMap[vid]) {
              closeSharerPeer(vid);
            }
          });
        })
        .on("broadcast", { event: "screenshare_signal" }, async ({ payload }) => {
          if (cancelled || !payload) return;
          const sig = payload as ScreenSignalPayload;
          if (sig.from === persona.clientId) return;

          if (sig.kind === "share_stopped") {
            if (watchingSessionIdRef.current === sig.sessionId) {
              closeViewerPeer();
            }
            return;
          }

          if (sig.to && sig.to !== persona.clientId) return;

          // A. SHARER SIDE: Viewer requests our display stream -> create Offer
          if (
            sig.kind === "request_stream" &&
            isSharingLocalRef.current &&
            localStreamRef.current &&
            localSessionIdRef.current === sig.sessionId
          ) {
            closeSharerPeer(sig.from);
            const pc = new RTCPeerConnection({ iceServers: RTC_ICE_SERVERS });
            sharerPcsRef.current.set(sig.from, pc);

            const stream = localStreamRef.current;
            stream.getTracks().forEach((track) => {
              pc.addTrack(track, stream);
            });

            pc.onicecandidate = (ev) => {
              if (ev.candidate && localSessionIdRef.current) {
                sendSignal({
                  kind: "ice",
                  from: persona.clientId,
                  to: sig.from,
                  sessionId: localSessionIdRef.current,
                  candidate: ev.candidate.toJSON(),
                });
              }
            };

            pc.onconnectionstatechange = () => {
              if (
                pc.connectionState === "failed" ||
                pc.connectionState === "closed"
              ) {
                closeSharerPeer(sig.from);
              }
            };

            try {
              const offer = await pc.createOffer();
              await pc.setLocalDescription(offer);
              if (pc.localDescription) {
                sendSignal({
                  kind: "offer",
                  from: persona.clientId,
                  to: sig.from,
                  sessionId: sig.sessionId,
                  sdp: pc.localDescription,
                });
              }
            } catch {
              closeSharerPeer(sig.from);
            }
            return;
          }

          // B. VIEWER SIDE: Receive Offer from Sharer -> create Answer
          if (sig.kind === "offer" && sig.sdp && !isSharingLocalRef.current) {
            closeViewerPeer();
            const pc = new RTCPeerConnection({ iceServers: RTC_ICE_SERVERS });
            viewerPcRef.current = pc;
            const inboundStream = new MediaStream();

            pc.onicecandidate = (ev) => {
              if (ev.candidate) {
                sendSignal({
                  kind: "ice",
                  from: persona.clientId,
                  to: sig.from,
                  sessionId: sig.sessionId,
                  candidate: ev.candidate.toJSON(),
                });
              }
            };

            pc.ontrack = (ev) => {
              if (ev.streams && ev.streams[0]) {
                setRemoteStream(ev.streams[0]);
              } else {
                inboundStream.addTrack(ev.track);
                setRemoteStream(new MediaStream(inboundStream.getTracks()));
              }
            };

            pc.onconnectionstatechange = () => {
              if (pc.connectionState === "closed") {
                closeViewerPeer();
              }
            };

            try {
              await pc.setRemoteDescription(new RTCSessionDescription(sig.sdp));
              await flushViewerPendingIce(pc);
              const answer = await pc.createAnswer();
              await pc.setLocalDescription(answer);
              if (pc.localDescription) {
                sendSignal({
                  kind: "answer",
                  from: persona.clientId,
                  to: sig.from,
                  sessionId: sig.sessionId,
                  sdp: pc.localDescription,
                });
              }
            } catch {
              closeViewerPeer();
            }
            return;
          }

          // C. SHARER SIDE: Receive Answer from Viewer
          if (
            sig.kind === "answer" &&
            sig.sdp &&
            isSharingLocalRef.current &&
            localSessionIdRef.current === sig.sessionId
          ) {
            const pc = sharerPcsRef.current.get(sig.from);
            if (!pc) return;
            try {
              await pc.setRemoteDescription(new RTCSessionDescription(sig.sdp));
              await flushSharerPendingIce(sig.from, pc);
            } catch {
              // Ignore SDP race
            }
            return;
          }

          // D. ICE CANDIDATE EXCHANGE (Both Directions)
          if (sig.kind === "ice" && sig.candidate) {
            if (isSharingLocalRef.current && localSessionIdRef.current === sig.sessionId) {
              const pc = sharerPcsRef.current.get(sig.from);
              if (pc && pc.remoteDescription) {
                try {
                  await pc.addIceCandidate(new RTCIceCandidate(sig.candidate));
                } catch {
                  // Ignore stale ICE
                }
              } else {
                const prev = sharerPendingIceRef.current.get(sig.from) ?? [];
                prev.push(sig.candidate);
                sharerPendingIceRef.current.set(sig.from, prev);
              }
            } else if (!isSharingLocalRef.current) {
              const pc = viewerPcRef.current;
              if (pc && pc.remoteDescription) {
                try {
                  await pc.addIceCandidate(new RTCIceCandidate(sig.candidate));
                } catch {
                  // Ignore stale ICE
                }
              } else {
                viewerPendingIceRef.current.push(sig.candidate);
              }
            }
          }
        })
        .subscribe(async (status) => {
          if (cancelled) return;
          isChannelJoinedRef.current = status === "SUBSCRIBED";
          if (status === "SUBSCRIBED") {
            await syncOwnPresence();
          }
        });
    }

    void setupChannel();

    return () => {
      cancelled = true;
      isChannelJoinedRef.current = false;
      if (localStreamRef.current) {
        localStreamRef.current.getTracks().forEach((t) => t.stop());
        localStreamRef.current = null;
      }
      closeAllSharerPeers();
      disposeViewerPc();
      if (activeChannel) {
        void supabase.removeChannel(activeChannel);
      }
    };
  }, [
    boardId,
    closeAllSharerPeers,
    closeSharerPeer,
    closeViewerPeer,
    disposeViewerPc,
    persona.clientId,
    sendSignal,
    supabase,
    syncOwnPresence,
  ]);

  async function toggleViewerFullscreen() {
    try {
      if (!document.fullscreenElement) {
        await viewerStageRef.current?.requestFullscreen();
      } else {
        await document.exitFullscreen();
      }
    } catch {
      // Ignore fullscreen policy restrictions
    }
  }

  const portalOverlays =
    typeof document !== "undefined"
      ? createPortal(
          <>
            {/* 1. PRESENTER FLOATING TOP HUD (When YOU are sharing your screen) */}
            <AnimatePresence>
              {isSharingLocal && (
                <motion.div
                  initial={{ opacity: 0, y: -16 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -16 }}
                  className="fixed top-16 left-1/2 -translate-x-1/2 z-50 flex flex-col items-center gap-2 pointer-events-auto select-none"
                >
                  <div className="px-4 py-2 rounded-full bg-[#050038] text-white border border-white/15 shadow-2xl flex items-center gap-3 text-xs font-semibold">
                    <span className="inline-flex items-center gap-1.5 text-rose-400 font-bold">
                      <span className="w-2.5 h-2.5 rounded-full bg-rose-500 animate-pulse" />
                      <span>LIVE Share Screen</span>
                    </span>

                    <span className="text-white/30">•</span>

                    <span className="inline-flex items-center gap-1 text-slate-200">
                      <Users className="w-3.5 h-3.5 text-[#ffd02f]" />
                      <span>{viewerCountForLocalShare} menonton</span>
                    </span>

                    {localHasAudio && (
                      <span className="px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 text-[10.5px] font-bold">
                        Audio Aktif
                      </span>
                    )}

                    <button
                      type="button"
                      onClick={() => setShowSelfPreview((v) => !v)}
                      className="px-2.5 py-1 rounded-full bg-white/10 hover:bg-white/20 text-white text-[11px] font-semibold inline-flex items-center gap-1 transition cursor-pointer"
                    >
                      <Eye className="w-3 h-3" />
                      <span>{showSelfPreview ? "Tutup Preview" : "Preview"}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => void handleStopSharing()}
                      className="px-3 py-1 rounded-full bg-rose-600 hover:bg-rose-500 text-white text-[11px] font-bold inline-flex items-center gap-1 transition cursor-pointer"
                    >
                      <MonitorOff className="w-3 h-3" />
                      <span>Stop Share</span>
                    </button>
                  </div>

                  {showSelfPreview && (
                    <div className="w-64 rounded-2xl overflow-hidden bg-black border border-white/20 shadow-2xl">
                      <video
                        ref={selfVideoRef}
                        autoPlay
                        playsInline
                        muted
                        className="w-full aspect-video object-contain bg-black"
                      />
                    </div>
                  )}
                </motion.div>
              )}
            </AnimatePresence>

            {/* 2. MINIMIZED / REJOIN BANNER (When a teammate is sharing & you minimized/closed the viewer) */}
            <AnimatePresence>
              {!isSharingLocal &&
                activeRemoteSharer &&
                (!isWatchingRemote ||
                  dismissedSessionId === activeRemoteSharer.shareSessionId) && (
                  <motion.div
                    initial={{ opacity: 0, y: -14 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -14 }}
                    className="fixed top-16 left-1/2 -translate-x-1/2 z-40 px-4 py-2 rounded-full bg-[#050038] text-white border border-white/15 shadow-2xl flex items-center gap-3 text-xs font-semibold pointer-events-auto"
                  >
                    <span className="w-2.5 h-2.5 rounded-full bg-rose-500 animate-pulse shrink-0" />
                    <span>
                      <strong>{activeRemoteSharer.name}</strong> sedang Share
                      Screen ke tim
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setDismissedSessionId(null);
                        setViewMode("theater");
                      }}
                      className="px-3 py-1 rounded-full bg-[#4262ff] hover:bg-[#3353ef] text-white font-bold cursor-pointer"
                    >
                      Tonton Layar
                    </button>
                  </motion.div>
                )}
            </AnimatePresence>

            {/* 3. VIEWER STAGE (Theater Modal OR Floating Picture-in-Picture Corner Player) */}
            <AnimatePresence>
              {!isSharingLocal && activeRemoteSharer && isWatchingRemote && (
                <motion.div
                  key={viewMode}
                  initial={{ opacity: 0, scale: 0.96 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.96 }}
                  transition={{ duration: 0.18 }}
                  onPointerDown={(e) => e.stopPropagation()}
                  onWheel={(e) => {
                    if (viewMode === "theater") e.stopPropagation();
                  }}
                  className={
                    viewMode === "theater"
                      ? "fixed inset-0 z-50 bg-black/75 backdrop-blur-[3px] flex items-center justify-center p-3 sm:p-7 select-none"
                      : "fixed right-4 bottom-16 z-40 w-[330px] sm:w-[400px] pointer-events-auto select-none"
                  }
                >
                  <div
                    ref={viewerStageRef}
                    className={`bg-[#080808] text-white border border-white/15 shadow-[0_28px_80px_rgba(0,0,0,0.75)] overflow-hidden flex flex-col ${
                      isFullscreen
                        ? "w-full h-full rounded-none border-0"
                        : viewMode === "theater"
                          ? "w-full max-w-6xl max-h-[calc(100vh-44px)] rounded-2xl"
                          : "w-full rounded-2xl"
                    }`}
                  >
                    {/* Viewer Top Bar */}
                    {!isFullscreen && (
                      <div className="h-11 px-3.5 bg-[#0e0e11] border-b border-white/10 flex items-center justify-between gap-2 shrink-0">
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-rose-600 text-white text-[10px] font-extrabold shrink-0">
                            <Radio className="w-3 h-3 animate-pulse" />
                            <span>LIVE</span>
                          </span>
                          <span className="text-xs font-bold text-white truncate">
                            {activeRemoteSharer.name} • Share Screen
                          </span>
                          <span className="hidden sm:inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-white/8 text-[10.5px] text-neutral-300 shrink-0">
                            <Users className="w-3 h-3 text-[#ffd02f]" />
                            <span>{viewerCountForRemoteShare}</span>
                          </span>
                        </div>

                        <div className="flex items-center gap-1 shrink-0">
                          {/* Mute / Unmute Shared Audio */}
                          <button
                            type="button"
                            onClick={() => setViewerMuted((m) => !m)}
                            title={
                              viewerMuted
                                ? "Aktifkan suara layar"
                                : "Bisukan suara layar"
                            }
                            className="p-1.5 rounded-lg hover:bg-white/12 text-neutral-300 hover:text-white transition cursor-pointer"
                          >
                            {viewerMuted ? (
                              <VolumeX className="w-4 h-4 text-rose-400" />
                            ) : (
                              <Volume2 className="w-4 h-4" />
                            )}
                          </button>

                          {/* Switch between Theater & Mini Corner PiP (work on board while watching!) */}
                          <button
                            type="button"
                            onClick={() =>
                              setViewMode((m) =>
                                m === "theater" ? "pip" : "theater"
                              )
                            }
                            title={
                              viewMode === "theater"
                                ? "Kecilkan ke sudut kanan bawah agar tetap bisa edit board"
                                : "Perbesar ke tampilan panggung utama"
                            }
                            className="px-2 py-1 rounded-lg bg-white/10 hover:bg-white/18 text-[11px] font-semibold text-white inline-flex items-center gap-1 transition cursor-pointer"
                          >
                            <PictureInPicture2 className="w-3.5 h-3.5" />
                            <span className="hidden sm:inline">
                              {viewMode === "theater" ? "Mini Board" : "Theater"}
                            </span>
                          </button>

                          {/* Fullscreen */}
                          <button
                            type="button"
                            onClick={() => void toggleViewerFullscreen()}
                            title="Layar Penuh (Fullscreen)"
                            className="p-1.5 rounded-lg hover:bg-white/12 text-neutral-300 hover:text-white transition cursor-pointer"
                          >
                            <Maximize2 className="w-4 h-4" />
                          </button>

                          {/* Minimize to Top Pill */}
                          <button
                            type="button"
                            onClick={() => {
                              setViewMode("minimized");
                              setDismissedSessionId(
                                activeRemoteSharer.shareSessionId
                              );
                            }}
                            title="Sembunyikan sementara"
                            className="p-1.5 rounded-lg hover:bg-white/12 text-neutral-300 hover:text-white transition cursor-pointer"
                          >
                            <X className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    )}

                    {/* Live WebRTC Video Stage */}
                    <div className="relative bg-black flex items-center justify-center aspect-video w-full max-h-[calc(100vh-110px)] overflow-hidden">
                      <video
                        ref={remoteVideoRef}
                        autoPlay
                        playsInline
                        muted={viewerMuted}
                        className="w-full h-full object-contain bg-black"
                      />

                      {!remoteStream && (
                        <div className="absolute inset-0 flex flex-col items-center justify-center gap-2.5 bg-black/85 text-neutral-300 text-xs">
                          <Loader2 className="w-6 h-6 animate-spin text-[#4262ff]" />
                          <span>
                            Menghubungkan tayangan layar {activeRemoteSharer.name}...
                          </span>
                        </div>
                      )}

                      {isFullscreen && (
                        <button
                          type="button"
                          onClick={() => void toggleViewerFullscreen()}
                          className="absolute bottom-4 right-4 px-3 py-1.5 rounded-full bg-black/75 hover:bg-black text-white border border-white/20 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <Minimize2 className="w-3.5 h-3.5" />
                          <span>Keluar Fullscreen</span>
                        </button>
                      )}
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </>,
          document.body
        )
      : null;

  return (
    <div className="relative flex items-center shrink-0">
      {isSharingLocal ? (
        <button
          type="button"
          onClick={() => void handleStopSharing()}
          title="Hentikan Share Screen ke Tim"
          className="h-8 px-2.5 rounded-[7px] bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold inline-flex items-center gap-1.5 transition cursor-pointer shrink-0"
        >
          <MonitorOff className="w-3.5 h-3.5 shrink-0" />
          <span className="hidden lg:inline">Stop Share</span>
        </button>
      ) : activeRemoteSharer ? (
        <button
          type="button"
          onClick={() => {
            setDismissedSessionId(null);
            setViewMode("theater");
          }}
          title={`${activeRemoteSharer.name} sedang Share Screen — Klik untuk menonton`}
          className="h-8 px-2.5 rounded-[7px] bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-300 text-xs font-bold inline-flex items-center gap-1.5 transition cursor-pointer shrink-0"
        >
          <span className="relative flex h-2 w-2 shrink-0">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-rose-400 opacity-75" />
            <span className="relative inline-flex rounded-full h-2 w-2 bg-rose-600" />
          </span>
          <span className="hidden lg:inline">Live Screen</span>
        </button>
      ) : (
        <button
          type="button"
          disabled={startingShare}
          onClick={() => void handleStartSharing()}
          title={
            lockedOnPlan
              ? "Share Screen ke Tim (PRO — Paket Starter & Business)"
              : "Share Screen ke seluruh tim di board (Layar, Aplikasi, atau Tab)"
          }
          className="w-8 h-8 rounded-[7px] flex items-center justify-center text-[#1c1c1e] hover:bg-[#f2f2f3] transition cursor-pointer shrink-0"
        >
          {startingShare ? (
            <Loader2 className="w-4 h-4 animate-spin text-[#4262ff]" />
          ) : (
            <MonitorUp className="w-[17px] h-[17px]" />
          )}
        </button>
      )}

      {portalOverlays}
    </div>
  );
}
