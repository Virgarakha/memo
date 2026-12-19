"use client";

import { useEffect, useRef, useState } from "react";
import { motion } from "motion/react";
import { Maximize2, Minimize2, Square, Video } from "lucide-react";

interface TalktrackCameraOverlayProps {
  mode: "recording" | "playing";
  liveStream?: MediaStream | null;
  videoUrl?: string | null;
  elapsedSec?: number;
  speakerName: string;
  onStop: () => void;
}

export default function TalktrackCameraOverlay({
  mode,
  liveStream,
  videoUrl,
  elapsedSec = 0,
  speakerName,
  onStop,
}: TalktrackCameraOverlayProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [large, setLarge] = useState(false);

  useEffect(() => {
    const el = videoRef.current;
    if (!el) return;
    if (mode === "recording" && liveStream) {
      el.srcObject = liveStream;
      el.muted = true;
      void el.play().catch(() => {});
    } else if (mode === "playing" && videoUrl) {
      el.srcObject = null;
      el.src = videoUrl;
      el.muted = false;
      void el.play().catch(() => {});
    }
    return () => {
      if (el) {
        el.pause();
        el.srcObject = null;
      }
    };
  }, [mode, liveStream, videoUrl]);

  const mins = String(Math.floor(elapsedSec / 60)).padStart(2, "0");
  const secs = String(elapsedSec % 60).padStart(2, "0");

  return (
    <motion.div
      drag
      dragMomentum={false}
      initial={{ opacity: 0, scale: 0.85, y: 16 }}
      animate={{ opacity: 1, scale: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.85, y: 16 }}
      className="fixed left-4 bottom-20 sm:left-20 sm:bottom-8 z-50 flex flex-col items-center gap-2 cursor-grab active:cursor-grabbing select-none"
    >
      {/* Circular Loom-Style Camera Bubble */}
      <div
        className={`relative rounded-full overflow-hidden border-[3px] shadow-[0_14px_38px_rgba(15,23,42,0.32)] bg-[#191812] transition-all ${
          mode === "recording" ? "border-rose-500" : "border-[#3859ff]"
        } ${large ? "w-44 h-44" : "w-32 h-32"}`}
      >
        {(mode === "recording" && liveStream) ||
        (mode === "playing" && videoUrl) ? (
          <video
            ref={videoRef}
            playsInline
            className="w-full h-full object-cover scale-x-[-1]"
          />
        ) : (
          <div className="w-full h-full flex flex-col items-center justify-center text-white/80 gap-1">
            <Video className="w-6 h-6" />
            <span className="text-[10px] font-semibold">Audio Only</span>
          </div>
        )}

        {/* Live Recording Pulse Dot */}
        {mode === "recording" && (
          <span className="absolute top-2.5 left-1/2 -translate-x-1/2 px-2 py-0.5 rounded-full bg-rose-600/90 text-white text-[10px] font-bold flex items-center gap-1 shadow">
            <span className="w-1.5 h-1.5 rounded-full bg-white animate-pulse" />
            {mins}:{secs}
          </span>
        )}
      </div>

      {/* Compact Control Pill */}
      <div className="rounded-full bg-[#191812]/92 backdrop-blur-md text-white px-2.5 py-1 shadow-lg flex items-center gap-1.5 text-[11px] font-medium">
        <span className="max-w-[96px] truncate text-white/85">
          {speakerName}
        </span>
        <button
          type="button"
          onClick={() => setLarge((v) => !v)}
          title={large ? "Compact bubble" : "Expand bubble"}
          className="w-6 h-6 rounded-full hover:bg-white/15 flex items-center justify-center cursor-pointer"
        >
          {large ? (
            <Minimize2 className="w-3 h-3" />
          ) : (
            <Maximize2 className="w-3 h-3" />
          )}
        </button>
        <button
          type="button"
          onClick={onStop}
          title={mode === "recording" ? "Stop & Save Talktrack" : "Stop Playback"}
          className="h-6 px-2 rounded-full bg-rose-500 hover:bg-rose-600 text-white text-[10.5px] font-semibold inline-flex items-center gap-1 cursor-pointer"
        >
          <Square className="w-2.5 h-2.5 fill-current" />
          <span>{mode === "recording" ? "Stop" : "Close"}</span>
        </button>
      </div>
    </motion.div>
  );
}
