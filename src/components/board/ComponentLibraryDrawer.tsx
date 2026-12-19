"use client";

import { useEffect, useMemo, useState } from "react";
import { motion } from "motion/react";
import { createClient } from "@/lib/supabase/client";
import type { Json } from "@/types/database";
import type { CanvasWidget, WorkspaceComponent } from "@/types/memo";
import {
  CLOUD_ARCHITECTURE_KIT,
  WIREFRAME_UI_KIT,
  type KitPresetItem,
} from "@/lib/icon-kits";
import {
  Blocks,
  Cloud,
  LayoutGrid,
  Loader2,
  Plus,
  Search,
  Trash2,
  X,
} from "lucide-react";

interface ComponentLibraryDrawerProps {
  open: boolean;
  teamId: string;
  boardId: string;
  activePageId: string;
  userId: string | null;
  authorName: string;
  selectedWidgets: CanvasWidget[];
  canEdit: boolean;
  onInsertWidgets: (widgets: CanvasWidget[], label: string) => void;
  onClose: () => void;
}

export default function ComponentLibraryDrawer({
  open,
  teamId,
  boardId,
  activePageId,
  userId,
  authorName,
  selectedWidgets,
  canEdit,
  onInsertWidgets,
  onClose,
}: ComponentLibraryDrawerProps) {
  const supabase = useMemo(() => createClient(), []);
  const [tab, setTab] = useState<"custom" | "cloud" | "wireframe">("cloud");
  const [search, setSearch] = useState("");
  const [components, setComponents] = useState<WorkspaceComponent[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [newName, setNewName] = useState("");
  const [newCategory, setNewCategory] = useState("UI Component");

  useEffect(() => {
    if (!open || !teamId) return;
    let cancelled = false;
    async function load() {
      setLoading(true);
      const { data } = await supabase
        .from("workspace_components")
        .select("*")
        .eq("team_id", teamId)
        .order("created_at", { ascending: false })
        .limit(60);
      if (!cancelled) {
        setComponents((data as WorkspaceComponent[] | null) ?? []);
        setLoading(false);
      }
    }
    void load();
    return () => {
      cancelled = true;
    };
  }, [open, teamId, supabase]);

  async function handleSaveSelection(e: React.FormEvent) {
    e.preventDefault();
    if (!canEdit || selectedWidgets.length === 0 || !newName.trim() || saving) {
      return;
    }
    setSaving(true);
    try {
      // Normalize coordinates relative to top-left bounding box so re-inserting lands cleanly anywhere
      const minX = Math.min(...selectedWidgets.map((w) => w.x));
      const minY = Math.min(...selectedWidgets.map((w) => w.y));
      const normalized = selectedWidgets.map((w) => ({
        ...w,
        x: Math.round(w.x - minX),
        y: Math.round(w.y - minY),
      }));

      const { data, error } = await supabase
        .from("workspace_components")
        .insert({
          team_id: teamId,
          creator_id: userId,
          creator_name: authorName,
          name: newName.trim(),
          category: newCategory.trim() || "Custom",
          widgets_snapshot: normalized as unknown as NonNullable<Json>,
          widget_count: normalized.length,
        })
        .select("*")
        .single();

      if (!error && data) {
        setComponents((prev) => [data as WorkspaceComponent, ...prev]);
        setNewName("");
        setTab("custom");
      }
    } finally {
      setSaving(false);
    }
  }

  async function handleDeleteComponent(compId: string) {
    setComponents((prev) => prev.filter((c) => c.id !== compId));
    await supabase.from("workspace_components").delete().eq("id", compId);
  }

  function handleInsertCustomComponent(comp: WorkspaceComponent) {
    const raw = Array.isArray(comp.widgets_snapshot)
      ? (comp.widgets_snapshot as unknown as CanvasWidget[])
      : [];
    if (raw.length === 0) return;

    const idMap = new Map<string, string>();
    for (const item of raw) {
      idMap.set(item.id, crypto.randomUUID());
    }
    const clones: CanvasWidget[] = raw.map((item, idx) => ({
      ...item,
      id: idMap.get(item.id)!,
      board_id: boardId,
      page_id: activePageId,
      parent_frame_id:
        item.parent_frame_id && idMap.has(item.parent_frame_id)
          ? idMap.get(item.parent_frame_id)!
          : null,
      z_index: idx + 1,
      style: {
        ...item.style,
        fromId:
          item.style?.fromId && idMap.has(item.style.fromId)
            ? idMap.get(item.style.fromId)!
            : item.style?.fromId,
        toId:
          item.style?.toId && idMap.has(item.style.toId)
            ? idMap.get(item.style.toId)!
            : item.style?.toId,
      },
    }));
    onInsertWidgets(clones, comp.name);
  }

  function handleInsertKitPreset(preset: KitPresetItem) {
    const built = preset.build({
      boardId,
      pageId: activePageId,
      x: 0,
      y: 0,
      baseZ: 1,
      userId,
      authorName,
    });
    onInsertWidgets(built, preset.label);
  }

  if (!open) return null;

  const q = search.trim().toLowerCase();
  const filteredCloud = CLOUD_ARCHITECTURE_KIT.filter(
    (k) =>
      !q ||
      k.label.toLowerCase().includes(q) ||
      k.subtitle.toLowerCase().includes(q)
  );
  const filteredWireframe = WIREFRAME_UI_KIT.filter(
    (k) =>
      !q ||
      k.label.toLowerCase().includes(q) ||
      k.subtitle.toLowerCase().includes(q)
  );
  const filteredCustom = components.filter(
    (c) =>
      !q ||
      c.name.toLowerCase().includes(q) ||
      c.category.toLowerCase().includes(q)
  );

  return (
    <motion.aside
      initial={{ opacity: 0, x: -16 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: -14 }}
      transition={{ type: "spring", stiffness: 460, damping: 34 }}
      onPointerDown={(e) => e.stopPropagation()}
      onWheel={(e) => e.stopPropagation()}
      className="absolute left-2 sm:left-3 top-14 sm:top-16 bottom-14 sm:bottom-16 w-[min(300px,calc(100vw-16px))] z-40 rounded-[14px] bg-white border border-[#e4e4e0] shadow-[0_14px_38px_rgba(15,23,42,0.16)] flex flex-col overflow-hidden select-none"
    >
      {/* Header */}
      <div className="px-3.5 h-11 border-b border-[#ecece9] bg-[#fafaf9] flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-1.5">
          <Blocks className="w-4 h-4 text-[#3859ff]" />
          <span className="text-xs font-semibold text-[#1c1c1e]">
            Components &amp; Icon Kits
          </span>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="w-7 h-7 rounded-md hover:bg-[#eeeeeb] text-[#656871] flex items-center justify-center cursor-pointer"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Category Tabs */}
      <div className="p-2 border-b border-[#ecece9] grid grid-cols-3 gap-1 text-[11px] font-semibold">
        <button
          type="button"
          onClick={() => setTab("cloud")}
          className={`h-7 rounded-[7px] inline-flex items-center justify-center gap-1 cursor-pointer ${
            tab === "cloud"
              ? "bg-[#1c1c1e] text-white"
              : "bg-[#f4f4f2] text-[#555861] hover:bg-[#eaeae7]"
          }`}
        >
          <Cloud className="w-3 h-3" />
          <span>Cloud</span>
        </button>
        <button
          type="button"
          onClick={() => setTab("wireframe")}
          className={`h-7 rounded-[7px] inline-flex items-center justify-center gap-1 cursor-pointer ${
            tab === "wireframe"
              ? "bg-[#1c1c1e] text-white"
              : "bg-[#f4f4f2] text-[#555861] hover:bg-[#eaeae7]"
          }`}
        >
          <LayoutGrid className="w-3 h-3" />
          <span>UI Kit</span>
        </button>
        <button
          type="button"
          onClick={() => setTab("custom")}
          className={`h-7 rounded-[7px] inline-flex items-center justify-center gap-1 cursor-pointer ${
            tab === "custom"
              ? "bg-[#1c1c1e] text-white"
              : "bg-[#f4f4f2] text-[#555861] hover:bg-[#eaeae7]"
          }`}
        >
          <Blocks className="w-3 h-3" />
          <span>Saved ({components.length})</span>
        </button>
      </div>

      {/* Search */}
      <div className="p-2 border-b border-[#ecece9]">
        <div className="relative">
          <Search className="w-3.5 h-3.5 text-[#8e8e93] absolute left-2.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onKeyDown={(e) => e.stopPropagation()}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search icons, wireframes, components..."
            className="w-full h-8 pl-8 pr-2.5 rounded-[7px] bg-[#f4f4f2] focus:bg-white border border-transparent focus:border-[#3859ff] text-xs text-[#1c1c1e] focus:outline-none select-text"
          />
        </div>
      </div>

      {/* Save Current Selection as Reusable Component */}
      {canEdit && selectedWidgets.length > 0 && (
        <form
          onSubmit={(e) => void handleSaveSelection(e)}
          className="p-2.5 border-b border-[#ecece9] bg-[#f8f9fc] space-y-1.5"
        >
          <p className="text-[10.5px] font-semibold text-[#3859ff]">
            Save {selectedWidgets.length} selected item
            {selectedWidgets.length === 1 ? "" : "s"} to team library
          </p>
          <div className="flex gap-1.5">
            <input
              type="text"
              required
              value={newName}
              onKeyDown={(e) => e.stopPropagation()}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="Component name..."
              className="flex-1 min-w-0 h-7.5 px-2 rounded-md bg-white border border-[#dcdce5] text-xs focus:outline-none focus:border-[#3859ff] select-text"
            />
            <select
              value={newCategory}
              onChange={(e) => setNewCategory(e.target.value)}
              className="w-22 h-7.5 px-1 rounded-md bg-white border border-[#dcdce5] text-[11px]"
            >
              <option value="UI Component">UI</option>
              <option value="Architecture">Cloud</option>
              <option value="Workshop">Workshop</option>
              <option value="Custom">Custom</option>
            </select>
          </div>
          <button
            type="submit"
            disabled={saving || !newName.trim()}
            className="w-full h-7.5 rounded-md bg-[#3859ff] hover:bg-[#2a47e5] disabled:opacity-45 text-white text-xs font-semibold inline-flex items-center justify-center gap-1 cursor-pointer"
          >
            {saving ? (
              <Loader2 className="w-3 h-3 animate-spin" />
            ) : (
              <Plus className="w-3 h-3" />
            )}
            <span>Save to Workspace Library</span>
          </button>
        </form>
      )}

      {/* Body Grid */}
      <div className="flex-1 overflow-y-auto p-2 space-y-2">
        {tab === "cloud" && (
          <div className="grid grid-cols-2 gap-1.5">
            {filteredCloud.map((item) => (
              <button
                key={item.id}
                type="button"
                disabled={!canEdit}
                onClick={() => handleInsertKitPreset(item)}
                style={{
                  backgroundColor: item.accentBg,
                  borderColor: `${item.accentStroke}44`,
                }}
                className="p-2.5 rounded-xl border text-left hover:scale-[1.02] transition disabled:opacity-50 cursor-pointer space-y-1"
              >
                <span className="text-base leading-none">{item.badge}</span>
                <p className="text-[11.5px] font-semibold text-[#1c1c1e] truncate">
                  {item.label}
                </p>
                <p className="text-[10px] text-[#656871] truncate">
                  {item.subtitle}
                </p>
              </button>
            ))}
          </div>
        )}

        {tab === "wireframe" && (
          <div className="space-y-1.5">
            {filteredWireframe.map((item) => (
              <button
                key={item.id}
                type="button"
                disabled={!canEdit}
                onClick={() => handleInsertKitPreset(item)}
                className="w-full p-2.5 rounded-xl border border-[#e6e6e2] bg-white hover:border-[#3859ff] hover:bg-[#f8f9ff] text-left flex items-center gap-2.5 transition disabled:opacity-50 cursor-pointer"
              >
                <span className="w-8 h-8 rounded-lg bg-[#f4f4f2] flex items-center justify-center text-base shrink-0">
                  {item.badge}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-semibold text-[#1c1c1e] truncate">
                    {item.label}
                  </p>
                  <p className="text-[10.5px] text-[#656871] truncate">
                    {item.subtitle}
                  </p>
                </div>
                <Plus className="w-3.5 h-3.5 text-[#3859ff] shrink-0" />
              </button>
            ))}
          </div>
        )}

        {tab === "custom" && (
          <div className="space-y-1.5">
            {loading ? (
              <div className="py-8 flex items-center justify-center text-[#8e8e93]">
                <Loader2 className="w-4 h-4 animate-spin" />
              </div>
            ) : filteredCustom.length === 0 ? (
              <div className="py-8 px-3 text-center space-y-1">
                <p className="text-xs font-semibold text-[#1c1c1e]">
                  No saved components yet
                </p>
                <p className="text-[11px] text-[#8e8e93]">
                  Select any widgets or frames on the canvas to save reusable
                  team components here.
                </p>
              </div>
            ) : (
              filteredCustom.map((comp) => (
                <div
                  key={comp.id}
                  className="p-2.5 rounded-xl border border-[#e6e6e2] bg-white hover:border-[#3859ff] flex items-center justify-between gap-2 transition"
                >
                  <button
                    type="button"
                    disabled={!canEdit}
                    onClick={() => handleInsertCustomComponent(comp)}
                    className="min-w-0 flex-1 text-left cursor-pointer disabled:opacity-50"
                  >
                    <p className="text-xs font-semibold text-[#1c1c1e] truncate">
                      {comp.name}
                    </p>
                    <p className="text-[10.5px] text-[#656871] truncate">
                      {comp.category} · {comp.widget_count} item
                      {comp.widget_count === 1 ? "" : "s"}
                    </p>
                  </button>
                  {canEdit && (
                    <button
                      type="button"
                      onClick={() => void handleDeleteComponent(comp.id)}
                      title="Delete component"
                      className="w-6.5 h-6.5 rounded-md hover:bg-rose-50 text-[#8e8e93] hover:text-rose-600 flex items-center justify-center shrink-0 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              ))
            )}
          </div>
        )}
      </div>
    </motion.aside>
  );
}
