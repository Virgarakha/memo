"use client";

import { useState } from "react";
import type { CanvasWidget, PlanTier, WidgetStyle } from "@/types/memo";
import {
  canUsePlanFeature,
  type PlanFeatureKey,
} from "@/lib/plans-and-templates";
import { generateUuid } from "@/lib/id";
import {
  ArrowLeft,
  ArrowRight,
  CheckSquare,
  Columns3,
  Crown,
  ExternalLink,
  FileText,
  GitCompareArrows,
  Globe,
  Grid2x2,
  GripHorizontal,
  Lock,
  Map as MapIcon,
  MousePointerClick,
  Pause,
  Play,
  Plus,
  Smartphone,
  Sparkles,
  Square,
  Table2,
  Trash2,
  Video,
  Vote,
  Workflow,
} from "lucide-react";

interface FormatWidgetRendererProps {
  widget: CanvasWidget;
  canEdit: boolean;
  teamPlan?: PlanTier;
  onRequireUpgrade?: (feature: PlanFeatureKey) => void;
  isSelected: boolean;
  peerSelectionColor?: string;
  isPlayingTalktrack?: boolean;
  onPointerDownHeader: (e: React.PointerEvent, widget: CanvasWidget) => void;
  onUpdateWidget: (
    widgetId: string,
    patch: { content?: string; style?: WidgetStyle; width?: number; height?: number }
  ) => void;
  onRunFlowNode: (flowWidget: CanvasWidget) => void;
  onTogglePlayTalktrack: (talktrackWidget: CanvasWidget) => void;
  renderResizeHandle: () => React.ReactNode;
  renderAnchors: () => React.ReactNode;
}

const STATUS_CYCLE = ["Todo", "In Progress", "Blocked", "Done"];
const PRIORITY_CYCLE = ["Low", "Medium", "High"];

function statusBadgeClass(val: string): string {
  switch (val) {
    case "Done":
      return "bg-emerald-100 text-emerald-800 border-emerald-200";
    case "In Progress":
      return "bg-blue-100 text-blue-800 border-blue-200";
    case "Blocked":
      return "bg-rose-100 text-rose-800 border-rose-200";
    default:
      return "bg-slate-100 text-slate-700 border-slate-200";
  }
}

function priorityBadgeClass(val: string): string {
  switch (val) {
    case "High":
      return "bg-rose-100 text-rose-800 border-rose-200";
    case "Medium":
      return "bg-amber-100 text-amber-900 border-amber-200";
    default:
      return "bg-slate-100 text-slate-600 border-slate-200";
  }
}

function stopCanvasEvents(e: React.SyntheticEvent) {
  e.stopPropagation();
}

