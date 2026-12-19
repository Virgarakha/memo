"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { createClient } from "@/lib/supabase/client";
import FormatWidgetRenderer from "@/components/board/FormatWidgetRenderer";
import {
  buildConnectorSvgPath,
  resolveConnectorEndpoints,
} from "@/lib/canvas-geometry";
import { copyTextSafe, generateUuid } from "@/lib/id";
import type {
  CanvasWidget,
  FlowTransitionType,
  WidgetStyle,
} from "@/types/memo";
import {
  ArrowLeft,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  EyeOff,
  FileText,
  LayoutGrid,
  Link2,
  Maximize2,
  MessageSquareMore,
  Minimize2,
  MonitorUp,
  MousePointerClick,
  Pin,
  Radio,
  RotateCcw,
  Send,
  Sparkles,
  ThumbsUp,
  X,
} from "lucide-react";

interface LiveQaQuestion {
  id: string;
  text: string;
  authorName: string;
  upvotes: number;
  answered: boolean;
  createdAt: number;
}

export interface LiveSlideReaction {
  id: string;
  emoji: string;
  senderName: string;
  offsetPct: number;
}

const QUICK_REACTION_EMOJIS = ["👏", "🔥", "❤️", "🎉", "❓"] as const;

const TRANSITION_LABELS: Record<FlowTransitionType, string> = {
  slide: "Slide",
  dissolve: "Fade",
  zoom: "Zoom",
  instant: "Instant",
};

interface SlidePresentationOverlayProps {
  boardId?: string;
  boardTitle: string;
  frames: CanvasWidget[];
  allWidgets: CanvasWidget[];
  initialIndex: number;
  flowIndex?: number | null;
  standalonePlayer?: boolean;
  privateModeActive: boolean;
  currentPersonaName: string;
  currentUserId: string | null;
  canInteract: boolean;
  // Team Live Presentation & Screen Share Sync
  isLiveBroadcastingToTeam?: boolean;
  onToggleLiveBroadcast?: () => void;
  onSlideIndexChanged?: (nextIndex: number) => void;
  onBroadcastLaserPoint?: (x: number, y: number) => void;
  followingPresenterName?: string | null;
  syncedSlideIndex?: number | null;
  remoteLaserPoint?: { x: number; y: number } | null;
  onStopFollowingPresenter?: () => void;
  onRequestStartScreenShare?: () => void;
  // Live Audience Emoji Reactions
  liveReactions?: LiveSlideReaction[];
  onSendReaction?: (emoji: string) => void;
  onUpdateWidget: (
    widgetId: string,
    patch: {
      content?: string;
      style?: WidgetStyle;
      width?: number;
      height?: number;
    }
  ) => void;
  onVoteSticky: (widget: CanvasWidget, e: React.MouseEvent) => void;
  onClose: () => void;
}

interface LaserPoint {
  x: number;
  y: number;
  t: number;
}

function resolveFontCss(family?: WidgetStyle["fontFamily"]): string {
  switch (family) {
    case "display":
      return "var(--font-miro-display)";
    case "hand":
      return "var(--font-caveat), cursive";
    case "mono":
      return "var(--font-jetbrains-mono), monospace";
    default:
      return "var(--font-miro-ui)";
  }
}

