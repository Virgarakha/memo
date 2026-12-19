"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { motion } from "motion/react";
import { createClient } from "@/lib/supabase/client";
import { generateUuid } from "@/lib/id";
import type { Json } from "@/types/database";
import type {
  CanvasWidget,
  SyncedBlock,
  WidgetBacklink,
  WidgetType,
} from "@/types/memo";
import type { WorkspaceSearchHit } from "@/app/api/search/workspace/route";
import {
  ArrowUpRight,
  Link2,
  Loader2,
  Plus,
  RefreshCw,
  Search,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";

interface GlobalSearchAndBacklinksModalProps {
  open: boolean;
  initialTab?: "search" | "backlinks" | "synced";
  teamId: string;
  currentBoardId: string;
  activePageId: string;
  userId: string | null;
  authorName: string;
  widgets: CanvasWidget[];
  selectedWidget: CanvasWidget | null;
  canEdit: boolean;
  onFocusLocalWidget: (widgetId: string, pageId?: string | null) => void;
  onAttachBacklink: (widgetId: string, backlink: WidgetBacklink) => void;
  onRemoveBacklink: (widgetId: string, boardId: string) => void;
  onLinkWidgetToSyncedBlock: (widgetId: string, block: SyncedBlock) => void;
  onDropSyncedBlockWidget: (widget: CanvasWidget, label: string) => void;
  onNotify: (msg: string) => void;
  onClose: () => void;
}

const SYNCABLE_TYPES = new Set<WidgetType>([
  "sticky",
  "shape",
  "text",
  "doc",
  "table",
  "kanban",
]);

export default function GlobalSearchAndBacklinksModal({
  open,
  initialTab = "search",
  teamId,
  currentBoardId,
  activePageId,
  userId,
  authorName,
  widgets,
  selectedWidget,
  canEdit,
  onFocusLocalWidget,
  onAttachBacklink,
  onRemoveBacklink,
  onLinkWidgetToSyncedBlock,
  onDropSyncedBlockWidget,
  onNotify,
  onClose,
}: GlobalSearchAndBacklinksModalProps) {
  const router = useRouter();
  const supabase = useMemo(() => createClient(), []);
  const [tab, setTab] = useState<"search" | "backlinks" | "synced">(initialTab);
  const [query, setQuery] = useState("");
  const [hits, setHits] = useState<WorkspaceSearchHit[]>([]);
  const [teamBoards, setTeamBoards] = useState<
    Array<{ id: string; title: string; updated_at: string }>
  >([]);
  const [searching, setSearching] = useState(false);

  // Synced Blocks state
  const [syncedBlocks, setSyncedBlocks] = useState<SyncedBlock[]>([]);
  const [loadingSynced, setLoadingSynced] = useState(false);
  const [creatingSynced, setCreatingSynced] = useState(false);
  const [syncedTitle, setSyncedTitle] = useState("");

  // Load search hits when query or modal opens
  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    const timer = window.setTimeout(async () => {
      setSearching(true);
      try {
        const res = await fetch(
          `/api/search/workspace?teamId=${encodeURIComponent(teamId)}&q=${encodeURIComponent(query)}`
        );
        if (!res.ok) return;
        const json = (await res.json()) as {
          hits?: WorkspaceSearchHit[];
          boards?: Array<{ id: string; title: string; updated_at: string }>;
        };
        if (!cancelled) {
          setHits(json.hits ?? []);
          if (json.boards) setTeamBoards(json.boards);
        }
      } finally {
        if (!cancelled) setSearching(false);
      }
    }, 180);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [open, query, teamId]);

  // Load team synced blocks
  useEffect(() => {
    if (!open || !teamId) return;
    let cancelled = false;
    async function loadSynced() {
      setLoadingSynced(true);
      const { data } = await supabase
        .from("synced_blocks")
        .select("*")
        .eq("team_id", teamId)
        .order("updated_at", { ascending: false })
        .limit(40);
      if (!cancelled) {
        setSyncedBlocks((data as SyncedBlock[] | null) ?? []);
        setLoadingSynced(false);
      }
    }
    void loadSynced();
    return () => {
      cancelled = true;
    };
  }, [open, teamId, supabase]);

  // Existing backlinks across current board
  const boardBacklinkEntries = useMemo(() => {
    const out: Array<{ widget: CanvasWidget; link: WidgetBacklink }> = [];
    for (const w of widgets) {
      for (const link of w.style.backlinks ?? []) {
        out.push({ widget: w, link });
      }
    }
    return out;
  }, [widgets]);

  async function handleCreateSyncedFromSelected() {
    if (
      !selectedWidget ||
      !canEdit ||
      !SYNCABLE_TYPES.has(selectedWidget.type) ||
      creatingSynced
    ) {
      return;
    }
    setCreatingSynced(true);
    try {
      const cleanTitle =
        syncedTitle.trim() ||
        selectedWidget.content.split("\n")[0]?.slice(0, 48) ||
        `Synced ${selectedWidget.type}`;

      const { data, error } = await supabase
        .from("synced_blocks")
        .insert({
          team_id: teamId,
          title: cleanTitle,
          source_type: selectedWidget.type,
          content: selectedWidget.content || "",
          style: selectedWidget.style as unknown as NonNullable<Json>,
          updated_by: userId,
        })
        .select("*")
        .single();

      if (error || !data) {
        onNotify(error?.message || "Failed to create Synced Block");
        return;
      }

      const block = data as SyncedBlock;
      setSyncedBlocks((prev) => [block, ...prev]);
      setSyncedTitle("");
      onLinkWidgetToSyncedBlock(selectedWidget.id, block);
      onNotify(`Converted to Synced Block "${block.title}" ✓`);
    } finally {
      setCreatingSynced(false);
    }
  }

  function handleInsertSyncedBlock(block: SyncedBlock) {
    const rawStyle =
      block.style && typeof block.style === "object"
        ? (block.style as CanvasWidget["style"])
        : {};
    const widgetType = SYNCABLE_TYPES.has(block.source_type as WidgetType)
      ? (block.source_type as WidgetType)
      : "sticky";

    const widget: CanvasWidget = {
      id: generateUuid(),
      board_id: currentBoardId,
      page_id: activePageId,
      parent_frame_id: null,
      type: widgetType,
      x: 0,
      y: 0,
      width:
        widgetType === "table" || widgetType === "kanban"
          ? 560
          : widgetType === "doc"
            ? 420
            : 230,
      height:
        widgetType === "table" || widgetType === "kanban"
          ? 340
          : widgetType === "doc"
            ? 320
            : 180,
      rotation: 0,
      z_index: 1,
      content: block.content,
      style: {
        ...rawStyle,
        syncedBlockId: block.id,
      },
      is_locked: false,
      created_by: userId,
      author_name: authorName,
    };
    onDropSyncedBlockWidget(widget, `Inserted Synced Block "${block.title}"`);
    onClose();
  }

  async function handleDeleteSyncedBlock(id: string) {
    await supabase.from("synced_blocks").delete().eq("id", id);
    setSyncedBlocks((prev) => prev.filter((b) => b.id !== id));
    onNotify("Synced Block deleted from library");
  }

  function handleNavigateToHit(hit: WorkspaceSearchHit) {
    if (hit.boardId === currentBoardId && hit.widgetId) {
      onFocusLocalWidget(hit.widgetId, hit.pageId);
      onClose();
      return;
    }
    const qs = new URLSearchParams();
    if (hit.widgetId) qs.set("widget", hit.widgetId);
    const suffix = qs.toString() ? `?${qs.toString()}` : "";
    onClose();
    router.push(`/board/${hit.boardId}${suffix}`);
  }

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-start sm:items-center justify-center p-3 sm:p-6 pt-14 sm:pt-6">
      <div
        onClick={onClose}
        className="absolute inset-0 bg-[#191812]/45 backdrop-blur-xs"
      />
      <motion.div
        initial={{ opacity: 0, y: 12, scale: 0.97 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 8, scale: 0.97 }}
        transition={{ duration: 0.15 }}
        className="relative z-10 w-full max-w-2xl max-h-[84dvh] rounded-2xl bg-white border border-[#e4e4e0] shadow-2xl overflow-hidden flex flex-col"
      >
        {/* Header + Tabs */}
        <div className="px-4 py-3 border-b border-[#ecece9] bg-[#fafaf9] flex items-center justify-between gap-2">
          <div className="flex items-center gap-1 bg-[#efefec] p-1 rounded-[10px]">
            {(
              [
                { id: "search", label: "Global Search", Icon: Search },
                { id: "backlinks", label: "[[Backlinks]]", Icon: Link2 },
                { id: "synced", label: "Synced Blocks", Icon: RefreshCw },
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
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="w-7 h-7 rounded-lg hover:bg-[#ecece9] flex items-center justify-center text-[#555861] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {tab === "search" && (
            <>
              <div className="relative">
                <Search className="w-4 h-4 text-[#8e8e93] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  autoFocus
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search across all boards, stickies, docs, and diagrams..."
                  className="w-full h-10 pl-9 pr-9 rounded-xl border border-[#dededc] bg-white text-[13px] text-[#1c1c1e] focus:outline-none focus:border-[#3859ff]"
                />
                {searching && (
                  <Loader2 className="w-4 h-4 text-[#3859ff] animate-spin absolute right-3 top-1/2 -translate-y-1/2" />
                )}
              </div>

              <div className="space-y-1.5">
                {hits.length === 0 && !searching ? (
                  <p className="text-[12.5px] text-[#8e8e93] text-center py-8">
                    No matching boards or widgets found in this workspace.
                  </p>
                ) : (
                  hits.map((hit, idx) => (
                    <div
                      key={`${hit.kind}-${hit.boardId}-${hit.widgetId ?? idx}`}
                      className="group rounded-xl border border-[#ecece9] hover:border-[#c7d4ff] hover:bg-[#f7f9ff] px-3 py-2.5 flex items-center justify-between gap-3 transition"
                    >
                      <button
                        type="button"
                        onClick={() => handleNavigateToHit(hit)}
                        className="flex-1 min-w-0 text-left cursor-pointer"
                      >
                        <div className="flex items-center gap-2">
                          <span
                            className={`px-1.5 py-0.5 rounded text-[10px] font-bold uppercase ${
                              hit.kind === "board"
                                ? "bg-[#eef2ff] text-[#3859ff]"
                                : "bg-[#f2f2ef] text-[#555861]"
                            }`}
                          >
                            {hit.kind === "board"
                              ? "Board"
                              : hit.widgetType || "Item"}
                          </span>
                          <span className="text-[13px] font-semibold text-[#1c1c1e] truncate">
                            {hit.title}
                          </span>
                        </div>
                        <p className="text-[11.5px] text-[#6d7078] truncate mt-0.5">
                          {hit.snippet}
                        </p>
                      </button>

                      <div className="flex items-center gap-1 shrink-0">
                        {selectedWidget && canEdit && (
                          <button
                            type="button"
                            onClick={() => {
                              onAttachBacklink(selectedWidget.id, {
                                boardId: hit.boardId,
                                boardTitle: hit.boardTitle,
                                widgetId: hit.widgetId,
                                pageId: hit.pageId,
                                label:
                                  hit.kind === "widget"
                                    ? `${hit.boardTitle} → ${hit.title.slice(0, 24)}`
                                    : hit.boardTitle,
                              });
                              onNotify(`Linked [[${hit.boardTitle}]] ✓`);
                            }}
                            title="Attach as [[Backlink]] to selected object"
                            className="h-7 px-2 rounded-lg border border-[#dededc] bg-white hover:bg-[#eef2ff] hover:border-[#3859ff] text-[11px] font-semibold text-[#1c1c1e] inline-flex items-center gap-1 cursor-pointer"
                          >
                            <Link2 className="w-3 h-3 text-[#3859ff]" />
                            <span>Link</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => handleNavigateToHit(hit)}
                          className="w-7 h-7 rounded-lg hover:bg-[#e8ecff] text-[#3859ff] flex items-center justify-center cursor-pointer"
                          title="Open"
                        >
                          <ArrowUpRight className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </>
          )}

          {tab === "backlinks" && (
            <div className="space-y-4">
              {selectedWidget && canEdit ? (
                <div className="rounded-xl border border-[#e4e4e0] bg-[#fafaf9] p-3.5 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-[12.5px] font-semibold text-[#1c1c1e]">
                      Attach [[Backlink]] to selected {selectedWidget.type}
                    </p>
                    <span className="text-[11px] text-[#6d7078] truncate max-w-[180px]">
                      {selectedWidget.content || "Untitled item"}
                    </span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 max-h-40 overflow-y-auto">
                    {teamBoards.map((b) => {
                      const already = (selectedWidget.style.backlinks ?? []).some(
                        (bl) => bl.boardId === b.id
                      );
                      return (
                        <button
                          key={b.id}
                          type="button"
                          onClick={() => {
                            if (already) {
                              onRemoveBacklink(selectedWidget.id, b.id);
                            } else {
                              onAttachBacklink(selectedWidget.id, {
                                boardId: b.id,
                                boardTitle: b.title,
                                label: b.title,
                              });
                              onNotify(`Linked [[${b.title}]] ✓`);
                            }
                          }}
                          className={`h-8 px-2.5 rounded-lg border text-left text-[12px] font-medium flex items-center justify-between gap-2 transition cursor-pointer ${
                            already
                              ? "bg-[#eef2ff] border-[#3859ff] text-[#3859ff]"
                              : "bg-white border-[#e4e4e0] hover:border-[#bdbcb8] text-[#1c1c1e]"
                          }`}
                        >
                          <span className="truncate">[[{b.title}]]</span>
                          <span className="text-[10.5px] font-bold shrink-0">
                            {already ? "Linked" : "+ Link"}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              ) : (
                <div className="rounded-xl border border-dashed border-[#dededc] p-4 text-[12.5px] text-[#6d7078] text-center">
                  Select a sticky note, shape, or text item on the canvas to
                  attach a cross-board <code>[[Backlink]]</code>.
                </div>
              )}

              <div className="space-y-2">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-[#8e8e93]">
                  Active Backlinks on this Board ({boardBacklinkEntries.length})
                </p>
                {boardBacklinkEntries.length === 0 ? (
                  <p className="text-[12.5px] text-[#8e8e93] py-4 text-center">
                    No cross-board backlinks on this board yet.
                  </p>
                ) : (
                  boardBacklinkEntries.map(({ widget, link }, idx) => (
                    <div
                      key={`${widget.id}-${link.boardId}-${idx}`}
                      className="rounded-xl border border-[#ecece9] px-3 py-2 flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <p className="text-[12.5px] font-semibold text-[#1c1c1e] truncate">
                          [[{link.label || link.boardTitle}]]
                        </p>
                        <p className="text-[11px] text-[#6d7078] truncate">
                          From: {widget.content || widget.type}
                        </p>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            onClose();
                            const suffix = link.widgetId
                              ? `?widget=${encodeURIComponent(link.widgetId)}`
                              : "";
                            router.push(`/board/${link.boardId}${suffix}`);
                          }}
                          className="h-7 px-2.5 rounded-lg bg-[#eef2ff] text-[#3859ff] text-[11.5px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                        >
                          <span>Jump</span>
                          <ArrowUpRight className="w-3 h-3" />
                        </button>
                        {canEdit && (
                          <button
                            type="button"
                            onClick={() =>
                              onRemoveBacklink(widget.id, link.boardId)
                            }
                            className="w-7 h-7 rounded-lg hover:bg-rose-50 text-rose-500 flex items-center justify-center cursor-pointer"
                            title="Remove link"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {tab === "synced" && (
            <div className="space-y-4">
              <div className="rounded-xl border border-[#e4e4e0] bg-[#fafaf9] p-3.5 space-y-2.5">
                <div className="flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-[#3859ff]" />
                  <p className="text-[12.5px] font-semibold text-[#1c1c1e]">
                    Create Bi-Directional Synced Block
                  </p>
                </div>
                <p className="text-[11.5px] text-[#63656e]">
                  Place the same sticky, note, doc, or table across multiple
                  pages and boards. Updating content in one place syncs every
                  linked instance automatically.
                </p>
                {selectedWidget &&
                canEdit &&
                SYNCABLE_TYPES.has(selectedWidget.type) ? (
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      value={syncedTitle}
                      onChange={(e) => setSyncedTitle(e.target.value)}
                      placeholder={
                        selectedWidget.content.slice(0, 40) ||
                        "Synced block name..."
                      }
                      className="flex-1 h-9 px-3 rounded-lg border border-[#dededc] bg-white text-[12.5px] focus:outline-none focus:border-[#3859ff]"
                    />
                    <button
                      type="button"
                      disabled={creatingSynced}
                      onClick={() => void handleCreateSyncedFromSelected()}
                      className="h-9 px-3.5 rounded-lg bg-[#3859ff] hover:bg-[#314cd9] disabled:opacity-60 text-white text-[12px] font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      {creatingSynced ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <RefreshCw className="w-3.5 h-3.5" />
                      )}
                      <span>Sync Selected</span>
                    </button>
                  </div>
                ) : (
                  <p className="text-[11.5px] text-[#8e8e93]">
                    Select a Sticky, Shape, Text, Doc, Table, or Kanban on the
                    canvas to turn it into a reusable Synced Block.
                  </p>
                )}
              </div>

              <div className="space-y-2">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-[#8e8e93]">
                  Team Synced Blocks ({syncedBlocks.length})
                </p>
                {loadingSynced ? (
                  <div className="py-6 flex justify-center">
                    <Loader2 className="w-5 h-5 text-[#3859ff] animate-spin" />
                  </div>
                ) : syncedBlocks.length === 0 ? (
                  <p className="text-[12.5px] text-[#8e8e93] py-6 text-center">
                    No synced blocks created yet in this workspace.
                  </p>
                ) : (
                  syncedBlocks.map((block) => (
                    <div
                      key={block.id}
                      className="rounded-xl border border-[#ecece9] hover:border-[#c7d4ff] px-3.5 py-2.5 flex items-center justify-between gap-3 transition"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 text-[10px] font-bold uppercase">
                            {block.source_type}
                          </span>
                          <p className="text-[13px] font-semibold text-[#1c1c1e] truncate">
                            {block.title}
                          </p>
                        </div>
                        <p className="text-[11.5px] text-[#6d7078] truncate mt-0.5">
                          {block.content || "Structured synced content"}
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        {canEdit && (
                          <button
                            type="button"
                            onClick={() => handleInsertSyncedBlock(block)}
                            className="h-8 px-2.5 rounded-lg bg-[#eef2ff] hover:bg-[#e0e7ff] text-[#3859ff] text-[12px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                          >
                            <Plus className="w-3.5 h-3.5" />
                            <span>Drop Mirror</span>
                          </button>
                        )}
                        {canEdit && (
                          <button
                            type="button"
                            onClick={() => void handleDeleteSyncedBlock(block.id)}
                            title="Delete Synced Block"
                            className="w-8 h-8 rounded-lg hover:bg-rose-50 text-rose-500 flex items-center justify-center cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}
        </div>
      </motion.div>
    </div>
  );
}
