"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { createClient } from "@/lib/supabase/client";
import type { CanvasWidget } from "@/types/memo";
import {
  Award,
  Check,
  Clock,
  Eye,
  EyeOff,
  Minus,
  Plus,
  RotateCcw,
  Sparkles,
  Target,
  Users,
  Vote,
  X,
} from "lucide-react";

const POKER_DECK = ["0", "1", "2", "3", "5", "8", "13", "21", "?", "☕"] as const;
const NUMERIC_FIB = [0, 1, 2, 3, 5, 8, 13, 21];

export interface BlindVoteSession {
  id: string;
  hostClientId: string;
  hostName: string;
  votesPerUser: number;
  targetFilter: "sticky" | "all";
  endsAt: number;
  status: "voting" | "revealed";
  // Map of clientId -> Record<widgetId, count>
  ballots: Record<string, Record<string, number>>;
}

export interface PokerSession {
  id: string;
  hostClientId: string;
  storyTitle: string;
  targetWidgetId: string | null;
  status: "estimating" | "revealed";
  // Map of clientId -> { name, color, card }
  picks: Record<string, { name: string; color: string; card: string }>;
}

type WorkshopBroadcastEvent =
  | { kind: "vote_state"; session: BlindVoteSession | null }
  | {
      kind: "vote_ballot";
      sessionId: string;
      clientId: string;
      ballot: Record<string, number>;
    }
  | { kind: "poker_state"; session: PokerSession | null }
  | {
      kind: "poker_pick";
      sessionId: string;
      clientId: string;
      name: string;
      color: string;
      card: string;
    };

interface WorkshopSuiteModalProps {
  open: boolean;
  initialTab?: "voting" | "poker";
  boardId: string;
  persona: {
    clientId: string;
    name: string;
    color: string;
  };
  widgets: CanvasWidget[];
  canEdit: boolean;
  onFocusWidget: (widgetId: string) => void;
  onApplyVotesToCanvas: (votesByWidgetId: Record<string, number>) => void;
  onSaveStoryPointsToWidget: (widgetId: string, points: string) => void;
  onActiveBadgeChange?: (badge: string | null) => void;
  onClose: () => void;
}

function closestFibonacci(avg: number): number {
  let best = NUMERIC_FIB[0];
  let bestDiff = Math.abs(avg - best);
  for (const n of NUMERIC_FIB) {
    const d = Math.abs(avg - n);
    if (d < bestDiff) {
      best = n;
      bestDiff = d;
    }
  }
  return best;
}

