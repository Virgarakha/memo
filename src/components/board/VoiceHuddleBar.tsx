"use client";

import {
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
} from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "motion/react";
import { createClient } from "@/lib/supabase/client";
import {
  Headphones,
  HeadphoneOff,
  Loader2,
  Mic,
  MicOff,
  PhoneOff,
  Radio,
  Volume2,
  X,
} from "lucide-react";

interface HuddleParticipant {
  clientId: string;
  userId: string | null;
  name: string;
  color: string;
  avatarUrl?: string | null;
  inHuddle: boolean;
  muted: boolean;
  listenOnly: boolean;
}

interface SignalPayload {
  kind: "offer" | "answer" | "ice";
  from: string;
  to: string;
  sdp?: RTCSessionDescriptionInit;
  candidate?: RTCIceCandidateInit;
}

export interface VoiceHuddleBarHandle {
  triggerHuddle: () => void;
}

interface VoiceHuddleBarProps {
  ref?: React.Ref<VoiceHuddleBarHandle>;
  boardId: string;
  persona: {
    clientId: string;
    userId: string | null;
    name: string;
    color: string;
  };
  avatarUrl?: string | null;
}

const RTC_ICE_SERVERS: RTCIceServer[] = [
  { urls: "stun:stun.l.google.com:19302" },
  { urls: "stun:stun1.l.google.com:19302" },
];

function RemoteAudioPlayer({
  stream,
  deafened,
}: {
  stream: MediaStream;
  deafened: boolean;
}) {
  const audioRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    const el = audioRef.current;
    if (!el) return;
    el.srcObject = stream;
    void el.play().catch(() => {
      // Browser autoplay policy fallback handled when user clicks inside huddle UI
    });
  }, [stream]);

  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.muted = deafened;
    }
  }, [deafened]);

  return <audio ref={audioRef} autoPlay playsInline className="hidden" />;
}

