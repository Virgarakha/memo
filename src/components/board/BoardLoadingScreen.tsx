"use client";

import { motion } from "motion/react";

interface BoardLoadingScreenProps {
  boardTitle?: string | null;
  subtitle?: string;
  phase?: "fetching" | "finishing";
  compact?: boolean;
}

/**
 * Authentic Miro-style Board Loading Transition:
 * Renders the infinite canvas grid + floating workspace island skeletons in exact layout positions,
 * centered Memo brand mark with animated progress bar, and dissolves smoothly to reveal the live board.
 */
export default function BoardLoadingScreen({
  boardTitle,
  subtitle = "Loading board...",
  phase = "fetching",
  compact = false,
}: BoardLoadingScreenProps) {
  return (
    <motion.div
      initial={{ opacity: 1 }}
      animate={{ opacity: 1 }}
      exit={{
        opacity: 0,
        scale: 1.025,
        transition: { duration: 0.34, ease: [0.22, 1, 0.36, 1] },
      }}
      className="fixed inset-0 z-[120] overflow-hidden bg-[#f2f2f2] select-none pointer-events-auto"
      aria-busy="true"
      aria-live="polite"
    >
      {/* Subtle Miro Infinite Canvas Grid Surface */}
      <div
        className="absolute inset-0 opacity-75"
        style={{
          backgroundImage:
            "linear-gradient(to right, rgba(5, 0, 56, 0.045) 1px, transparent 1px), linear-gradient(to bottom, rgba(5, 0, 56, 0.045) 1px, transparent 1px)",
          backgroundSize: "32px 32px",
        }}
      />

      {/* Soft Radial Vignette to focus eye on center loader */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            "radial-gradient(circle at 50% 48%, rgba(255,255,255,0.68) 0%, rgba(242,242,242,0.18) 52%, rgba(242,242,242,0) 100%)",
        }}
      />

      {/* Floating Miro Chrome Skeleton Islands (exact spatial layout so handoff has zero layout jump) */}
      {!compact && (
        <>
          {/* Top-Left Board Title Island Skeleton */}
          <div className="absolute left-2 sm:left-3 top-2 sm:top-3 miro-island rounded-[10px] h-10 sm:h-11 px-2 sm:px-2.5 flex items-center gap-2">
            <div className="w-7 h-7 rounded-[7px] bg-[#ffd02f] flex items-center justify-center shrink-0">
              <svg width={15} height={15} viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <path
                  d="M16.9 3.5H13.8L16.1 8.4L11.2 3.5H8.1L10.6 9.3L5.6 3.5H2.5L5.3 10.6L2.5 20.5H5.6L10.6 11.4L8.1 20.5H11.2L16.1 10.5L13.8 20.5H16.9L21.5 8.2L16.9 3.5Z"
                  fill="#050038"
                />
              </svg>
            </div>
            <div className="h-3.5 w-24 sm:w-36 rounded-md bg-[#e8e8e6] animate-pulse" />
            <div className="hidden sm:block h-4 w-px bg-[#ecece9]" />
            <div className="hidden sm:block h-3 w-14 rounded-md bg-[#efefec] animate-pulse" />
          </div>

          {/* Top-Right Collaborators & Share Island Skeleton */}
          <div className="absolute right-2 sm:right-3 top-2 sm:top-3 miro-island rounded-[10px] h-10 sm:h-11 px-2 sm:px-2.5 flex items-center gap-2">
            <div className="hidden sm:flex items-center -space-x-1.5">
              <div className="w-6 h-6 rounded-full bg-[#e4e6ee] ring-2 ring-white animate-pulse" />
              <div className="w-6 h-6 rounded-full bg-[#eef0f6] ring-2 ring-white animate-pulse" />
            </div>
            <div className="hidden md:block h-4 w-px bg-[#ecece9]" />
            <div className="hidden sm:block h-7 w-14 rounded-[7px] bg-[#f1f2f5] animate-pulse" />
            <div className="h-7 w-16 rounded-[7px] bg-[#4262ff]/20 animate-pulse" />
          </div>

          {/* Left Creation Tool Rail Skeleton */}
          <div className="absolute left-2 sm:left-3 top-1/2 -translate-y-1/2 miro-island rounded-[12px] p-1.5 flex flex-col gap-1.5">
            {Array.from({ length: 8 }, (_, idx) => (
              <div
                key={idx}
                className="w-7 h-7 sm:w-8 sm:h-8 rounded-[7px] bg-[#f1f2f4] animate-pulse"
                style={{ animationDelay: `${idx * 65}ms` }}
              />
            ))}
          </div>

          {/* Bottom-Left Undo/Redo Island Skeleton */}
          <div className="absolute left-2 sm:left-3 bottom-2 sm:bottom-3 miro-island rounded-[10px] h-9 px-2 flex items-center gap-1.5">
            <div className="w-5 h-5 rounded bg-[#f1f2f4] animate-pulse" />
            <div className="w-5 h-5 rounded bg-[#f1f2f4] animate-pulse" />
          </div>

          {/* Bottom-Right Zoom & Minimap Island Skeleton */}
          <div className="absolute right-2 sm:right-3 bottom-2 sm:bottom-3 miro-island rounded-[10px] h-9 px-2.5 flex items-center gap-2">
            <div className="w-4 h-4 rounded bg-[#f1f2f4] animate-pulse" />
            <div className="w-9 h-3.5 rounded bg-[#e8e8e6] animate-pulse" />
            <div className="w-4 h-4 rounded bg-[#f1f2f4] animate-pulse" />
          </div>
        </>
      )}

      {/* Center Miro Signature Brand & Progress Loader */}
      <div className="relative z-10 h-full w-full flex flex-col items-center justify-center px-6">
        <motion.div
          initial={{ opacity: 0, y: 10, scale: 0.94 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
          className="flex flex-col items-center gap-4"
        >
          {/* Floating Animated Brand Emblem */}
          <div className="relative flex items-center justify-center">
            {/* Soft breathing cobalt halo ring */}
            <motion.div
              animate={{
                scale: phase === "finishing" ? [1, 1.24] : [0.96, 1.14, 0.96],
                opacity: phase === "finishing" ? [0.25, 0] : [0.16, 0.3, 0.16],
              }}
              transition={{
                duration: phase === "finishing" ? 0.28 : 1.9,
                repeat: phase === "finishing" ? 0 : Infinity,
                ease: "easeInOut",
              }}
              className="absolute w-16 h-16 rounded-[18px] bg-[#4262ff]/25"
            />

            {/* Signature Yellow Memo Tile */}
            <motion.div
              animate={
                phase === "finishing"
                  ? { scale: 1.05 }
                  : { y: [0, -3, 0] }
              }
              transition={
                phase === "finishing"
                  ? { duration: 0.2, ease: "easeOut" }
                  : { duration: 1.8, repeat: Infinity, ease: "easeInOut" }
              }
              className="relative w-14 h-14 rounded-[14px] bg-[#ffd02f] shadow-[0_10px_28px_rgba(5,0,56,0.12),inset_0_-2px_0_rgba(5,0,56,0.12)] flex items-center justify-center"
            >
              <svg
                width={30}
                height={30}
                viewBox="0 0 24 24"
                fill="none"
                aria-hidden="true"
              >
                <path
                  d="M16.9 3.5H13.8L16.1 8.4L11.2 3.5H8.1L10.6 9.3L5.6 3.5H2.5L5.3 10.6L2.5 20.5H5.6L10.6 11.4L8.1 20.5H11.2L16.1 10.5L13.8 20.5H16.9L21.5 8.2L16.9 3.5Z"
                  fill="#050038"
                />
              </svg>
            </motion.div>
          </div>

          {/* Sleek Miro-Style Cobalt Progress Bar */}
          <div className="w-44 h-[3.5px] rounded-full bg-[#dfdfdc] overflow-hidden relative">
            {phase === "finishing" ? (
              <motion.div
                initial={{ width: "68%" }}
                animate={{ width: "100%" }}
                transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
                className="h-full rounded-full bg-[#4262ff]"
              />
            ) : (
              <motion.div
                initial={{ x: "-100%" }}
                animate={{ x: "230%" }}
                transition={{
                  duration: 1.15,
                  repeat: Infinity,
                  ease: [0.4, 0, 0.2, 1],
                }}
                className="h-full w-20 rounded-full bg-[#4262ff]"
              />
            )}
          </div>

          {/* Crisp Title & Minimal Status */}
          <div className="text-center space-y-0.5 max-w-[280px]">
            {boardTitle ? (
              <p className="text-[14px] font-semibold text-[#1c1c1e] truncate">
                {boardTitle}
              </p>
            ) : null}
            <p className="text-[12px] font-medium text-[#656871]">
              {phase === "finishing" ? "Ready" : subtitle}
            </p>
          </div>
        </motion.div>
      </div>
    </motion.div>
  );
}