export default function WorkshopSuiteModal({
  open,
  initialTab = "voting",
  boardId,
  persona,
  widgets,
  canEdit,
  onFocusWidget,
  onApplyVotesToCanvas,
  onSaveStoryPointsToWidget,
  onActiveBadgeChange,
  onClose,
}: WorkshopSuiteModalProps) {
  const supabase = useMemo(() => createClient(), []);
  const [tab, setTab] = useState<"voting" | "poker">(initialTab);

  // Blind Dot-Voting state
  const [votesPerUserCfg, setVotesPerUserCfg] = useState(5);
  const [durationMinCfg, setDurationMinCfg] = useState(3);
  const [targetFilterCfg, setTargetFilterCfg] = useState<"sticky" | "all">(
    "sticky"
  );
  const [voteSession, setVoteSession] = useState<BlindVoteSession | null>(null);
  const [remainingSec, setRemainingSec] = useState<number>(0);

  // Planning Poker state
  const [storyDraft, setStoryDraft] = useState("");
  const [pokerTargetWidgetId, setPokerTargetWidgetId] = useState<string>("");
  const [pokerSession, setPokerSession] = useState<PokerSession | null>(null);

  const channelRef = useRef<ReturnType<typeof supabase.channel> | null>(null);
  const isJoinedRef = useRef(false);

  // Subscribe to realtime workshop channel per board
  useEffect(() => {
    const ch = supabase.channel(`memo-workshop:${boardId}`, {
      config: { broadcast: { self: false } },
    });
    channelRef.current = ch;

    ch.on("broadcast", { event: "workshop_evt" }, ({ payload }) => {
      const evt = payload as WorkshopBroadcastEvent | undefined;
      if (!evt) return;

      if (evt.kind === "vote_state") {
        setVoteSession(evt.session);
      } else if (evt.kind === "vote_ballot") {
        setVoteSession((prev) => {
          if (!prev || prev.id !== evt.sessionId) return prev;
          return {
            ...prev,
            ballots: {
              ...prev.ballots,
              [evt.clientId]: evt.ballot,
            },
          };
        });
      } else if (evt.kind === "poker_state") {
        setPokerSession(evt.session);
      } else if (evt.kind === "poker_pick") {
        setPokerSession((prev) => {
          if (!prev || prev.id !== evt.sessionId) return prev;
          return {
            ...prev,
            picks: {
              ...prev.picks,
              [evt.clientId]: {
                name: evt.name,
                color: evt.color,
                card: evt.card,
              },
            },
          };
        });
      }
    }).subscribe((status) => {
      isJoinedRef.current = status === "SUBSCRIBED";
    });

    return () => {
      isJoinedRef.current = false;
      channelRef.current = null;
      void supabase.removeChannel(ch);
    };
  }, [boardId, supabase]);

  function broadcastEvent(evt: WorkshopBroadcastEvent) {
    if (!channelRef.current || !isJoinedRef.current) return;
    void channelRef.current.send({
      type: "broadcast",
      event: "workshop_evt",
      payload: evt,
    });
  }

  // Countdown tick for active Blind Dot-Voting session
  useEffect(() => {
    if (!voteSession || voteSession.status !== "voting") return;
    const tick = () => {
      const rem = Math.max(
        0,
        Math.ceil((voteSession.endsAt - Date.now()) / 1000)
      );
      setRemainingSec(rem);
      if (rem === 0 && voteSession.hostClientId === persona.clientId) {
        const revealed: BlindVoteSession = {
          ...voteSession,
          status: "revealed",
        };
        setVoteSession(revealed);
        broadcastEvent({ kind: "vote_state", session: revealed });
      }
    };
    tick();
    const id = window.setInterval(tick, 1000);
    return () => window.clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [voteSession?.id, voteSession?.status, voteSession?.endsAt, persona.clientId]);

  // Notify parent Top Bar badge when a live workshop session is active
  useEffect(() => {
    if (!onActiveBadgeChange) return;
    if (voteSession?.status === "voting") {
      onActiveBadgeChange("Voting Live");
    } else if (pokerSession?.status === "estimating") {
      onActiveBadgeChange("Poker Live");
    } else {
      onActiveBadgeChange(null);
    }
  }, [voteSession?.status, pokerSession?.status, onActiveBadgeChange]);

  const votableWidgets = useMemo(() => {
    const filter = voteSession?.targetFilter ?? targetFilterCfg;
    return widgets.filter((w) => {
      if (w.style.hidden) return false;
      if (filter === "sticky") return w.type === "sticky";
      return (
        w.type === "sticky" ||
        w.type === "shape" ||
        w.type === "frame" ||
        w.type === "doc" ||
        w.type === "kanban" ||
        w.type === "table"
      );
    });
  }, [widgets, voteSession?.targetFilter, targetFilterCfg]);

  const myBallot = useMemo(
    () => voteSession?.ballots[persona.clientId] ?? {},
    [voteSession, persona.clientId]
  );

  const myUsedVotes = useMemo(
    () => Object.values(myBallot).reduce((acc, n) => acc + n, 0),
    [myBallot]
  );

  const revealedRanking = useMemo(() => {
    if (!voteSession || voteSession.status !== "revealed") return [];
    const totals: Record<string, number> = {};
    for (const ballot of Object.values(voteSession.ballots)) {
      for (const [wId, count] of Object.entries(ballot)) {
        totals[wId] = (totals[wId] ?? 0) + count;
      }
    }
    const wMap = new Map(widgets.map((w) => [w.id, w]));
    return Object.entries(totals)
      .filter(([, count]) => count > 0)
      .map(([wId, count]) => ({
        widgetId: wId,
        widget: wMap.get(wId),
        votes: count,
      }))
      .sort((a, b) => b.votes - a.votes);
  }, [voteSession, widgets]);

  function handleStartVoting() {
    const session: BlindVoteSession = {
      id: `${Date.now()}`,
      hostClientId: persona.clientId,
      hostName: persona.name,
      votesPerUser: votesPerUserCfg,
      targetFilter: targetFilterCfg,
      endsAt: Date.now() + durationMinCfg * 60 * 1000,
      status: "voting",
      ballots: {},
    };
    setVoteSession(session);
    broadcastEvent({ kind: "vote_state", session });
  }

  function handleAdjustVote(widgetId: string, delta: 1 | -1) {
    if (!voteSession || voteSession.status !== "voting") return;
    const cur = myBallot[widgetId] ?? 0;
    if (delta === 1 && myUsedVotes >= voteSession.votesPerUser) return;
    if (delta === -1 && cur <= 0) return;

    const nextCount = Math.max(0, cur + delta);
    const nextBallot = { ...myBallot };
    if (nextCount === 0) delete nextBallot[widgetId];
    else nextBallot[widgetId] = nextCount;

    setVoteSession((prev) =>
      prev
        ? {
            ...prev,
            ballots: {
              ...prev.ballots,
              [persona.clientId]: nextBallot,
            },
          }
        : prev
    );
    broadcastEvent({
      kind: "vote_ballot",
      sessionId: voteSession.id,
      clientId: persona.clientId,
      ballot: nextBallot,
    });
  }

  function handleRevealVoting() {
    if (!voteSession) return;
    const revealed: BlindVoteSession = { ...voteSession, status: "revealed" };
    setVoteSession(revealed);
    broadcastEvent({ kind: "vote_state", session: revealed });
  }

  function handleEndVoting() {
    setVoteSession(null);
    broadcastEvent({ kind: "vote_state", session: null });
  }

  // Planning Poker actions
  function handleStartPoker() {
    const linkedWidget = pokerTargetWidgetId
      ? widgets.find((w) => w.id === pokerTargetWidgetId)
      : null;
    const title =
      storyDraft.trim() ||
      linkedWidget?.content?.trim().slice(0, 80) ||
      "Estimate current user story";
    const session: PokerSession = {
      id: `${Date.now()}`,
      hostClientId: persona.clientId,
      storyTitle: title,
      targetWidgetId: linkedWidget?.id ?? null,
      status: "estimating",
      picks: {},
    };
    setPokerSession(session);
    broadcastEvent({ kind: "poker_state", session });
  }

  function handlePickPokerCard(card: string) {
    if (!pokerSession || pokerSession.status !== "estimating") return;
    setPokerSession((prev) =>
      prev
        ? {
            ...prev,
            picks: {
              ...prev.picks,
              [persona.clientId]: {
                name: persona.name,
                color: persona.color,
                card,
              },
            },
          }
        : prev
    );
    broadcastEvent({
      kind: "poker_pick",
      sessionId: pokerSession.id,
      clientId: persona.clientId,
      name: persona.name,
      color: persona.color,
      card,
    });
  }

  function handleRevealPoker() {
    if (!pokerSession) return;
    const revealed: PokerSession = { ...pokerSession, status: "revealed" };
    setPokerSession(revealed);
    broadcastEvent({ kind: "poker_state", session: revealed });
  }

  function handleResetPokerRound() {
    if (!pokerSession) return;
    const next: PokerSession = {
      ...pokerSession,
      id: `${Date.now()}`,
      status: "estimating",
      picks: {},
    };
    setPokerSession(next);
    broadcastEvent({ kind: "poker_state", session: next });
  }

  const pokerStats = useMemo(() => {
    if (!pokerSession || pokerSession.status !== "revealed") return null;
    const entries = Object.values(pokerSession.picks);
    const nums = entries
      .map((e) => Number(e.card))
      .filter((n) => Number.isFinite(n));
    if (nums.length === 0) {
      return { avg: null, recommended: null, consensus: false };
    }
    const avg = nums.reduce((a, b) => a + b, 0) / nums.length;
    const recommended = closestFibonacci(avg);
    const consensus = nums.length >= 2 && nums.every((n) => n === nums[0]);
    return {
      avg: Math.round(avg * 10) / 10,
      recommended,
      consensus,
    };
  }, [pokerSession]);

  if (!open) return null;

  const myPokerCard = pokerSession?.picks[persona.clientId]?.card ?? null;
  const stickyOptions = widgets.filter(
    (w) => !w.style.hidden && (w.type === "sticky" || w.type === "shape")
  );

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onPointerDown={(e) => {
          e.stopPropagation();
          if (e.target === e.currentTarget) onClose();
        }}
        className="fixed inset-0 z-50 bg-black/35 backdrop-blur-2xs flex items-end sm:items-center justify-center p-2 sm:p-4"
      >
        <motion.div
          initial={{ opacity: 0, y: 16, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 12, scale: 0.98 }}
          transition={{ type: "spring", stiffness: 460, damping: 32 }}
          onPointerDown={(e) => e.stopPropagation()}
          onWheel={(e) => e.stopPropagation()}
          className="w-full max-w-xl max-h-[86dvh] rounded-2xl bg-white border border-[#e4e4e0] shadow-2xl flex flex-col overflow-hidden"
        >
          {/* Header */}
          <div className="px-4 py-3 border-b border-[#ecece9] bg-[#fafaf9] flex items-center justify-between gap-2 shrink-0">
            <div className="flex items-center gap-2">
              <span className="w-7 h-7 rounded-lg bg-[#eef2ff] text-[#3859ff] flex items-center justify-center">
                <Vote className="w-4 h-4" />
              </span>
              <div>
                <h2 className="text-sm font-semibold text-[#1c1c1e]">
                  Workshop Suite
                </h2>
                <p className="text-[11px] text-[#656871]">
                  Live Blind Dot-Voting &amp; Agile Planning Poker
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="w-7 h-7 rounded-lg hover:bg-[#eeeeeb] text-[#656871] flex items-center justify-center cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Mode Tabs */}
          <div className="px-4 pt-3 pb-2 border-b border-[#ecece9] flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => setTab("voting")}
              className={`flex-1 h-8 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition cursor-pointer ${
                tab === "voting"
                  ? "bg-[#1c1c1e] text-white"
                  : "bg-[#f4f4f2] text-[#555861] hover:bg-[#eaeae7]"
              }`}
            >
              <Vote className="w-3.5 h-3.5" />
              <span>Blind Dot-Voting</span>
              {voteSession?.status === "voting" && (
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
              )}
            </button>
            <button
              type="button"
              onClick={() => setTab("poker")}
              className={`flex-1 h-8 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition cursor-pointer ${
                tab === "poker"
                  ? "bg-[#1c1c1e] text-white"
                  : "bg-[#f4f4f2] text-[#555861] hover:bg-[#eaeae7]"
              }`}
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>Planning Poker</span>
              {pokerSession?.status === "estimating" && (
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
              )}
            </button>
          </div>

          {/* Body */}
          <div className="flex-1 overflow-y-auto p-4 space-y-4 text-xs">
            {tab === "voting" ? (
              !voteSession ? (
                <div className="space-y-4">
                  <div className="p-3.5 rounded-xl bg-[#f8f9fc] border border-[#e6e9f5] space-y-1">
                    <p className="font-semibold text-[#1c1c1e]">
                      Start a Blind Dot-Voting Session
                    </p>
                    <p className="text-[11.5px] text-[#555861] leading-relaxed">
                      Every participant votes privately so no one is biased by
                      others. When the timer finishes or you click Reveal, top
                      ideas are automatically ranked.
                    </p>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div className="space-y-1.5">
                      <label className="text-[11px] font-semibold text-[#555861]">
                        Votes / person
                      </label>
                      <div className="flex gap-1">
                        {[3, 5, 8].map((n) => (
                          <button
                            key={n}
                            type="button"
                            onClick={() => setVotesPerUserCfg(n)}
                            className={`flex-1 h-8 rounded-lg border font-semibold cursor-pointer ${
                              votesPerUserCfg === n
                                ? "bg-[#eef2ff] border-[#3859ff] text-[#3859ff]"
                                : "bg-white border-[#e4e4e0] text-[#555861]"
                            }`}
                          >
                            {n}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <label className="text-[11px] font-semibold text-[#555861]">
                        Duration
                      </label>
                      <div className="flex gap-1">
                        {[2, 3, 5].map((m) => (
                          <button
                            key={m}
                            type="button"
                            onClick={() => setDurationMinCfg(m)}
                            className={`flex-1 h-8 rounded-lg border font-semibold cursor-pointer ${
                              durationMinCfg === m
                                ? "bg-[#eef2ff] border-[#3859ff] text-[#3859ff]"
                                : "bg-white border-[#e4e4e0] text-[#555861]"
                            }`}
                          >
                            {m}m
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <label className="text-[11px] font-semibold text-[#555861]">
                        Eligible objects
                      </label>
                      <select
                        value={targetFilterCfg}
                        onChange={(e) =>
                          setTargetFilterCfg(
                            e.target.value as "sticky" | "all"
                          )
                        }
                        className="w-full h-8 px-2 rounded-lg border border-[#e4e4e0] bg-white font-medium text-[#1c1c1e]"
                      >
                        <option value="sticky">Sticky notes only</option>
                        <option value="all">All cards &amp; frames</option>
                      </select>
                    </div>
                  </div>

                  <div className="flex items-center justify-between pt-1">
                    <span className="text-[11px] text-[#656871]">
                      {votableWidgets.length} eligible items on current page
                    </span>
                    <button
                      type="button"
                      disabled={votableWidgets.length === 0}
                      onClick={handleStartVoting}
                      className="h-9 px-4 rounded-xl bg-[#3859ff] hover:bg-[#2a47e5] disabled:opacity-45 text-white font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Vote className="w-3.5 h-3.5" />
                      <span>Start Blind Voting</span>
                    </button>
                  </div>
                </div>
              ) : voteSession.status === "voting" ? (
                <div className="space-y-3">
                  <div className="p-3 rounded-xl bg-[#eef2ff] border border-[#c7d4ff] flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <EyeOff className="w-4 h-4 text-[#3859ff]" />
                      <div>
                        <p className="font-semibold text-[#1c1c1e]">
                          Blind voting in progress
                        </p>
                        <p className="text-[11px] text-[#555861]">
                          You have{" "}
                          <strong>
                            {voteSession.votesPerUser - myUsedVotes}
                          </strong>{" "}
                          of {voteSession.votesPerUser} votes remaining
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="px-2.5 py-1 rounded-lg bg-white border border-[#c7d4ff] font-mono font-bold text-[#1c1c1e] inline-flex items-center gap-1">
                        <Clock className="w-3 h-3 text-[#3859ff]" />
                        {Math.floor(remainingSec / 60)}:
                        {String(remainingSec % 60).padStart(2, "0")}
                      </span>
                      <button
                        type="button"
                        onClick={handleRevealVoting}
                        className="h-8 px-3 rounded-lg bg-[#1c1c1e] hover:bg-black text-white font-semibold inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span>Reveal</span>
                      </button>
                    </div>
                  </div>

                  {/* Dot budget visualizer */}
                  <div className="flex items-center gap-1.5">
                    {Array.from({ length: voteSession.votesPerUser }).map(
                      (_, idx) => (
                        <span
                          key={idx}
                          className={`w-3 h-3 rounded-full transition ${
                            idx < voteSession.votesPerUser - myUsedVotes
                              ? "bg-[#3859ff]"
                              : "bg-[#e4e4e0]"
                          }`}
                        />
                      )
                    )}
                    <span className="ml-auto text-[11px] text-[#8e8e93]">
                      {Object.keys(voteSession.ballots).length} voter(s)
                      participating
                    </span>
                  </div>

                  <div className="space-y-1.5 max-h-64 overflow-y-auto pr-0.5">
                    {votableWidgets.map((w) => {
                      const myCount = myBallot[w.id] ?? 0;
                      return (
                        <div
                          key={w.id}
                          className="p-2.5 rounded-xl border border-[#ecece9] bg-white hover:border-[#c7d4ff] flex items-center justify-between gap-2"
                        >
                          <button
                            type="button"
                            onClick={() => onFocusWidget(w.id)}
                            className="flex items-center gap-2 min-w-0 flex-1 text-left cursor-pointer"
                          >
                            <span
                              style={{
                                backgroundColor: w.style.fill || "#fff9b1",
                              }}
                              className="w-4 h-4 rounded border border-black/10 shrink-0"
                            />
                            <span className="truncate font-medium text-[#1c1c1e]">
                              {w.content?.trim() || `Untitled ${w.type}`}
                            </span>
                          </button>

                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              disabled={myCount <= 0}
                              onClick={() => handleAdjustVote(w.id, -1)}
                              className="w-7 h-7 rounded-lg border border-[#e4e4e0] hover:bg-[#f4f4f2] disabled:opacity-35 flex items-center justify-center cursor-pointer"
                            >
                              <Minus className="w-3 h-3" />
                            </button>
                            <span className="w-6 text-center font-mono font-bold text-[#1c1c1e]">
                              {myCount}
                            </span>
                            <button
                              type="button"
                              disabled={myUsedVotes >= voteSession.votesPerUser}
                              onClick={() => handleAdjustVote(w.id, 1)}
                              className="w-7 h-7 rounded-lg bg-[#eef2ff] hover:bg-[#dfe6ff] text-[#3859ff] disabled:opacity-35 flex items-center justify-center cursor-pointer"
                            >
                              <Plus className="w-3 h-3" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ) : (
                /* Revealed Leaderboard */
                <div className="space-y-3">
                  <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Award className="w-4 h-4 text-emerald-700" />
                      <span className="font-semibold text-emerald-950">
                        Voting Results Revealed ({revealedRanking.length} ranked)
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={handleEndVoting}
                      className="text-[11px] font-semibold text-emerald-800 hover:underline cursor-pointer"
                    >
                      New session
                    </button>
                  </div>

                  {revealedRanking.length === 0 ? (
                    <p className="py-6 text-center text-[#8e8e93]">
                      No votes were cast during this session.
                    </p>
                  ) : (
                    <div className="space-y-1.5 max-h-60 overflow-y-auto">
                      {revealedRanking.map((row, idx) => {
                        const maxVotes = revealedRanking[0]?.votes || 1;
                        const pct = Math.round((row.votes / maxVotes) * 100);
                        return (
                          <button
                            key={row.widgetId}
                            type="button"
                            onClick={() => onFocusWidget(row.widgetId)}
                            className="w-full p-2.5 rounded-xl border border-[#ecece9] hover:border-[#3859ff] bg-white text-left space-y-1.5 transition cursor-pointer"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <div className="flex items-center gap-2 min-w-0">
                                <span
                                  className={`w-5 h-5 rounded-full text-[10.5px] font-bold flex items-center justify-center shrink-0 ${
                                    idx === 0
                                      ? "bg-amber-400 text-[#1c1c1e]"
                                      : idx === 1
                                        ? "bg-slate-200 text-slate-800"
                                        : idx === 2
                                          ? "bg-orange-200 text-orange-900"
                                          : "bg-[#f4f4f2] text-[#656871]"
                                  }`}
                                >
                                  {idx + 1}
                                </span>
                                <span className="font-semibold text-[#1c1c1e] truncate">
                                  {row.widget?.content?.trim() || "Canvas item"}
                                </span>
                              </div>
                              <span className="font-mono font-bold text-[#3859ff] shrink-0">
                                {row.votes} vote{row.votes === 1 ? "" : "s"}
                              </span>
                            </div>
                            <div className="h-1.5 rounded-full bg-[#f2f2ef] overflow-hidden">
                              <div
                                style={{ width: `${pct}%` }}
                                className="h-full bg-[#3859ff] rounded-full"
                              />
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  )}

                  {canEdit && revealedRanking.length > 0 && (
                    <div className="flex justify-end pt-1">
                      <button
                        type="button"
                        onClick={() => {
                          const map: Record<string, number> = {};
                          for (const r of revealedRanking) {
                            map[r.widgetId] = r.votes;
                          }
                          onApplyVotesToCanvas(map);
                        }}
                        className="h-8 px-3.5 rounded-lg bg-[#3859ff] hover:bg-[#2a47e5] text-white font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <Check className="w-3.5 h-3.5" />
                        <span>Apply winning votes to canvas</span>
                      </button>
                    </div>
                  )}
                </div>
              )
            ) : !pokerSession ? (
              /* Planning Poker Setup */
              <div className="space-y-3.5">
                <div className="p-3.5 rounded-xl bg-[#f8f9fc] border border-[#e6e9f5] space-y-1">
                  <p className="font-semibold text-[#1c1c1e]">
                    Agile Planning Poker (Fibonacci)
                  </p>
                  <p className="text-[11.5px] text-[#555861] leading-relaxed">
                    Pick a story from the board or type a task. Everyone selects
                    a Fibonacci card blindly, then reveal simultaneously and
                    save Story Points directly onto the card.
                  </p>
                </div>

                {stickyOptions.length > 0 && (
                  <div className="space-y-1">
                    <label className="text-[11px] font-semibold text-[#555861]">
                      Link to canvas sticky / shape (optional)
                    </label>
                    <select
                      value={pokerTargetWidgetId}
                      onChange={(e) => {
                        setPokerTargetWidgetId(e.target.value);
                        const match = stickyOptions.find(
                          (w) => w.id === e.target.value
                        );
                        if (match?.content?.trim()) {
                          setStoryDraft(match.content.trim().slice(0, 80));
                        }
                      }}
                      className="w-full h-9 px-2.5 rounded-lg border border-[#e4e4e0] bg-white text-[#1c1c1e]"
                    >
                      <option value="">— Custom story topic —</option>
                      {stickyOptions.map((w) => (
                        <option key={w.id} value={w.id}>
                          {(w.content || `Untitled ${w.type}`).slice(0, 72)}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                <div className="space-y-1">
                  <label className="text-[11px] font-semibold text-[#555861]">
                    Story / Task to estimate
                  </label>
                  <input
                    type="text"
                    value={storyDraft}
                    onKeyDown={(e) => e.stopPropagation()}
                    onChange={(e) => setStoryDraft(e.target.value)}
                    placeholder="e.g. Implement OAuth SSO login flow"
                    className="w-full h-9 px-3 rounded-lg border border-[#e4e4e0] focus:border-[#3859ff] focus:outline-none select-text"
                  />
                </div>

                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={handleStartPoker}
                    className="h-9 px-4 rounded-xl bg-[#3859ff] hover:bg-[#2a47e5] text-white font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Target className="w-3.5 h-3.5" />
                    <span>Start Poker Round</span>
                  </button>
                </div>
              </div>
            ) : (
              /* Active or Revealed Planning Poker Round */
              <div className="space-y-4">
                <div className="p-3 rounded-xl bg-[#fafaf9] border border-[#ecece9] flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-[#3859ff]">
                      Estimating Story
                    </span>
                    <p className="font-semibold text-sm text-[#1c1c1e] truncate">
                      {pokerSession.storyTitle}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    {pokerSession.status === "estimating" ? (
                      <button
                        type="button"
                        onClick={handleRevealPoker}
                        className="h-8 px-3 rounded-lg bg-[#1c1c1e] hover:bg-black text-white font-semibold inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span>Reveal</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={handleResetPokerRound}
                        className="h-8 px-3 rounded-lg bg-[#f2f2f0] hover:bg-[#e5e5e2] text-[#1c1c1e] font-semibold inline-flex items-center gap-1 cursor-pointer"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        <span>Re-vote</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        setPokerSession(null);
                        broadcastEvent({ kind: "poker_state", session: null });
                      }}
                      className="h-8 px-2.5 rounded-lg border border-[#e4e4e0] hover:bg-rose-50 text-[#656871] hover:text-rose-600 font-medium cursor-pointer"
                    >
                      End
                    </button>
                  </div>
                </div>

                {/* Participant Cards Table */}
                <div className="space-y-1.5">
                  <p className="text-[11px] font-semibold text-[#656871] inline-flex items-center gap-1">
                    <Users className="w-3.5 h-3.5" />
                    <span>
                      Picks ({Object.keys(pokerSession.picks).length})
                    </span>
                  </p>
                  {Object.keys(pokerSession.picks).length === 0 ? (
                    <div className="py-5 rounded-xl border border-dashed border-[#dcdcd8] text-center text-[#8e8e93]">
                      Pick a card below — all cards stay face-down until
                      revealed.
                    </div>
                  ) : (
                    <div className="flex flex-wrap gap-2">
                      {Object.entries(pokerSession.picks).map(([cid, pick]) => (
                        <div
                          key={cid}
                          className="w-20 p-2 rounded-xl border border-[#e4e4e0] bg-white flex flex-col items-center gap-1.5 shadow-2xs"
                        >
                          <div
                            className={`w-11 h-14 rounded-lg flex items-center justify-center font-bold text-lg transition ${
                              pokerSession.status === "revealed"
                                ? "bg-[#eef2ff] text-[#3859ff] border border-[#c7d4ff]"
                                : "bg-[#1c1c1e] text-emerald-400"
                            }`}
                          >
                            {pokerSession.status === "revealed"
                              ? pick.card
                              : "✓"}
                          </div>
                          <span className="text-[10.5px] font-medium text-[#555861] truncate max-w-full">
                            {pick.name.split(" ")[0]}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Fibonacci Deck */}
                {pokerSession.status === "estimating" && (
                  <div className="space-y-1.5">
                    <p className="text-[11px] font-semibold text-[#656871]">
                      Choose your estimate
                    </p>
                    <div className="grid grid-cols-5 gap-1.5">
                      {POKER_DECK.map((card) => (
                        <button
                          key={card}
                          type="button"
                          onClick={() => handlePickPokerCard(card)}
                          className={`h-11 rounded-xl border font-bold text-sm transition cursor-pointer ${
                            myPokerCard === card
                              ? "bg-[#3859ff] border-[#3859ff] text-white shadow-sm -translate-y-0.5"
                              : "bg-white border-[#e4e4e0] hover:border-[#3859ff] text-[#1c1c1e]"
                          }`}
                        >
                          {card}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {/* Revealed Stats + Save Story Points */}
                {pokerSession.status === "revealed" && pokerStats && (
                  <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 flex flex-wrap items-center justify-between gap-2">
                    <div className="space-y-0.5">
                      <p className="font-semibold text-emerald-950">
                        {pokerStats.avg !== null
                          ? `Average: ${pokerStats.avg} pts · Suggested: ${pokerStats.recommended} pts`
                          : "Non-numeric cards picked"}
                      </p>
                      {pokerStats.consensus && (
                        <p className="text-[11px] font-medium text-emerald-700">
                          🎉 Full team consensus reached!
                        </p>
                      )}
                    </div>
                    {canEdit &&
                      pokerSession.targetWidgetId &&
                      pokerStats.recommended !== null && (
                        <button
                          type="button"
                          onClick={() => {
                            onSaveStoryPointsToWidget(
                              pokerSession.targetWidgetId!,
                              String(pokerStats.recommended)
                            );
                            onClose();
                          }}
                          className="h-8 px-3 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white font-semibold inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Check className="w-3.5 h-3.5" />
                          <span>Save {pokerStats.recommended} pts to card</span>
                        </button>
                      )}
                  </div>
                )}
              </div>
            )}
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
}
