"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { generateUuid } from "@/lib/id";
import {
  getPresentationDeckForFrame,
  resolvePresentationFrameFlow,
} from "@/lib/canvas-geometry";
import SlidePresentationOverlay, {
  type LiveSlideReaction,
} from "@/components/board/SlidePresentationOverlay";
import type { Database, Json } from "@/types/database";
import type {
  Board,
  BoardSessionInfo,
  CanvasWidget,
  Profile,
  WidgetStyle,
} from "@/types/memo";

interface PresentationPlayerClientProps {
  board: Board;
  initialWidgets: CanvasWidget[];
  sessionInfo: BoardSessionInfo;
  currentProfile: Profile | null;
  initialFlowNumber: number | null;
  initialFrameId: string | null;
}

export default function PresentationPlayerClient({
  board,
  initialWidgets,
  sessionInfo,
  currentProfile,
  initialFlowNumber,
  initialFrameId,
}: PresentationPlayerClientProps) {
  const router = useRouter();
  const supabase = useMemo(() => createClient(), []);
  const [widgets, setWidgets] = useState<CanvasWidget[]>(initialWidgets);
  const [liveReactions, setLiveReactions] = useState<LiveSlideReaction[]>([]);
  const channelRef = useRef<ReturnType<typeof supabase.channel> | null>(null);
  const isJoinedRef = useRef(false);
  const reactionSeedRef = useRef(0);

  const clientId = useMemo(() => generateUuid(), []);
  const personaName =
    currentProfile?.full_name ||
    currentProfile?.email?.split("@")[0] ||
    "Guest Viewer";
  const canEdit =
    sessionInfo.effective_role === "owner" ||
    sessionInfo.effective_role === "editor";

  const frameFlowGraph = useMemo(
    () => resolvePresentationFrameFlow(widgets),
    [widgets]
  );

  const resolvedDeck = useMemo(() => {
    if (
      initialFlowNumber &&
      initialFlowNumber >= 1 &&
      frameFlowGraph.flows.length > 0
    ) {
      const matched =
        frameFlowGraph.flows.find((fl) => fl.flowIndex === initialFlowNumber) ??
        frameFlowGraph.flows[0];
      return {
        deckFrames: matched.frames,
        initialIndex: 0,
        flowIndex: matched.flowIndex,
      };
    }

    const { deckFrames, initialIndex } = getPresentationDeckForFrame(
      frameFlowGraph,
      initialFrameId
    );
    const firstId = deckFrames[0]?.id;
    const chain = firstId
      ? frameFlowGraph.flowChainByFrameId.get(firstId)
      : undefined;
    return {
      deckFrames,
      initialIndex,
      flowIndex: chain?.flowIndex ?? null,
    };
  }, [frameFlowGraph, initialFlowNumber, initialFrameId]);

  const appendReactionBubble = useCallback(
    (id: string, emoji: string, senderName: string, offsetPct: number) => {
      setLiveReactions((prev) => [
        ...prev.slice(-16),
        { id, emoji, senderName, offsetPct },
      ]);
      window.setTimeout(() => {
        setLiveReactions((prev) => prev.filter((r) => r.id !== id));
      }, 2400);
    },
    []
  );

  useEffect(() => {
    let cancelled = false;
    const topicName = `memo-board:${board.id}`;
    const channel = supabase.channel(topicName, {
      config: {
        presence: { key: clientId },
        broadcast: { self: false },
      },
    });
    channelRef.current = channel;

    channel
      .on("broadcast", { event: "widgets_upsert" }, ({ payload }) => {
        if (cancelled) return;
        const incoming = (payload?.widgets ?? []) as CanvasWidget[];
        if (!Array.isArray(incoming) || incoming.length === 0) return;
        const map = new Map(incoming.map((w) => [w.id, w]));
        setWidgets((prev) => {
          const updated = prev.map((w) => map.get(w.id) ?? w);
          const existingIds = new Set(prev.map((w) => w.id));
          const added = incoming.filter((w) => !existingIds.has(w.id));
          return [...updated, ...added];
        });
      })
      .on("broadcast", { event: "widgets_delete" }, ({ payload }) => {
        if (cancelled) return;
        const ids = new Set((payload?.ids ?? []) as string[]);
        if (ids.size === 0) return;
        setWidgets((prev) => prev.filter((w) => !ids.has(w.id)));
      })
      .on("broadcast", { event: "team_slide_reaction" }, ({ payload }) => {
        if (cancelled) return;
        const emoji = String(payload?.emoji || "👏");
        const sender = String(payload?.senderName || "Peserta");
        const id = String(payload?.id || generateUuid());
        const offsetPct = Math.min(
          86,
          Math.max(12, Number(payload?.offsetPct) || 50)
        );
        appendReactionBubble(id, emoji, sender, offsetPct);
      })
      .subscribe((status) => {
        if (cancelled) return;
        isJoinedRef.current = status === "SUBSCRIBED";
      });

    return () => {
      cancelled = true;
      isJoinedRef.current = false;
      channelRef.current = null;
      void supabase.removeChannel(channel);
    };
  }, [appendReactionBubble, board.id, clientId, supabase]);

  const handleSendReaction = useCallback(
    (emoji: string) => {
      reactionSeedRef.current += 1;
      const id = generateUuid();
      const offsetPct = 14 + ((reactionSeedRef.current * 29) % 70);
      appendReactionBubble(id, emoji, personaName, offsetPct);
      if (isJoinedRef.current && channelRef.current) {
        void channelRef.current.send({
          type: "broadcast",
          event: "team_slide_reaction",
          payload: {
            id,
            emoji,
            senderName: personaName,
            offsetPct,
          },
        });
      }
    },
    [appendReactionBubble, personaName]
  );

  const handleUpdateWidget = useCallback(
    (
      widgetId: string,
      patch: {
        content?: string;
        style?: WidgetStyle;
        width?: number;
        height?: number;
      }
    ) => {
      if (!canEdit) return;
      let changed: CanvasWidget | null = null;
      setWidgets((prev) =>
        prev.map((w) => {
          if (w.id !== widgetId) return w;
          changed = {
            ...w,
            content: patch.content !== undefined ? patch.content : w.content,
            style: patch.style !== undefined ? patch.style : w.style,
            width: patch.width !== undefined ? patch.width : w.width,
            height: patch.height !== undefined ? patch.height : w.height,
          };
          return changed;
        })
      );
      if (changed) {
        const snapshot: CanvasWidget = changed;
        if (isJoinedRef.current && channelRef.current) {
          void channelRef.current.send({
            type: "broadcast",
            event: "widgets_upsert",
            payload: { widgets: [snapshot] },
          });
        }
        const row: Database["public"]["Tables"]["board_widgets"]["Update"] = {
          content: snapshot.content,
          style: snapshot.style as unknown as NonNullable<Json>,
          width: snapshot.width,
          height: snapshot.height,
        };
        void supabase.from("board_widgets").update(row).eq("id", snapshot.id);
      }
    },
    [canEdit, supabase]
  );

  const handleVoteSticky = useCallback(
    (widget: CanvasWidget, e: React.MouseEvent) => {
      e.stopPropagation();
      const nextVotes = (widget.style.votes ?? 0) + 1;
      handleUpdateWidget(widget.id, {
        style: { ...widget.style, votes: nextVotes },
      });
    },
    [handleUpdateWidget]
  );

  if (resolvedDeck.deckFrames.length === 0) {
    return (
      <div className="min-h-screen bg-black text-white flex items-center justify-center p-6">
        <div className="max-w-md w-full rounded-3xl bg-[#111113] border border-white/10 p-8 text-center space-y-4">
          <div className="w-11 h-11 rounded-2xl bg-[#ffd02f] text-black font-black flex items-center justify-center mx-auto text-lg">
            m
          </div>
          <h1 className="text-lg font-bold">{board.title}</h1>
          <p className="text-xs text-neutral-400">
            Board ini belum memiliki Frame / Slide untuk diputar di Mode
            Presentasi.
          </p>
          <Link
            href={`/board/${board.id}`}
            className="inline-flex items-center justify-center px-4 py-2 rounded-xl bg-[#4262ff] hover:bg-[#3353ef] text-white text-xs font-bold"
          >
            Buka Kanvas Board
          </Link>
        </div>
      </div>
    );
  }

  return (
    <SlidePresentationOverlay
      boardId={board.id}
      boardTitle={board.title}
      frames={resolvedDeck.deckFrames}
      allWidgets={widgets}
      initialIndex={resolvedDeck.initialIndex}
      flowIndex={resolvedDeck.flowIndex}
      standalonePlayer
      privateModeActive={board.private_mode_active}
      currentPersonaName={personaName}
      currentUserId={currentProfile?.id ?? null}
      canInteract={canEdit}
      liveReactions={liveReactions}
      onSendReaction={handleSendReaction}
      onUpdateWidget={handleUpdateWidget}
      onVoteSticky={handleVoteSticky}
      onClose={() => router.push(`/board/${board.id}`)}
    />
  );
}
