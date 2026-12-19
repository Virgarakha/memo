"use client";

import { useMemo, useRef, useState } from "react";
import { generateUuid } from "@/lib/id";
import type {
  CanvasWidget,
  GanttTaskItem,
  GanttWidgetData,
  WidgetStyle,
} from "@/types/memo";
import {
  CalendarRange,
  Columns3,
  GripHorizontal,
  Lock,
  Plus,
  Trash2,
} from "lucide-react";

interface GanttTimelineWidgetProps {
  widget: CanvasWidget;
  editable: boolean;
  isSelected: boolean;
  peerSelectionColor?: string;
  onPointerDownHeader: (e: React.PointerEvent, widget: CanvasWidget) => void;
  onUpdateWidget: (
    widgetId: string,
    patch: {
      content?: string;
      style?: WidgetStyle;
      width?: number;
      height?: number;
    }
  ) => void;
  onConvertGanttToKanban?: (ganttWidget: CanvasWidget) => void;
  renderResizeHandle: () => React.ReactNode;
  renderAnchors: () => React.ReactNode;
}

const BAR_COLORS = [
  "#3859ff",
  "#10b981",
  "#f59e0b",
  "#8b5cf6",
  "#ec4899",
  "#0ea5e9",
];

const DEFAULT_GANTT: GanttWidgetData = {
  startDateIso: new Date().toISOString().slice(0, 10),
  totalDays: 28,
  tasks: [
    {
      id: "g1",
      title: "Product Spec & Wireframes",
      lane: "Design",
      owner: "Design",
      startDay: 0,
      durationDays: 5,
      progress: 100,
      color: "#8b5cf6",
      dependsOnId: null,
    },
    {
      id: "g2",
      title: "Canvas & Realtime API",
      lane: "Engineering",
      owner: "Backend",
      startDay: 4,
      durationDays: 8,
      progress: 65,
      color: "#3859ff",
      dependsOnId: "g1",
    },
    {
      id: "g3",
      title: "Interactive UI Components",
      lane: "Engineering",
      owner: "Frontend",
      startDay: 6,
      durationDays: 9,
      progress: 40,
      color: "#0ea5e9",
      dependsOnId: "g1",
    },
    {
      id: "g4",
      title: "QA & Beta Launch",
      lane: "Launch",
      owner: "QA Lead",
      startDay: 15,
      durationDays: 6,
      progress: 10,
      color: "#10b981",
      dependsOnId: "g3",
    },
  ],
};

function stopCanvas(e: React.SyntheticEvent) {
  e.stopPropagation();
}

function formatOffsetDate(baseIso: string, offsetDays: number): string {
  const base = new Date(`${baseIso}T00:00:00Z`);
  if (Number.isNaN(base.getTime())) return `D+${offsetDays}`;
  base.setUTCDate(base.getUTCDate() + offsetDays);
  return base.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });
}

