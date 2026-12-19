"use client";

import { useState } from "react";
import { copyTextSafe, generateUuid } from "@/lib/id";
import type {
  CanvasWidget,
  EngageMode,
  EngageWidgetData,
  WidgetStyle,
} from "@/types/memo";
import {
  BarChart2,
  Check,
  Cloud,
  Copy,
  Eye,
  EyeOff,
  GripHorizontal,
  Lock,
  Plus,
  QrCode,
  RotateCcw,
  Send,
  Star,
  Vote,
} from "lucide-react";

interface EngageActivityWidgetProps {
  widget: CanvasWidget;
  canEdit: boolean;
  editable: boolean;
  isSelected: boolean;
  outlineStyle: string;
  unselectedDragClass: string;
  onPointerDownHeader: (e: React.PointerEvent, widget: CanvasWidget) => void;
  onBodyPointerDown: (e: React.PointerEvent) => void;
  onUpdateWidget: (
    widgetId: string,
    patch: { content?: string; style?: WidgetStyle; width?: number; height?: number }
  ) => void;
  renderAnchors: () => React.ReactNode;
  renderResizeHandle: () => React.ReactNode;
}

const CLOUD_COLORS = [
  "#4262ff",
  "#0f766e",
  "#7c3aed",
  "#db2777",
  "#d97706",
  "#0284c7",
  "#1c1c1e",
];

function stopEvents(e: React.SyntheticEvent) {
  e.stopPropagation();
}

