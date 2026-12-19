"use client";

import { useEffect, useMemo, useState } from "react";
import { motion } from "motion/react";
import { ambientAudio, type AmbientSoundKey } from "@/lib/ambient-audio";
import { generateUuid } from "@/lib/id";
import type { CanvasWidget } from "@/types/memo";
import {
  Dices,
  Headphones,
  Plus,
  Shuffle,
  Sparkles,
  Timer,
  Users,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";

interface FacilitatorKitModalProps {
  open: boolean;
  boardId: string;
  activePageId: string;
  userId: string | null;
  authorName: string;
  peerNames: string[];
  selectedStickies: CanvasWidget[];
  canEdit: boolean;
  onStartBoardTimer: (minutes: number | null) => void;
  onHighlightWidget?: (widgetId: string) => void;
  onDropTeamGroups: (widgets: CanvasWidget[], label: string) => void;
  onClose: () => void;
}

const WHEEL_COLORS = [
  "#3859ff",
  "#10b981",
  "#f59e0b",
  "#ec4899",
  "#8b5cf6",
  "#0ea5e9",
  "#14b8a6",
  "#f97316",
];

export default function FacilitatorKitModal({
  open,
  boardId,
  activePageId,
  userId,
  authorName,
  peerNames,
  selectedStickies,
  canEdit,
  onStartBoardTimer,
  onHighlightWidget,
  onDropTeamGroups,
  onClose,
}: FacilitatorKitModalProps) {
  const [tab, setTab] = useState<"wheel" | "splitter" | "ambient">("wheel");
  const [sourceMode, setSourceMode] = useState<"peers" | "stickies" | "custom">(
    selectedStickies.length >= 2 ? "stickies" : "peers"
  );
  const [customInput, setCustomInput] = useState(
    "Design Critique\nSprint Demo\nTech Debt Triage\nUser Feedback\nArchitecture Q&A"
  );
  const [wheelRotation, setWheelRotation] = useState(0);
  const [spinning, setSpinning] = useState(false);
  const [winner, setWinner] = useState<{ label: string; widgetId?: string } | null>(
    null
  );

  // Team Splitter state
  const [groupCount, setGroupCount] = useState(2);

  // Focus Ambient Soundscape state
  const [soundMode, setSoundMode] = useState<AmbientSoundKey>(() =>
    ambientAudio.getMode()
  );
  const [volume, setVolume] = useState(0.28);

  useEffect(() => {
    ambientAudio.setVolume(volume);
  }, [volume]);

  const entries = useMemo<Array<{ label: string; widgetId?: string }>>(() => {
    if (sourceMode === "stickies" && selectedStickies.length > 0) {
      return selectedStickies.slice(0, 12).map((w) => ({
        label: (w.content || "Sticky").split("\n")[0].slice(0, 32),
        widgetId: w.id,
      }));
    }
    if (sourceMode === "peers") {
      const unique = Array.from(new Set([authorName, ...peerNames].filter(Boolean)));
      if (unique.length >= 2) {
        return unique.slice(0, 12).map((name) => ({ label: name }));
      }
    }
    return customInput
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean)
      .slice(0, 12)
      .map((label) => ({ label }));
  }, [sourceMode, selectedStickies, authorName, peerNames, customInput]);

  function handleSpin() {
    if (spinning || entries.length === 0) return;
    setSpinning(true);
    setWinner(null);
    const chosenIdx = Math.floor(Math.random() * entries.length);
    const segAngle = 360 / entries.length;
    // Pointer sits at top (0 deg / 12 o'clock). Align chosen segment center to top.
    const targetOffset = 360 - (chosenIdx * segAngle + segAngle / 2);
    const extraSpins = 360 * (5 + Math.floor(Math.random() * 2));
    const baseMod = wheelRotation % 360;
    const nextRot = wheelRotation - baseMod + extraSpins + targetOffset;
    setWheelRotation(nextRot);

    window.setTimeout(() => {
      setSpinning(false);
      const picked = entries[chosenIdx];
      setWinner(picked);
      if (picked.widgetId && onHighlightWidget) {
        onHighlightWidget(picked.widgetId);
      }
    }, 3100);
  }

  function handleCreateSplitTeamsOnCanvas() {
    if (!canEdit || entries.length === 0) return;
    const shuffled = [...entries].sort(() => Math.random() - 0.5);
    const numTeams = Math.max(2, Math.min(groupCount, shuffled.length));
    const buckets: Array<Array<{ label: string }>> = Array.from(
      { length: numTeams },
      () => []
    );
    shuffled.forEach((item, idx) => {
      buckets[idx % numTeams].push(item);
    });

    const out: CanvasWidget[] = [];
    const stickyColors = ["#fff9b1", "#dcfce7", "#dbeafe", "#fce7f3", "#ede9fe"];
    let z = 1;

    buckets.forEach((members, tIdx) => {
      const frameId = generateUuid();
      const fx = tIdx * 320;
      const fy = 0;
      const fh = Math.max(220, 96 + members.length * 90);
      out.push({
        id: frameId,
        board_id: boardId,
        page_id: activePageId,
        parent_frame_id: null,
        type: "frame",
        x: fx,
        y: fy,
        width: 280,
        height: fh,
        rotation: 0,
        z_index: z++,
        content: `Team ${tIdx + 1} (${members.length})`,
        style: {
          fill: "#ffffff",
          stroke: WHEEL_COLORS[tIdx % WHEEL_COLORS.length],
          borderRadius: 16,
          framePadding: 20,
        },
        is_locked: false,
        created_by: userId,
        author_name: authorName,
      });

      members.forEach((m, mIdx) => {
        out.push({
          id: generateUuid(),
          board_id: boardId,
          page_id: activePageId,
          parent_frame_id: frameId,
          type: "sticky",
          x: fx + 24,
          y: fy + 48 + mIdx * 84,
          width: 232,
          height: 72,
          rotation: 0,
          z_index: z++,
          content: m.label,
          style: {
            fill: stickyColors[tIdx % stickyColors.length],
            textColor: "#1c1c1e",
            fontSize: 14,
          },
          is_locked: false,
          created_by: userId,
          author_name: authorName,
        });
      });
    });

    onDropTeamGroups(out, `Split into ${numTeams} random teams on canvas ✓`);
    onClose();
  }

  function handleSelectAmbient(next: AmbientSoundKey) {
    setSoundMode(next);
    ambientAudio.start(next, volume);
  }

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6">
      <div
        onClick={onClose}
        className="absolute inset-0 bg-[#191812]/50 backdrop-blur-xs"
      />
      <motion.div
        initial={{ opacity: 0, scale: 0.96, y: 10 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.96, y: 10 }}
        className="relative z-10 w-full max-w-xl max-h-[88dvh] rounded-2xl bg-white border border-[#e4e4e0] shadow-2xl overflow-hidden flex flex-col"
      >
        {/* Header */}
        <div className="px-5 py-3.5 border-b border-[#ecece9] bg-[#fafaf9] flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Dices className="w-4 h-4 text-[#3859ff]" />
            <h3 className="text-[14.5px] font-bold text-[#1c1c1e]">
              Facilitator Icebreaker &amp; Focus Kit
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="w-8 h-8 rounded-lg hover:bg-[#ecece9] flex items-center justify-center text-[#555861] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Tabs */}
        <div className="px-5 py-2.5 border-b border-[#f0f0ec]">
          <div className="inline-flex p-1 rounded-[10px] bg-[#efefec]">
            {(
              [
                { id: "wheel", label: "Spin-the-Wheel", Icon: Dices },
                { id: "splitter", label: "Team Splitter", Icon: Users },
                { id: "ambient", label: "Focus Audio & Pomodoro", Icon: Headphones },
              ] as const
            ).map(({ id, label, Icon }) => (
              <button
                key={id}
                type="button"
                onClick={() => setTab(id)}
                className={`h-7 px-2.5 rounded-[7px] text-[12px] font-semibold inline-flex items-center gap-1.5 transition cursor-pointer ${
                  tab === id
                    ? "bg-white text-[#1c1c1e] shadow-2xs"
                    : "text-[#63656e] hover:text-[#1c1c1e]"
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{label}</span>
              </button>
            ))}
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {/* Source Selector shared by Wheel & Splitter */}
          {tab !== "ambient" && (
            <div className="flex items-center gap-1.5 flex-wrap text-[11.5px]">
              <span className="font-semibold text-[#6d7078] mr-1">Source:</span>
              {(
                [
                  { id: "peers", label: `Online Team (${peerNames.length + 1})` },
                  {
                    id: "stickies",
                    label: `Selected Stickies (${selectedStickies.length})`,
                  },
                  { id: "custom", label: "Custom List" },
                ] as const
              ).map((src) => (
                <button
                  key={src.id}
                  type="button"
                  onClick={() => setSourceMode(src.id)}
                  className={`h-7 px-2.5 rounded-full border font-semibold cursor-pointer transition ${
                    sourceMode === src.id
                      ? "bg-[#1c1c1e] text-white border-[#1c1c1e]"
                      : "bg-white text-[#555861] border-[#dededc] hover:border-[#bdbcb8]"
                  }`}
                >
                  {src.label}
                </button>
              ))}
            </div>
          )}

          {tab !== "ambient" && sourceMode === "custom" && (
            <textarea
              rows={4}
              value={customInput}
              onChange={(e) => setCustomInput(e.target.value)}
              placeholder="One participant or idea per line..."
              className="w-full p-2.5 rounded-xl border border-[#dededc] text-[12px] text-[#1c1c1e] focus:outline-none focus:border-[#3859ff]"
            />
          )}

          {tab === "wheel" && (
            <div className="flex flex-col items-center gap-4">
              {/* Animated SVG Prize Wheel */}
              <div className="relative w-60 h-60 flex items-center justify-center">
                {/* Top Pointer Triangle */}
                <div className="absolute -top-2 left-1/2 -translate-x-1/2 z-20 w-0 h-0 border-l-[9px] border-l-transparent border-r-[9px] border-r-transparent border-t-[16px] border-t-[#191812] drop-shadow" />

                <svg
                  viewBox="0 0 240 240"
                  style={{
                    transform: `rotate(${wheelRotation}deg)`,
                    transition: spinning
                      ? "transform 3s cubic-bezier(0.15, 0.85, 0.2, 1)"
                      : "none",
                  }}
                  className="w-full h-full drop-shadow-md"
                >
                  {entries.map((entry, idx) => {
                    const count = Math.max(1, entries.length);
                    const angle = 360 / count;
                    const startDeg = idx * angle - 90;
                    const endDeg = startDeg + angle;
                    const startRad = (startDeg * Math.PI) / 180;
                    const endRad = (endDeg * Math.PI) / 180;
                    const r = 112;
                    const x1 = 120 + r * Math.cos(startRad);
                    const y1 = 120 + r * Math.sin(startRad);
                    const x2 = 120 + r * Math.cos(endRad);
                    const y2 = 120 + r * Math.sin(endRad);
                    const largeArc = angle > 180 ? 1 : 0;
                    const d =
                      count === 1
                        ? "M 120 8 A 112 112 0 1 1 119.9 8 Z"
                        : `M 120 120 L ${x1} ${y1} A ${r} ${r} 0 ${largeArc} 1 ${x2} ${y2} Z`;
                    const midDeg = startDeg + angle / 2;
                    return (
                      <g key={idx}>
                        <path
                          d={d}
                          fill={WHEEL_COLORS[idx % WHEEL_COLORS.length]}
                          stroke="#ffffff"
                          strokeWidth={2}
                        />
                        <text
                          x={120}
                          y={120}
                          fill="#ffffff"
                          fontSize="10"
                          fontWeight="700"
                          textAnchor="end"
                          dominantBaseline="middle"
                          transform={`rotate(${midDeg} 120 120) translate(98 0)`}
                        >
                          {entry.label.slice(0, 14)}
                        </text>
                      </g>
                    );
                  })}
                  <circle cx="120" cy="120" r="18" fill="#ffffff" stroke="#191812" strokeWidth="3" />
                </svg>
              </div>

              {winner && (
                <div className="w-full rounded-xl bg-[#eef2ff] border border-[#c7d4ff] px-4 py-2.5 text-center">
                  <p className="text-[10.5px] font-bold uppercase tracking-wider text-[#3859ff]">
                    Selected Winner
                  </p>
                  <p className="text-[15px] font-bold text-[#1c1c1e] mt-0.5">
                    🎉 {winner.label}
                  </p>
                </div>
              )}

              <button
                type="button"
                disabled={spinning || entries.length === 0}
                onClick={handleSpin}
                className="h-10 px-6 rounded-xl bg-[#3859ff] hover:bg-[#314cd9] disabled:opacity-50 text-white text-[13px] font-semibold inline-flex items-center gap-2 shadow-sm cursor-pointer"
              >
                <Sparkles className="w-4 h-4" />
                <span>{spinning ? "Spinning..." : "Spin the Wheel"}</span>
              </button>
            </div>
          )}

          {tab === "splitter" && (
            <div className="space-y-4">
              <div className="rounded-xl border border-[#e4e4e0] bg-[#fafaf9] p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-[13px] font-semibold text-[#1c1c1e]">
                    Number of breakout teams
                  </span>
                  <div className="flex items-center gap-1.5">
                    {[2, 3, 4, 5].map((n) => (
                      <button
                        key={n}
                        type="button"
                        onClick={() => setGroupCount(n)}
                        className={`w-8 h-8 rounded-lg font-bold text-xs border cursor-pointer ${
                          groupCount === n
                            ? "bg-[#3859ff] text-white border-[#3859ff]"
                            : "bg-white text-[#1c1c1e] border-[#dededc]"
                        }`}
                      >
                        {n}
                      </button>
                    ))}
                  </div>
                </div>
                <p className="text-[12px] text-[#63656e]">
                  Randomly shuffles {entries.length} entries into {groupCount}{" "}
                  balanced breakout groups and drops labeled Frames + Stickies
                  directly onto the canvas.
                </p>
                <button
                  type="button"
                  disabled={!canEdit || entries.length < 2}
                  onClick={handleCreateSplitTeamsOnCanvas}
                  className="w-full h-9 rounded-xl bg-[#3859ff] hover:bg-[#314cd9] disabled:opacity-50 text-white text-[12.5px] font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Shuffle className="w-4 h-4" />
                  <span>Shuffle &amp; Drop Teams on Canvas</span>
                </button>
              </div>
            </div>
          )}

          {tab === "ambient" && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-2">
                {(
                  [
                    { id: "off", title: "Muted", desc: "Silence audio" },
                    {
                      id: "brown_noise",
                      title: "Warm Brown Noise",
                      desc: "Deep steady focus hum",
                    },
                    {
                      id: "soft_rain",
                      title: "Soft Rain",
                      desc: "Gentle rainfall ambience",
                    },
                    {
                      id: "lofi_chords",
                      title: "Lo-Fi Rhodes Chords",
                      desc: "Warm maj7 ambient loop",
                    },
                  ] as const
                ).map((s) => {
                  const active = soundMode === s.id;
                  return (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => handleSelectAmbient(s.id)}
                      className={`p-3 rounded-xl border text-left transition cursor-pointer ${
                        active
                          ? "bg-[#eef2ff] border-[#3859ff] text-[#1c1c1e]"
                          : "bg-white border-[#e4e4e0] hover:border-[#c8c7c0]"
                      }`}
                    >
                      <p className="text-[12.5px] font-bold flex items-center justify-between">
                        <span>{s.title}</span>
                        {active && s.id !== "off" && (
                          <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                        )}
                      </p>
                      <p className="text-[11px] text-[#6d7078] mt-0.5">{s.desc}</p>
                    </button>
                  );
                })}
              </div>

              {/* Volume Control */}
              <div className="rounded-xl border border-[#ecece9] bg-[#fafaf9] px-3.5 py-2.5 flex items-center gap-3">
                {volume === 0 || soundMode === "off" ? (
                  <VolumeX className="w-4 h-4 text-[#8e8e93]" />
                ) : (
                  <Volume2 className="w-4 h-4 text-[#3859ff]" />
                )}
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={Math.round(volume * 100)}
                  onChange={(e) => setVolume(Number(e.target.value) / 100)}
                  className="flex-1 accent-[#3859ff] cursor-pointer"
                />
                <span className="text-[11.5px] font-mono font-semibold text-[#555861] w-9 text-right">
                  {Math.round(volume * 100)}%
                </span>
              </div>

              {/* Synced Team Pomodoro Quick Launch */}
              <div className="rounded-xl border border-[#e4e4e0] p-3.5 space-y-2">
                <p className="text-[12px] font-bold text-[#1c1c1e] flex items-center gap-1.5">
                  <Timer className="w-3.5 h-3.5 text-[#3859ff]" />
                  <span>Start Synced Team Focus Session</span>
                </p>
                <div className="flex items-center gap-1.5 flex-wrap">
                  {[
                    { min: 5, label: "5m Sprint" },
                    { min: 15, label: "15m Deep" },
                    { min: 25, label: "25m Pomodoro" },
                  ].map((p) => (
                    <button
                      key={p.min}
                      type="button"
                      disabled={!canEdit}
                      onClick={() => {
                        onStartBoardTimer(p.min);
                        if (soundMode === "off") {
                          handleSelectAmbient("lofi_chords");
                        }
                      }}
                      className="h-8 px-3 rounded-lg bg-[#f3f3f0] hover:bg-[#eef2ff] hover:text-[#3859ff] disabled:opacity-50 text-[12px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Plus className="w-3 h-3" />
                      <span>{p.label}</span>
                    </button>
                  ))}
                  <button
                    type="button"
                    disabled={!canEdit}
                    onClick={() => {
                      onStartBoardTimer(null);
                      handleSelectAmbient("off");
                    }}
                    className="h-8 px-3 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-600 text-[12px] font-semibold cursor-pointer"
                  >
                    Stop All
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </motion.div>
    </div>
  );
}
