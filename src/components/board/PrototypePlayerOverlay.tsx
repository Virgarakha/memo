"use client";

import React, { useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Link2,
  Monitor,
  RotateCcw,
  Smartphone,
  X,
} from "lucide-react";
import type { CanvasWidget } from "@/types/memo";
import { copyTextSafe } from "@/lib/id";

interface PrototypePlayerOverlayProps {
  open: boolean;
  boardId: string;
  boardTitle: string;
  widgets: CanvasWidget[];
  initialTargetWidgetId?: string | null;
  onClose: () => void;
}

type DeviceFrameKind = "mobile" | "desktop";

export default function PrototypePlayerOverlay({
  open,
  boardId,
  boardTitle,
  widgets,
  initialTargetWidgetId,
  onClose,
}: PrototypePlayerOverlayProps) {
  const prototypeCards = useMemo(
    () => widgets.filter((w) => w.type === "prototype" && !w.style.hidden),
    [widgets]
  );

  const frames = useMemo(() => {
    const raw = widgets.filter((w) => w.type === "frame" && !w.style.hidden);
    return raw.sort((a, b) => {
      if (a.style.isFlowStart && !b.style.isFlowStart) return -1;
      if (!a.style.isFlowStart && b.style.isFlowStart) return 1;
      return a.x - b.x || a.y - b.y;
    });
  }, [widgets]);

  // Decide whether we are playing a `prototype` widget or a Frame hotspot flow
  const initialProtoCard = useMemo(() => {
    if (initialTargetWidgetId) {
      const exact = prototypeCards.find((p) => p.id === initialTargetWidgetId);
      if (exact) return exact;
    }
    if (frames.length === 0 && prototypeCards.length > 0) {
      return prototypeCards[0];
    }
    return null;
  }, [frames.length, initialTargetWidgetId, prototypeCards]);

  const [mode, setMode] = useState<"frames" | "card">(() =>
    initialProtoCard ? "card" : frames.length > 0 ? "frames" : "card"
  );
  const [activeCardId, setActiveCardId] = useState<string | null>(
    () => initialProtoCard?.id ?? prototypeCards[0]?.id ?? null
  );
  const [cardScreenIdx, setCardScreenIdx] = useState(0);

  const startFrameId = useMemo(() => {
    if (
      initialTargetWidgetId &&
      frames.some((f) => f.id === initialTargetWidgetId)
    ) {
      return initialTargetWidgetId;
    }
    const flowStarter = frames.find((f) => f.style.isFlowStart);
    return flowStarter?.id ?? frames[0]?.id ?? null;
  }, [frames, initialTargetWidgetId]);

  const [frameHistory, setFrameHistory] = useState<string[]>(() =>
    startFrameId ? [startFrameId] : []
  );
  const [device, setDevice] = useState<DeviceFrameKind>(() => {
    if (initialProtoCard?.style.prototypeData?.device === "desktop") {
      return "desktop";
    }
    if (!initialProtoCard && frames[0] && frames[0].width > frames[0].height) {
      return "desktop";
    }
    return "mobile";
  });
  const [flashHotspots, setFlashHotspots] = useState(false);
  const [copiedShare, setCopiedShare] = useState(false);

  useEffect(() => {
    if (!open) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        onClose();
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose, open]);

  const currentFrameId = frameHistory[frameHistory.length - 1] ?? startFrameId;
  const currentFrame = useMemo(
    () => frames.find((f) => f.id === currentFrameId) ?? frames[0] ?? null,
    [currentFrameId, frames]
  );

  const frameChildren = useMemo(() => {
    if (!currentFrame) return [];
    return widgets
      .filter((w) => {
        if (w.id === currentFrame.id || w.style.hidden) return false;
        if (w.type === "frame" || w.type === "connector") return false;
        if (w.parent_frame_id === currentFrame.id) return true;
        const cx = w.x + w.width / 2;
        const cy = w.y + w.height / 2;
        return (
          cx >= currentFrame.x &&
          cx <= currentFrame.x + currentFrame.width &&
          cy >= currentFrame.y &&
          cy <= currentFrame.y + currentFrame.height
        );
      })
      .sort((a, b) => a.z_index - b.z_index);
  }, [currentFrame, widgets]);

  const activeCard = useMemo(
    () =>
      prototypeCards.find((c) => c.id === activeCardId) ??
      prototypeCards[0] ??
      null,
    [activeCardId, prototypeCards]
  );

  function triggerHotspotHint() {
    setFlashHotspots(true);
    window.setTimeout(() => setFlashHotspots(false), 680);
  }

  function navigateToFrame(nextId: string) {
    if (!frames.some((f) => f.id === nextId)) return;
    setFrameHistory((prev) => [...prev, nextId]);
  }

  function handleBack() {
    if (mode === "frames" && frameHistory.length > 1) {
      setFrameHistory((prev) => prev.slice(0, -1));
    } else if (mode === "card" && cardScreenIdx > 0) {
      setCardScreenIdx((idx) => Math.max(0, idx - 1));
    }
  }

  function handleRestart() {
    if (mode === "frames" && startFrameId) {
      setFrameHistory([startFrameId]);
    } else {
      setCardScreenIdx(0);
    }
  }

  function handleCopyShareLink() {
    const origin =
      typeof window !== "undefined"
        ? window.location.origin
        : "http://localhost:3001";
    const targetParam =
      mode === "card" && activeCard
        ? `&proto=${encodeURIComponent(activeCard.id)}`
        : mode === "frames" && frameHistory[0]
          ? `&proto=${encodeURIComponent(frameHistory[0])}`
          : "";
    const url = `${origin}/board/${boardId}?mode=prototype${targetParam}`;
    void copyTextSafe(url);
    setCopiedShare(true);
    window.setTimeout(() => setCopiedShare(false), 2000);
  }

  const viewportW = device === "mobile" ? 360 : 880;
  const viewportH = device === "mobile" ? 700 : 540;

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 bg-[#0d0e11] text-white flex flex-col"
        >
          {/* Top Prototype Player Bar */}
          <header className="h-13 px-3 sm:px-5 border-b border-white/10 bg-[#14151a] flex items-center justify-between gap-2 shrink-0">
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="px-2 py-0.5 rounded-md bg-violet-500/20 text-violet-300 border border-violet-400/30 text-[11px] font-semibold shrink-0">
                Prototype
              </span>
              <span className="text-xs sm:text-sm font-medium text-white truncate">
                {boardTitle}
              </span>
              {frames.length > 0 && prototypeCards.length > 0 && (
                <div className="hidden md:inline-flex rounded-lg bg-white/8 p-0.5 text-[11px] ml-2">
                  <button
                    type="button"
                    onClick={() => setMode("frames")}
                    className={`px-2.5 py-1 rounded-md font-medium cursor-pointer ${
                      mode === "frames"
                        ? "bg-white text-[#14151a]"
                        : "text-slate-300 hover:text-white"
                    }`}
                  >
                    Frame Flows ({frames.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setMode("card")}
                    className={`px-2.5 py-1 rounded-md font-medium cursor-pointer ${
                      mode === "card"
                        ? "bg-white text-[#14151a]"
                        : "text-slate-300 hover:text-white"
                    }`}
                  >
                    Prototype Cards ({prototypeCards.length})
                  </button>
                </div>
              )}
            </div>

            {/* Device Toggle + Navigation + Share */}
            <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
              <div className="inline-flex items-center rounded-lg bg-white/8 p-0.5">
                <button
                  type="button"
                  onClick={() => setDevice("mobile")}
                  title="Mobile device frame"
                  className={`h-7 px-2.5 rounded-md text-xs font-medium inline-flex items-center gap-1 cursor-pointer ${
                    device === "mobile"
                      ? "bg-white text-[#14151a]"
                      : "text-slate-300 hover:text-white"
                  }`}
                >
                  <Smartphone className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Mobile</span>
                </button>
                <button
                  type="button"
                  onClick={() => setDevice("desktop")}
                  title="Desktop browser frame"
                  className={`h-7 px-2.5 rounded-md text-xs font-medium inline-flex items-center gap-1 cursor-pointer ${
                    device === "desktop"
                      ? "bg-white text-[#14151a]"
                      : "text-slate-300 hover:text-white"
                  }`}
                >
                  <Monitor className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Desktop</span>
                </button>
              </div>

              <button
                type="button"
                onClick={handleBack}
                disabled={
                  mode === "frames"
                    ? frameHistory.length <= 1
                    : cardScreenIdx <= 0
                }
                title="Back"
                className="h-8 w-8 rounded-lg bg-white/8 hover:bg-white/14 disabled:opacity-35 flex items-center justify-center cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
              </button>

              <button
                type="button"
                onClick={handleRestart}
                title="Restart flow"
                className="h-8 px-2.5 rounded-lg bg-white/8 hover:bg-white/14 text-xs font-medium inline-flex items-center gap-1 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Restart</span>
              </button>

              <button
                type="button"
                onClick={handleCopyShareLink}
                className="h-8 px-2.5 sm:px-3 rounded-lg bg-[#3859ff] hover:bg-[#2948eb] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                {copiedShare ? (
                  <>
                    <Check className="w-3.5 h-3.5" />
                    <span className="hidden min-[420px]:inline">Copied</span>
                  </>
                ) : (
                  <>
                    <Link2 className="w-3.5 h-3.5" />
                    <span className="hidden min-[420px]:inline">
                      Share link
                    </span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={onClose}
                aria-label="Close prototype player"
                className="h-8 w-8 rounded-lg bg-white/8 hover:bg-white/15 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </header>

          {/* Device Stage */}
          <div className="flex-1 overflow-auto flex flex-col items-center justify-center p-3 sm:p-6">
            {mode === "card" && activeCard ? (
              (() => {
                const pData = activeCard.style.prototypeData ?? {
                  device: "mobile",
                  appName: activeCard.content || "Prototype",
                  activeScreen: 0,
                  screens: [
                    {
                      title: "Screen 1",
                      hero: "Welcome",
                      items: ["Feature A", "Feature B"],
                      cta: "Continue",
                    },
                  ],
                };
                const safeIdx = Math.min(
                  pData.screens.length - 1,
                  Math.max(0, cardScreenIdx)
                );
                const sc = pData.screens[safeIdx] ?? pData.screens[0];

                return (
                  <div
                    className={
                      device === "mobile"
                        ? "w-full max-w-[372px] rounded-[42px] bg-[#1d1e24] p-3 border-4 border-[#2f313a] shadow-[0_30px_90px_rgba(0,0,0,0.65)]"
                        : "w-full max-w-[860px] rounded-2xl bg-[#1d1e24] p-2 border border-white/15 shadow-[0_30px_90px_rgba(0,0,0,0.65)]"
                    }
                  >
                    {device === "mobile" ? (
                      <div className="mx-auto mb-2.5 w-24 h-5 rounded-full bg-black" />
                    ) : (
                      <div className="px-3 py-2 flex items-center gap-2 border-b border-white/10 mb-2">
                        <span className="w-2.5 h-2.5 rounded-full bg-rose-500" />
                        <span className="w-2.5 h-2.5 rounded-full bg-amber-400" />
                        <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
                        <div className="ml-2 flex-1 h-6 rounded-md bg-black/40 px-3 flex items-center text-[11px] text-slate-400 font-mono truncate">
                          https://app.memo.dev/{pData.appName.toLowerCase().replace(/\s+/g, "-")}
                        </div>
                      </div>
                    )}

                    <div className="rounded-[28px] bg-white text-[#1c1c1e] min-h-[470px] flex flex-col justify-between overflow-hidden">
                      <div>
                        <div className="px-4 py-2.5 bg-[#f4f4f6] border-b border-[#e5e5ea] flex items-center gap-1.5 overflow-x-auto">
                          {pData.screens.map((item, idx) => (
                            <button
                              key={idx}
                              type="button"
                              onClick={() => setCardScreenIdx(idx)}
                              className={`px-2.5 py-1 rounded-lg text-xs font-semibold whitespace-nowrap cursor-pointer ${
                                idx === safeIdx
                                  ? "bg-[#1c1c1e] text-white"
                                  : "text-[#656871] hover:bg-white"
                              }`}
                            >
                              {item.title}
                            </button>
                          ))}
                        </div>

                        <motion.div
                          key={safeIdx}
                          initial={{ opacity: 0, x: 14 }}
                          animate={{ opacity: 1, x: 0 }}
                          transition={{ duration: 0.2 }}
                          className="p-5 sm:p-6 space-y-4"
                        >
                          <div className="p-4 sm:p-5 rounded-2xl bg-[#1c1c1e] text-white">
                            <p className="text-[10.5px] uppercase tracking-wider text-slate-300 font-semibold">
                              {pData.appName}
                            </p>
                            <h2 className="text-lg sm:text-xl font-bold mt-1">
                              {sc.hero}
                            </h2>
                          </div>

                          <div className="grid grid-cols-1 gap-2.5">
                            {sc.items.map((it, idx) => (
                              <button
                                key={idx}
                                type="button"
                                onClick={() =>
                                  setCardScreenIdx(
                                    (safeIdx + 1) % pData.screens.length
                                  )
                                }
                                className={`w-full text-left p-3.5 rounded-xl border transition flex items-center justify-between cursor-pointer ${
                                  flashHotspots
                                    ? "border-[#3859ff] bg-[#eef2ff] ring-2 ring-[#3859ff]/40"
                                    : "border-[#e4e4e0] hover:border-[#3859ff] bg-[#fafaf9]"
                                }`}
                              >
                                <span className="text-sm font-medium text-[#1c1c1e]">
                                  {it}
                                </span>
                                <ArrowRight className="w-4 h-4 text-[#656871]" />
                              </button>
                            ))}
                          </div>
                        </motion.div>
                      </div>

                      <div className="p-5 pt-0">
                        <button
                          type="button"
                          onClick={() =>
                            setCardScreenIdx(
                              (safeIdx + 1) % pData.screens.length
                            )
                          }
                          className="w-full h-11 rounded-xl bg-[#3859ff] hover:bg-[#2948eb] text-white text-sm font-semibold flex items-center justify-center gap-2 transition cursor-pointer"
                        >
                          <span>{sc.cta}</span>
                          <ArrowRight className="w-4 h-4" />
                        </button>
                      </div>
                    </div>

                    {device === "mobile" && (
                      <div className="mx-auto mt-3 w-28 h-1 rounded-full bg-white/30" />
                    )}
                    {prototypeCards.length > 1 && (
                      <div className="mt-2.5 flex items-center justify-center gap-1.5 flex-wrap">
                        {prototypeCards.map((pc, idx) => (
                          <button
                            key={pc.id}
                            type="button"
                            onClick={() => {
                              setActiveCardId(pc.id);
                              setCardScreenIdx(0);
                            }}
                            className={`px-2 py-0.5 rounded-md text-[11px] font-medium cursor-pointer ${
                              pc.id === activeCard.id
                                ? "bg-[#3859ff] text-white"
                                : "bg-white/10 text-slate-300 hover:bg-white/20"
                            }`}
                          >
                            {pc.content || `Prototype ${idx + 1}`}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })()
            ) : currentFrame ? (
              (() => {
                const scale = Math.min(
                  viewportW / Math.max(1, currentFrame.width),
                  viewportH / Math.max(1, currentFrame.height)
                );
                const scaledW = Math.round(currentFrame.width * scale);
                const scaledH = Math.round(currentFrame.height * scale);

                return (
                  <div className="flex flex-col items-center gap-3 max-w-full">
                    <div
                      className={
                        device === "mobile"
                          ? "rounded-[40px] bg-[#1d1e24] p-3 border-4 border-[#2f313a] shadow-[0_30px_90px_rgba(0,0,0,0.65)] max-w-full overflow-hidden"
                          : "rounded-2xl bg-[#1d1e24] p-2.5 border border-white/15 shadow-[0_30px_90px_rgba(0,0,0,0.65)] max-w-full overflow-hidden"
                      }
                    >
                      {device === "mobile" ? (
                        <div className="mx-auto mb-2.5 w-24 h-4.5 rounded-full bg-black" />
                      ) : (
                        <div className="px-3 py-1.5 flex items-center gap-2 border-b border-white/10 mb-2">
                          <span className="w-2.5 h-2.5 rounded-full bg-rose-500" />
                          <span className="w-2.5 h-2.5 rounded-full bg-amber-400" />
                          <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
                          <div className="ml-2 flex-1 h-6 rounded-md bg-black/40 px-3 flex items-center text-[11px] text-slate-400 font-mono truncate">
                            {currentFrame.content || "Screen"}
                          </div>
                        </div>
                      )}

                      {/* Scaled Interactive Frame Canvas */}
                      <div
                        onClick={() => {
                          if (currentFrame.style.nextFrameId) {
                            navigateToFrame(currentFrame.style.nextFrameId);
                          } else {
                            triggerHotspotHint();
                          }
                        }}
                        style={{
                          width: scaledW,
                          height: scaledH,
                          backgroundColor:
                            currentFrame.style.fill || "#ffffff",
                        }}
                        className="relative overflow-hidden rounded-2xl select-none cursor-default"
                      >
                        <motion.div
                          key={currentFrame.id}
                          initial={{ opacity: 0, scale: 0.985 }}
                          animate={{ opacity: 1, scale: 1 }}
                          transition={{ duration: 0.2 }}
                          style={{
                            width: currentFrame.width,
                            height: currentFrame.height,
                            transform: `scale(${scale})`,
                            transformOrigin: "top left",
                          }}
                          className="relative"
                        >
                          {frameChildren.map((child) => {
                            const relX = child.x - currentFrame.x;
                            const relY = child.y - currentFrame.y;
                            const targetId =
                              child.style.prototypeTargetFrameId || null;
                            const isHotspot = Boolean(targetId);

                            return (
                              <div
                                key={child.id}
                                onClick={(e) => {
                                  if (targetId) {
                                    e.stopPropagation();
                                    navigateToFrame(targetId);
                                  }
                                }}
                                style={{
                                  left: relX,
                                  top: relY,
                                  width: child.width,
                                  height: child.height,
                                  backgroundColor:
                                    child.type === "text"
                                      ? "transparent"
                                      : child.style.fill ||
                                        (child.type === "sticky"
                                          ? "#fff9b1"
                                          : "#ffffff"),
                                  borderColor:
                                    child.style.stroke || "rgba(0,0,0,0.12)",
                                  borderWidth:
                                    child.type === "text"
                                      ? 0
                                      : child.style.strokeWidth || 1.5,
                                  color: child.style.textColor || "#1c1c1e",
                                  fontSize: child.style.fontSize || 15,
                                  borderRadius:
                                    child.style.variant === "circle"
                                      ? "9999px"
                                      : child.style.variant === "pill"
                                        ? "9999px"
                                        : child.type === "sticky"
                                          ? 6
                                          : 12,
                                }}
                                className={`absolute flex items-center justify-center p-3 text-center overflow-hidden transition ${
                                  isHotspot
                                    ? "cursor-pointer hover:ring-4 hover:ring-[#3859ff]/45"
                                    : ""
                                } ${
                                  isHotspot && flashHotspots
                                    ? "ring-4 ring-[#3859ff] bg-[#3859ff]/15"
                                    : ""
                                }`}
                              >
                                {child.type === "image" &&
                                child.style.imageUrl ? (
                                  /* eslint-disable-next-line @next/next/no-img-element */
                                  <img
                                    src={child.style.imageUrl}
                                    alt={child.content || "Prototype asset"}
                                    className="w-full h-full object-cover"
                                  />
                                ) : (
                                  <span className="font-medium leading-snug whitespace-pre-wrap break-words">
                                    {child.content}
                                  </span>
                                )}
                              </div>
                            );
                          })}
                        </motion.div>
                      </div>

                      {device === "mobile" && (
                        <div className="mx-auto mt-2.5 w-28 h-1 rounded-full bg-white/30" />
                      )}
                    </div>

                    {/* Frame Selector Pills */}
                    <div className="flex items-center gap-1.5 flex-wrap justify-center max-w-[720px]">
                      {frames.map((f, idx) => (
                        <button
                          key={f.id}
                          type="button"
                          onClick={() => navigateToFrame(f.id)}
                          className={`px-2.5 py-1 rounded-lg text-xs font-medium transition cursor-pointer ${
                            f.id === currentFrame.id
                              ? "bg-[#3859ff] text-white"
                              : "bg-white/8 text-slate-300 hover:bg-white/15"
                          }`}
                        >
                          {f.content || `Frame ${idx + 1}`}
                        </button>
                      ))}
                    </div>
                  </div>
                );
              })()
            ) : (
              <div className="max-w-sm text-center space-y-2 text-slate-400">
                <p className="text-sm font-semibold text-white">
                  No frames or prototype screens yet
                </p>
                <p className="text-xs">
                  Add a Frame (`F`) with hotspot links or insert a Prototype
                  format from the `+` Formats menu to preview interactive user
                  flows.
                </p>
              </div>
            )}
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