export default function FormatWidgetRenderer({
  widget,
  canEdit,
  teamPlan = "free",
  onRequireUpgrade,
  isSelected,
  peerSelectionColor,
  isPlayingTalktrack,
  onPointerDownHeader,
  onUpdateWidget,
  onRunFlowNode,
  onTogglePlayTalktrack,
  renderResizeHandle,
  renderAnchors,
}: FormatWidgetRendererProps) {
  const editable = canEdit && !widget.is_locked;
  const [embedInteractive, setEmbedInteractive] = useState(false);
  const outlineStyle = isSelected
    ? "2.5px solid #4f46e5"
    : peerSelectionColor
      ? `2.5px solid ${peerSelectionColor}`
      : "1px solid #e2e8f0";

  // Helper header shared by structured format cards (Dragging the header moves the widget on canvas!)
  function renderCardHeader(
    IconComp: React.ComponentType<{ className?: string }>,
    accentBg: string,
    accentText: string,
    badgeLabel: string,
    rightAction?: React.ReactNode
  ) {
    return (
      <div
        onPointerDown={(e) => onPointerDownHeader(e, widget)}
        className="px-3.5 py-2.5 border-b border-slate-200/90 bg-slate-50/90 rounded-t-2xl flex items-center justify-between gap-2 cursor-grab active:cursor-grabbing"
      >
        <div className="flex items-center gap-2 min-w-0 flex-1">
          <span
            className={`w-6 h-6 rounded-lg ${accentBg} ${accentText} flex items-center justify-center shrink-0`}
          >
            <IconComp className="w-3.5 h-3.5" />
          </span>
          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 shrink-0">
            {badgeLabel}
          </span>
          {editable ? (
            <input
              type="text"
              value={widget.content}
              onPointerDown={stopCanvasEvents}
              onKeyDown={stopCanvasEvents}
              onChange={(e) =>
                onUpdateWidget(widget.id, { content: e.target.value })
              }
              className="font-bold text-xs text-slate-900 bg-transparent focus:bg-white focus:px-1.5 py-0.5 rounded focus:outline-none focus:ring-1 focus:ring-indigo-500 min-w-0 flex-1 select-text cursor-text"
            />
          ) : (
            <span className="font-bold text-xs text-slate-900 truncate">
              {widget.content}
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {rightAction}
          {widget.is_locked ? (
            <Lock className="w-3.5 h-3.5 text-amber-600" />
          ) : (
            <GripHorizontal className="w-4 h-4 text-slate-300" />
          )}
        </div>
      </div>
    );
  }

  // ==========================================================================
  // 1. TABLE FORMAT
  // ==========================================================================
  if (widget.type === "table") {
    const data = widget.style.tableData ?? {
      columns: [
        { id: "c1", name: "Item", kind: "text" as const },
        { id: "c2", name: "Status", kind: "status" as const },
      ],
      rows: [{ id: "r1", c1: "Tugas 1", c2: "Todo" }],
    };

    const addRow = () => {
      const emptyRow: Record<string, string> = { id: generateUuid() };
      data.columns.forEach((c) => {
        emptyRow[c.id] =
          c.kind === "status"
            ? "Todo"
            : c.kind === "priority"
              ? "Medium"
              : "";
      });
      onUpdateWidget(widget.id, {
        height: Math.max(widget.height, 130 + (data.rows.length + 1) * 44),
        style: {
          ...widget.style,
          tableData: { ...data, rows: [...data.rows, emptyRow] },
        },
      });
    };

    const addColumn = () => {
      const colId = `c${Date.now().toString(36)}`;
      onUpdateWidget(widget.id, {
        width: widget.width + 130,
        style: {
          ...widget.style,
          tableData: {
            columns: [
              ...data.columns,
              { id: colId, name: "New Column", kind: "text" },
            ],
            rows: data.rows.map((r) => ({ ...r, [colId]: "" })),
          },
        },
      });
    };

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
        {renderCardHeader(
          Table2,
          "bg-emerald-100",
          "text-emerald-700",
          "Table",
          editable && (
            <div
              onPointerDown={stopCanvasEvents}
              className="flex items-center gap-1"
            >
              <button
                type="button"
                onClick={addRow}
                className="px-2 py-0.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-700 text-[11px] font-semibold cursor-pointer"
              >
                + Row
              </button>
              <button
                type="button"
                onClick={addColumn}
                className="px-2 py-0.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-[11px] font-semibold cursor-pointer"
              >
                + Col
              </button>
            </div>
          )
        )}

        <div
          onPointerDown={stopCanvasEvents}
          className="p-2.5 overflow-x-auto flex-1"
        >
          <table className="w-full border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-left text-[11px] text-slate-500">
                {data.columns.map((col) => (
                  <th key={col.id} className="py-1.5 px-2 font-semibold">
                    {editable ? (
                      <input
                        type="text"
                        value={col.name}
                        onKeyDown={stopCanvasEvents}
                        onChange={(e) => {
                          const nextCols = data.columns.map((c) =>
                            c.id === col.id ? { ...c, name: e.target.value } : c
                          );
                          onUpdateWidget(widget.id, {
                            style: {
                              ...widget.style,
                              tableData: { ...data, columns: nextCols },
                            },
                          });
                        }}
                        className="w-full bg-transparent font-bold text-slate-700 focus:outline-none focus:bg-slate-50 rounded px-1 select-text"
                      />
                    ) : (
                      col.name
                    )}
                  </th>
                ))}
                {editable && <th className="w-6" />}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {data.rows.map((row, rIdx) => (
                <tr key={row.id || rIdx} className="group hover:bg-slate-50/70">
                  {data.columns.map((col) => {
                    const cellVal = row[col.id] ?? "";
                    if (col.kind === "status") {
                      return (
                        <td key={col.id} className="py-2 px-2">
                          <button
                            type="button"
                            disabled={!editable}
                            onClick={() => {
                              const nextVal =
                                STATUS_CYCLE[
                                  (STATUS_CYCLE.indexOf(cellVal) + 1) %
                                    STATUS_CYCLE.length
                                ];
                              const nextRows = data.rows.map((r, i) =>
                                i === rIdx ? { ...r, [col.id]: nextVal } : r
                              );
                              onUpdateWidget(widget.id, {
                                style: {
                                  ...widget.style,
                                  tableData: { ...data, rows: nextRows },
                                },
                              });
                            }}
                            className={`px-2 py-0.5 rounded-full border text-[11px] font-semibold cursor-pointer ${statusBadgeClass(cellVal)}`}
                          >
                            {cellVal || "Todo"}
                          </button>
                        </td>
                      );
                    }
                    if (col.kind === "priority") {
                      return (
                        <td key={col.id} className="py-2 px-2">
                          <button
                            type="button"
                            disabled={!editable}
                            onClick={() => {
                              const nextVal =
                                PRIORITY_CYCLE[
                                  (PRIORITY_CYCLE.indexOf(cellVal) + 1) %
                                    PRIORITY_CYCLE.length
                                ];
                              const nextRows = data.rows.map((r, i) =>
                                i === rIdx ? { ...r, [col.id]: nextVal } : r
                              );
                              onUpdateWidget(widget.id, {
                                style: {
                                  ...widget.style,
                                  tableData: { ...data, rows: nextRows },
                                },
                              });
                            }}
                            className={`px-2 py-0.5 rounded-full border text-[11px] font-semibold cursor-pointer ${priorityBadgeClass(cellVal)}`}
                          >
                            {cellVal || "Medium"}
                          </button>
                        </td>
                      );
                    }
                    return (
                      <td key={col.id} className="py-1.5 px-2">
                        {editable ? (
                          <input
                            type="text"
                            value={cellVal}
                            placeholder="Ketik..."
                            onKeyDown={stopCanvasEvents}
                            onChange={(e) => {
                              const nextRows = data.rows.map((r, i) =>
                                i === rIdx
                                  ? { ...r, [col.id]: e.target.value }
                                  : r
                              );
                              onUpdateWidget(widget.id, {
                                style: {
                                  ...widget.style,
                                  tableData: { ...data, rows: nextRows },
                                },
                              });
                            }}
                            className="w-full bg-transparent text-slate-800 py-0.5 px-1 rounded focus:bg-white focus:outline-none focus:ring-1 focus:ring-indigo-500 select-text"
                          />
                        ) : (
                          <span className="text-slate-800">{cellVal}</span>
                        )}
                      </td>
                    );
                  })}
                  {editable && (
                    <td className="py-1.5 pr-1 text-right">
                      <button
                        type="button"
                        onClick={() => {
                          const nextRows = data.rows.filter(
                            (_, i) => i !== rIdx
                          );
                          onUpdateWidget(widget.id, {
                            style: {
                              ...widget.style,
                              tableData: { ...data, rows: nextRows },
                            },
                          });
                        }}
                        className="opacity-0 group-hover:opacity-100 p-1 text-slate-400 hover:text-rose-600 cursor-pointer"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {renderAnchors()}
        {renderResizeHandle()}
      </div>
    );
  }

  // ==========================================================================
  // 2. KANBAN FORMAT
  // ==========================================================================
  if (widget.type === "kanban") {
    const data = widget.style.kanbanData ?? { columns: [] };

    const moveCard = (fromColIdx: number, cardId: string, dir: -1 | 1) => {
      const toColIdx = fromColIdx + dir;
      if (toColIdx < 0 || toColIdx >= data.columns.length) return;
      const card = data.columns[fromColIdx].cards.find((c) => c.id === cardId);
      if (!card) return;
      const nextCols = data.columns.map((col, idx) => {
        if (idx === fromColIdx) {
          return { ...col, cards: col.cards.filter((c) => c.id !== cardId) };
        }
        if (idx === toColIdx) {
          return { ...col, cards: [...col.cards, card] };
        }
        return col;
      });
      onUpdateWidget(widget.id, {
        style: { ...widget.style, kanbanData: { columns: nextCols } },
      });
    };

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
        {renderCardHeader(
          Columns3,
          "bg-emerald-100",
          "text-emerald-700",
          "Kanban",
          editable && (
            <button
              type="button"
              onPointerDown={stopCanvasEvents}
              onClick={() => {
                const nextCols = [
                  ...data.columns,
                  {
                    id: generateUuid(),
                    title: "New Stage",
                    color: "#e0e7ff",
                    cards: [],
                  },
                ];
                onUpdateWidget(widget.id, {
                  width: widget.width + 230,
                  style: { ...widget.style, kanbanData: { columns: nextCols } },
                });
              }}
              className="px-2 py-0.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-700 text-[11px] font-semibold cursor-pointer"
            >
              + Column
            </button>
          )
        )}

        <div
          onPointerDown={stopCanvasEvents}
          className="p-3 grid gap-3 flex-1"
          style={{
            gridTemplateColumns: `repeat(${Math.max(1, data.columns.length)}, minmax(0, 1fr))`,
          }}
        >
          {data.columns.map((col, colIdx) => (
            <div
              key={col.id}
              className="rounded-xl bg-slate-50 border border-slate-200/80 p-2.5 flex flex-col justify-between gap-2"
            >
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-1.5">
                  <span
                    className="px-2 py-0.5 rounded-md text-[11px] font-bold text-slate-800"
                    style={{ backgroundColor: col.color }}
                  >
                    {col.title}
                  </span>
                  <span className="text-[11px] font-semibold text-slate-400">
                    {col.cards.length}
                  </span>
                </div>

                {col.cards.map((card) => (
                  <div
                    key={card.id}
                    className="p-2.5 rounded-xl bg-white border border-slate-200/90 shadow-2xs space-y-1.5 group"
                  >
                    {editable ? (
                      <textarea
                        rows={2}
                        value={card.text}
                        onKeyDown={stopCanvasEvents}
                        onChange={(e) => {
                          const nextCols = data.columns.map((c, idx) =>
                            idx === colIdx
                              ? {
                                  ...c,
                                  cards: c.cards.map((item) =>
                                    item.id === card.id
                                      ? { ...item, text: e.target.value }
                                      : item
                                  ),
                                }
                              : c
                          );
                          onUpdateWidget(widget.id, {
                            style: {
                              ...widget.style,
                              kanbanData: { columns: nextCols },
                            },
                          });
                        }}
                        className="w-full text-xs text-slate-800 font-medium bg-transparent resize-none focus:outline-none select-text"
                      />
                    ) : (
                      <p className="text-xs text-slate-800 font-medium">
                        {card.text}
                      </p>
                    )}

                    <div className="flex items-center justify-between">
                      <span className="px-1.5 py-0.2 rounded bg-slate-100 text-[10px] font-semibold text-slate-600">
                        {card.tag}
                      </span>
                      {editable && (
                        <div className="flex items-center gap-0.5 opacity-70 group-hover:opacity-100">
                          {colIdx > 0 && (
                            <button
                              type="button"
                              onClick={() => moveCard(colIdx, card.id, -1)}
                              title="Pindah ke kiri"
                              className="p-0.5 rounded hover:bg-slate-100 text-slate-500 cursor-pointer"
                            >
                              <ArrowLeft className="w-3 h-3" />
                            </button>
                          )}
                          {colIdx < data.columns.length - 1 && (
                            <button
                              type="button"
                              onClick={() => moveCard(colIdx, card.id, 1)}
                              title="Pindah ke kanan"
                              className="p-0.5 rounded hover:bg-slate-100 text-slate-500 cursor-pointer"
                            >
                              <ArrowRight className="w-3 h-3" />
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => {
                              const nextCols = data.columns.map((c, idx) =>
                                idx === colIdx
                                  ? {
                                      ...c,
                                      cards: c.cards.filter(
                                        (item) => item.id !== card.id
                                      ),
                                    }
                                  : c
                              );
                              onUpdateWidget(widget.id, {
                                style: {
                                  ...widget.style,
                                  kanbanData: { columns: nextCols },
                                },
                              });
                            }}
                            className="p-0.5 rounded hover:bg-rose-50 text-slate-400 hover:text-rose-600 cursor-pointer"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>

              {editable && (
                <button
                  type="button"
                  onClick={() => {
                    const nextCols = data.columns.map((c, idx) =>
                      idx === colIdx
                        ? {
                            ...c,
                            cards: [
                              ...c.cards,
                              {
                                id: generateUuid(),
                                text: "Tugas baru...",
                                tag: "Task",
                              },
                            ],
                          }
                        : c
                    );
                    onUpdateWidget(widget.id, {
                      style: {
                        ...widget.style,
                        kanbanData: { columns: nextCols },
                      },
                    });
                  }}
                  className="w-full py-1.5 rounded-lg border border-dashed border-slate-300 hover:border-indigo-400 hover:text-indigo-600 text-[11px] font-semibold text-slate-500 flex items-center justify-center gap-1 cursor-pointer"
                >
                  <Plus className="w-3 h-3" />
                  Add card
                </button>
              )}
            </div>
          ))}
        </div>

        {renderAnchors()}
        {renderResizeHandle()}
      </div>
    );
  }

  // ==========================================================================
  // 3. DOC FORMAT (Memo Doc on Canvas)
  // ==========================================================================
  if (widget.type === "doc") {
    const data = widget.style.docData ?? { subtitle: "", blocks: [] };

    const addBlock = (kind: "heading" | "paragraph" | "todo") => {
      const nextBlocks = [
        ...data.blocks,
        {
          id: generateUuid(),
          kind,
          text:
            kind === "heading"
              ? "Subjudul Baru"
              : kind === "todo"
                ? "Item checklist baru"
                : "Tulis paragraf dokumen...",
          checked: false,
        },
      ];
      onUpdateWidget(widget.id, {
        height: widget.height + 44,
        style: { ...widget.style, docData: { ...data, blocks: nextBlocks } },
      });
    };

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
        {renderCardHeader(FileText, "bg-sky-100", "text-sky-700", "Doc")}

        <div
          onPointerDown={stopCanvasEvents}
          className="p-5 space-y-3 flex-1 text-left"
        >
          {data.subtitle && (
            <p className="text-[11px] text-slate-400 font-medium border-b border-slate-100 pb-2">
              {data.subtitle}
            </p>
          )}

          {data.blocks.map((blk) => {
            if (blk.kind === "heading") {
              return (
                <div key={blk.id} className="pt-1">
                  {editable ? (
                    <input
                      type="text"
                      value={blk.text}
                      onKeyDown={stopCanvasEvents}
                      onChange={(e) => {
                        const nextBlocks = data.blocks.map((b) =>
                          b.id === blk.id ? { ...b, text: e.target.value } : b
                        );
                        onUpdateWidget(widget.id, {
                          style: {
                            ...widget.style,
                            docData: { ...data, blocks: nextBlocks },
                          },
                        });
                      }}
                      className="w-full font-bold text-sm text-slate-900 bg-transparent focus:outline-none focus:bg-slate-50 rounded px-1 select-text"
                    />
                  ) : (
                    <h4 className="font-bold text-sm text-slate-900">
                      {blk.text}
                    </h4>
                  )}
                </div>
              );
            }

            if (blk.kind === "todo") {
              return (
                <div key={blk.id} className="flex items-start gap-2">
                  <button
                    type="button"
                    disabled={!editable}
                    onClick={() => {
                      const nextBlocks = data.blocks.map((b) =>
                        b.id === blk.id ? { ...b, checked: !b.checked } : b
                      );
                      onUpdateWidget(widget.id, {
                        style: {
                          ...widget.style,
                          docData: { ...data, blocks: nextBlocks },
                        },
                      });
                    }}
                    className="mt-0.5 text-sky-600 cursor-pointer shrink-0"
                  >
                    {blk.checked ? (
                      <CheckSquare className="w-4 h-4" />
                    ) : (
                      <Square className="w-4 h-4 text-slate-400" />
                    )}
                  </button>
                  {editable ? (
                    <input
                      type="text"
                      value={blk.text}
                      onKeyDown={stopCanvasEvents}
                      onChange={(e) => {
                        const nextBlocks = data.blocks.map((b) =>
                          b.id === blk.id ? { ...b, text: e.target.value } : b
                        );
                        onUpdateWidget(widget.id, {
                          style: {
                            ...widget.style,
                            docData: { ...data, blocks: nextBlocks },
                          },
                        });
                      }}
                      className={`w-full text-xs bg-transparent focus:outline-none focus:bg-slate-50 rounded px-1 select-text ${
                        blk.checked
                          ? "line-through text-slate-400"
                          : "text-slate-700"
                      }`}
                    />
                  ) : (
                    <span
                      className={`text-xs ${
                        blk.checked
                          ? "line-through text-slate-400"
                          : "text-slate-700"
                      }`}
                    >
                      {blk.text}
                    </span>
                  )}
                </div>
              );
            }

            return (
              <div key={blk.id}>
                {editable ? (
                  <textarea
                    rows={2}
                    value={blk.text}
                    onKeyDown={stopCanvasEvents}
                    onChange={(e) => {
                      const nextBlocks = data.blocks.map((b) =>
                        b.id === blk.id ? { ...b, text: e.target.value } : b
                      );
                      onUpdateWidget(widget.id, {
                        style: {
                          ...widget.style,
                          docData: { ...data, blocks: nextBlocks },
                        },
                      });
                    }}
                    className="w-full text-xs text-slate-600 leading-relaxed bg-transparent resize-none focus:outline-none focus:bg-slate-50 rounded p-1 select-text"
                  />
                ) : (
                  <p className="text-xs text-slate-600 leading-relaxed">
                    {blk.text}
                  </p>
                )}
              </div>
            );
          })}

          {editable && (
            <div className="pt-2 border-t border-slate-100 flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => addBlock("heading")}
                className="px-2 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-[11px] font-semibold text-slate-700 cursor-pointer"
              >
                + Heading
              </button>
              <button
                type="button"
                onClick={() => addBlock("paragraph")}
                className="px-2 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-[11px] font-semibold text-slate-700 cursor-pointer"
              >
                + Text
              </button>
              <button
                type="button"
                onClick={() => addBlock("todo")}
                className="px-2 py-1 rounded-lg bg-sky-50 hover:bg-sky-100 text-[11px] font-semibold text-sky-700 cursor-pointer"
              >
                + Checklist
              </button>
            </div>
          )}
        </div>

        {renderAnchors()}
        {renderResizeHandle()}
      </div>
    );
  }

  // ==========================================================================
  // 4. PROTOTYPE FORMAT (Interactive Mobile / Web Wireframe)
  // ==========================================================================
  if (widget.type === "prototype") {
    const data = widget.style.prototypeData ?? {
      device: "mobile",
      appName: "App Prototype",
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
    const screenIdx = Math.min(data.screens.length - 1, data.activeScreen || 0);
    const screen = data.screens[screenIdx] ?? data.screens[0];
    const prototypeLockedOnPlan = !canUsePlanFeature(teamPlan, "prototype");
    const canEditPrototype = editable && !prototypeLockedOnPlan;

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
        className="absolute rounded-3xl bg-white shadow-xl flex flex-col border-4 border-slate-900 overflow-hidden"
      >
        {renderCardHeader(
          Smartphone,
          "bg-violet-100",
          "text-violet-700",
          "Prototype"
        )}

        {editable && prototypeLockedOnPlan && (
          <button
            type="button"
            onPointerDown={stopCanvasEvents}
            onClick={() => onRequireUpgrade?.("prototype")}
            className="px-3 py-1.5 bg-amber-50 hover:bg-amber-100 border-b border-amber-200 flex items-center justify-between gap-2 text-[10.5px] font-bold text-amber-900 transition cursor-pointer"
          >
            <span className="inline-flex items-center gap-1 truncate">
              <Crown className="w-3 h-3 text-amber-600 shrink-0" />
              <span>Edit Prototype terkunci di Paket Free</span>
            </span>
            <span className="px-1.5 py-0.5 rounded bg-[#050038] text-[#ffd02f] text-[9.5px] shrink-0">
              Upgrade
            </span>
          </button>
        )}

        {/* Screen Tabs */}
        <div
          onPointerDown={stopCanvasEvents}
          className="px-3 py-1.5 bg-slate-100 border-b border-slate-200 flex items-center gap-1 overflow-x-auto"
        >
          {data.screens.map((sc, idx) => (
            <button
              key={idx}
              type="button"
              onClick={() =>
                onUpdateWidget(widget.id, {
                  style: {
                    ...widget.style,
                    prototypeData: { ...data, activeScreen: idx },
                  },
                })
              }
              className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition cursor-pointer ${
                idx === screenIdx
                  ? "bg-violet-600 text-white"
                  : "text-slate-600 hover:bg-white"
              }`}
            >
              {sc.title}
            </button>
          ))}
          {editable && (
            <button
              type="button"
              onClick={() => {
                if (prototypeLockedOnPlan) {
                  onRequireUpgrade?.("prototype");
                  return;
                }
                const nextScreens = [
                  ...data.screens,
                  {
                    title: `Screen ${data.screens.length + 1}`,
                    hero: "Layar Interaktif Baru",
                    items: ["Komponen 1", "Komponen 2"],
                    cta: "Simpan",
                  },
                ];
                onUpdateWidget(widget.id, {
                  style: {
                    ...widget.style,
                    prototypeData: {
                      ...data,
                      screens: nextScreens,
                      activeScreen: nextScreens.length - 1,
                    },
                  },
                });
              }}
              className="px-2 py-1 rounded-lg text-[11px] font-bold text-violet-700 hover:bg-violet-50 cursor-pointer"
            >
              +
            </button>
          )}
        </div>

        {/* Interactive Mock Screen Body */}
        <div
          onPointerDown={stopCanvasEvents}
          className="p-4 flex-1 flex flex-col justify-between gap-4 bg-gradient-to-b from-violet-50/50 to-white"
        >
          <div className="space-y-3">
            <div className="p-3.5 rounded-2xl bg-violet-600 text-white shadow-sm">
              <p className="text-[10px] uppercase tracking-wider opacity-75 font-bold">
                {data.appName}
              </p>
              {canEditPrototype ? (
                <input
                  type="text"
                  value={screen.hero}
                  onKeyDown={stopCanvasEvents}
                  onChange={(e) => {
                    const nextScreens = data.screens.map((s, idx) =>
                      idx === screenIdx ? { ...s, hero: e.target.value } : s
                    );
                    onUpdateWidget(widget.id, {
                      style: {
                        ...widget.style,
                        prototypeData: { ...data, screens: nextScreens },
                      },
                    });
                  }}
                  className="w-full font-bold text-sm mt-1 bg-transparent focus:outline-none select-text"
                />
              ) : (
                <p className="font-bold text-sm mt-1">{screen.hero}</p>
              )}
            </div>

            <div className="space-y-2">
              {screen.items.map((it, iIdx) => (
                <div
                  key={iIdx}
                  className="p-2.5 rounded-xl bg-white border border-slate-200 shadow-2xs text-xs font-medium text-slate-700"
                >
                  {canEditPrototype ? (
                    <input
                      type="text"
                      value={it}
                      onKeyDown={stopCanvasEvents}
                      onChange={(e) => {
                        const nextScreens = data.screens.map((s, idx) =>
                          idx === screenIdx
                            ? {
                                ...s,
                                items: s.items.map((old, j) =>
                                  j === iIdx ? e.target.value : old
                                ),
                              }
                            : s
                        );
                        onUpdateWidget(widget.id, {
                          style: {
                            ...widget.style,
                            prototypeData: { ...data, screens: nextScreens },
                          },
                        });
                      }}
                      className="w-full bg-transparent focus:outline-none select-text"
                    />
                  ) : (
                    it
                  )}
                </div>
              ))}
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              const nextIdx = (screenIdx + 1) % data.screens.length;
              onUpdateWidget(widget.id, {
                style: {
                  ...widget.style,
                  prototypeData: { ...data, activeScreen: nextIdx },
                },
              });
            }}
            className="w-full py-2.5 px-4 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold text-center transition cursor-pointer"
          >
            {screen.cta} →
          </button>
        </div>

        {renderAnchors()}
        {renderResizeHandle()}
      </div>
    );
  }

  // ==========================================================================
  // 5. TIMELINE FORMAT
  // ==========================================================================
  if (widget.type === "timeline") {
    const data = widget.style.timelineData ?? {
      periods: ["Q1", "Q2", "Q3", "Q4"],
      bars: [],
    };
    const colCount = Math.max(1, data.periods.length);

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
        {renderCardHeader(
          GitCompareArrows,
          "bg-emerald-100",
          "text-emerald-700",
          "Timeline",
          editable && (
            <button
              type="button"
              onPointerDown={stopCanvasEvents}
              onClick={() => {
                const nextBars = [
                  ...data.bars,
                  {
                    id: generateUuid(),
                    lane: `Track ${data.bars.length + 1}`,
                    label: "Milestone baru",
                    startCol: 0,
                    span: 2,
                    color: "#38bdf8",
                  },
                ];
                onUpdateWidget(widget.id, {
                  height: widget.height + 52,
                  style: {
                    ...widget.style,
                    timelineData: { ...data, bars: nextBars },
                  },
                });
              }}
              className="px-2 py-0.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-700 text-[11px] font-semibold cursor-pointer"
            >
              + Milestone
            </button>
          )
        )}

        <div onPointerDown={stopCanvasEvents} className="p-3.5 space-y-2.5 flex-1">
          <div
            className="grid gap-1.5 text-[11px] font-bold text-slate-500 border-b border-slate-100 pb-1.5"
            style={{
              gridTemplateColumns: `110px repeat(${colCount}, minmax(0, 1fr))`,
            }}
          >
            <span>Workstream</span>
            {data.periods.map((p, idx) => (
              <span key={idx} className="text-center bg-slate-50 rounded py-1">
                {p}
              </span>
            ))}
          </div>

          {data.bars.map((bar, bIdx) => (
            <div
              key={bar.id}
              className="grid gap-1.5 items-center text-xs"
              style={{
                gridTemplateColumns: `110px repeat(${colCount}, minmax(0, 1fr))`,
              }}
            >
              <span className="font-semibold text-slate-700 truncate pr-1">
                {bar.lane}
              </span>
              <div
                style={{
                  gridColumn: `${Math.min(colCount, bar.startCol + 1) + 1} / span ${Math.max(1, Math.min(colCount - bar.startCol, bar.span))}`,
                  backgroundColor: bar.color,
                }}
                className="px-2.5 py-1.5 rounded-xl text-slate-950 font-semibold text-[11px] shadow-2xs flex items-center justify-between gap-1"
              >
                {editable ? (
                  <input
                    type="text"
                    value={bar.label}
                    onKeyDown={stopCanvasEvents}
                    onChange={(e) => {
                      const nextBars = data.bars.map((item, i) =>
                        i === bIdx ? { ...item, label: e.target.value } : item
                      );
                      onUpdateWidget(widget.id, {
                        style: {
                          ...widget.style,
                          timelineData: { ...data, bars: nextBars },
                        },
                      });
                    }}
                    className="w-full bg-transparent focus:outline-none select-text"
                  />
                ) : (
                  <span className="truncate">{bar.label}</span>
                )}
                {editable && (
                  <div className="flex items-center gap-0.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        const nextBars = data.bars.map((item, i) =>
                          i === bIdx
                            ? {
                                ...item,
                                startCol: Math.max(0, item.startCol - 1),
                              }
                            : item
                        );
                        onUpdateWidget(widget.id, {
                          style: {
                            ...widget.style,
                            timelineData: { ...data, bars: nextBars },
                          },
                        });
                      }}
                      className="px-1 rounded hover:bg-black/10 cursor-pointer"
                    >
                      ‹
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const nextBars = data.bars.map((item, i) =>
                          i === bIdx
                            ? {
                                ...item,
                                startCol: Math.min(
                                  colCount - 1,
                                  item.startCol + 1
                                ),
                              }
                            : item
                        );
                        onUpdateWidget(widget.id, {
                          style: {
                            ...widget.style,
                            timelineData: { ...data, bars: nextBars },
                          },
                        });
                      }}
                      className="px-1 rounded hover:bg-black/10 cursor-pointer"
                    >
                      ›
                    </button>
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>

        {renderAnchors()}
        {renderResizeHandle()}
      </div>
    );
  }

  // ==========================================================================
  // 6. 2x2 MATRIX FORMAT
  // ==========================================================================
  if (widget.type === "matrix") {
    const data = widget.style.matrixData ?? {
      xAxisLabel: "Effort →",
      yAxisLabel: "Impact ↑",
      quadrants: [],
    };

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
        {renderCardHeader(
          Grid2x2,
          "bg-emerald-100",
          "text-emerald-700",
          "Matrix"
        )}

        <div
          onPointerDown={stopCanvasEvents}
          className="p-3.5 grid grid-cols-2 gap-3 flex-1"
        >
          {data.quadrants.map((q, qIdx) => (
            <div
              key={q.id}
              style={{ backgroundColor: q.color }}
              className="rounded-xl p-3 border border-black/5 flex flex-col justify-between gap-2"
            >
              <div className="space-y-1.5">
                <p className="text-xs font-bold text-slate-900">{q.title}</p>
                {q.items.map((item, iIdx) => (
                  <div
                    key={iIdx}
                    className="px-2.5 py-1.5 rounded-lg bg-white/90 text-xs text-slate-800 shadow-2xs"
                  >
                    {editable ? (
                      <input
                        type="text"
                        value={item}
                        onKeyDown={stopCanvasEvents}
                        onChange={(e) => {
                          const nextQ = data.quadrants.map((quad, idx) =>
                            idx === qIdx
                              ? {
                                  ...quad,
                                  items: quad.items.map((old, j) =>
                                    j === iIdx ? e.target.value : old
                                  ),
                                }
                              : quad
                          );
                          onUpdateWidget(widget.id, {
                            style: {
                              ...widget.style,
                              matrixData: { ...data, quadrants: nextQ },
                            },
                          });
                        }}
                        className="w-full bg-transparent focus:outline-none select-text"
                      />
                    ) : (
                      item
                    )}
                  </div>
                ))}
              </div>
              {editable && (
                <button
                  type="button"
                  onClick={() => {
                    const nextQ = data.quadrants.map((quad, idx) =>
                      idx === qIdx
                        ? { ...quad, items: [...quad.items, "Poin baru..."] }
                        : quad
                    );
                    onUpdateWidget(widget.id, {
                      style: {
                        ...widget.style,
                        matrixData: { ...data, quadrants: nextQ },
                      },
                    });
                  }}
                  className="text-[11px] font-semibold text-slate-700 hover:text-slate-950 text-left cursor-pointer"
                >
                  + Tambah item
                </button>
              )}
            </div>
          ))}
        </div>

        {renderAnchors()}
        {renderResizeHandle()}
      </div>
    );
  }

  // ==========================================================================
  // 7. JOURNEY MAP FORMAT
  // ==========================================================================
  if (widget.type === "journey") {
    const data = widget.style.journeyData ?? { stages: [], rows: [] };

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
        {renderCardHeader(
          MapIcon,
          "bg-emerald-100",
          "text-emerald-700",
          "Journey Map"
        )}

        <div onPointerDown={stopCanvasEvents} className="p-3 overflow-x-auto flex-1">
          <table className="w-full border-collapse text-xs">
            <thead>
              <tr>
                <th className="p-2 text-left text-[11px] text-slate-400 w-28">
                  Phase
                </th>
                {data.stages.map((st, idx) => (
                  <th
                    key={idx}
                    className="p-2 text-left bg-emerald-50/80 text-emerald-950 rounded-lg font-bold text-xs border border-white"
                  >
                    {st}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {data.rows.map((row, rIdx) => (
                <tr key={rIdx} className="border-t border-slate-100">
                  <td className="p-2 font-bold text-[11px] text-slate-500 align-top">
                    {row.label}
                  </td>
                  {row.cells.map((cell, cIdx) => (
                    <td key={cIdx} className="p-1.5 align-top">
                      {editable ? (
                        <textarea
                          rows={2}
                          value={cell}
                          onKeyDown={stopCanvasEvents}
                          onChange={(e) => {
                            const nextRows = data.rows.map((r, i) =>
                              i === rIdx
                                ? {
                                    ...r,
                                    cells: r.cells.map((old, j) =>
                                      j === cIdx ? e.target.value : old
                                    ),
                                  }
                                : r
                            );
                            onUpdateWidget(widget.id, {
                              style: {
                                ...widget.style,
                                journeyData: { ...data, rows: nextRows },
                              },
                            });
                          }}
                          className="w-full p-2 rounded-xl bg-slate-50 focus:bg-white border border-slate-200/70 focus:border-indigo-500 resize-none focus:outline-none select-text"
                        />
                      ) : (
                        <div className="p-2 rounded-xl bg-slate-50">{cell}</div>
                      )}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {renderAnchors()}
        {renderResizeHandle()}
      </div>
    );
  }

  // ==========================================================================
  // 8. ENGAGE ACTIVITIES (Live Poll Card)
  // ==========================================================================
  if (widget.type === "engage") {
    const data = widget.style.engageData ?? {
      question: "Pilih opsi:",
      options: [],
    };
    const totalVotes = data.options.reduce((acc, o) => acc + o.votes, 0);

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
        {renderCardHeader(
          Vote,
          "bg-rose-100",
          "text-rose-600",
          "Engage Activity"
        )}

        <div onPointerDown={stopCanvasEvents} className="p-4 space-y-3 flex-1">
          {editable ? (
            <input
              type="text"
              value={data.question}
              onKeyDown={stopCanvasEvents}
              onChange={(e) =>
                onUpdateWidget(widget.id, {
                  style: {
                    ...widget.style,
                    engageData: { ...data, question: e.target.value },
                  },
                })
              }
              className="w-full font-bold text-sm text-slate-900 bg-transparent focus:outline-none select-text"
            />
          ) : (
            <p className="font-bold text-sm text-slate-900">{data.question}</p>
          )}

          <div className="space-y-2">
            {data.options.map((opt) => {
              const pct =
                totalVotes > 0 ? Math.round((opt.votes / totalVotes) * 100) : 0;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => {
                    if (!canEdit) return;
                    const nextOpts = data.options.map((o) =>
                      o.id === opt.id ? { ...o, votes: o.votes + 1 } : o
                    );
                    onUpdateWidget(widget.id, {
                      style: {
                        ...widget.style,
                        engageData: { ...data, options: nextOpts },
                      },
                    });
                  }}
                  className="w-full text-left p-2.5 rounded-xl border border-slate-200 hover:border-rose-400 relative overflow-hidden transition cursor-pointer"
                >
                  <div
                    style={{ width: `${pct}%` }}
                    className="absolute inset-y-0 left-0 bg-rose-100/80 transition-all"
                  />
                  <div className="relative z-10 flex items-center justify-between text-xs font-semibold text-slate-800">
                    <span>{opt.label}</span>
                    <span className="text-[11px] font-bold text-rose-700">
                      {opt.votes} ({pct}%)
                    </span>
                  </div>
                </button>
              );
            })}
          </div>

          <div className="flex items-center justify-between text-[11px] text-slate-400 pt-1">
            <span>Total {totalVotes} suara • Klik opsi untuk vote</span>
            {editable && (
              <button
                type="button"
                onClick={() => {
                  const nextOpts = [
                    ...data.options,
                    {
                      id: generateUuid(),
                      label: `Opsi ${data.options.length + 1}`,
                      votes: 0,
                    },
                  ];
                  onUpdateWidget(widget.id, {
                    height: widget.height + 46,
                    style: {
                      ...widget.style,
                      engageData: { ...data, options: nextOpts },
                    },
                  });
                }}
                className="font-bold text-rose-600 hover:underline cursor-pointer"
              >
                + Opsi
              </button>
            )}
          </div>
        </div>

        {renderAnchors()}
        {renderResizeHandle()}
      </div>
    );
  }

  // ==========================================================================
  // 9. TALKTRACK CARD ON CANVAS (Interactive Guided Camera & Audio Walkthrough)
  // ==========================================================================
  if (widget.type === "talktrack") {
    const data = widget.style.talktrackData ?? {
      durationMs: 0,
      recordedBy: widget.author_name,
      createdAt: new Date().toISOString(),
      keyframes: [],
    };
    const sec = Math.max(1, Math.round(data.durationMs / 1000));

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
        {renderCardHeader(Video, "bg-teal-100", "text-teal-700", "Talktrack")}

        <div
          onPointerDown={stopCanvasEvents}
          className="p-4 flex flex-col justify-between gap-3 flex-1 bg-gradient-to-br from-teal-50/70 to-white rounded-b-2xl"
        >
          <div className="flex items-center justify-between text-xs text-slate-600">
            <span>
              Direkam oleh <strong>{data.recordedBy}</strong>
            </span>
            <span className="font-mono font-bold text-teal-800 bg-teal-100 px-2 py-0.5 rounded-full text-[11px]">
              0:{String(sec).padStart(2, "0")}
            </span>
          </div>

          <p className="text-[11px] text-slate-500">
            {data.keyframes.length} titik navigasi kamera tersimpan
            {data.audioDataUrl ? " + Suara Narasi" : " (Visual Camera Tour)"}.
          </p>

          <button
            type="button"
            onClick={() => onTogglePlayTalktrack(widget)}
            className={`w-full py-2.5 px-4 rounded-xl font-bold text-xs flex items-center justify-center gap-2 transition cursor-pointer ${
              isPlayingTalktrack
                ? "bg-rose-600 hover:bg-rose-700 text-white"
                : "bg-teal-600 hover:bg-teal-700 text-white"
            }`}
          >
            {isPlayingTalktrack ? (
              <>
                <Pause className="w-3.5 h-3.5" />
                Stop Walkthrough
              </>
            ) : (
              <>
                <Play className="w-3.5 h-3.5" />
                Play Guided Board Tour
              </>
            )}
          </button>
        </div>

        {renderAnchors()}
        {renderResizeHandle()}
      </div>
    );
  }

  // ==========================================================================
  // 10. FLOWS NODE ON CANVAS (Executable Visual AI Pipeline Step)
  // ==========================================================================
  if (widget.type === "flow") {
    const data = widget.style.flowData ?? {
      targetFormat: "table",
      prompt: "Sintesis otomatis dari input hulu",
      status: "idle",
    };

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
        className="absolute rounded-2xl bg-white shadow-lg flex flex-col border border-violet-200"
      >
        {renderCardHeader(
          Workflow,
          "bg-violet-100",
          "text-violet-700",
          "Flow Step"
        )}

        <div
          onPointerDown={stopCanvasEvents}
          className="p-3.5 flex flex-col justify-between gap-2.5 flex-1 bg-gradient-to-br from-violet-50/50 to-white rounded-b-2xl"
        >
          <div className="flex items-center justify-between gap-2 text-xs">
            <span className="text-[11px] font-semibold text-slate-500">
              Output Format:
            </span>
            <select
              disabled={!editable}
              value={data.targetFormat}
              onChange={(e) => {
                const nextFmt = e.target.value as
                  | "table"
                  | "doc"
                  | "prototype";
                if (
                  nextFmt === "prototype" &&
                  !canUsePlanFeature(teamPlan, "prototype")
                ) {
                  onRequireUpgrade?.("prototype");
                  return;
                }
                onUpdateWidget(widget.id, {
                  style: {
                    ...widget.style,
                    flowData: {
                      ...data,
                      targetFormat: nextFmt,
                    },
                  },
                });
              }}
              className="px-2 py-1 rounded-lg border border-violet-200 bg-white text-xs font-bold text-violet-800"
            >
              <option value="table">Table</option>
              <option value="doc">Doc (PRD)</option>
              <option value="prototype">
                {canUsePlanFeature(teamPlan, "prototype")
                  ? "UI Prototype"
                  : "UI Prototype (PRO)"}
              </option>
            </select>
          </div>

          {editable ? (
            <textarea
              rows={2}
              value={data.prompt}
              onKeyDown={stopCanvasEvents}
              onChange={(e) =>
                onUpdateWidget(widget.id, {
                  style: {
                    ...widget.style,
                    flowData: { ...data, prompt: e.target.value },
                  },
                })
              }
              className="w-full p-2 rounded-xl border border-slate-200 bg-white text-xs text-slate-700 resize-none focus:outline-none focus:border-violet-500 select-text"
            />
          ) : (
            <p className="text-xs text-slate-600">{data.prompt}</p>
          )}

          {data.lastSummary && (
            <p className="text-[10px] font-semibold text-emerald-700 bg-emerald-50 px-2 py-1 rounded-lg">
              ✓ {data.lastSummary}
            </p>
          )}

          {editable && (
            <button
              type="button"
              onClick={() => onRunFlowNode(widget)}
              className="w-full py-2 px-3 rounded-xl bg-violet-600 hover:bg-violet-700 text-white font-bold text-xs flex items-center justify-center gap-1.5 shadow-2xs transition cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5" />
              Run Flow Synthesis
            </button>
          )}
        </div>

        {renderAnchors()}
        {renderResizeHandle()}
      </div>
    );
  }

  // ==========================================================================
  // 11. RICH EMBED FORMAT (YouTube, Figma, Loom, Google Maps, Google Docs & PDF Viewer)
  // ==========================================================================
  if (widget.type === "embed") {
    const embed = widget.style.embedData ?? {
      rawUrl: "https://www.youtube.com/watch?v=M7lc1UVf-VE",
      embedUrl: "https://www.youtube.com/embed/M7lc1UVf-VE?rel=0",
      provider: "youtube" as const,
    };

    const badgeColor =
      embed.provider === "youtube" || embed.provider === "loom"
        ? { bg: "bg-rose-100", text: "text-rose-700" }
        : embed.provider === "figma"
          ? { bg: "bg-violet-100", text: "text-violet-700" }
          : embed.provider === "pdf"
            ? { bg: "bg-amber-100", text: "text-amber-800" }
            : { bg: "bg-sky-100", text: "text-sky-700" };

    return (
      <div
        style={{
          left: widget.x,
          top: widget.y,
          width: widget.width,
          height: widget.height,
          outline: outlineStyle,
        }}
        onPointerDown={stopCanvasEvents}
        className="absolute rounded-2xl bg-white shadow-lg flex flex-col overflow-visible"
      >
        {renderCardHeader(
          embed.provider === "pdf"
            ? FileText
            : embed.provider === "youtube" || embed.provider === "loom"
              ? Video
              : Globe,
          badgeColor.bg,
          badgeColor.text,
          embed.provider.toUpperCase(),
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setEmbedInteractive((v) => !v)}
              title={
                embedInteractive
                  ? "Kembali ke mode geser kanvas"
                  : "Aktifkan interaksi klik/scroll di dalam embed"
              }
              className={`px-2 py-0.5 rounded-md text-[10px] font-bold transition cursor-pointer ${
                embedInteractive
                  ? "bg-[#4262ff] text-white"
                  : "bg-slate-200/80 hover:bg-slate-300 text-slate-700"
              }`}
            >
              {embedInteractive ? "Interaktif ✓" : "Interaksi"}
            </button>
            <a
              href={embed.rawUrl}
              target="_blank"
              rel="noreferrer"
              onPointerDown={stopCanvasEvents}
              title="Buka sumber asli di tab baru"
              className="p-1 rounded-md hover:bg-slate-200/80 text-slate-600"
            >
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          </div>
        )}

        <div className="relative flex-1 bg-slate-950/5 rounded-b-2xl overflow-hidden">
          {embed.provider === "pdf" ? (
            <object
              data={embed.embedUrl}
              type="application/pdf"
              className={`w-full h-full ${
                embedInteractive ? "pointer-events-auto" : "pointer-events-none"
              }`}
            >
              <iframe
                src={embed.embedUrl}
                title={widget.content || "PDF Viewer"}
                className="w-full h-full border-0"
              />
            </object>
          ) : (
            <iframe
              src={embed.embedUrl}
              title={widget.content || "Embedded Media"}
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen"
              allowFullScreen
              sandbox="allow-scripts allow-same-origin allow-forms allow-popups allow-presentation"
              className={`w-full h-full border-0 bg-white ${
                embedInteractive ? "pointer-events-auto" : "pointer-events-none"
              }`}
            />
          )}

          {!embedInteractive && (
            <div
              onDoubleClick={() => setEmbedInteractive(true)}
              className="absolute inset-0 bg-transparent hover:bg-slate-950/10 transition flex items-end justify-center pb-3 group"
            >
              <button
                type="button"
                onClick={() => setEmbedInteractive(true)}
                className="px-3 py-1.5 rounded-full bg-[#050038]/85 text-white text-[11px] font-semibold opacity-0 group-hover:opacity-100 transition inline-flex items-center gap-1.5 shadow-md cursor-pointer"
              >
                <MousePointerClick className="w-3.5 h-3.5 text-[#ffd02f]" />
                <span>Klik untuk putar / scroll konten</span>
              </button>
            </div>
          )}
        </div>

        {renderAnchors()}
        {renderResizeHandle()}
      </div>
    );
  }

  return null;
}