export default function VoiceHuddleBar({
  ref,
  boardId,
  persona,
  avatarUrl = null,
}: VoiceHuddleBarProps) {
  const supabase = useMemo(() => createClient(), []);

  const [inHuddle, setInHuddle] = useState(false);
  const [joining, setJoining] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [isDeafened, setIsDeafened] = useState(false);
  const [listenOnly, setListenOnly] = useState(false);
  const [popoverOpen, setPopoverOpen] = useState(false);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);

  const [participants, setParticipants] = useState<
    Record<string, HuddleParticipant>
  >({});
  const [remoteStreams, setRemoteStreams] = useState<
    Record<string, MediaStream>
  >({});
  const [speakingMap, setSpeakingMap] = useState<Record<string, boolean>>({});

  // Mutable refs for WebRTC signaling & audio cleanup without stale closures
  const channelRef = useRef<ReturnType<typeof supabase.channel> | null>(null);
  const isChannelJoinedRef = useRef(false);
  const inHuddleRef = useRef(false);
  const isMutedRef = useRef(false);
  const listenOnlyRef = useRef(false);
  const localStreamRef = useRef<MediaStream | null>(null);
  const pcsRef = useRef<Map<string, RTCPeerConnection>>(new Map());
  const offeredPeersRef = useRef<Set<string>>(new Set());
  const pendingIceRef = useRef<Map<string, RTCIceCandidateInit[]>>(new Map());
  const audioCtxRef = useRef<AudioContext | null>(null);
  const analysersRef = useRef<Map<string, AnalyserNode>>(new Map());

  function sendSignal(payload: SignalPayload) {
    const ch = channelRef.current;
    if (!ch || !isChannelJoinedRef.current) return;
    void ch.send({
      type: "broadcast",
      event: "huddle_signal",
      payload,
    });
  }

  function attachVoiceLevelMeter(clientId: string, stream: MediaStream) {
    if (typeof window === "undefined") return;
    if ( stream.getAudioTracks().length === 0 ) return;
    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;
      if (!AudioCtx) return;
      if (!audioCtxRef.current || audioCtxRef.current.state === "closed") {
        audioCtxRef.current = new AudioCtx();
      }
      const ctx = audioCtxRef.current;
      if (ctx.state === "suspended") {
        void ctx.resume().catch(() => {});
      }
      const source = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 256;
      source.connect(analyser);
      analysersRef.current.set(clientId, analyser);
    } catch {
      // Ignore Web Audio analyser errors on restricted devices
    }
  }

  function closePeerConnection(remoteClientId: string) {
    const pc = pcsRef.current.get(remoteClientId);
    if (pc) {
      pc.onicecandidate = null;
      pc.ontrack = null;
      pc.onconnectionstatechange = null;
      try {
        pc.close();
      } catch {
        // Ignore already-closed peer
      }
      pcsRef.current.delete(remoteClientId);
    }
    offeredPeersRef.current.delete(remoteClientId);
    pendingIceRef.current.delete(remoteClientId);
    analysersRef.current.delete(remoteClientId);
    setRemoteStreams((prev) => {
      if (!(remoteClientId in prev)) return prev;
      const next = { ...prev };
      delete next[remoteClientId];
      return next;
    });
  }

  function closeAllPeerConnections() {
    Array.from(pcsRef.current.keys()).forEach((cid) =>
      closePeerConnection(cid)
    );
    setRemoteStreams({});
  }

  function getOrCreatePeerConnection(remoteClientId: string): RTCPeerConnection {
    const existing = pcsRef.current.get(remoteClientId);
    if (existing) return existing;

    const pc = new RTCPeerConnection({ iceServers: RTC_ICE_SERVERS });
    pcsRef.current.set(remoteClientId, pc);

    const localStream = localStreamRef.current;
    if (localStream && localStream.getAudioTracks().length > 0) {
      localStream.getAudioTracks().forEach((track) => {
        pc.addTrack(track, localStream);
      });
    } else {
      pc.addTransceiver("audio", { direction: "recvonly" });
    }

    pc.onicecandidate = (ev) => {
      if (ev.candidate) {
        sendSignal({
          kind: "ice",
          from: persona.clientId,
          to: remoteClientId,
          candidate: ev.candidate.toJSON(),
        });
      }
    };

    pc.ontrack = (ev) => {
      const stream = ev.streams[0] ?? new MediaStream([ev.track]);
      setRemoteStreams((prev) => ({
        ...prev,
        [remoteClientId]: stream,
      }));
      attachVoiceLevelMeter(remoteClientId, stream);
    };

    pc.onconnectionstatechange = () => {
      if (
        pc.connectionState === "failed" ||
        pc.connectionState === "closed"
      ) {
        closePeerConnection(remoteClientId);
      }
    };

    return pc;
  }

  async function flushPendingIce(remoteClientId: string, pc: RTCPeerConnection) {
    const queued = pendingIceRef.current.get(remoteClientId);
    if (!queued || queued.length === 0) return;
    pendingIceRef.current.delete(remoteClientId);
    for (const cand of queued) {
      try {
        await pc.addIceCandidate(new RTCIceCandidate(cand));
      } catch {
        // Ignore stale ICE candidates
      }
    }
  }

  // Periodic Voice Activity Detection (140ms) across local & remote Analysers
  useEffect(() => {
    if (!inHuddle) return;
    const buffer = new Uint8Array(128);
    const interval = window.setInterval(() => {
      const nextSpeaking: Record<string, boolean> = {};
      analysersRef.current.forEach((analyser, cid) => {
        if (cid === persona.clientId && isMutedRef.current) {
          nextSpeaking[cid] = false;
          return;
        }
        analyser.getByteTimeDomainData(buffer);
        let sumSq = 0;
        for (let i = 0; i < buffer.length; i++) {
          const norm = (buffer[i] - 128) / 128;
          sumSq += norm * norm;
        }
        const rms = Math.sqrt(sumSq / buffer.length);
        nextSpeaking[cid] = rms > 0.022;
      });
      setSpeakingMap(nextSpeaking);
    }, 140);

    return () => {
      window.clearInterval(interval);
    };
  }, [inHuddle, persona.clientId]);

  // Dedicated Supabase Realtime Huddle Presence & WebRTC Signaling Channel
  useEffect(() => {
    let cancelled = false;
    let activeChannel: ReturnType<typeof supabase.channel> | null = null;
    const topicName = `memo-huddle:${boardId}`;

    async function setupHuddleChannel() {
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
          const rawState = channel.presenceState<HuddleParticipant>();
          const activeHuddlePeers: Record<string, HuddleParticipant> = {};

          Object.entries(rawState).forEach(([key, list]) => {
            const first = list?.[0];
            if (first && first.inHuddle) {
              activeHuddlePeers[key] = first;
            }
          });

          setParticipants(activeHuddlePeers);

          if (!inHuddleRef.current) return;

          // Prune closed/departed peers
          Array.from(pcsRef.current.keys()).forEach((remoteId) => {
            if (!activeHuddlePeers[remoteId]) {
              closePeerConnection(remoteId);
            }
          });

          // Deterministic glare-free mesh offer initiation (`localId < remoteId` initiates)
          Object.keys(activeHuddlePeers).forEach((remoteId) => {
            if (remoteId === persona.clientId) return;
            if (
              persona.clientId < remoteId &&
              !offeredPeersRef.current.has(remoteId)
            ) {
              offeredPeersRef.current.add(remoteId);
              const pc = getOrCreatePeerConnection(remoteId);
              void pc
                .createOffer()
                .then(async (offer) => {
                  await pc.setLocalDescription(offer);
                  sendSignal({
                    kind: "offer",
                    from: persona.clientId,
                    to: remoteId,
                    sdp: offer,
                  });
                })
                .catch(() => {
                  offeredPeersRef.current.delete(remoteId);
                });
            }
          });
        })
        .on("broadcast", { event: "huddle_signal" }, ({ payload }) => {
          if (cancelled || !inHuddleRef.current) return;
          const sig = payload as SignalPayload | undefined;
          if (!sig || sig.to !== persona.clientId || sig.from === persona.clientId) {
            return;
          }

          if (sig.kind === "offer" && sig.sdp) {
            const pc = getOrCreatePeerConnection(sig.from);
            const offerSdp = sig.sdp;
            void (async () => {
              try {
                await pc.setRemoteDescription(
                  new RTCSessionDescription(offerSdp)
                );
                await flushPendingIce(sig.from, pc);
                const answer = await pc.createAnswer();
                await pc.setLocalDescription(answer);
                sendSignal({
                  kind: "answer",
                  from: persona.clientId,
                  to: sig.from,
                  sdp: answer,
                });
              } catch {
                // Ignore transient negotiation race
              }
            })();
          } else if (sig.kind === "answer" && sig.sdp) {
            const pc = pcsRef.current.get(sig.from);
            const answerSdp = sig.sdp;
            if (pc) {
              void (async () => {
                try {
                  await pc.setRemoteDescription(
                    new RTCSessionDescription(answerSdp)
                  );
                  await flushPendingIce(sig.from, pc);
                } catch {
                  // Ignore duplicate answer
                }
              })();
            }
          } else if (sig.kind === "ice" && sig.candidate) {
            const pc = pcsRef.current.get(sig.from);
            if (pc && pc.remoteDescription) {
              void pc
                .addIceCandidate(new RTCIceCandidate(sig.candidate))
                .catch(() => {});
            } else {
              const list = pendingIceRef.current.get(sig.from) ?? [];
              list.push(sig.candidate);
              pendingIceRef.current.set(sig.from, list);
            }
          }
        })
        .subscribe((status) => {
          if (cancelled) return;
          isChannelJoinedRef.current = status === "SUBSCRIBED";
          if (status === "SUBSCRIBED" && inHuddleRef.current) {
            void channel.track({
              clientId: persona.clientId,
              userId: persona.userId,
              name: persona.name,
              color: persona.color,
              avatarUrl,
              inHuddle: true,
              muted: isMutedRef.current,
              listenOnly: listenOnlyRef.current,
            } satisfies HuddleParticipant);
          }
        });
    }

    void setupHuddleChannel();

    return () => {
      cancelled = true;
      isChannelJoinedRef.current = false;
      inHuddleRef.current = false;
      closeAllPeerConnections();
      if (localStreamRef.current) {
        localStreamRef.current.getTracks().forEach((t) => t.stop());
        localStreamRef.current = null;
      }
      if (audioCtxRef.current && audioCtxRef.current.state !== "closed") {
        void audioCtxRef.current.close().catch(() => {});
        audioCtxRef.current = null;
      }
      channelRef.current = null;
      if (activeChannel) {
        void supabase.removeChannel(activeChannel);
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [boardId, persona.clientId, supabase]);

  async function syncMyPresence(
    active: boolean,
    muted: boolean,
    isListenOnly: boolean
  ) {
    const ch = channelRef.current;
    if (!ch || !isChannelJoinedRef.current) return;
    if (!active) {
      await ch.untrack();
      return;
    }
    await ch.track({
      clientId: persona.clientId,
      userId: persona.userId,
      name: persona.name,
      color: persona.color,
      avatarUrl,
      inHuddle: true,
      muted,
      listenOnly: isListenOnly,
    } satisfies HuddleParticipant);
  }

  async function handleJoinHuddle() {
    if (joining || inHuddle) return;
    setJoining(true);
    setStatusNotice(null);

    let acquiredStream: MediaStream | null = null;
    let fallbackListenOnly = false;

    if (
      typeof navigator !== "undefined" &&
      navigator.mediaDevices &&
      typeof navigator.mediaDevices.getUserMedia === "function"
    ) {
      try {
        acquiredStream = await navigator.mediaDevices.getUserMedia({
          audio: {
            echoCancellation: true,
            noiseSuppression: true,
            autoGainControl: true,
          },
          video: false,
        });
      } catch {
        fallbackListenOnly = true;
        setStatusNotice(
          "Microphone unavailable or denied — joined in Listen-Only mode."
        );
      }
    } else {
      fallbackListenOnly = true;
      setStatusNotice(
        "Non-HTTPS browser detected — joined in Listen-Only mode (use localhost/HTTPS for microphone)."
      );
    }

    localStreamRef.current = acquiredStream;
    inHuddleRef.current = true;
    isMutedRef.current = fallbackListenOnly;
    listenOnlyRef.current = fallbackListenOnly;

    setInHuddle(true);
    setIsMuted(fallbackListenOnly);
    setListenOnly(fallbackListenOnly);
    setPopoverOpen(true);
    setJoining(false);

    if (acquiredStream) {
      attachVoiceLevelMeter(persona.clientId, acquiredStream);
    }

    await syncMyPresence(true, fallbackListenOnly, fallbackListenOnly);
  }

  async function handleLeaveHuddle() {
    inHuddleRef.current = false;
    setInHuddle(false);
    setPopoverOpen(false);
    setStatusNotice(null);
    setSpeakingMap({});

    closeAllPeerConnections();
    analysersRef.current.clear();

    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach((t) => t.stop());
      localStreamRef.current = null;
    }

    await syncMyPresence(false, false, false);
  }

  async function handleToggleMute() {
    if (listenOnly) return;
    const nextMuted = !isMuted;
    isMutedRef.current = nextMuted;
    setIsMuted(nextMuted);
    if (localStreamRef.current) {
      localStreamRef.current.getAudioTracks().forEach((t) => {
        t.enabled = !nextMuted;
      });
    }
    await syncMyPresence(true, nextMuted, false);
  }

  useImperativeHandle(ref, () => ({
    triggerHuddle: () => {
      if (inHuddleRef.current) {
        setPopoverOpen((v) => !v);
      } else {
        void handleJoinHuddle();
      }
    },
  }));

  const activeList = Object.values(participants);
  const activeCount = inHuddle
    ? Math.max(1, activeList.length)
    : activeList.length;

  return (
    <div className="relative flex items-center">
      {/* Hidden WebRTC Remote Audio Renderers */}
      {Object.entries(remoteStreams).map(([peerId, stream]) => (
        <RemoteAudioPlayer
          key={peerId}
          stream={stream}
          deafened={isDeafened}
        />
      ))}

      {/* Top Bar Trigger Pill */}
      {!inHuddle ? (
        <button
          type="button"
          disabled={joining}
          onClick={() => void handleJoinHuddle()}
          title="Live Voice Huddle (WebRTC Audio)"
          className={`h-8 rounded-[7px] text-xs font-semibold items-center justify-center gap-1.5 transition cursor-pointer shrink-0 ${
            activeCount > 0
              ? "inline-flex px-2.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-300"
              : "hidden sm:inline-flex w-8 text-[#1c1c1e] hover:bg-[#f2f2f3]"
          }`}
        >
          {joining ? (
            <Loader2 className="w-4 h-4 animate-spin text-emerald-600" />
          ) : activeCount > 0 ? (
            <>
              <span className="relative flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-600" />
              </span>
              <span className="hidden lg:inline">{activeCount} Huddle</span>
            </>
          ) : (
            <Headphones className="w-[17px] h-[17px] text-[#1c1c1e]" />
          )}
        </button>
      ) : (
        <div className="inline-flex items-center rounded-[8px] bg-emerald-600 text-white h-8 px-1 sm:px-1.5 gap-0.5 sm:gap-1 shadow-xs shrink-0">
          <button
            type="button"
            onClick={() => setPopoverOpen((v) => !v)}
            className="px-1 sm:px-1.5 py-0.5 rounded-[6px] hover:bg-emerald-700 text-xs font-bold inline-flex items-center gap-1 sm:gap-1.5 cursor-pointer"
          >
            <Radio
              className={`w-3.5 h-3.5 shrink-0 ${
                speakingMap[persona.clientId] ? "animate-pulse text-[#ffd02f]" : ""
              }`}
            />
            <span>
              {activeCount}
              <span className="hidden sm:inline"> Live</span>
            </span>
          </button>

          <button
            type="button"
            disabled={listenOnly}
            onClick={() => void handleToggleMute()}
            title={
              listenOnly
                ? "Listen-Only Mode (No Microphone)"
                : isMuted
                  ? "Unmute Microphone"
                  : "Mute Microphone"
            }
            className={`w-6 h-6 rounded-[6px] flex items-center justify-center transition cursor-pointer ${
              isMuted || listenOnly
                ? "bg-rose-500 hover:bg-rose-600 text-white"
                : "bg-emerald-700 hover:bg-emerald-800 text-white"
            }`}
          >
            {isMuted || listenOnly ? (
              <MicOff className="w-3.5 h-3.5" />
            ) : (
              <Mic className="w-3.5 h-3.5" />
            )}
          </button>

          <button
            type="button"
            onClick={() => void handleLeaveHuddle()}
            title="Leave Voice Huddle"
            className="w-6 h-6 rounded-[6px] bg-rose-600 hover:bg-rose-700 text-white flex items-center justify-center cursor-pointer"
          >
            <PhoneOff className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Expanded Huddle Participants & Controls — Portaled to body so it is never clipped or covered by Left Toolbar */}
      {typeof document !== "undefined" &&
        createPortal(
          <AnimatePresence>
            {inHuddle && popoverOpen && (
              <>
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.14 }}
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    setPopoverOpen(false);
                  }}
                  className="sm:hidden fixed inset-0 z-40 bg-black/25"
                />
                <motion.div
                  initial={{ opacity: 0, y: 16, scale: 0.98 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: 12, scale: 0.98 }}
                  transition={{ type: "spring", stiffness: 480, damping: 32 }}
                  onPointerDown={(e) => e.stopPropagation()}
                  onWheel={(e) => e.stopPropagation()}
                  className="fixed inset-x-2 bottom-2 sm:inset-x-auto sm:bottom-auto sm:top-15 sm:right-3 z-50 sm:w-80 max-h-[72dvh] overflow-y-auto rounded-[18px] sm:rounded-[16px] bg-white border border-[#e4e4e0] shadow-[0_16px_48px_rgba(0,0,0,0.22)] sm:shadow-[0_14px_40px_rgba(15,23,42,0.16)] p-4 text-xs space-y-3 select-text"
                >
                  <div className="sm:hidden w-10 h-1 rounded-full bg-[#dcdcd8] mx-auto -mt-1.5 mb-1" />
                  <div className="flex items-center justify-between gap-2 border-b border-[#ecece8] pb-2.5">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse shrink-0" />
                      <div className="min-w-0">
                        <p className="font-bold text-[#1c1c1e] truncate">
                          Live Voice Huddle (WebRTC)
                        </p>
                        <p className="text-[11px] text-[#656871] truncate">
                          Encrypted P2P audio with collaborators
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setPopoverOpen(false)}
                      title="Close"
                      className="w-7 h-7 rounded-full hover:bg-[#f2f2f0] flex items-center justify-center text-[#656871] shrink-0 cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>

                  {statusNotice && (
                    <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-[11px] leading-snug">
                      {statusNotice}
                    </div>
                  )}

                  {/* Participants List */}
                  <div className="space-y-2 max-h-48 overflow-y-auto">
                    {(activeList.length > 0
                      ? activeList
                      : [
                          {
                            clientId: persona.clientId,
                            userId: persona.userId,
                            name: persona.name,
                            color: persona.color,
                            avatarUrl,
                            inHuddle: true,
                            muted: isMuted,
                            listenOnly,
                          },
                        ]
                    ).map((p) => {
                      const isMe = p.clientId === persona.clientId;
                      const speaking = Boolean(speakingMap[p.clientId]);
                      const connectedAudio =
                        isMe || Boolean(remoteStreams[p.clientId]);

                      return (
                        <div
                          key={p.clientId}
                          className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-[#fafaf9] border border-[#ecece9]"
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <div
                              className={`relative w-8 h-8 rounded-full text-white text-xs font-bold flex items-center justify-center shrink-0 transition ${
                                speaking
                                  ? "ring-3 ring-emerald-500 scale-105"
                                  : "ring-1 ring-white"
                              }`}
                              style={{ backgroundColor: p.color }}
                            >
                              {p.avatarUrl ? (
                                /* eslint-disable-next-line @next/next/no-img-element */
                                <img
                                  src={p.avatarUrl}
                                  alt={p.name}
                                  referrerPolicy="no-referrer"
                                  className="w-full h-full rounded-full object-cover"
                                />
                              ) : (
                                p.name[0]?.toUpperCase()
                              )}
                            </div>
                            <div className="min-w-0">
                              <p className="font-semibold text-[#1c1c1e] truncate">
                                {p.name} {isMe ? "(You)" : ""}
                              </p>
                              <p className="text-[11px] text-[#656871]">
                                {p.listenOnly
                                  ? "Listen-only"
                                  : speaking
                                    ? "Speaking..."
                                    : connectedAudio
                                      ? "Connected"
                                      : "Connecting WebRTC..."}
                              </p>
                            </div>
                          </div>

                          <div className="shrink-0">
                            {p.muted || p.listenOnly ? (
                              <span className="p-1.5 rounded-lg bg-rose-100 text-rose-600 inline-flex">
                                <MicOff className="w-3.5 h-3.5" />
                              </span>
                            ) : (
                              <span
                                className={`p-1.5 rounded-lg inline-flex ${
                                  speaking
                                    ? "bg-emerald-100 text-emerald-700"
                                    : "bg-[#f2f2f0] text-[#555861]"
                                }`}
                              >
                                <Volume2 className="w-3.5 h-3.5" />
                              </span>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Bottom Controls */}
                  <div className="pt-2.5 border-t border-[#ecece8] flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        disabled={listenOnly}
                        onClick={() => void handleToggleMute()}
                        className={`h-9 sm:h-8 px-3 rounded-xl font-semibold inline-flex items-center gap-1.5 transition cursor-pointer disabled:opacity-50 ${
                          isMuted
                            ? "bg-rose-100 text-rose-700 hover:bg-rose-200"
                            : "bg-[#f2f2f3] text-[#1c1c1e] hover:bg-[#e5e5e8]"
                        }`}
                      >
                        {isMuted ? (
                          <>
                            <MicOff className="w-3.5 h-3.5" />
                            <span>Unmute</span>
                          </>
                        ) : (
                          <>
                            <Mic className="w-3.5 h-3.5" />
                            <span>Mute</span>
                          </>
                        )}
                      </button>

                      <button
                        type="button"
                        onClick={() => setIsDeafened((d) => !d)}
                        title={
                          isDeafened
                            ? "Unmute teammate audio"
                            : "Deafen Huddle speaker"
                        }
                        className={`w-9 h-9 sm:w-8 sm:h-8 rounded-xl flex items-center justify-center transition cursor-pointer ${
                          isDeafened
                            ? "bg-amber-100 text-amber-800"
                            : "bg-[#f2f2f3] text-[#1c1c1e] hover:bg-[#e5e5e8]"
                        }`}
                      >
                        {isDeafened ? (
                          <HeadphoneOff className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
                        ) : (
                          <Headphones className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
                        )}
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={() => void handleLeaveHuddle()}
                      className="h-9 sm:h-8 px-3.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <PhoneOff className="w-3.5 h-3.5" />
                      <span>Leave</span>
                    </button>
                  </div>
                </motion.div>
              </>
            )}
          </AnimatePresence>,
          document.body
        )}
    </div>
  );
}
