"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { motion } from "motion/react";
import { createClient } from "@/lib/supabase/client";
import MiroBrandLogo from "@/components/brand/MiroBrandLogo";
import type { EngageMode, EngageWidgetData } from "@/types/memo";
import { CheckCircle2, Loader2, Send, Star } from "lucide-react";

interface PublicVoteClientProps {
  boardId: string;
  widgetId: string;
  boardTitle: string;
  initialData: EngageWidgetData;
}

const CLOUD_COLORS = ["#4262ff", "#0f766e", "#7c3aed", "#db2777", "#d97706", "#0284c7"];

export default function PublicVoteClient({
  boardId,
  widgetId,
  boardTitle,
  initialData,
}: PublicVoteClientProps) {
  const supabase = useMemo(() => createClient(), []);
  const [data, setData] = useState<EngageWidgetData>(initialData);
  const [wordInput, setWordInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [votedNotice, setVotedNotice] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const mode: EngageMode = data.mode ?? "poll";
  const totalPollVotes = (data.options ?? []).reduce((s, o) => s + o.votes, 0);
  const scaleCounts = data.scaleCounts ?? { "1": 0, "2": 0, "3": 0, "4": 0, "5": 0 };
  const totalScale = [1, 2, 3, 4, 5].reduce(
    (s, n) => s + Number(scaleCounts[String(n)] ?? 0),
    0
  );
  const words = data.words ?? [];
  const maxWordCount = words.reduce((m, w) => Math.max(m, w.count), 1);

  async function submitResponse(payload: {
    optionId?: string;
    rating?: number;
    word?: string;
  }) {
    if (busy) return;
    setBusy(true);
    setErrorMsg(null);
    try {
      const { data: res, error } = await supabase.rpc(
        "submit_public_engage_response",
        {
          p_board_id: boardId,
          p_widget_id: widgetId,
          p_mode: mode,
          p_option_id: payload.optionId,
          p_rating: payload.rating,
          p_word: payload.word,
        }
      );
      if (error) throw new Error(error.message);
      const parsed = res as {
        ok?: boolean;
        error?: string;
        engageData?: EngageWidgetData;
      } | null;
      if (!parsed?.ok) throw new Error(parsed?.error || "Vote failed.");
      if (parsed.engageData) {
        setData(parsed.engageData);
      }
      setVotedNotice("Response recorded live!");
      setWordInput("");
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Could not submit response."
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="min-h-dvh bg-[#f7f7f4] text-[#1c1c1e] flex flex-col items-center justify-center px-4 py-10">
      <div className="w-full max-w-[480px] space-y-5">
        <div className="flex items-center justify-between">
          <Link href="/" className="inline-flex items-center gap-2">
            <MiroBrandLogo size="sm" showWordmark />
          </Link>
          <span className="px-2.5 py-1 rounded-full bg-white border border-[#e4e4e0] text-[11px] font-medium text-[#656871] truncate max-w-[200px]">
            {boardTitle}
          </span>
        </div>

        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          className="rounded-[18px] bg-white border border-[#e4e4e0] shadow-[0_12px_36px_rgba(15,23,42,0.06)] p-6 space-y-5"
        >
          <div className="space-y-1">
            <span className="text-[11px] font-bold uppercase tracking-wider text-[#4262ff]">
              {mode === "wordcloud"
                ? "Live Word Cloud"
                : mode === "scale"
                  ? "Live Pulse Check"
                  : "Live Audience Poll"}
            </span>
            <h1 className="text-xl font-bold text-[#1c1c1e] leading-snug">
              {data.question}
            </h1>
          </div>

          {errorMsg && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium">
              {errorMsg}
            </div>
          )}

          {votedNotice && (
            <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{votedNotice}</span>
            </div>
          )}

          {mode === "poll" && (
            <div className="space-y-2.5">
              {(data.options ?? []).map((opt) => {
                const pct =
                  totalPollVotes > 0
                    ? Math.round((opt.votes / totalPollVotes) * 100)
                    : 0;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    disabled={busy}
                    onClick={() => void submitResponse({ optionId: opt.id })}
                    className="w-full text-left p-3.5 rounded-xl border border-[#dcdcd8] hover:border-[#4262ff] relative overflow-hidden transition cursor-pointer disabled:opacity-60"
                  >
                    {!data.hideResults && (
                      <div
                        style={{ width: `${pct}%` }}
                        className="absolute inset-y-0 left-0 bg-[#eef2ff] transition-all duration-300"
                      />
                    )}
                    <div className="relative z-10 flex items-center justify-between gap-2 text-sm font-semibold">
                      <span>{opt.label}</span>
                      {!data.hideResults && (
                        <span className="text-xs font-bold text-[#4262ff] tabular-nums">
                          {opt.votes} ({pct}%)
                        </span>
                      )}
                    </div>
                  </button>
                );
              })}
              <p className="text-xs text-[#8e8e93] text-center pt-1">
                {totalPollVotes} total votes
              </p>
            </div>
          )}

          {mode === "scale" && (
            <div className="space-y-4">
              <div className="grid grid-cols-5 gap-2">
                {[1, 2, 3, 4, 5].map((rating) => (
                  <button
                    key={rating}
                    type="button"
                    disabled={busy}
                    onClick={() => void submitResponse({ rating })}
                    className="h-14 rounded-xl border border-[#dcdcd8] hover:border-amber-400 hover:bg-amber-50 flex flex-col items-center justify-center gap-0.5 transition cursor-pointer disabled:opacity-60"
                  >
                    <Star className="w-4 h-4 text-amber-500" />
                    <span className="text-sm font-bold">{rating}</span>
                  </button>
                ))}
              </div>
              <div className="flex items-center justify-between text-xs text-[#656871]">
                <span>1 = {data.scaleMinLabel ?? "Low"}</span>
                <span>{totalScale} responses</span>
                <span>5 = {data.scaleMaxLabel ?? "High"}</span>
              </div>
            </div>
          )}

          {mode === "wordcloud" && (
            <div className="space-y-4">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (wordInput.trim()) {
                    void submitResponse({ word: wordInput.trim() });
                  }
                }}
                className="flex items-center gap-2"
              >
                <input
                  type="text"
                  maxLength={32}
                  value={wordInput}
                  onChange={(e) => setWordInput(e.target.value)}
                  placeholder="Type a word or short phrase..."
                  className="flex-1 min-w-0 h-11 px-3.5 rounded-xl border border-[#dcdcd8] text-sm focus:outline-none focus:border-[#4262ff]"
                />
                <button
                  type="submit"
                  disabled={busy || !wordInput.trim()}
                  className="h-11 px-4 rounded-xl bg-[#4262ff] hover:bg-[#3353ef] disabled:opacity-50 text-white text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer shrink-0"
                >
                  {busy ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Send className="w-4 h-4" />
                  )}
                  <span>Send</span>
                </button>
              </form>

              {!data.hideResults && words.length > 0 && (
                <div className="p-4 rounded-xl bg-[#fafaf9] border border-[#ecece9] flex flex-wrap items-center justify-center gap-x-3 gap-y-2">
                  {[...words]
                    .sort((a, b) => b.count - a.count)
                    .slice(0, 24)
                    .map((w, idx) => {
                      const ratio = w.count / Math.max(1, maxWordCount);
                      return (
                        <span
                          key={w.text}
                          style={{
                            fontSize: Math.round(13 + ratio * 16),
                            color: CLOUD_COLORS[idx % CLOUD_COLORS.length],
                          }}
                          className="font-bold"
                        >
                          {w.text}
                        </span>
                      );
                    })}
                </div>
              )}
            </div>
          )}
        </motion.div>
      </div>
    </div>
  );
}