export default function EngageActivityWidget({
  widget,
  canEdit,
  editable,
  outlineStyle,
  unselectedDragClass,
  onPointerDownHeader,
  onBodyPointerDown,
  onUpdateWidget,
  renderAnchors,
  renderResizeHandle,
}: EngageActivityWidgetProps) {
  const [wordDraft, setWordDraft] = useState("");
  const [showQr, setShowQr] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  const raw = widget.style.engageData;
  const data: EngageWidgetData = {
    mode: raw?.mode ?? "poll",
    question: raw?.question ?? "What should we prioritize next?",
    options: raw?.options ?? [
      { id: "opt1", label: "Ship MVP faster", votes: 0 },
      { id: "opt2", label: "Improve onboarding UX", votes: 0 },
      { id: "opt3", label: "Deepen AI workflows", votes: 0 },
    ],
    scaleCounts: raw?.scaleCounts ?? { "1": 0, "2": 0, "3": 0, "4": 0, "5": 0 },
    scaleMinLabel: raw?.scaleMinLabel ?? "Low",
    scaleMaxLabel: raw?.scaleMaxLabel ?? "High",
    words: raw?.words ?? [],
    allowPublicVote: raw?.allowPublicVote ?? true,
    hideResults: raw?.hideResults ?? false,
  };

  const mode: EngageMode = data.mode ?? "poll";

  function patchEngage(patch: Partial<EngageWidgetData>, extraHeight?: number) {
    onUpdateWidget(widget.id, {
      ...(typeof extraHeight === "number" ? { height: extraHeight } : {}),
      style: {
        ...widget.style,
        engageData: {
          ...data,
          ...patch,
        },
      },
    });
  }

  const voteUrl =
    typeof window !== "undefined"
      ? `${window.location.origin}/vote/${widget.board_id}/${widget.id}`
      : `/vote/${widget.board_id}/${widget.id}`;

  const totalPollVotes = data.options.reduce((acc, o) => acc + o.votes, 0);

  const scaleCounts = data.scaleCounts ?? { "1": 0, "2": 0, "3": 0, "4": 0, "5": 0 };
  const totalScaleVotes = [1, 2, 3, 4, 5].reduce(
    (sum, n) => sum + Number(scaleCounts[String(n)] ?? 0),
    0
  );
  const scaleAvg =
    totalScaleVotes > 0
      ? (
          [1, 2, 3, 4, 5].reduce(
            (sum, n) => sum + n * Number(scaleCounts[String(n)] ?? 0),
            0
          ) / totalScaleVotes
        ).toFixed(1)
      : "—";

  const words = data.words ?? [];
  const totalWords = words.reduce((acc, w) => acc + w.count, 0);
  const maxWordCount = words.reduce((m, w) => Math.max(m, w.count), 1);

  function handleSubmitWord(e: React.FormEvent) {
    e.preventDefault();
    const clean = wordDraft.trim().slice(0, 32);
    if (!clean) return;
    const existing = words.find(
      (w) => w.text.toLowerCase() === clean.toLowerCase()
    );
    const nextWords = existing
      ? words.map((w) =>
          w.text.toLowerCase() === clean.toLowerCase()
            ? { ...w, count: w.count + 1 }
            : w
        )
      : [...words, { text: clean, count: 1 }];
    patchEngage({ words: nextWords });
    setWordDraft("");
  }

  return (
    <div
      onPointerDown={(e) => onPointerDownHeader(e, widget)}
      style={{
        left: widget.x,
        top: widget.y,
        width: widget.width,
        minHeight: widget.height,
        outline: outlineStyle,
      }}
      className="absolute rounded-2xl bg-white shadow-lg flex flex-col"
    >
      {/* Header */}
      <div
        onPointerDown={(e) => onPointerDownHeader(e, widget)}
        className="px-3.5 py-2.5 border-b border-slate-200/90 bg-slate-50/90 rounded-t-2xl flex items-center justify-between gap-2 cursor-grab active:cursor-grabbing"
      >
        <div className="flex items-center gap-2 min-w-0 flex-1">
          <span className="w-6 h-6 rounded-lg bg-rose-100 text-rose-600 flex items-center justify-center shrink-0">
            {mode === "wordcloud" ? (
              <Cloud className="w-3.5 h-3.5" />
            ) : mode === "scale" ? (
              <Star className="w-3.5 h-3.5" />
            ) : (
              <Vote className="w-3.5 h-3.5" />
            )}
          </span>
          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 shrink-0">
            {mode === "wordcloud"
              ? "Word Cloud"
              : mode === "scale"
                ? "Pulse Scale"
                : "Live Poll"}
          </span>
        </div>

        <div
          onPointerDown={stopEvents}
          className="flex items-center gap-1 shrink-0"
        >
          {editable && (
            <button
              type="button"
              onClick={() => patchEngage({ hideResults: !data.hideResults })}
              title={data.hideResults ? "Reveal results" : "Hide results while voting"}
              className="w-6 h-6 rounded-md hover:bg-slate-200/70 text-slate-500 flex items-center justify-center cursor-pointer"
            >
              {data.hideResults ? (
                <EyeOff className="w-3.5 h-3.5" />
              ) : (
                <Eye className="w-3.5 h-3.5" />
              )}
            </button>
          )}
          <button
            type="button"
            onClick={() => setShowQr((v) => !v)}
            title="Audience QR & Public Voting Link"
            className={`h-6 px-2 rounded-md text-[10.5px] font-semibold inline-flex items-center gap-1 cursor-pointer transition ${
              showQr
                ? "bg-[#4262ff] text-white"
                : "bg-white border border-slate-200 text-slate-700 hover:border-[#4262ff]"
            }`}
          >
            <QrCode className="w-3 h-3" />
            <span>QR</span>
          </button>
          {widget.is_locked ? (
            <Lock className="w-3.5 h-3.5 text-amber-600" />
          ) : (
            <GripHorizontal className="w-4 h-4 text-slate-300" />
          )}
        </div>
      </div>

      {/* Body */}
      <div
        onPointerDown={onBodyPointerDown}
        className={`p-3.5 space-y-3 flex-1 ${unselectedDragClass}`}
      >
        {/* Mode Switcher */}
        {editable && (
          <div className="flex items-center justify-between gap-2">
            <div className="inline-flex p-0.5 rounded-lg bg-slate-100 text-[10.5px] font-semibold">
              {(
                [
                  { id: "poll", label: "Poll", Icon: BarChart2 },
                  { id: "scale", label: "1–5 Scale", Icon: Star },
                  { id: "wordcloud", label: "Word Cloud", Icon: Cloud },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => patchEngage({ mode: tab.id })}
                  className={`h-6 px-2 rounded-md inline-flex items-center gap-1 cursor-pointer transition ${
                    mode === tab.id
                      ? "bg-white text-slate-900 shadow-xs"
                      : "text-slate-500 hover:text-slate-800"
                  }`}
                >
                  <tab.Icon className="w-3 h-3" />
                  <span>{tab.label}</span>
                </button>
              ))}
            </div>

            <button
              type="button"
              title="Reset responses"
              onClick={() => {
                if (mode === "poll") {
                  patchEngage({
                    options: data.options.map((o) => ({ ...o, votes: 0 })),
                  });
                } else if (mode === "scale") {
                  patchEngage({
                    scaleCounts: { "1": 0, "2": 0, "3": 0, "4": 0, "5": 0 },
                  });
                } else {
                  patchEngage({ words: [] });
                }
              }}
              className="h-6 px-1.5 rounded-md text-[10.5px] text-slate-400 hover:text-rose-600 hover:bg-rose-50 inline-flex items-center gap-1 cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" />
              <span>Reset</span>
            </button>
          </div>
        )}

        {/* Audience QR Share Drawer */}
        {showQr && (
          <div className="p-3 rounded-xl bg-[#f8f9ff] border border-[#dce3ff] flex items-center gap-3">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={`https://api.qrserver.com/v1/create-qr-code/?size=140x140&margin=6&data=${encodeURIComponent(voteUrl)}`}
              alt="Audience Poll QR"
              className="w-20 h-20 rounded-lg border border-slate-200 bg-white shrink-0"
            />
            <div className="min-w-0 flex-1 space-y-1.5">
              <p className="text-[11.5px] font-bold text-slate-900">
                Audience Live Join
              </p>
              <p className="text-[10.5px] text-slate-500 leading-snug">
                Scan QR or share link — participants vote without signing in.
              </p>
              <button
                type="button"
                onClick={() => {
                  void copyTextSafe(voteUrl);
                  setCopiedLink(true);
                  setTimeout(() => setCopiedLink(false), 1800);
                }}
                className="h-7 px-2.5 rounded-lg bg-[#4262ff] hover:bg-[#3353ef] text-white text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
              >
                {copiedLink ? (
                  <>
                    <Check className="w-3 h-3" />
                    <span>Link copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3 h-3" />
                    <span>Copy vote link</span>
                  </>
                )}
              </button>
            </div>
          </div>
        )}

        {/* Question */}
        {editable ? (
          <input
            type="text"
            value={data.question}
            onKeyDown={stopEvents}
            onChange={(e) => patchEngage({ question: e.target.value })}
            className="w-full font-bold text-sm text-slate-900 bg-transparent focus:bg-slate-50 px-1 py-0.5 rounded focus:outline-none select-text"
          />
        ) : (
          <p className="font-bold text-sm text-slate-900">{data.question}</p>
        )}

        {/* MODE 1: MULTIPLE CHOICE POLL */}
        {mode === "poll" && (
          <>
            <div className="space-y-2">
              {data.options.map((opt) => {
                const pct =
                  totalPollVotes > 0
                    ? Math.round((opt.votes / totalPollVotes) * 100)
                    : 0;
                return (
                  <div
                    key={opt.id}
                    className="group relative rounded-xl border border-slate-200 hover:border-rose-400 overflow-hidden transition"
                  >
                    {!data.hideResults && (
                      <div
                        style={{ width: `${pct}%` }}
                        className="absolute inset-y-0 left-0 bg-rose-100/80 transition-all duration-300"
                      />
                    )}
                    <div className="relative z-10 flex items-center justify-between gap-2 px-2.5 py-2 text-xs font-semibold text-slate-800">
                      {editable ? (
                        <input
                          type="text"
                          value={opt.label}
                          onKeyDown={stopEvents}
                          onChange={(e) =>
                            patchEngage({
                              options: data.options.map((o) =>
                                o.id === opt.id
                                  ? { ...o, label: e.target.value }
                                  : o
                              ),
                            })
                          }
                          className="flex-1 min-w-0 bg-transparent focus:outline-none select-text"
                        />
                      ) : (
                        <span className="flex-1 truncate">{opt.label}</span>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          if (!canEdit) return;
                          patchEngage({
                            options: data.options.map((o) =>
                              o.id === opt.id ? { ...o, votes: o.votes + 1 } : o
                            ),
                          });
                        }}
                        className="px-2 py-0.5 rounded-md bg-white/90 hover:bg-rose-600 hover:text-white border border-rose-200 text-[11px] font-bold text-rose-700 transition cursor-pointer shrink-0 tabular-nums"
                      >
                        {data.hideResults ? "+1 Vote" : `${opt.votes} (${pct}%)`}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="flex items-center justify-between text-[11px] text-slate-400 pt-0.5">
              <span>{totalPollVotes} votes</span>
              {editable && (
                <button
                  type="button"
                  onClick={() => {
                    const nextOpts = [
                      ...data.options,
                      {
                        id: generateUuid(),
                        label: `Option ${data.options.length + 1}`,
                        votes: 0,
                      },
                    ];
                    patchEngage({ options: nextOpts }, widget.height + 44);
                  }}
                  className="font-bold text-rose-600 hover:underline inline-flex items-center gap-0.5 cursor-pointer"
                >
                  <Plus className="w-3 h-3" />
                  <span>Option</span>
                </button>
              )}
            </div>
          </>
        )}

        {/* MODE 2: 1-5 SENTIMENT PULSE SCALE */}
        {mode === "scale" && (
          <div className="space-y-3">
            <div className="flex items-center justify-between px-3 py-2 rounded-xl bg-amber-50/80 border border-amber-200/70">
              <span className="text-[11px] font-semibold text-amber-900">
                Average Pulse
              </span>
              <span className="text-lg font-extrabold text-amber-700 tabular-nums">
                {data.hideResults ? "Hidden" : `${scaleAvg} / 5.0`}
              </span>
            </div>

            <div className="grid grid-cols-5 gap-1.5">
              {[1, 2, 3, 4, 5].map((rating) => {
                const count = Number(scaleCounts[String(rating)] ?? 0);
                const pct =
                  totalScaleVotes > 0
                    ? Math.round((count / totalScaleVotes) * 100)
                    : 0;
                return (
                  <button
                    key={rating}
                    type="button"
                    onClick={() => {
                      if (!canEdit) return;
                      patchEngage({
                        scaleCounts: {
                          ...scaleCounts,
                          [String(rating)]: count + 1,
                        },
                      });
                    }}
                    className="flex flex-col items-center gap-1 p-2 rounded-xl border border-slate-200 hover:border-amber-400 hover:bg-amber-50/60 transition cursor-pointer"
                  >
                    <div className="w-full h-10 bg-slate-100 rounded-md flex items-end overflow-hidden p-0.5">
                      {!data.hideResults && (
                        <div
                          style={{ height: `${Math.max(8, pct)}%` }}
                          className="w-full rounded-sm bg-amber-400 transition-all duration-300"
                        />
                      )}
                    </div>
                    <span className="text-xs font-bold text-slate-800">
                      {rating}
                    </span>
                    <span className="text-[10px] text-slate-400 tabular-nums">
                      {data.hideResults ? "•" : count}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="flex items-center justify-between text-[10.5px] text-slate-400">
              <span>1 = {data.scaleMinLabel}</span>
              <span>{totalScaleVotes} ratings</span>
              <span>5 = {data.scaleMaxLabel}</span>
            </div>
          </div>
        )}

        {/* MODE 3: INTERACTIVE WORD CLOUD */}
        {mode === "wordcloud" && (
          <div className="space-y-3">
            <div className="min-h-[120px] p-3 rounded-xl bg-[#fafaf9] border border-slate-200/80 flex flex-wrap items-center justify-center gap-x-3 gap-y-2">
              {words.length === 0 ? (
                <p className="text-[11.5px] text-slate-400 text-center">
                  No words yet — submit a keyword below or share the QR code!
                </p>
              ) : data.hideResults ? (
                <p className="text-xs font-medium text-slate-500">
                  {totalWords} responses collected (hidden until revealed)
                </p>
              ) : (
                [...words]
                  .sort((a, b) => b.count - a.count)
                  .slice(0, 28)
                  .map((w, idx) => {
                    const ratio = w.count / Math.max(1, maxWordCount);
                    const fontSize = Math.round(12 + ratio * 16);
                    const color = CLOUD_COLORS[idx % CLOUD_COLORS.length];
                    return (
                      <button
                        key={w.text}
                        type="button"
                        title={`"${w.text}" (${w.count}) — click to upvote`}
                        onClick={() => {
                          if (!canEdit) return;
                          patchEngage({
                            words: words.map((item) =>
                              item.text === w.text
                                ? { ...item, count: item.count + 1 }
                                : item
                            ),
                          });
                        }}
                        style={{ fontSize, color }}
                        className="font-bold leading-tight hover:scale-105 transition cursor-pointer"
                      >
                        {w.text}
                        {w.count > 1 && (
                          <sup className="ml-0.5 text-[9px] opacity-65 font-semibold">
                            {w.count}
                          </sup>
                        )}
                      </button>
                    );
                  })
              )}
            </div>

            {canEdit && (
              <form onSubmit={handleSubmitWord} className="flex items-center gap-1.5">
                <input
                  type="text"
                  value={wordDraft}
                  onKeyDown={stopEvents}
                  onChange={(e) => setWordDraft(e.target.value)}
                  placeholder="Add a word (e.g. Fast, AI, Clean)..."
                  className="flex-1 min-w-0 h-8 px-2.5 rounded-lg border border-slate-200 text-xs text-slate-900 focus:outline-none focus:border-[#4262ff] select-text"
                />
                <button
                  type="submit"
                  className="h-8 px-2.5 rounded-lg bg-[#1c1c1e] hover:bg-black text-white text-xs font-semibold inline-flex items-center gap-1 cursor-pointer shrink-0"
                >
                  <Send className="w-3 h-3" />
                  <span>Add</span>
                </button>
              </form>
            )}
          </div>
        )}
      </div>

      {renderAnchors()}
      {renderResizeHandle()}
    </div>
  );
}