export default function GanttTimelineWidget({
  widget,
  editable,
  isSelected,
  peerSelectionColor,
  onPointerDownHeader,
  onUpdateWidget,
  onConvertGanttToKanban,
  renderResizeHandle,
  renderAnchors,
}: GanttTimelineWidgetProps) {
  const gantt: GanttWidgetData = useMemo(
    () => widget.style.ganttData ?? DEFAULT_GANTT,
    [widget.style.ganttData]
  );

  const [newTitle, setNewTitle] = useState("");
  const [newLane, setNewLane] = useState("Engineering");
  const [dragState, setDragState] = useState<{
    taskId: string;
    mode: "move" | "resize";
    startClientX: number;
    origStartDay: number;
    origDuration: number;
  } | null>(null);
  const gridContainerRef = useRef<HTMLDivElement | null>(null);

  const totalDays = Math.max(14, gantt.totalDays || 28);
  const dayColPx = 24;
  const trackWidth = totalDays * dayColPx;
  const rowHeight = 42;

  function patchGantt(next: GanttWidgetData) {
    if (!editable) return;
    onUpdateWidget(widget.id, {
      style: {
        ...widget.style,
        ganttData: next,
      },
    });
  }

  function handleBarPointerDown(
    e: React.PointerEvent,
    task: GanttTaskItem,
    mode: "move" | "resize"
  ) {
    if (!editable) return;
    e.stopPropagation();
    e.preventDefault();
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    setDragState({
      taskId: task.id,
      mode,
      startClientX: e.clientX,
      origStartDay: task.startDay,
      origDuration: task.durationDays,
    });
  }

  function handleBarPointerMove(e: React.PointerEvent) {
    if (!dragState || !editable) return;
    e.stopPropagation();
    const deltaDays = Math.round((e.clientX - dragState.startClientX) / dayColPx);
    const nextTasks = gantt.tasks.map((t) => {
      if (t.id !== dragState.taskId) return t;
      if (dragState.mode === "move") {
        const nextStart = Math.max(
          0,
          Math.min(totalDays - t.durationDays, dragState.origStartDay + deltaDays)
        );
        return { ...t, startDay: nextStart };
      }
      const nextDur = Math.max(
        1,
        Math.min(totalDays - t.startDay, dragState.origDuration + deltaDays)
      );
      return { ...t, durationDays: nextDur };
    });
    patchGantt({ ...gantt, tasks: nextTasks });
  }

  function handleBarPointerUp(e: React.PointerEvent) {
    if (!dragState) return;
    e.stopPropagation();
    setDragState(null);
  }

  function handleAddTask(e: React.FormEvent) {
    e.preventDefault();
    if (!editable || !newTitle.trim()) return;
    const lastTask = gantt.tasks[gantt.tasks.length - 1];
    const startDay = lastTask
      ? Math.min(totalDays - 4, lastTask.startDay + Math.max(2, Math.floor(lastTask.durationDays / 2)))
      : 0;
    const nextTask: GanttTaskItem = {
      id: generateUuid(),
      title: newTitle.trim().slice(0, 64),
      lane: newLane.trim() || "Roadmap",
      owner: "Team",
      startDay,
      durationDays: 5,
      progress: 0,
      color: BAR_COLORS[gantt.tasks.length % BAR_COLORS.length],
      dependsOnId: lastTask?.id ?? null,
    };
    patchGantt({ ...gantt, tasks: [...gantt.tasks, nextTask] });
    setNewTitle("");
  }

  function cycleProgress(taskId: string) {
    if (!editable) return;
    const steps = [0, 25, 50, 75, 100];
    const nextTasks = gantt.tasks.map((t) => {
      if (t.id !== taskId) return t;
      const idx = steps.findIndex((s) => s >= t.progress);
      const nextP = steps[(idx + 1) % steps.length];
      return { ...t, progress: nextP };
    });
    patchGantt({ ...gantt, tasks: nextTasks });
  }

  function deleteTask(taskId: string) {
    if (!editable) return;
    patchGantt({
      ...gantt,
      tasks: gantt.tasks
        .filter((t) => t.id !== taskId)
        .map((t) =>
          t.dependsOnId === taskId ? { ...t, dependsOnId: null } : t
        ),
    });
  }

  // Compute Today line offset relative to startDateIso
  const todayOffsetDays = useMemo(() => {
    const start = new Date(`${gantt.startDateIso}T00:00:00Z`).getTime();
    const today = new Date(`${new Date().toISOString().slice(0, 10)}T00:00:00Z`).getTime();
    if (Number.isNaN(start) || Number.isNaN(today)) return 2;
    return Math.round((today - start) / 86_400_000);
  }, [gantt.startDateIso]);

  const outlineStyle = isSelected
    ? "2.5px solid #4f46e5"
    : peerSelectionColor
      ? `2.5px solid ${peerSelectionColor}`
      : "1px solid #e4e4e0";

  const unselectedDragClass = !isSelected
    ? "cursor-grab active:cursor-grabbing select-none [&_*]:pointer-events-none"
    : "";

  const taskIndexById = new Map(gantt.tasks.map((t, i) => [t.id, i]));

  return (
    <div
      onPointerDown={(e) => {
        if (!isSelected) {
          e.preventDefault();
          onPointerDownHeader(e, widget);
        }
      }}
      style={{
        left: widget.x,
        top: widget.y,
        width: widget.width,
        minHeight: widget.height,
        outline: outlineStyle,
        opacity: widget.style.opacity ?? 1,
      }}
      className={`absolute rounded-2xl bg-white shadow-lg flex flex-col ${unselectedDragClass}`}
    >
      {/* Header */}
      <div
        onPointerDown={(e) => onPointerDownHeader(e, widget)}
        className="px-3.5 py-2.5 border-b border-[#ecece9] bg-[#fafaf9] rounded-t-2xl flex items-center justify-between gap-2 cursor-grab active:cursor-grabbing"
      >
        <div className="flex items-center gap-2 min-w-0 flex-1">
          <span className="w-6 h-6 rounded-lg bg-[#eef2ff] text-[#3859ff] flex items-center justify-center shrink-0">
            <CalendarRange className="w-3.5 h-3.5" />
          </span>
          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 shrink-0">
            GANTT
          </span>
          {editable ? (
            <input
              type="text"
              value={widget.content}
              onPointerDown={stopCanvas}
              onKeyDown={stopCanvas}
              onChange={(e) =>
                onUpdateWidget(widget.id, { content: e.target.value })
              }
              className="font-bold text-xs text-[#1c1c1e] bg-transparent focus:bg-white focus:px-1.5 py-0.5 rounded focus:outline-none focus:ring-1 focus:ring-[#3859ff] min-w-0 flex-1 select-text cursor-text"
            />
          ) : (
            <span className="font-bold text-xs text-[#1c1c1e] truncate">
              {widget.content || "Product Roadmap"}
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {editable && onConvertGanttToKanban && (
            <button
              type="button"
              onPointerDown={stopCanvas}
              onClick={() => onConvertGanttToKanban(widget)}
              title="Convert Roadmap Tasks to Kanban Board"
              className="h-6 px-2 rounded-md bg-[#eef2ff] hover:bg-[#e0e7ff] text-[#3859ff] text-[11px] font-semibold inline-flex items-center gap-1 transition cursor-pointer"
            >
              <Columns3 className="w-3 h-3" />
              <span>To Kanban</span>
            </button>
          )}
          {widget.is_locked ? (
            <Lock className="w-3.5 h-3.5 text-amber-600" />
          ) : (
            <GripHorizontal className="w-4 h-4 text-slate-300" />
          )}
        </div>
      </div>

      {/* Main Split Grid: Left Task List + Right Scrollable Timeline Bars */}
      <div
        onPointerDown={stopCanvas}
        className="flex-1 flex overflow-hidden min-h-[220px]"
      >
        {/* Left Task Labels */}
        <div className="w-[210px] shrink-0 border-r border-[#ecece9] bg-[#fcfcfb] flex flex-col">
          <div className="h-9 px-3 border-b border-[#ecece9] flex items-center justify-between text-[10.5px] font-semibold uppercase tracking-wider text-[#8e8e93]">
            <span>Task / Lane</span>
            <span>Done</span>
          </div>
          <div className="flex-1">
            {gantt.tasks.map((task) => (
              <div
                key={task.id}
                style={{ height: rowHeight }}
                className="group px-2.5 border-b border-[#f3f3f0] flex items-center justify-between gap-1.5 text-[11.5px]"
              >
                <div className="min-w-0 flex-1">
                  <p
                    title={task.title}
                    className="font-semibold text-[#1c1c1e] truncate leading-tight"
                  >
                    {task.title}
                  </p>
                  <span className="text-[10px] text-[#7c7f88] truncate block">
                    {task.lane} · {formatOffsetDate(gantt.startDateIso, task.startDay)} ({task.durationDays}d)
                  </span>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    disabled={!editable}
                    onClick={() => cycleProgress(task.id)}
                    title="Click to cycle progress %"
                    className="px-1.5 py-0.5 rounded bg-[#f1f2f5] hover:bg-[#eef2ff] text-[10px] font-bold text-[#3859ff] tabular-nums cursor-pointer"
                  >
                    {task.progress}%
                  </button>
                  {editable && (
                    <button
                      type="button"
                      onClick={() => deleteTask(task.id)}
                      title="Delete task"
                      className="opacity-0 group-hover:opacity-100 w-5 h-5 rounded hover:bg-rose-50 text-rose-500 flex items-center justify-center cursor-pointer"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Right Timeline Grid */}
        <div
          ref={gridContainerRef}
          className="flex-1 overflow-x-auto relative bg-white"
        >
          <div style={{ width: trackWidth }} className="relative">
            {/* Week / Day Header */}
            <div className="h-9 border-b border-[#ecece9] flex">
              {Array.from({ length: Math.ceil(totalDays / 7) }, (_, wIdx) => (
                <div
                  key={wIdx}
                  style={{ width: 7 * dayColPx }}
                  className="border-r border-[#ecece9] px-2 flex flex-col justify-center bg-[#fafaf9]"
                >
                  <span className="text-[10px] font-bold text-[#1c1c1e]">
                    Week {wIdx + 1}
                  </span>
                  <span className="text-[9.5px] text-[#8e8e93]">
                    {formatOffsetDate(gantt.startDateIso, wIdx * 7)}
                  </span>
                </div>
              ))}
            </div>

            {/* Bars Stage */}
            <div
              style={{ height: Math.max(120, gantt.tasks.length * rowHeight) }}
              className="relative"
            >
              {/* Subtle vertical day grid lines */}
              {Array.from({ length: totalDays }, (_, d) => (
                <div
                  key={d}
                  style={{ left: d * dayColPx, width: dayColPx }}
                  className={`absolute top-0 bottom-0 border-r ${
                    d % 7 === 6 ? "border-[#e6e6e2] bg-[#fafaf8]/50" : "border-[#f4f4f1]"
                  } pointer-events-none`}
                />
              ))}

              {/* Today Vertical Marker */}
              {todayOffsetDays >= 0 && todayOffsetDays <= totalDays && (
                <div
                  style={{ left: todayOffsetDays * dayColPx + dayColPx / 2 }}
                  className="absolute top-0 bottom-0 w-0.5 bg-rose-500/80 z-20 pointer-events-none"
                >
                  <span className="absolute -top-0.5 -translate-x-1/2 px-1 py-0.2 rounded bg-rose-500 text-white text-[8.5px] font-bold">
                    Today
                  </span>
                </div>
              )}

              {/* Dependency SVG Connectors */}
              <svg
                width={trackWidth}
                height={Math.max(120, gantt.tasks.length * rowHeight)}
                className="absolute inset-0 pointer-events-none z-10"
              >
                {gantt.tasks.map((task, idx) => {
                  if (!task.dependsOnId) return null;
                  const fromIdx = taskIndexById.get(task.dependsOnId);
                  if (fromIdx === undefined) return null;
                  const prev = gantt.tasks[fromIdx];
                  const x1 = (prev.startDay + prev.durationDays) * dayColPx;
                  const y1 = fromIdx * rowHeight + rowHeight / 2;
                  const x2 = task.startDay * dayColPx;
                  const y2 = idx * rowHeight + rowHeight / 2;
                  const midX = x1 + 10;
                  const d = `M ${x1} ${y1} L ${midX} ${y1} L ${midX} ${y2} L ${x2} ${y2}`;
                  return (
                    <path
                      key={`${prev.id}-${task.id}`}
                      d={d}
                      fill="none"
                      stroke="#94a3b8"
                      strokeWidth={1.5}
                      strokeDasharray="3 2"
                    />
                  );
                })}
              </svg>

              {/* Draggable & Resizable Task Bars */}
              {gantt.tasks.map((task, idx) => {
                const leftPx = task.startDay * dayColPx;
                const widthPx = Math.max(dayColPx, task.durationDays * dayColPx);
                return (
                  <div
                    key={task.id}
                    style={{
                      top: idx * rowHeight + 8,
                      left: leftPx,
                      width: widthPx,
                      height: 26,
                      backgroundColor: task.color,
                    }}
                    onPointerDown={(e) => handleBarPointerDown(e, task, "move")}
                    onPointerMove={handleBarPointerMove}
                    onPointerUp={handleBarPointerUp}
                    title={`${task.title} — Drag bar to shift date, drag right edge to resize`}
                    className={`absolute z-15 rounded-lg shadow-xs overflow-hidden flex items-center px-2 select-none ${
                      editable ? "cursor-grab active:cursor-grabbing" : ""
                    }`}
                  >
                    {/* Progress inner fill */}
                    <div
                      style={{ width: `${task.progress}%` }}
                      className="absolute inset-y-0 left-0 bg-black/18 pointer-events-none"
                    />
                    <span className="relative z-10 text-[10.5px] font-semibold text-white truncate pr-2">
                      {task.title}
                    </span>

                    {/* Right Resize Edge */}
                    {editable && (
                      <div
                        onPointerDown={(e) =>
                          handleBarPointerDown(e, task, "resize")
                        }
                        onPointerMove={handleBarPointerMove}
                        onPointerUp={handleBarPointerUp}
                        title="Drag to resize duration"
                        className="absolute right-0 inset-y-0 w-2.5 cursor-ew-resize hover:bg-white/30 z-20"
                      />
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Add Task Composer */}
      {editable && (
        <form
          onPointerDown={stopCanvas}
          onSubmit={handleAddTask}
          className="px-3 py-2 border-t border-[#ecece9] bg-[#fafaf9] rounded-b-2xl flex items-center gap-2"
        >
          <input
            type="text"
            value={newTitle}
            onKeyDown={stopCanvas}
            onChange={(e) => setNewTitle(e.target.value)}
            placeholder="Add milestone or task..."
            className="flex-1 h-7 px-2.5 rounded-lg border border-[#dededc] bg-white text-[12px] text-[#1c1c1e] focus:outline-none focus:border-[#3859ff]"
          />
          <select
            value={newLane}
            onChange={(e) => setNewLane(e.target.value)}
            className="h-7 px-2 rounded-lg border border-[#dededc] bg-white text-[11.5px] text-[#1c1c1e] focus:outline-none cursor-pointer"
          >
            <option value="Design">Design</option>
            <option value="Engineering">Engineering</option>
            <option value="QA">QA</option>
            <option value="Launch">Launch</option>
          </select>
          <button
            type="submit"
            disabled={!newTitle.trim()}
            className="h-7 px-2.5 rounded-lg bg-[#3859ff] hover:bg-[#314cd9] disabled:opacity-45 text-white text-[11.5px] font-semibold inline-flex items-center gap-1 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add</span>
          </button>
        </form>
      )}

      {renderAnchors()}
      {renderResizeHandle()}
    </div>
  );
}
