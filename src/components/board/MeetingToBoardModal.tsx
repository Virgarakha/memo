"use client";

import { useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import type { CanvasWidget } from "@/types/memo";
import type { MeetingSynthesisResult } from "@/app/api/ai/meeting-to-board/route";
import { parseMermaidToDiagram } from "@/lib/diagram-engine";
import { generateUuid } from "@/lib/id";
import {
  CheckSquare,
  FileText,
  GitFork,
  Loader2,
  Mic,
  MicOff,
  Sparkles,
  StickyNote,
  X,
} from "lucide-react";

interface SpeechRecLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((ev: { results: ArrayLike<{ 0: { transcript: string }; isFinal: boolean }> }) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

interface MeetingToBoardModalProps {
  open: boolean;
  boardId: string;
  activePageId: string;
  userId: string | null;
  authorName: string;
  onDropWidgets: (widgets: CanvasWidget[], summaryLabel: string) => void;
  onClose: () => void;
}

export default function MeetingToBoardModal({
  open,
  boardId,
  activePageId,
  userId,
  authorName,
  onDropWidgets,
  onClose,
}: MeetingToBoardModalProps) {
  const [meetingTitle, setMeetingTitle] = useState("Product Sync Meeting");
  const [transcript, setTranscript] = useState("");
  const [includeDoc, setIncludeDoc] = useState(true);
  const [includeKanban, setIncludeKanban] = useState(true);
  const [includeStickies, setIncludeStickies] = useState(true);
  const [includeDiagram, setIncludeDiagram] = useState(true);
  const [recording, setRecording] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const recRef = useRef<SpeechRecLike | null>(null);

  function toggleLiveTranscriptRecording() {
    if (recording) {
      recRef.current?.stop();
      setRecording(false);
      return;
    }
    const w = window as unknown as {
      SpeechRecognition?: new () => SpeechRecLike;
      webkitSpeechRecognition?: new () => SpeechRecLike;
    };
    const Ctor = w.SpeechRecognition || w.webkitSpeechRecognition;
    if (!Ctor) {
      setErrorMsg(
        "Live browser speech recognition is unavailable here. Paste your transcript directly below."
      );
      return;
    }
    setErrorMsg(null);
    const rec = new Ctor();
    rec.lang = "en-US";
    rec.continuous = true;
    rec.interimResults = false;
    rec.onresult = (ev) => {
      let appended = "";
      for (let i = 0; i < ev.results.length; i++) {
        const res = ev.results[i];
        if (res.isFinal && res[0]?.transcript) {
          appended += `${res[0].transcript.trim()}. `;
        }
      }
      if (appended) {
        setTranscript((prev) => `${prev}${prev ? "\n" : ""}${appended.trim()}`);
      }
    };
    rec.onerror = () => setRecording(false);
    rec.onend = () => setRecording(false);
    recRef.current = rec;
    setRecording(true);
    rec.start();
  }

  function buildBoardWidgetsFromSynthesis(
    res: MeetingSynthesisResult
  ): CanvasWidget[] {
    const out: CanvasWidget[] = [];
    let z = 1;
    let cursorX = 0;

    if (includeDoc) {
      out.push({
        id: generateUuid(),
        board_id: boardId,
        page_id: activePageId,
        parent_frame_id: null,
        type: "doc",
        x: cursorX,
        y: 0,
        width: 480,
        height: 440,
        rotation: 0,
        z_index: z++,
        content: `📝 ${res.title}`,
        is_locked: false,
        created_by: userId,
        author_name: authorName,
        style: {
          fill: "#ffffff",
          docData: {
            subtitle: `AI Meeting Synthesis · ${new Date().toLocaleDateString()}`,
            blocks: [
              { id: generateUuid(), kind: "heading", text: "Executive Summary" },
              { id: generateUuid(), kind: "paragraph", text: res.summary },
              { id: generateUuid(), kind: "heading", text: "Key Decisions" },
              ...res.decisions.map((d) => ({
                id: generateUuid(),
                kind: "callout" as const,
                calloutTone: "success" as const,
                text: d,
              })),
            ],
          },
        },
      });
      cursorX += 520;
    }

    if (includeKanban) {
      const todoCards = res.actionItems
        .filter((a) => a.status === "Todo")
        .map((a) => ({
          id: generateUuid(),
          text: `${a.task} (${a.owner})`,
          tag: a.priority,
        }));
      const progCards = res.actionItems
        .filter((a) => a.status === "In Progress")
        .map((a) => ({
          id: generateUuid(),
          text: `${a.task} (${a.owner})`,
          tag: a.priority,
        }));
      const doneCards = res.actionItems
        .filter((a) => a.status === "Done")
        .map((a) => ({
          id: generateUuid(),
          text: `${a.task} (${a.owner})`,
          tag: a.priority,
        }));

      out.push({
        id: generateUuid(),
        board_id: boardId,
        page_id: activePageId,
        parent_frame_id: null,
        type: "kanban",
        x: cursorX,
        y: 0,
        width: 700,
        height: 420,
        rotation: 0,
        z_index: z++,
        content: `✅ Action Items — ${res.title}`,
        is_locked: false,
        created_by: userId,
        author_name: authorName,
        style: {
          fill: "#ffffff",
          kanbanData: {
            columns: [
              { id: generateUuid(), title: "To Do", color: "#fef3c7", cards: todoCards },
              { id: generateUuid(), title: "In Progress", color: "#dbeafe", cards: progCards },
              { id: generateUuid(), title: "Done", color: "#dcfce7", cards: doneCards },
            ],
          },
        },
      });
    }

    if (includeStickies && res.stickyClusters.length > 0) {
      let clusterX = 0;
      const baseY = 480;
      for (const cluster of res.stickyClusters) {
        out.push({
          id: generateUuid(),
          board_id: boardId,
          page_id: activePageId,
          parent_frame_id: null,
          type: "text",
          x: clusterX,
          y: baseY,
          width: 280,
          height: 36,
          rotation: 0,
          z_index: z++,
          content: cluster.theme,
          is_locked: false,
          created_by: userId,
          author_name: authorName,
          style: { fontSize: 18, textColor: "#1c1c1e", fontFamily: "display" },
        });

        cluster.notes.forEach((note, idx) => {
          const col = idx % 2;
          const row = Math.floor(idx / 2);
          out.push({
            id: generateUuid(),
            board_id: boardId,
            page_id: activePageId,
            parent_frame_id: null,
            type: "sticky",
            x: clusterX + col * 195,
            y: baseY + 46 + row * 175,
            width: 180,
            height: 160,
            rotation: 0,
            z_index: z++,
            content: note,
            is_locked: false,
            created_by: userId,
            author_name: authorName,
            style: { fill: cluster.color || "#fff9b1", textColor: "#1c1c1e", fontSize: 14 },
          });
        });
        clusterX += 430;
      }
    }

    if (includeDiagram && res.mermaidFlow) {
      const diagData = parseMermaidToDiagram(res.mermaidFlow);
      out.push({
        id: generateUuid(),
        board_id: boardId,
        page_id: activePageId,
        parent_frame_id: null,
        type: "diagram",
        x: includeStickies ? res.stickyClusters.length * 430 : 0,
        y: 480,
        width: 560,
        height: 380,
        rotation: 0,
        z_index: z++,
        content: `Workflow — ${res.title}`,
        is_locked: false,
        created_by: userId,
        author_name: authorName,
        style: {
          fill: "#ffffff",
          diagramData: {
            mermaidCode: res.mermaidFlow,
            direction: diagData.direction,
            nodes: diagData.nodes,
            edges: diagData.edges,
          },
        },
      });
    }

    return out;
  }

  async function handleSynthesize(e: React.FormEvent) {
    e.preventDefault();
    if (!transcript.trim() || loading) return;
    if (recording) {
      recRef.current?.stop();
      setRecording(false);
    }
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await fetch("/api/ai/meeting-to-board", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          meetingTitle: meetingTitle.trim(),
          transcript: transcript.trim(),
        }),
      });
      const data = (await res.json()) as {
        result?: MeetingSynthesisResult;
        error?: string;
      };
      if (!res.ok || !data.result) {
        throw new Error(data.error || "Failed to synthesize meeting notes.");
      }
      const created = buildBoardWidgetsFromSynthesis(data.result);
      onDropWidgets(created, `Synthesized ${created.length} items from meeting ✓`);
      setTranscript("");
      onClose();
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Failed to synthesize meeting notes."
      );
    } finally {
      setLoading(false);
    }
  }

  if (!open) return null;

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
          className="w-full max-w-xl max-h-[88dvh] rounded-2xl bg-white border border-[#e4e4e0] shadow-2xl flex flex-col overflow-hidden"
        >
          <div className="px-4 py-3 border-b border-[#ecece9] bg-[#fafaf9] flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="w-7 h-7 rounded-lg bg-[#eef2ff] text-[#3859ff] flex items-center justify-center">
                <Sparkles className="w-4 h-4" />
              </span>
              <div>
                <h2 className="text-sm font-semibold text-[#1c1c1e]">
                  AI Meeting-to-Board Synthesizer
                </h2>
                <p className="text-[11px] text-[#656871]">
                  Turn live voice or pasted transcripts into Docs, Kanban,
                  Stickies &amp; Flowcharts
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

          <form
            onSubmit={(e) => void handleSynthesize(e)}
            className="flex-1 overflow-y-auto p-4 space-y-3.5 text-xs"
          >
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                type="text"
                value={meetingTitle}
                onKeyDown={(e) => e.stopPropagation()}
                onChange={(e) => setMeetingTitle(e.target.value)}
                placeholder="Meeting title (e.g. Q3 Sprint Kickoff)"
                className="flex-1 h-9 px-3 rounded-xl border border-[#e4e4e0] focus:border-[#3859ff] focus:outline-none select-text"
              />
              <button
                type="button"
                onClick={toggleLiveTranscriptRecording}
                className={`h-9 px-3.5 rounded-xl font-semibold inline-flex items-center justify-center gap-1.5 transition cursor-pointer shrink-0 ${
                  recording
                    ? "bg-rose-600 hover:bg-rose-700 text-white animate-pulse"
                    : "bg-[#f4f4f2] hover:bg-[#eaeae7] text-[#1c1c1e]"
                }`}
              >
                {recording ? (
                  <>
                    <MicOff className="w-3.5 h-3.5" />
                    <span>Stop Recording</span>
                  </>
                ) : (
                  <>
                    <Mic className="w-3.5 h-3.5 text-[#3859ff]" />
                    <span>Live Record</span>
                  </>
                )}
              </button>
            </div>

            <div className="space-y-1">
              <label className="text-[11px] font-semibold text-[#555861]">
                Meeting transcript or raw notes
              </label>
              <textarea
                rows={6}
                required
                value={transcript}
                onKeyDown={(e) => e.stopPropagation()}
                onChange={(e) => setTranscript(e.target.value)}
                placeholder="Paste your Zoom / Google Meet / Huddle transcript here, or click Live Record to transcribe your voice in real time..."
                className="w-full p-3 rounded-xl border border-[#e4e4e0] bg-[#fafaf9] focus:bg-white focus:border-[#3859ff] focus:outline-none resize-none leading-relaxed select-text"
              />
            </div>

            <div className="space-y-1.5">
              <p className="text-[11px] font-semibold text-[#555861]">
                Generate board artifacts
              </p>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                <button
                  type="button"
                  onClick={() => setIncludeDoc((v) => !v)}
                  className={`h-9 px-2.5 rounded-xl border font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer ${
                    includeDoc
                      ? "bg-[#eef2ff] border-[#3859ff] text-[#3859ff]"
                      : "bg-white border-[#e4e4e0] text-[#656871]"
                  }`}
                >
                  <FileText className="w-3.5 h-3.5" />
                  <span>Summary Doc</span>
                </button>
                <button
                  type="button"
                  onClick={() => setIncludeKanban((v) => !v)}
                  className={`h-9 px-2.5 rounded-xl border font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer ${
                    includeKanban
                      ? "bg-[#eef2ff] border-[#3859ff] text-[#3859ff]"
                      : "bg-white border-[#e4e4e0] text-[#656871]"
                  }`}
                >
                  <CheckSquare className="w-3.5 h-3.5" />
                  <span>Action Kanban</span>
                </button>
                <button
                  type="button"
                  onClick={() => setIncludeStickies((v) => !v)}
                  className={`h-9 px-2.5 rounded-xl border font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer ${
                    includeStickies
                      ? "bg-[#eef2ff] border-[#3859ff] text-[#3859ff]"
                      : "bg-white border-[#e4e4e0] text-[#656871]"
                  }`}
                >
                  <StickyNote className="w-3.5 h-3.5" />
                  <span>Stickies</span>
                </button>
                <button
                  type="button"
                  onClick={() => setIncludeDiagram((v) => !v)}
                  className={`h-9 px-2.5 rounded-xl border font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer ${
                    includeDiagram
                      ? "bg-[#eef2ff] border-[#3859ff] text-[#3859ff]"
                      : "bg-white border-[#e4e4e0] text-[#656871]"
                  }`}
                >
                  <GitFork className="w-3.5 h-3.5" />
                  <span>Flowchart</span>
                </button>
              </div>
            </div>

            {errorMsg && (
              <p className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-[11.5px]">
                {errorMsg}
              </p>
            )}

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={onClose}
                className="h-9 px-3.5 rounded-xl text-[#555861] hover:bg-[#f4f4f2] font-medium cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={
                  loading ||
                  transcript.trim().length < 10 ||
                  (!includeDoc && !includeKanban && !includeStickies && !includeDiagram)
                }
                className="h-9 px-4 rounded-xl bg-[#3859ff] hover:bg-[#2a47e5] disabled:opacity-45 text-white font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                {loading ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Sparkles className="w-3.5 h-3.5" />
                )}
                <span>{loading ? "Synthesizing..." : "Build Board from Notes"}</span>
              </button>
            </div>
          </form>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
}