export default function SlidePresentationOverlay({
  boardId,
  boardTitle,
  frames,
  allWidgets,
  initialIndex,
  flowIndex = null,
  standalonePlayer = false,
  privateModeActive,
  currentPersonaName,
  currentUserId,
  canInteract,
  isLiveBroadcastingToTeam = false,
  onToggleLiveBroadcast,
  onSlideIndexChanged,
  onBroadcastLaserPoint,
  followingPresenterName = null,
  syncedSlideIndex = null,
  remoteLaserPoint = null,
  onStopFollowingPresenter,
  onRequestStartScreenShare,
  liveReactions,
  onSendReaction,
  onUpdateWidget,
  onVoteSticky,
  onClose,
}: SlidePresentationOverlayProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const stageAreaRef = useRef<HTMLDivElement | null>(null);
  const lastLaserSentRef = useRef<number>(0);
  const hotspotFlashTimerRef = useRef<number | null>(null);
  const reactionCounterRef = useRef<number>(0);

  const [localIndex, setLocalIndex] = useState(() =>
    Math.min(Math.max(0, initialIndex), Math.max(0, frames.length - 1))
  );
  const [branchFrameId, setBranchFrameId] = useState<string | null>(null);
  const [hotspotBackStack, setHotspotBackStack] = useState<
    Array<{ index: number; branchId: string | null }>
  >([]);
  const [navDirection, setNavDirection] = useState<1 | -1>(1);
  const [activeTransition, setActiveTransition] =
    useState<FlowTransitionType>("slide");
  const [flashHotspots, setFlashHotspots] = useState(false);
  const [showSpeakerNotes, setShowSpeakerNotes] = useState(false);
  const [teleprompterSize, setTeleprompterSize] = useState<"sm" | "md" | "lg">("md");
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [timerRunning, setTimerRunning] = useState(true);
  const [showQaPanel, setShowQaPanel] = useState(false);
  const [qaQuestions, setQaQuestions] = useState<LiveQaQuestion[]>([]);
  const [qaDraft, setQaDraft] = useState("");
  const [qaAnonymous, setQaAnonymous] = useState(false);
  const [spotlightQaId, setSpotlightQaId] = useState<string | null>(null);
  const [upvotedQaIds, setUpvotedQaIds] = useState<string[]>([]);
  const qaChannelRef = useRef<ReturnType<ReturnType<typeof createClient>["channel"]> | null>(null);
  const supabase = useMemo(() => createClient(), []);
  const [linkCopied, setLinkCopied] = useState(false);
  const [fallbackReactions, setFallbackReactions] = useState<
    LiveSlideReaction[]
  >([]);
  const [stageSize, setStageSize] = useState({ width: 1280, height: 760 });
  const [showFilmstrip, setShowFilmstrip] = useState(false);
  const [laserEnabled, setLaserEnabled] = useState(false);
  const [laserTrail, setLaserTrail] = useState<LaserPoint[]>([]);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);

  const currentIndex =
    followingPresenterName && typeof syncedSlideIndex === "number"
      ? Math.min(Math.max(0, syncedSlideIndex), Math.max(0, frames.length - 1))
      : localIndex;

  const widgetMap = useMemo(
    () => new Map(allWidgets.map((w) => [w.id, w])),
    [allWidgets]
  );

  const branchFrame = useMemo(() => {
    if (followingPresenterName || !branchFrameId) return null;
    const candidate = widgetMap.get(branchFrameId);
    return candidate && candidate.type === "frame" && !candidate.style.hidden
      ? candidate
      : null;
  }, [branchFrameId, followingPresenterName, widgetMap]);

  const activeFrame = branchFrame ?? frames[currentIndex] ?? frames[0];

  // If the final slide has a Prototype Flow Arrow looping back to an earlier slide, allow Next -> to follow the loop
  const loopBackTargetIndex = useMemo(() => {
    if (
      branchFrame ||
      currentIndex < frames.length - 1 ||
      !activeFrame?.style.nextFrameId
    ) {
      return -1;
    }
    const idx = frames.findIndex(
      (f) => f.id === activeFrame.style.nextFrameId
    );
    return idx >= 0 && idx !== currentIndex ? idx : -1;
  }, [activeFrame, branchFrame, currentIndex, frames]);

  const branchNextFrameId = useMemo(() => {
    if (!branchFrame?.style.nextFrameId) return null;
    const nextF = widgetMap.get(branchFrame.style.nextFrameId);
    return nextF && nextF.type === "frame" && !nextF.style.hidden
      ? nextF.id
      : null;
  }, [branchFrame, widgetMap]);

  const canGoNext =
    Boolean(branchNextFrameId) ||
    (!branchFrame &&
      (currentIndex < frames.length - 1 || loopBackTargetIndex >= 0));

  const displayedReactions = liveReactions ?? fallbackReactions;

  // Measure available stage area so the Slide Page scales to fit cleanly at any window/mobile size
  useEffect(() => {
    const el = stageAreaRef.current;
    if (!el) return;
    const update = () => {
      setStageSize({ width: el.clientWidth, height: el.clientHeight });
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Presenter elapsed timer
  useEffect(() => {
    const start = Date.now();
    const id = window.setInterval(() => {
      setElapsedSec(Math.floor((Date.now() - start) / 1000));
    }, 1000);
    return () => window.clearInterval(id);
  }, []);

  // Track browser fullscreen state
  useEffect(() => {
    const onFsChange = () => {
      const fs = Boolean(document.fullscreenElement);
      setIsFullscreen(fs);
      if (fs) {
        setShowFilmstrip(false);
      }
    };
    document.addEventListener("fullscreenchange", onFsChange);
    return () => document.removeEventListener("fullscreenchange", onFsChange);
  }, []);

  const toggleFullscreen = useCallback(async () => {
    try {
      if (!document.fullscreenElement) {
        await containerRef.current?.requestFullscreen();
      } else {
        await document.exitFullscreen();
      }
    } catch {
      // Ignore if fullscreen blocked by browser policy
    }
  }, []);

  const handleClose = useCallback(() => {
    if (document.fullscreenElement) {
      void document.exitFullscreen().catch(() => {});
    }
    onClose();
  }, [onClose]);

  const navigateToSlide = useCallback(
    (
      nextIdx: number,
      opts?: { direction?: 1 | -1; transition?: FlowTransitionType }
    ) => {
      const clamped = Math.min(
        Math.max(0, nextIdx),
        Math.max(0, frames.length - 1)
      );
      if (followingPresenterName) {
        onStopFollowingPresenter?.();
      }
      setNavDirection(
        opts?.direction ?? (clamped >= currentIndex ? 1 : -1)
      );
      setActiveTransition(
        opts?.transition ?? activeFrame?.style.flowTransition ?? "slide"
      );
      setBranchFrameId(null);
      setLocalIndex(clamped);
      onSlideIndexChanged?.(clamped);
    },
    [
      activeFrame?.style.flowTransition,
      currentIndex,
      followingPresenterName,
      frames.length,
      onSlideIndexChanged,
      onStopFollowingPresenter,
    ]
  );

  const handleHotspotJump = useCallback(
    (targetFrameId: string, transition?: FlowTransitionType) => {
      const targetFrame = widgetMap.get(targetFrameId);
      if (!targetFrame || targetFrame.type !== "frame" || targetFrame.style.hidden) {
        return;
      }
      if (followingPresenterName) {
        onStopFollowingPresenter?.();
      }
      setHotspotBackStack((prev) => [
        ...prev.slice(-15),
        { index: currentIndex, branchId: branchFrameId },
      ]);
      const idxInDeck = frames.findIndex((f) => f.id === targetFrameId);
      if (idxInDeck >= 0) {
        navigateToSlide(idxInDeck, {
          direction: idxInDeck >= currentIndex ? 1 : -1,
          transition: transition ?? "dissolve",
        });
      } else {
        setNavDirection(1);
        setActiveTransition(transition ?? "dissolve");
        setBranchFrameId(targetFrameId);
      }
    },
    [
      branchFrameId,
      currentIndex,
      followingPresenterName,
      frames,
      navigateToSlide,
      onStopFollowingPresenter,
      widgetMap,
    ]
  );

  const handleHotspotBack = useCallback(() => {
    setHotspotBackStack((prev) => {
      if (prev.length === 0) return prev;
      const last = prev[prev.length - 1];
      setNavDirection(-1);
      setActiveTransition("dissolve");
      setBranchFrameId(last.branchId);
      setLocalIndex(last.index);
      onSlideIndexChanged?.(last.index);
      return prev.slice(0, -1);
    });
  }, [onSlideIndexChanged]);

  const goPrev = useCallback(() => {
    if (branchFrame) {
      if (hotspotBackStack.length > 0) {
        handleHotspotBack();
      } else {
        setBranchFrameId(null);
      }
      return;
    }
    const prevFrame = frames[currentIndex - 1];
    navigateToSlide(currentIndex - 1, {
      direction: -1,
      transition: prevFrame?.style.flowTransition ?? "slide",
    });
  }, [
    branchFrame,
    currentIndex,
    frames,
    handleHotspotBack,
    hotspotBackStack.length,
    navigateToSlide,
  ]);

  const goNext = useCallback(() => {
    const outTransition = activeFrame?.style.flowTransition ?? "slide";
    if (branchFrame) {
      if (branchNextFrameId) {
        handleHotspotJump(branchNextFrameId, outTransition);
      }
      return;
    }
    if (currentIndex < frames.length - 1) {
      navigateToSlide(currentIndex + 1, {
        direction: 1,
        transition: outTransition,
      });
    } else if (loopBackTargetIndex >= 0) {
      navigateToSlide(loopBackTargetIndex, {
        direction: 1,
        transition: outTransition,
      });
    }
  }, [
    activeFrame?.style.flowTransition,
    branchFrame,
    branchNextFrameId,
    currentIndex,
    frames.length,
    handleHotspotJump,
    loopBackTargetIndex,
    navigateToSlide,
  ]);

  const handleTriggerReaction = useCallback(
    (emoji: string) => {
      if (onSendReaction) {
        onSendReaction(emoji);
        return;
      }
      reactionCounterRef.current += 1;
      const id = generateUuid();
      const offsetPct = 14 + ((reactionCounterRef.current * 23) % 68);
      setFallbackReactions((prev) => [
        ...prev.slice(-14),
        {
          id,
          emoji,
          senderName: currentPersonaName,
          offsetPct,
        },
      ]);
      window.setTimeout(() => {
        setFallbackReactions((prev) => prev.filter((r) => r.id !== id));
      }, 2400);
    },
    [currentPersonaName, onSendReaction]
  );

  const handleCopyPresentationLink = useCallback(async () => {
    if (typeof window === "undefined" || !boardId) return;
    const query =
      flowIndex && flowIndex > 0
        ? `?flow=${flowIndex}`
        : activeFrame
          ? `?frame=${activeFrame.id}`
          : "";
    const url = `${window.location.origin}/present/${boardId}${query}`;
    await copyTextSafe(url);
    setLinkCopied(true);
    window.setTimeout(() => setLinkCopied(false), 2200);
  }, [activeFrame, boardId, flowIndex]);

  const handleCycleSlideTransition = useCallback(() => {
    if (!canInteract || !activeFrame || activeFrame.is_locked) return;
    const order: FlowTransitionType[] = [
      "slide",
      "dissolve",
      "zoom",
      "instant",
    ];
    const curr = activeFrame.style.flowTransition ?? "slide";
    const next = order[(order.indexOf(curr) + 1) % order.length];
    onUpdateWidget(activeFrame.id, {
      style: { ...activeFrame.style, flowTransition: next },
    });
  }, [activeFrame, canInteract, onUpdateWidget]);

  // Keyboard navigation inside Presentation Mode
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      const target = e.target as HTMLElement | null;
      const isTyping =
        Boolean(target) &&
        (target!.tagName === "INPUT" ||
          target!.tagName === "TEXTAREA" ||
          target!.isContentEditable);

      if (e.key === "Escape") {
        if (isTyping) {
          target?.blur();
          return;
        }
        e.stopPropagation();
        e.preventDefault();
        handleClose();
        return;
      }

      if (isTyping) return;
      e.stopPropagation();

      if (
        e.key === "ArrowRight" ||
        e.key === "PageDown" ||
        e.code === "Space"
      ) {
        e.preventDefault();
        goNext();
        return;
      }
      if (e.key === "ArrowLeft" || e.key === "PageUp") {
        e.preventDefault();
        goPrev();
        return;
      }
      if (e.key === "Backspace" && hotspotBackStack.length > 0) {
        e.preventDefault();
        handleHotspotBack();
        return;
      }
      if (e.key === "Home") {
        e.preventDefault();
        navigateToSlide(0, { direction: -1 });
        return;
      }
      if (e.key === "End") {
        e.preventDefault();
        navigateToSlide(Math.max(0, frames.length - 1), { direction: 1 });
        return;
      }
      if (e.key.toLowerCase() === "l") {
        e.preventDefault();
        setLaserEnabled((v) => !v);
        return;
      }
      if (e.key.toLowerCase() === "g") {
        e.preventDefault();
        setShowFilmstrip((v) => !v);
        return;
      }
      if (e.key.toLowerCase() === "n" && !followingPresenterName) {
        e.preventDefault();
        setShowSpeakerNotes((v) => !v);
        return;
      }
      if (e.key.toLowerCase() === "f") {
        e.preventDefault();
        void toggleFullscreen();
      }
    }
    window.addEventListener("keydown", onKeyDown, true);
    return () => window.removeEventListener("keydown", onKeyDown, true);
  }, [
    followingPresenterName,
    frames.length,
    goNext,
    goPrev,
    handleClose,
    handleHotspotBack,
    hotspotBackStack.length,
    navigateToSlide,
    toggleFullscreen,
  ]);

  // Fade out laser trail smoothly
  useEffect(() => {
    if (!laserEnabled || laserTrail.length === 0) return;
    const id = window.requestAnimationFrame(() => {
      const now = performance.now();
      setLaserTrail((prev) => prev.filter((pt) => now - pt.t < 420));
    });
    return () => window.cancelAnimationFrame(id);
  }, [laserEnabled, laserTrail]);

  // Collect all widgets belonging to the active Slide Page (parented OR spatially inside frame bounds)
  const slideWidgets = useMemo(() => {
    if (!activeFrame) return [];
    const fx1 = activeFrame.x;
    const fy1 = activeFrame.y;
    const fx2 = activeFrame.x + activeFrame.width;
    const fy2 = activeFrame.y + activeFrame.height;

    const inSlideIds = new Set<string>();
    const nonConnectors = allWidgets.filter(
      (w) => w.type !== "frame" && w.type !== "connector" && !w.style.hidden
    );

    for (const w of nonConnectors) {
      if (w.parent_frame_id === activeFrame.id) {
        inSlideIds.add(w.id);
        continue;
      }
      if (!w.parent_frame_id) {
        const cx = w.x + w.width / 2;
        const cy = w.y + w.height / 2;
        if (cx >= fx1 && cx <= fx2 && cy >= fy1 && cy <= fy2) {
          inSlideIds.add(w.id);
        }
      }
    }

    const connectors = allWidgets.filter(
      (w) => w.type === "connector" && !w.style.hidden
    );
    for (const c of connectors) {
      if (c.parent_frame_id === activeFrame.id) {
        inSlideIds.add(c.id);
        continue;
      }
      if (
        (c.style.fromId && inSlideIds.has(c.style.fromId)) ||
        (c.style.toId && inSlideIds.has(c.style.toId))
      ) {
        inSlideIds.add(c.id);
        continue;
      }
      const { start, end } = resolveConnectorEndpoints(c, widgetMap);
      if (
        start.x >= fx1 &&
        start.x <= fx2 &&
        start.y >= fy1 &&
        start.y <= fy2 &&
        end.x >= fx1 &&
        end.x <= fx2 &&
        end.y >= fy1 &&
        end.y <= fy2
      ) {
        inSlideIds.add(c.id);
      }
    }

    return allWidgets
      .filter((w) => inSlideIds.has(w.id))
      .sort((a, b) => a.z_index - b.z_index);
  }, [activeFrame, allWidgets, widgetMap]);

  // Presenter Stopwatch & Realtime Audience Q&A Broadcast Channel (must stay before early return!)
  useEffect(() => {
    if (!timerRunning) return;
    const id = window.setInterval(() => {
      setElapsedSeconds((s) => s + 1);
    }, 1000);
    return () => window.clearInterval(id);
  }, [timerRunning]);

  useEffect(() => {
    if (!boardId) return;
    const channel = supabase.channel(`board-presentation-qa:${boardId}`, {
      config: { broadcast: { self: false } },
    });
    channel
      .on("broadcast", { event: "qa" }, ({ payload }) => {
        const msg = payload as
          | { kind: "ask"; question: LiveQaQuestion }
          | { kind: "upvote"; id: string }
          | { kind: "answer"; id: string; answered: boolean }
          | { kind: "spotlight"; id: string | null };
        if (!msg) return;
        if (msg.kind === "ask") {
          setQaQuestions((prev) =>
            prev.some((q) => q.id === msg.question.id)
              ? prev
              : [msg.question, ...prev]
          );
        } else if (msg.kind === "upvote") {
          setQaQuestions((prev) =>
            prev.map((q) =>
              q.id === msg.id ? { ...q, upvotes: q.upvotes + 1 } : q
            )
          );
        } else if (msg.kind === "answer") {
          setQaQuestions((prev) =>
            prev.map((q) =>
              q.id === msg.id ? { ...q, answered: msg.answered } : q
            )
          );
        } else if (msg.kind === "spotlight") {
          setSpotlightQaId(msg.id);
        }
      })
      .subscribe();
    qaChannelRef.current = channel;
    return () => {
      qaChannelRef.current = null;
      void supabase.removeChannel(channel);
    };
  }, [boardId, supabase]);

  const sortedQaQuestions = useMemo(
    () =>
      [...qaQuestions].sort((a, b) => {
        if (a.answered !== b.answered) return a.answered ? 1 : -1;
        if (b.upvotes !== a.upvotes) return b.upvotes - a.upvotes;
        return b.createdAt - a.createdAt;
      }),
    [qaQuestions]
  );

  const spotlightQuestion = useMemo(
    () => qaQuestions.find((q) => q.id === spotlightQaId) ?? null,
    [qaQuestions, spotlightQaId]
  );

  if (!activeFrame) return null;

  const slideW = Math.max(240, activeFrame.width);
  const slideH = Math.max(180, activeFrame.height);
  const speakerNotesExtraW =
    !isFullscreen &&
    ((showSpeakerNotes && !followingPresenterName) || showQaPanel)
      ? 320
      : 0;
  const padX = isFullscreen ? 0 : 88 + speakerNotesExtraW;
  const padY = isFullscreen ? 0 : showFilmstrip ? 200 : 104;
  const slideScale = Math.max(
    0.15,
    Math.min(
      Math.max(200, stageSize.width - padX) / slideW,
      (stageSize.height - padY) / slideH,
      isFullscreen ? 6 : 2.4
    )
  );
  const progressPercent =
    ((currentIndex + 1) / Math.max(1, frames.length)) * 100;

  const slideHotspots = slideWidgets.filter((w) => {
    const tid = w.style.prototypeTargetFrameId;
    if (!tid || tid === activeFrame.id) return false;
    const tf = widgetMap.get(tid);
    return Boolean(tf && tf.type === "frame" && !tf.style.hidden);
  });

  function triggerHotspotHintFlash() {
    if (laserEnabled || slideHotspots.length === 0) return;
    if (hotspotFlashTimerRef.current !== null) {
      window.clearTimeout(hotspotFlashTimerRef.current);
    }
    setFlashHotspots(true);
    hotspotFlashTimerRef.current = window.setTimeout(() => {
      hotspotFlashTimerRef.current = null;
      setFlashHotspots(false);
    }, 620);
  }

  const transitionMotionProps = (() => {
    if (activeTransition === "instant") {
      return {
        initial: { opacity: 1, x: 0, scale: 1 },
        animate: { opacity: 1, x: 0, scale: 1 },
        exit: { opacity: 1, x: 0, scale: 1 },
        transition: { duration: 0.01 },
      };
    }
    if (activeTransition === "dissolve") {
      return {
        initial: { opacity: 0, x: 0, scale: 1 },
        animate: { opacity: 1, x: 0, scale: 1 },
        exit: { opacity: 0, x: 0, scale: 1 },
        transition: { duration: 0.28, ease: "easeInOut" as const },
      };
    }
    if (activeTransition === "zoom") {
      return {
        initial: {
          opacity: 0,
          x: 0,
          scale: navDirection > 0 ? 0.88 : 1.1,
        },
        animate: { opacity: 1, x: 0, scale: 1 },
        exit: {
          opacity: 0,
          x: 0,
          scale: navDirection > 0 ? 1.08 : 0.9,
        },
        transition: { type: "spring" as const, stiffness: 360, damping: 32 },
      };
    }
    // Default: "slide"
    return {
      initial: {
        opacity: 0,
        x: navDirection * 72,
        scale: isFullscreen ? 1 : 0.985,
      },
      animate: { opacity: 1, x: 0, scale: 1 },
      exit: {
        opacity: 0,
        x: -navDirection * 72,
        scale: isFullscreen ? 1 : 0.985,
      },
      transition: { type: "spring" as const, stiffness: 390, damping: 34 },
    };
  })();

  function handleSlidePointerMove(e: React.PointerEvent<HTMLDivElement>) {
    if (!laserEnabled) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const lx = Math.round((e.clientX - rect.left) / slideScale);
    const ly = Math.round((e.clientY - rect.top) / slideScale);
    const now = Date.now();
    setLaserTrail((prev) => [
      ...prev.slice(-28),
      { x: lx, y: ly, t: performance.now() },
    ]);
    if (
      isLiveBroadcastingToTeam &&
      onBroadcastLaserPoint &&
      now - lastLaserSentRef.current >= 42
    ) {
      lastLaserSentRef.current = now;
      onBroadcastLaserPoint(lx, ly);
    }
  }

  function handleSubmitQa(e: React.FormEvent) {
    e.preventDefault();
    const text = qaDraft.trim();
    if (!text) return;
    const question: LiveQaQuestion = {
      id: generateUuid(),
      text: text.slice(0, 280),
      authorName: qaAnonymous ? "Anonymous" : currentPersonaName,
      upvotes: 1,
      answered: false,
      createdAt: Date.now(),
    };
    setQaDraft("");
    setQaQuestions((prev) => [question, ...prev]);
    setUpvotedQaIds((prev) => [...prev, question.id]);
    void qaChannelRef.current?.send({
      type: "broadcast",
      event: "qa",
      payload: { kind: "ask", question },
    });
  }

  function handleUpvoteQa(id: string) {
    if (upvotedQaIds.includes(id)) return;
    setUpvotedQaIds((prev) => [...prev, id]);
    setQaQuestions((prev) =>
      prev.map((q) => (q.id === id ? { ...q, upvotes: q.upvotes + 1 } : q))
    );
    void qaChannelRef.current?.send({
      type: "broadcast",
      event: "qa",
      payload: { kind: "upvote", id },
    });
  }

  function handleToggleQaSpotlight(id: string) {
    const nextId = spotlightQaId === id ? null : id;
    setSpotlightQaId(nextId);
    void qaChannelRef.current?.send({
      type: "broadcast",
      event: "qa",
      payload: { kind: "spotlight", id: nextId },
    });
  }

  function handleToggleQaAnswered(id: string) {
    const target = qaQuestions.find((q) => q.id === id);
    if (!target) return;
    const nextAnswered = !target.answered;
    setQaQuestions((prev) =>
      prev.map((q) => (q.id === id ? { ...q, answered: nextAnswered } : q))
    );
    if (nextAnswered && spotlightQaId === id) {
      setSpotlightQaId(null);
      void qaChannelRef.current?.send({
        type: "broadcast",
        event: "qa",
        payload: { kind: "spotlight", id: null },
      });
    }
    void qaChannelRef.current?.send({
      type: "broadcast",
      event: "qa",
      payload: { kind: "answer", id, answered: nextAnswered },
    });
  }

  const nextSlideFrame =
    currentIndex + 1 < frames.length ? frames[currentIndex + 1] : null;
  const openQaCount = qaQuestions.filter((q) => !q.answered).length;
  const elapsedFormatted = `${String(Math.floor(elapsedSeconds / 60)).padStart(2, "0")}:${String(elapsedSeconds % 60).padStart(2, "0")}`;

  return (
    <motion.div
      ref={containerRef}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.2 }}
      onPointerDown={(e) => e.stopPropagation()}
      className="fixed inset-0 z-50 bg-black text-white flex flex-col select-none"
    >
      {/* Top Presentation Header (Hidden completely in Fullscreen Mode) */}
      {!isFullscreen && (
        <header className="h-13 px-5 border-b border-white/10 bg-[#080808] flex items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-7 h-7 rounded-lg bg-[#ffd02f] text-black font-black text-xs flex items-center justify-center shrink-0">
              m
            </div>
            <span className="text-xs font-semibold text-neutral-400 truncate max-w-[180px]">
              {boardTitle}
            </span>
            <span className="text-neutral-600">/</span>
            <span className="text-xs font-bold text-white truncate">
              {activeFrame.content || `Slide ${currentIndex + 1}`}
            </span>
            {branchFrame && (
              <span className="px-2 py-0.5 rounded-full bg-[#0d99ff]/20 border border-[#0d99ff]/50 text-[#38bdf8] text-[10px] font-bold shrink-0">
                Hotspot Screen
              </span>
            )}
            {hotspotBackStack.length > 0 && (
              <button
                type="button"
                onClick={handleHotspotBack}
                title="Kembali ke layar sebelum klik Hotspot (Backspace)"
                className="px-2 py-1 rounded-lg bg-[#0d99ff] hover:bg-[#0284c7] text-white text-[11px] font-bold inline-flex items-center gap-1 transition cursor-pointer shrink-0"
              >
                <ArrowLeft className="w-3 h-3" />
                Back
              </button>
            )}
          </div>

          <div className="flex items-center gap-1.5">
            {/* Share Dedicated Prototype / Presentation Player Link */}
            {boardId && (
              <button
                type="button"
                onClick={() => void handleCopyPresentationLink()}
                title="Copy Presentation / Prototype Player link (/present/...)"
                className={`px-2.5 py-1.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 transition cursor-pointer ${
                  linkCopied
                    ? "bg-emerald-600 text-white"
                    : "bg-white/[0.06] hover:bg-white/12 text-neutral-300 hover:text-white"
                }`}
              >
                {linkCopied ? (
                  <Check className="w-3.5 h-3.5" />
                ) : (
                  <Link2 className="w-3.5 h-3.5 text-[#38bdf8]" />
                )}
                <span className="hidden xl:inline">
                  {linkCopied ? "Link Disalin" : "Link Player"}
                </span>
              </button>
            )}

            {/* Live Audience Q&A Toggle */}
            <button
              type="button"
              onClick={() => {
                setShowQaPanel((v) => {
                  if (!v) setShowSpeakerNotes(false);
                  return !v;
                });
              }}
              title="Live Audience Q&A & Upvotes"
              className={`px-2.5 py-1.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 transition cursor-pointer ${
                showQaPanel
                  ? "bg-[#3859ff] text-white font-bold"
                  : "bg-white/[0.06] hover:bg-white/12 text-neutral-300"
              }`}
            >
              <MessageSquareMore className="w-3.5 h-3.5" />
              <span className="hidden lg:inline">Q&amp;A</span>
              {openQaCount > 0 && (
                <span className="px-1.5 py-0.2 rounded-full bg-[#ffd02f] text-black text-[10px] font-black leading-tight">
                  {openQaCount}
                </span>
              )}
            </button>

            {/* Private Speaker Notes & Teleprompter Toggle (Hidden from followers!) */}
            {!followingPresenterName && (
              <button
                type="button"
                onClick={() => {
                  setShowSpeakerNotes((v) => {
                    if (!v) setShowQaPanel(false);
                    return !v;
                  });
                }}
                title="Presenter Teleprompter & Speaker Notes (N)"
                className={`px-2.5 py-1.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 transition cursor-pointer ${
                  showSpeakerNotes
                    ? "bg-[#ffd02f] text-black font-bold"
                    : "bg-white/[0.06] hover:bg-white/12 text-neutral-300"
                }`}
              >
                <FileText className="w-3.5 h-3.5" />
                <span className="hidden lg:inline">Teleprompter</span>
                {Boolean(activeFrame.style.speakerNotes?.trim()) &&
                  !showSpeakerNotes && (
                    <span className="w-1.5 h-1.5 rounded-full bg-[#ffd02f]" />
                  )}
              </button>
            )}
            {/* Follower Indicator OR Live Broadcast to Team Toggle */}
            {followingPresenterName ? (
              <button
                type="button"
                onClick={onStopFollowingPresenter}
                title="Click to leave presenter sync and navigate freely"
                className="px-2.5 py-1.5 rounded-xl bg-rose-600/90 hover:bg-rose-600 text-white text-xs font-bold inline-flex items-center gap-1.5 transition cursor-pointer"
              >
                <span className="w-2 h-2 rounded-full bg-white animate-pulse" />
                <span>Live: {followingPresenterName}</span>
              </button>
            ) : (
              onToggleLiveBroadcast && (
                <button
                  type="button"
                  onClick={onToggleLiveBroadcast}
                  title="Tampilkan & sinkronkan slide ini secara real-time ke seluruh rekan tim di board"
                  className={`px-2.5 py-1.5 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 transition cursor-pointer ${
                    isLiveBroadcastingToTeam
                      ? "bg-rose-600 text-white shadow-sm shadow-rose-600/40"
                      : "bg-white/[0.08] hover:bg-white/15 text-neutral-200 border border-white/10"
                  }`}
                >
                  <Radio
                    className={`w-3.5 h-3.5 ${
                      isLiveBroadcastingToTeam ? "animate-pulse" : ""
                    }`}
                  />
                  <span>
                    {isLiveBroadcastingToTeam ? "Live ke Tim" : "Present ke Tim"}
                  </span>
                </button>
              )
            )}

            {/* Quick Share Screen Trigger Inside Presentation Mode */}
            {onRequestStartScreenShare && !followingPresenterName && (
              <button
                type="button"
                onClick={onRequestStartScreenShare}
                title="Bagikan Layar / Aplikasi / Tab Browser (Share Screen)"
                className="px-2.5 py-1.5 rounded-xl bg-white/[0.06] hover:bg-white/12 text-neutral-300 hover:text-white text-xs font-semibold inline-flex items-center gap-1.5 transition cursor-pointer"
              >
                <MonitorUp className="w-3.5 h-3.5" />
                <span className="hidden lg:inline">Share Screen</span>
              </button>
            )}

            {/* Presenter Clock */}
            <div className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white/[0.06] border border-white/10 text-[11px] font-mono text-neutral-300">
              <Clock className="w-3 h-3 text-[#ffd02f]" />
              <span>
                {String(Math.floor(elapsedSec / 60)).padStart(2, "0")}:
                {String(elapsedSec % 60).padStart(2, "0")}
              </span>
            </div>

            {/* Laser Pointer Toggle (L) */}
            <button
              type="button"
              onClick={() => {
                setLaserEnabled((v) => !v);
                setLaserTrail([]);
              }}
              title="Laser Pointer (L)"
              className={`px-2.5 py-1.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 transition cursor-pointer ${
                laserEnabled
                  ? "bg-rose-600 text-white shadow-sm shadow-rose-600/40"
                  : "bg-white/[0.06] hover:bg-white/12 text-neutral-300"
              }`}
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span className="hidden md:inline">Laser</span>
            </button>

            {/* All Slides Overview Strip Toggle (G) */}
            <button
              type="button"
              onClick={() => setShowFilmstrip((v) => !v)}
              title="Daftar Slide (G)"
              className={`px-2.5 py-1.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 transition cursor-pointer ${
                showFilmstrip
                  ? "bg-white text-black"
                  : "bg-white/[0.06] hover:bg-white/12 text-neutral-300"
              }`}
            >
              <LayoutGrid className="w-3.5 h-3.5" />
              <span className="hidden md:inline">Slides</span>
            </button>

            {/* Browser Fullscreen Toggle (F) */}
            <button
              type="button"
              onClick={() => void toggleFullscreen()}
              title="Fullscreen (F)"
              className="p-1.5 rounded-xl bg-white/[0.06] hover:bg-white/12 text-neutral-300 transition cursor-pointer"
            >
              {isFullscreen ? (
                <Minimize2 className="w-4 h-4" />
              ) : (
                <Maximize2 className="w-4 h-4" />
              )}
            </button>

            {/* Exit Presentation Mode (Esc) */}
            <button
              type="button"
              onClick={handleClose}
              className="px-3 py-1.5 rounded-xl bg-white/12 hover:bg-white/20 text-white text-xs font-bold inline-flex items-center gap-1.5 transition cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
              {standalonePlayer ? "Buka Board" : "Exit"}
            </button>
          </div>
        </header>
      )}

      {/* Main Dedicated Slide Theater Stage */}
      <div
        ref={stageAreaRef}
        className="relative flex-1 bg-black flex items-center justify-center overflow-hidden"
      >
        {/* Left Previous Slide Edge Button (Hidden in Fullscreen Mode) */}
        {!isFullscreen && (
          <button
            type="button"
            disabled={currentIndex === 0 && !branchFrame}
            onClick={goPrev}
            title="Previous Slide (←)"
            className="absolute left-3 z-20 w-10 h-10 rounded-full bg-white/10 hover:bg-white/20 disabled:opacity-20 flex items-center justify-center text-white transition cursor-pointer"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>
        )}

        {/* Scaled Standalone Slide Page Box with Configurable Transition */}
        <AnimatePresence mode="wait">
          <motion.div
            key={activeFrame.id}
            initial={transitionMotionProps.initial}
            animate={transitionMotionProps.animate}
            exit={transitionMotionProps.exit}
            transition={transitionMotionProps.transition}
            style={{
              width: slideW * slideScale,
              height: slideH * slideScale,
              marginRight: speakerNotesExtraW,
            }}
            className="relative flex items-center justify-center"
          >
            <div
              onPointerMove={handleSlidePointerMove}
              onClick={triggerHotspotHintFlash}
              style={{
                width: slideW,
                height: slideH,
                borderRadius: isFullscreen
                  ? 0
                  : (activeFrame.style.borderRadius ?? 16),
                backgroundColor: activeFrame.style.fill || "#ffffff",
                transform: `scale(${slideScale})`,
                transformOrigin: "top left",
              }}
              className={`absolute left-0 top-0 overflow-hidden text-neutral-900 ${
                isFullscreen
                  ? ""
                  : "shadow-[0_28px_90px_rgba(0,0,0,0.9)]"
              } ${laserEnabled ? "cursor-crosshair" : "cursor-default"}`}
            >
            {/* Shifted Coordinate Space so all Slide children render at exact relative positions */}
            <div
              style={{
                position: "absolute",
                left: -activeFrame.x,
                top: -activeFrame.y,
              }}
            >
              {slideWidgets.map((w) => {
                if (w.type === "connector" || w.type === "pen") return null;

                const isMaskedByPrivateMode =
                  privateModeActive &&
                  w.type === "sticky" &&
                  w.author_name !== currentPersonaName &&
                  (w.created_by ? w.created_by !== currentUserId : true);

                if (w.type === "sticky") {
                  const fontCss = resolveFontCss(w.style.fontFamily);
                  return (
                    <div
                      key={w.id}
                      style={{
                        left: w.x,
                        top: w.y,
                        width: w.width,
                        height: w.height,
                        backgroundColor: w.style.fill || "#fff9b1",
                        color: w.style.textColor || "#1c1c1e",
                        fontSize: w.style.fontSize || 15,
                        fontFamily: fontCss,
                        outline: "1px solid rgba(5, 0, 56, 0.06)",
                      }}
                      className="absolute rounded-[4px] miro-sticky-shadow p-4 flex flex-col justify-between"
                    >
                      {isMaskedByPrivateMode ? (
                        <div className="flex-1 flex flex-col items-center justify-center text-center opacity-60 gap-1">
                          <EyeOff className="w-5 h-5" />
                          <span className="text-xs font-semibold">
                            Tersembunyi (Private Mode)
                          </span>
                        </div>
                      ) : (
                        <div className="whitespace-pre-wrap break-words leading-snug font-medium overflow-hidden flex-1">
                          {w.content}
                        </div>
                      )}

                      <div className="pt-2 flex items-center justify-between text-[10px] opacity-75">
                        <span className="truncate font-semibold max-w-[110px]">
                          {isMaskedByPrivateMode ? "Anonim" : w.author_name}
                        </span>
                        <button
                          type="button"
                          onClick={(e) => onVoteSticky(w, e)}
                          className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full bg-slate-900/10 font-bold cursor-pointer"
                        >
                          <ThumbsUp className="w-2.5 h-2.5" />
                          <span>{w.style.votes ?? 0}</span>
                        </button>
                      </div>
                    </div>
                  );
                }

                if (w.type === "shape") {
                  const variant = w.style.variant || "rounded";
                  const fill = w.style.fill || "#e0e7ff";
                  const stroke = w.style.stroke || "#4f46e5";
                  const sw = w.style.strokeWidth ?? 2;

                  return (
                    <div
                      key={w.id}
                      style={{
                        left: w.x,
                        top: w.y,
                        width: w.width,
                        height: w.height,
                      }}
                      className="absolute flex items-center justify-center"
                    >
                      <svg
                        width={w.width}
                        height={w.height}
                        className="absolute inset-0 pointer-events-none"
                      >
                        {variant === "circle" ? (
                          <ellipse
                            cx={w.width / 2}
                            cy={w.height / 2}
                            rx={Math.max(4, w.width / 2 - sw)}
                            ry={Math.max(4, w.height / 2 - sw)}
                            fill={fill}
                            stroke={stroke}
                            strokeWidth={sw}
                          />
                        ) : variant === "diamond" ? (
                          <polygon
                            points={`${w.width / 2},${sw} ${w.width - sw},${w.height / 2} ${w.width / 2},${w.height - sw} ${sw},${w.height / 2}`}
                            fill={fill}
                            stroke={stroke}
                            strokeWidth={sw}
                            strokeLinejoin="round"
                          />
                        ) : (
                          <rect
                            x={sw / 2}
                            y={sw / 2}
                            width={Math.max(4, w.width - sw)}
                            height={Math.max(4, w.height - sw)}
                            rx={
                              variant === "pill"
                                ? Math.min(w.width, w.height) / 2
                                : variant === "rounded"
                                  ? 16
                                  : 4
                            }
                            fill={fill}
                            stroke={stroke}
                            strokeWidth={sw}
                          />
                        )}
                      </svg>
                      <div
                        className="relative z-10 w-full px-4 font-semibold"
                        style={{
                          color: w.style.textColor || "#1c1c1e",
                          fontSize: w.style.fontSize || 15,
                          fontFamily: resolveFontCss(w.style.fontFamily),
                          textAlign: w.style.textAlign || "center",
                        }}
                      >
                        <span className="whitespace-pre-wrap break-words">
                          {w.content}
                        </span>
                      </div>
                    </div>
                  );
                }

                if (w.type === "text") {
                  return (
                    <div
                      key={w.id}
                      style={{
                        left: w.x,
                        top: w.y,
                        width: w.width,
                        minHeight: w.height,
                        color: w.style.textColor || "#1c1c1e",
                        fontSize: w.style.fontSize || 22,
                        fontFamily: resolveFontCss(w.style.fontFamily),
                        textAlign: w.style.textAlign || "left",
                      }}
                      className="absolute p-1.5 font-semibold leading-relaxed"
                    >
                      <div className="whitespace-pre-wrap break-words">
                        {w.content}
                      </div>
                    </div>
                  );
                }

                if (w.type === "image") {
                  return (
                    <div
                      key={w.id}
                      style={{
                        left: w.x,
                        top: w.y,
                        width: w.width,
                        height: w.height,
                      }}
                      className="absolute rounded-xl overflow-hidden shadow-md bg-slate-100"
                    >
                      {w.style.imageUrl && (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={w.style.imageUrl}
                          alt={w.content || "Board image"}
                          draggable={false}
                          className="w-full h-full object-cover"
                        />
                      )}
                      {w.content && (
                        <div className="absolute inset-x-0 bottom-0 px-2.5 py-1 bg-slate-950/70 text-white text-xs font-medium truncate">
                          {w.content}
                        </div>
                      )}
                    </div>
                  );
                }

                if (w.type === "sticker") {
                  const st = w.style.stickerData;
                  const emoji = st?.emoji || w.content || "👍";
                  const bg = st?.badgeColor || "#ffffff";
                  return (
                    <div
                      key={w.id}
                      style={{
                        left: w.x,
                        top: w.y,
                        width: w.width,
                        height: w.height,
                        backgroundColor: bg,
                      }}
                      className="absolute rounded-full shadow-md border-2 border-white flex items-center justify-center select-none"
                    >
                      <span
                        style={{
                          fontSize: Math.max(
                            18,
                            Math.round(Math.min(w.width, w.height) * 0.54)
                          ),
                        }}
                        className="leading-none"
                      >
                        {emoji}
                      </span>
                    </div>
                  );
                }

                return (
                  <FormatWidgetRenderer
                    key={w.id}
                    widget={w}
                    canEdit={canInteract}
                    isSelected={false}
                    onPointerDownHeader={() => {}}
                    onUpdateWidget={onUpdateWidget}
                    onRunFlowNode={() => {}}
                    onTogglePlayTalktrack={() => {}}
                    renderAnchors={() => null}
                    renderResizeHandle={() => null}
                  />
                );
              })}

              {/* Connectors & Pen Strokes inside Slide Page */}
              <svg
                style={{
                  left: activeFrame.x,
                  top: activeFrame.y,
                }}
                width={slideW}
                height={slideH}
                viewBox={`${activeFrame.x} ${activeFrame.y} ${slideW} ${slideH}`}
                className="absolute pointer-events-none"
              >
                <defs>
                  <marker
                    id="slide-arrowhead"
                    viewBox="0 0 10 10"
                    refX="8"
                    refY="5"
                    markerWidth="6"
                    markerHeight="6"
                    orient="auto-start-reverse"
                  >
                    <path d="M 0 1 L 10 5 L 0 9 z" fill="context-stroke" />
                  </marker>
                </defs>

                {slideWidgets.map((w) => {
                  if (w.type === "connector") {
                    const { start, end } = resolveConnectorEndpoints(
                      w,
                      widgetMap
                    );
                    const { path, midX, midY } = buildConnectorSvgPath(
                      start,
                      end,
                      w.style.routing || "curved"
                    );
                    return (
                      <g key={w.id}>
                        <path
                          d={path}
                          fill="none"
                          stroke={w.style.stroke || "#475569"}
                          strokeWidth={w.style.strokeWidth || 2.5}
                          markerEnd={
                            w.style.endArrow === false
                              ? undefined
                              : "url(#slide-arrowhead)"
                          }
                        />
                        {w.content && (
                          <foreignObject
                            x={midX - 65}
                            y={midY - 16}
                            width={130}
                            height={32}
                          >
                            <div className="w-full h-full flex items-center justify-center">
                              <span className="px-2 py-0.5 rounded-full bg-white border border-slate-300 text-[11px] font-semibold text-slate-700">
                                {w.content}
                              </span>
                            </div>
                          </foreignObject>
                        )}
                      </g>
                    );
                  }

                  if (
                    w.type === "pen" &&
                    w.style.points &&
                    w.style.points.length > 0
                  ) {
                    const d = w.style.points
                      .map(
                        (pt, idx) =>
                          `${idx === 0 ? "M" : "L"} ${w.x + pt[0]} ${w.y + pt[1]}`
                      )
                      .join(" ");
                    return (
                      <path
                        key={w.id}
                        d={d}
                        fill="none"
                        stroke={w.style.stroke || "#0f172a"}
                        strokeWidth={w.style.strokeWidth || 3}
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    );
                  }
                  return null;
                })}
              </svg>

              {/* Interactive Clickable Prototype Hotspots Inside the Slide */}
              {!laserEnabled &&
                slideHotspots.map((hw) => {
                  const targetId = hw.style.prototypeTargetFrameId!;
                  const targetF = widgetMap.get(targetId);
                  const targetTitle =
                    targetF?.content || targetF?.style.layerName || "Slide Tujuan";
                  return (
                    <button
                      key={`hotspot-${hw.id}`}
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleHotspotJump(
                          targetId,
                          hw.style.prototypeTransition ?? "dissolve"
                        );
                      }}
                      title={`Interactive Hotspot → ${targetTitle}`}
                      style={{
                        left: hw.x,
                        top: hw.y,
                        width: Math.max(24, hw.width),
                        height: Math.max(24, hw.height),
                        borderRadius:
                          hw.type === "shape" && hw.style.variant === "pill"
                            ? 999
                            : hw.type === "shape" &&
                                hw.style.variant === "circle"
                              ? "50%"
                              : (hw.style.borderRadius ?? 12),
                      }}
                      className={`group/hs absolute z-20 cursor-pointer transition-all ${
                        flashHotspots
                          ? "ring-4 ring-[#0d99ff] bg-[#0d99ff]/22"
                          : "hover:ring-3 hover:ring-[#0d99ff]/85 hover:bg-[#0d99ff]/8"
                      }`}
                    >
                      <span
                        className={`absolute -top-2.5 -right-2.5 w-6 h-6 rounded-full bg-[#0d99ff] text-white shadow-md flex items-center justify-center transition-opacity ${
                          flashHotspots
                            ? "opacity-100"
                            : "opacity-0 group-hover/hs:opacity-100"
                        }`}
                      >
                        <MousePointerClick className="w-3.5 h-3.5" />
                      </span>
                    </button>
                  );
                })}
            </div>

            {/* Glowing Laser Pointer Overlay (Local Presenter OR Synced Remote Presenter) */}
            {((laserEnabled && laserTrail.length > 0) || remoteLaserPoint) && (
              <svg
                width={slideW}
                height={slideH}
                className="absolute inset-0 pointer-events-none z-30"
              >
                {laserEnabled && laserTrail.length > 1 && (
                  <polyline
                    points={laserTrail.map((p) => `${p.x},${p.y}`).join(" ")}
                    fill="none"
                    stroke="rgba(244,63,94,0.65)"
                    strokeWidth={4}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                )}
                {laserEnabled && laserTrail.length > 0 && (
                  <circle
                    cx={laserTrail[laserTrail.length - 1].x}
                    cy={laserTrail[laserTrail.length - 1].y}
                    r={6}
                    fill="#e11d48"
                    stroke="#ffffff"
                    strokeWidth={2}
                  />
                )}
                {remoteLaserPoint && (
                  <g>
                    <circle
                      cx={remoteLaserPoint.x}
                      cy={remoteLaserPoint.y}
                      r={13}
                      fill="rgba(244,63,94,0.28)"
                    />
                    <circle
                      cx={remoteLaserPoint.x}
                      cy={remoteLaserPoint.y}
                      r={6.5}
                      fill="#e11d48"
                      stroke="#ffffff"
                      strokeWidth={2}
                    />
                  </g>
                )}
              </svg>
            )}
          </div>
          </motion.div>
        </AnimatePresence>

        {/* Right Next Slide Edge Button (Hidden in Fullscreen Mode) */}
        {!isFullscreen && (
          <button
            type="button"
            disabled={!canGoNext}
            onClick={goNext}
            title={
              currentIndex >= frames.length - 1 && loopBackTargetIndex >= 0
                ? `Loop ke Slide ${loopBackTargetIndex + 1} (→ / Space)`
                : "Next Slide (→ / Space)"
            }
            style={{
              right: speakerNotesExtraW > 0 ? speakerNotesExtraW + 16 : 12,
            }}
            className="absolute z-20 w-10 h-10 rounded-full bg-white/10 hover:bg-white/20 disabled:opacity-20 flex items-center justify-center text-white transition cursor-pointer"
          >
            <ChevronRight className="w-5 h-5" />
          </button>
        )}

        {/* Private Presenter Speaker Notes Side Panel (Strictly local to Presenter — never shown to Followers) */}
        <AnimatePresence>
          {!isFullscreen && showSpeakerNotes && !followingPresenterName && (
            <motion.aside
              initial={{ opacity: 0, x: 24 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 24 }}
              transition={{ type: "spring", stiffness: 420, damping: 34 }}
              className="absolute right-3 top-3 bottom-3 w-[304px] z-30 rounded-2xl bg-[#111113]/95 backdrop-blur-md border border-white/15 shadow-2xl flex flex-col overflow-hidden"
            >
              <div className="px-4 py-3 border-b border-white/10 flex items-center justify-between">
                <div>
                  <p className="text-[10.5px] font-bold uppercase tracking-wider text-[#ffd02f]">
                    Private Speaker Notes
                  </p>
                  <p className="text-[11px] text-neutral-400 truncate max-w-[215px]">
                    {activeFrame.content || `Slide ${currentIndex + 1}`}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowSpeakerNotes(false)}
                  className="p-1 rounded-lg hover:bg-white/10 text-neutral-400 hover:text-white cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
              <div className="px-4 py-2 bg-amber-500/10 border-b border-white/10 flex items-center justify-between gap-2 text-[10.5px] text-amber-200/90">
                <span className="inline-flex items-center gap-1.5 font-mono font-bold text-white">
                  <Clock className="w-3 h-3 text-[#ffd02f]" />
                  <button
                    type="button"
                    onClick={() => setTimerRunning((r) => !r)}
                    title="Click to pause/resume stopwatch"
                    className="cursor-pointer hover:text-[#ffd02f]"
                  >
                    {elapsedFormatted}
                  </button>
                  <button
                    type="button"
                    onClick={() => setElapsedSeconds(0)}
                    title="Reset stopwatch"
                    className="text-neutral-400 hover:text-white cursor-pointer"
                  >
                    <RotateCcw className="w-3 h-3" />
                  </button>
                </span>
                <div className="flex items-center gap-1">
                  {(["sm", "md", "lg"] as const).map((sz) => (
                    <button
                      key={sz}
                      type="button"
                      onClick={() => setTeleprompterSize(sz)}
                      className={`px-1.5 py-0.5 rounded text-[10px] font-bold uppercase cursor-pointer ${
                        teleprompterSize === sz
                          ? "bg-[#ffd02f] text-black"
                          : "bg-white/10 text-neutral-300"
                      }`}
                    >
                      {sz}
                    </button>
                  ))}
                </div>
              </div>
              <div className="flex-1 p-3 flex flex-col gap-3 min-h-0">
                {canInteract && !activeFrame.is_locked ? (
                  <textarea
                    value={activeFrame.style.speakerNotes ?? ""}
                    onChange={(e) =>
                      onUpdateWidget(activeFrame.id, {
                        style: {
                          ...activeFrame.style,
                          speakerNotes: e.target.value,
                        },
                      })
                    }
                    placeholder="Write talking points, key metrics, or speaker notes for this slide..."
                    className={`w-full flex-1 resize-none bg-white/[0.04] border border-white/10 rounded-xl p-3 leading-relaxed text-neutral-100 placeholder:text-neutral-500 focus:outline-none focus:border-[#ffd02f]/70 select-text ${
                      teleprompterSize === "lg"
                        ? "text-[17px]"
                        : teleprompterSize === "sm"
                          ? "text-[12px]"
                          : "text-[14px]"
                    }`}
                  />
                ) : (
                  <div
                    className={`w-full flex-1 overflow-y-auto rounded-xl bg-white/[0.03] border border-white/10 p-3 leading-relaxed text-neutral-200 whitespace-pre-wrap select-text ${
                      teleprompterSize === "lg"
                        ? "text-[17px]"
                        : teleprompterSize === "sm"
                          ? "text-[12px]"
                          : "text-[14px]"
                    }`}
                  >
                    {activeFrame.style.speakerNotes?.trim() ||
                      "No speaker notes for this slide yet."}
                  </div>
                )}

                {/* Up Next Slide Teleprompter Preview */}
                <div className="rounded-xl border border-white/10 bg-white/[0.04] p-2.5 shrink-0">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-neutral-400">
                    Up Next
                  </p>
                  {nextSlideFrame ? (
                    <button
                      type="button"
                      onClick={goNext}
                      className="mt-1 w-full text-left group cursor-pointer"
                    >
                      <p className="text-xs font-semibold text-white group-hover:text-[#ffd02f] truncate">
                        Slide {currentIndex + 2}:{" "}
                        {nextSlideFrame.content || `Frame ${currentIndex + 2}`}
                      </p>
                      <p className="text-[11px] text-neutral-400 truncate mt-0.5">
                        {nextSlideFrame.style.speakerNotes?.trim() ||
                          "Click to advance to next slide →"}
                      </p>
                    </button>
                  ) : (
                    <p className="mt-1 text-xs text-neutral-500">
                      End of presentation deck
                    </p>
                  )}
                </div>
              </div>
            </motion.aside>
          )}

          {/* Live Audience Q&A & Upvote Panel */}
          {!isFullscreen && showQaPanel && (
            <motion.aside
              initial={{ opacity: 0, x: 40 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 40 }}
              transition={{ type: "spring", stiffness: 420, damping: 34 }}
              onClick={(e) => e.stopPropagation()}
              className="absolute right-0 top-0 bottom-0 w-80 bg-[#0d0d10]/95 backdrop-blur-md border-l border-white/12 flex flex-col z-40"
            >
              <div className="px-4 py-3 border-b border-white/10 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <MessageSquareMore className="w-4 h-4 text-[#3859ff]" />
                  <span className="text-xs font-bold text-white">
                    Live Audience Q&amp;A
                  </span>
                  <span className="text-[10.5px] font-mono text-neutral-400">
                    ({openQaCount} open)
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setShowQaPanel(false)}
                  className="p-1 rounded-lg hover:bg-white/10 text-neutral-400 hover:text-white cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto p-3 space-y-2">
                {sortedQaQuestions.length === 0 ? (
                  <p className="text-xs text-neutral-500 text-center py-8">
                    No audience questions yet. Ask a question below!
                  </p>
                ) : (
                  sortedQaQuestions.map((q) => {
                    const isPinned = spotlightQaId === q.id;
                    const alreadyUpvoted = upvotedQaIds.includes(q.id);
                    return (
                      <div
                        key={q.id}
                        className={`rounded-xl border p-2.5 space-y-2 transition ${
                          isPinned
                            ? "bg-[#3859ff]/20 border-[#3859ff]"
                            : q.answered
                              ? "bg-white/[0.02] border-white/8 opacity-55"
                              : "bg-white/[0.05] border-white/10"
                        }`}
                      >
                        <p className="text-xs text-white leading-relaxed select-text">
                          {q.text}
                        </p>
                        <div className="flex items-center justify-between gap-2 text-[10.5px]">
                          <span className="text-neutral-400 truncate">
                            {q.authorName}
                          </span>
                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={() => handleUpvoteQa(q.id)}
                              className={`px-1.5 py-0.5 rounded-md inline-flex items-center gap-1 font-bold cursor-pointer ${
                                alreadyUpvoted
                                  ? "bg-[#3859ff] text-white"
                                  : "bg-white/10 hover:bg-white/20 text-neutral-200"
                              }`}
                            >
                              <ThumbsUp className="w-2.5 h-2.5" />
                              <span>{q.upvotes}</span>
                            </button>
                            {!followingPresenterName && (
                              <>
                                <button
                                  type="button"
                                  onClick={() => handleToggleQaSpotlight(q.id)}
                                  title="Spotlight question on slide"
                                  className={`px-1.5 py-0.5 rounded-md inline-flex items-center gap-1 font-semibold cursor-pointer ${
                                    isPinned
                                      ? "bg-[#ffd02f] text-black"
                                      : "bg-white/10 hover:bg-white/20 text-neutral-200"
                                  }`}
                                >
                                  <Pin className="w-2.5 h-2.5" />
                                  <span>{isPinned ? "Live" : "Show"}</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleToggleQaAnswered(q.id)}
                                  title="Mark answered"
                                  className="px-1.5 py-0.5 rounded-md bg-white/10 hover:bg-emerald-600 text-neutral-200 hover:text-white cursor-pointer"
                                >
                                  <Check className="w-2.5 h-2.5" />
                                </button>
                              </>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>

              <form
                onSubmit={handleSubmitQa}
                className="p-3 border-t border-white/10 space-y-2 bg-black/50"
              >
                <div className="flex items-center gap-1.5">
                  <input
                    type="text"
                    value={qaDraft}
                    onKeyDown={(e) => e.stopPropagation()}
                    onChange={(e) => setQaDraft(e.target.value)}
                    placeholder="Ask a question..."
                    className="flex-1 h-8 px-2.5 rounded-lg bg-white/[0.08] border border-white/15 text-xs text-white placeholder:text-neutral-400 focus:outline-none focus:border-[#3859ff]"
                  />
                  <button
                    type="submit"
                    disabled={!qaDraft.trim()}
                    className="w-8 h-8 rounded-lg bg-[#3859ff] hover:bg-[#314cd9] disabled:opacity-40 text-white flex items-center justify-center cursor-pointer"
                  >
                    <Send className="w-3.5 h-3.5" />
                  </button>
                </div>
                <label className="flex items-center gap-1.5 text-[11px] text-neutral-400 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={qaAnonymous}
                    onChange={(e) => setQaAnonymous(e.target.checked)}
                    className="accent-[#3859ff]"
                  />
                  <span>Ask anonymously</span>
                </label>
              </form>
            </motion.aside>
          )}
        </AnimatePresence>

        {/* Spotlighted Audience Q&A Card Overlaid on Slide Stage */}
        <AnimatePresence>
          {spotlightQuestion && (
            <motion.div
              initial={{ opacity: 0, y: 20, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 14, scale: 0.96 }}
              className="absolute bottom-14 left-1/2 -translate-x-1/2 z-35 w-[min(560px,90%)] rounded-2xl bg-[#111218]/95 backdrop-blur-md border border-[#3859ff]/70 shadow-2xl px-5 py-3.5 text-white"
            >
              <div className="flex items-center justify-between gap-2 mb-1">
                <span className="inline-flex items-center gap-1.5 text-[10.5px] font-bold uppercase tracking-wider text-[#ffd02f]">
                  <MessageSquareMore className="w-3.5 h-3.5" />
                  Audience Q&amp;A · {spotlightQuestion.authorName}
                </span>
                {!followingPresenterName && (
                  <button
                    type="button"
                    onClick={() => handleToggleQaSpotlight(spotlightQuestion.id)}
                    className="text-neutral-400 hover:text-white cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
              <p className="text-[14.5px] font-semibold leading-snug">
                &ldquo;{spotlightQuestion.text}&rdquo;
              </p>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Live Floating Audience Emoji Reactions */}
        <div className="absolute inset-x-0 bottom-4 top-16 pointer-events-none overflow-hidden z-30">
          <AnimatePresence>
            {displayedReactions.map((rx) => (
              <motion.div
                key={rx.id}
                initial={{ opacity: 0, y: 20, scale: 0.6 }}
                animate={{ opacity: [0, 1, 1, 0], y: -260, scale: [0.7, 1.18, 1] }}
                exit={{ opacity: 0 }}
                transition={{ duration: 2.3, ease: "easeOut" }}
                style={{ left: `${rx.offsetPct}%` }}
                className="absolute bottom-2 -translate-x-1/2 flex flex-col items-center gap-0.5"
              >
                <span className="text-3xl drop-shadow-[0_4px_12px_rgba(0,0,0,0.65)]">
                  {rx.emoji}
                </span>
                <span className="px-2 py-0.5 rounded-full bg-black/75 border border-white/15 text-[10px] font-bold text-white whitespace-nowrap">
                  {rx.senderName}
                </span>
              </motion.div>
            ))}
          </AnimatePresence>
        </div>

        {/* Fullscreen Minimal Bottom Controls + Slide Progress ONLY */}
        {isFullscreen && (
          <div className="absolute inset-x-0 bottom-0 z-30 pointer-events-none flex flex-col items-center">
            <div className="pointer-events-auto mb-3 px-2 py-1 rounded-full bg-black/80 backdrop-blur-md border border-white/15 shadow-2xl flex items-center gap-1.5 text-xs text-white">
              <button
                type="button"
                disabled={currentIndex === 0}
                onClick={goPrev}
                title="Previous (←)"
                className="w-7 h-7 rounded-full hover:bg-white/15 disabled:opacity-30 flex items-center justify-center transition cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>

              <span className="px-2 font-mono text-[11.5px] font-bold text-white/95">
                {currentIndex + 1} / {frames.length}
              </span>

              <button
                type="button"
                disabled={!canGoNext}
                onClick={goNext}
                title={
                  currentIndex >= frames.length - 1 && loopBackTargetIndex >= 0
                    ? `Loop ke Slide ${loopBackTargetIndex + 1} (→ / Space)`
                    : "Next (→ / Space)"
                }
                className="w-7 h-7 rounded-full hover:bg-white/15 disabled:opacity-30 flex items-center justify-center transition cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>

            {/* Fullscreen Bottom Slide Progress Line */}
            <div className="w-full h-1 bg-white/12">
              <div
                style={{ width: `${progressPercent}%` }}
                className="h-full bg-white transition-all duration-200"
              />
            </div>
          </div>
        )}
      </div>

      {/* Optional Slide Filmstrip Drawer (Only outside Fullscreen) */}
      {!isFullscreen && showFilmstrip && (
        <div className="px-6 py-2.5 bg-[#080808] border-t border-white/10 flex items-center gap-3 overflow-x-auto shrink-0">
          {frames.map((f, idx) => {
            const active = idx === currentIndex;
            return (
              <button
                key={f.id}
                type="button"
                onClick={() => navigateToSlide(idx)}
                className={`px-3.5 py-2 rounded-xl border text-left shrink-0 w-44 transition cursor-pointer ${
                  active
                    ? "bg-white/15 border-white text-white"
                    : "bg-white/[0.04] border-white/10 text-neutral-400 hover:bg-white/10 hover:text-white"
                }`}
              >
                <p className="text-[10px] font-bold uppercase tracking-wider opacity-70">
                  Slide {idx + 1}
                </p>
                <p className="text-xs font-semibold truncate mt-0.5">
                  {f.content || `Frame ${idx + 1}`}
                </p>
              </button>
            );
          })}
        </div>
      )}

      {/* Bottom Presenter Control Dock + Progress Bar (Only outside Fullscreen) */}
      {!isFullscreen && (
        <footer className="h-12 px-6 bg-[#080808] border-t border-white/10 flex items-center justify-between text-xs shrink-0 relative">
          <div
            style={{ width: `${progressPercent}%` }}
            className="absolute left-0 top-0 h-0.5 bg-white transition-all duration-200"
          />

          <div className="flex items-center gap-3">
            <span className="text-neutral-400 text-[11px] hidden lg:inline">
              <strong>← / →</strong> Navigasi • <strong>N</strong> Notes •{" "}
              <strong>F</strong> Fullscreen • <strong>L</strong> Laser
            </span>

            {/* Transition Mode Pill */}
            <button
              type="button"
              disabled={!canInteract || Boolean(activeFrame.is_locked)}
              onClick={handleCycleSlideTransition}
              title="Click to cycle slide exit transition (Slide / Fade / Zoom / Instant)"
              className="hidden sm:inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white/[0.06] hover:bg-white/12 disabled:opacity-60 border border-white/10 text-[11px] font-semibold text-neutral-200 cursor-pointer"
            >
              <span className="text-neutral-400">Transisi:</span>
              <span className="text-[#38bdf8]">
                {TRANSITION_LABELS[activeFrame.style.flowTransition ?? "slide"]}
              </span>
            </button>
          </div>

          {/* Live Emoji Reactions Bar */}
          <div className="flex items-center gap-1 px-2 py-1 rounded-full bg-white/[0.06] border border-white/10">
            {QUICK_REACTION_EMOJIS.map((em) => (
              <button
                key={em}
                type="button"
                onClick={() => handleTriggerReaction(em)}
                title={`Kirim reaksi ${em}`}
                className="w-7 h-7 rounded-full hover:bg-white/15 hover:scale-120 flex items-center justify-center text-sm transition cursor-pointer"
              >
                {em}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={currentIndex === 0 && !branchFrame}
              onClick={goPrev}
              className="px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/20 disabled:opacity-30 font-semibold cursor-pointer"
            >
              ← Prev
            </button>
            <span className="px-3 py-1 rounded-lg bg-white/[0.06] font-mono font-bold text-[#ffd02f]">
              {branchFrame ? "Hotspot" : `${currentIndex + 1} / ${frames.length}`}
            </span>
            <button
              type="button"
              disabled={!canGoNext}
              onClick={goNext}
              className="px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/20 disabled:opacity-30 font-semibold cursor-pointer"
            >
              {currentIndex >= frames.length - 1 && loopBackTargetIndex >= 0
                ? `↻ Slide ${loopBackTargetIndex + 1}`
                : "Next →"}
            </button>
          </div>
        </footer>
      )}
    </motion.div>
  );
}
