"use client";

import { useMemo, useState } from "react";
import { extractChartSeriesFromTable } from "@/lib/table-formulas";
import type {
  CanvasWidget,
  ChartWidgetData,
  LiveChartKind,
  WidgetStyle,
} from "@/types/memo";
import {
  BarChart3,
  GripHorizontal,
  Link2,
  Lock,
  PieChart,
  TrendingUp,
} from "lucide-react";

interface LiveChartWidgetProps {
  widget: CanvasWidget;
  allWidgets: CanvasWidget[];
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
  renderResizeHandle: () => React.ReactNode;
  renderAnchors: () => React.ReactNode;
}

const CHART_PALETTE = [
  "#3859ff",
  "#10b981",
  "#f59e0b",
  "#ec4899",
  "#8b5cf6",
  "#0ea5e9",
  "#14b8a6",
  "#f97316",
];

const DEFAULT_FALLBACK_POINTS = [
  { label: "Q1", value: 42 },
  { label: "Q2", value: 68 },
  { label: "Q3", value: 84 },
  { label: "Q4", value: 112 },
];

function stopCanvas(e: React.SyntheticEvent) {
  e.stopPropagation();
}

export default function LiveChartWidget({
  widget,
  allWidgets,
  editable,
  isSelected,
  peerSelectionColor,
  onPointerDownHeader,
  onUpdateWidget,
  renderResizeHandle,
  renderAnchors,
}: LiveChartWidgetProps) {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const chartData: ChartWidgetData = useMemo(
    () =>
      widget.style.chartData ?? {
        title: widget.content || "Live Metrics Chart",
        chartType: "bar",
        sourceTableWidgetId: null,
        fallbackRows: DEFAULT_FALLBACK_POINTS,
      },
    [widget.content, widget.style.chartData]
  );

  const tableWidgets = useMemo(
    () => allWidgets.filter((w) => w.type === "table"),
    [allWidgets]
  );

  const linkedTable = useMemo(() => {
    if (!chartData.sourceTableWidgetId) return null;
    return (
      tableWidgets.find((t) => t.id === chartData.sourceTableWidgetId) ?? null
    );
  }, [chartData.sourceTableWidgetId, tableWidgets]);

  const series = useMemo(() => {
    if (linkedTable?.style.tableData) {
      const extracted = extractChartSeriesFromTable(
        linkedTable.style.tableData,
        chartData.labelColumnId,
        chartData.valueColumnId
      );
      if (extracted.points.length > 0) {
        return {
          points: extracted.points,
          labelColId: extracted.labelColumnId,
          valueColId: extracted.valueColumnId,
          isLive: true,
        };
      }
    }
    return {
      points:
        chartData.fallbackRows && chartData.fallbackRows.length > 0
          ? chartData.fallbackRows
          : DEFAULT_FALLBACK_POINTS,
      labelColId: "",
      valueColId: "",
      isLive: false,
    };
  }, [
    linkedTable,
    chartData.labelColumnId,
    chartData.valueColumnId,
    chartData.fallbackRows,
  ]);

  const maxVal = Math.max(
    1,
    ...series.points.map((p) => Math.max(0, p.value))
  );
  const sumVal = Math.max(
    1,
    series.points.reduce((acc, p) => acc + Math.max(0, p.value), 0)
  );

  function patchChart(patch: Partial<ChartWidgetData>) {
    if (!editable) return;
    onUpdateWidget(widget.id, {
      style: {
        ...widget.style,
        chartData: {
          ...chartData,
          ...patch,
        },
      },
    });
  }

  const outlineStyle = isSelected
    ? "2.5px solid #4f46e5"
    : peerSelectionColor
      ? `2.5px solid ${peerSelectionColor}`
      : "1px solid #e4e4e0";

  const unselectedDragClass = !isSelected
    ? "cursor-grab active:cursor-grabbing select-none [&_*]:pointer-events-none"
    : "";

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
      {/* Drag Header */}
      <div
        onPointerDown={(e) => onPointerDownHeader(e, widget)}
        className="px-3.5 py-2.5 border-b border-[#ecece9] bg-[#fafaf9] rounded-t-2xl flex items-center justify-between gap-2 cursor-grab active:cursor-grabbing"
      >
        <div className="flex items-center gap-2 min-w-0 flex-1">
          <span className="w-6 h-6 rounded-lg bg-[#eef2ff] text-[#3859ff] flex items-center justify-center shrink-0">
            {chartData.chartType === "donut" ? (
              <PieChart className="w-3.5 h-3.5" />
            ) : chartData.chartType === "line" ? (
              <TrendingUp className="w-3.5 h-3.5" />
            ) : (
              <BarChart3 className="w-3.5 h-3.5" />
            )}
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
              {widget.content || chartData.title}
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {series.isLive && (
            <span className="px-1.5 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 text-[10px] font-semibold inline-flex items-center gap-1">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
              Live
            </span>
          )}
          {widget.is_locked ? (
            <Lock className="w-3.5 h-3.5 text-amber-600" />
          ) : (
            <GripHorizontal className="w-4 h-4 text-slate-300" />
          )}
        </div>
      </div>

      {/* Controls Bar */}
      <div
        onPointerDown={stopCanvas}
        className="px-3.5 py-2 border-b border-[#f2f2ef] flex items-center justify-between gap-2 flex-wrap text-[11px]"
      >
        {/* Chart Type Switcher */}
        <div className="inline-flex rounded-lg bg-[#f3f3f0] p-0.5">
          {(["bar", "line", "donut", "funnel"] as LiveChartKind[]).map(
            (kind) => (
              <button
                key={kind}
                type="button"
                disabled={!editable}
                onClick={() => patchChart({ chartType: kind })}
                className={`px-2 py-0.5 rounded-[6px] font-semibold capitalize transition cursor-pointer ${
                  chartData.chartType === kind
                    ? "bg-white text-[#1c1c1e] shadow-2xs"
                    : "text-[#63656e] hover:text-[#1c1c1e]"
                }`}
              >
                {kind}
              </button>
            )
          )}
        </div>

        {/* Linked Source Table Selector */}
        {editable && (
          <div className="flex items-center gap-1.5 min-w-0">
            <Link2 className="w-3 h-3 text-[#63656e] shrink-0" />
            <select
              value={chartData.sourceTableWidgetId ?? ""}
              onChange={(e) =>
                patchChart({
                  sourceTableWidgetId: e.target.value || null,
                  labelColumnId: null,
                  valueColumnId: null,
                })
              }
              className="h-6 px-1.5 rounded-md border border-[#e4e4e0] bg-white text-[11px] font-medium text-[#1c1c1e] max-w-[140px] focus:outline-none focus:border-[#3859ff] cursor-pointer"
            >
              <option value="">Sample data</option>
              {tableWidgets.map((t) => (
                <option key={t.id} value={t.id}>
                  Table: {t.content || "Untitled"}
                </option>
              ))}
            </select>

            {linkedTable?.style.tableData &&
              linkedTable.style.tableData.columns.length >= 2 && (
                <select
                  value={series.valueColId}
                  onChange={(e) =>
                    patchChart({ valueColumnId: e.target.value })
                  }
                  title="Numeric value column"
                  className="h-6 px-1.5 rounded-md border border-[#e4e4e0] bg-white text-[11px] font-medium text-[#1c1c1e] max-w-[100px] focus:outline-none focus:border-[#3859ff] cursor-pointer"
                >
                  {linkedTable.style.tableData.columns.map((c) => (
                    <option key={c.id} value={c.id}>
                      Y: {c.name}
                    </option>
                  ))}
                </select>
              )}
          </div>
        )}
      </div>

      {/* Chart Canvas Area */}
      <div
        onPointerDown={stopCanvas}
        className="flex-1 p-4 flex flex-col justify-center min-h-[210px]"
      >
        {chartData.chartType === "bar" && (
          <div className="w-full h-[196px] flex items-end gap-2.5 pt-5 pb-1 px-1">
            {series.points.slice(0, 12).map((pt, idx) => {
              const pct = Math.max(4, Math.round((Math.max(0, pt.value) / maxVal) * 100));
              const color = CHART_PALETTE[idx % CHART_PALETTE.length];
              const isHover = hoveredIdx === idx;
              return (
                <div
                  key={`${pt.label}-${idx}`}
                  onMouseEnter={() => setHoveredIdx(idx)}
                  onMouseLeave={() => setHoveredIdx(null)}
                  className="flex-1 min-w-0 h-full flex flex-col items-center justify-end gap-1.5"
                >
                  <span
                    className={`text-[10.5px] font-bold tabular-nums transition ${
                      isHover ? "text-[#1c1c1e] scale-105" : "text-[#63656e]"
                    }`}
                  >
                    {pt.value.toLocaleString("en-US", {
                      maximumFractionDigits: 1,
                    })}
                  </span>
                  <div className="w-full flex-1 flex items-end">
                    <div
                      style={{
                        height: `${pct}%`,
                        backgroundColor: color,
                        opacity: hoveredIdx !== null && !isHover ? 0.5 : 1,
                      }}
                      className="w-full rounded-t-lg transition-all duration-300"
                    />
                  </div>
                  <span
                    title={pt.label}
                    className="w-full text-center text-[10.5px] font-medium text-[#555861] truncate"
                  >
                    {pt.label}
                  </span>
                </div>
              );
            })}
          </div>
        )}

        {chartData.chartType === "line" && (
          <div className="w-full">
            <svg viewBox="0 0 420 180" className="w-full h-[190px] overflow-visible">
              {/* Horizontal Grid Lines */}
              {[0.25, 0.5, 0.75, 1].map((f) => {
                const y = 148 - f * 124;
                return (
                  <line
                    key={f}
                    x1={24}
                    y1={y}
                    x2={404}
                    y2={y}
                    stroke="#ecece9"
                    strokeDasharray="3 3"
                  />
                );
              })}

              {(() => {
                const pts = series.points.slice(0, 12);
                const coords = pts.map((p, i) => {
                  const x =
                    pts.length === 1
                      ? 214
                      : 32 + (i / (pts.length - 1)) * 364;
                  const y = 148 - (Math.max(0, p.value) / maxVal) * 120;
                  return { x, y, ...p };
                });
                const linePath = coords
                  .map((c, i) => `${i === 0 ? "M" : "L"} ${c.x} ${c.y}`)
                  .join(" ");
                const areaPath =
                  coords.length > 0
                    ? `${linePath} L ${coords[coords.length - 1].x} 148 L ${coords[0].x} 148 Z`
                    : "";

                return (
                  <>
                    {areaPath && (
                      <path d={areaPath} fill="#3859ff" fillOpacity={0.09} />
                    )}
                    {linePath && (
                      <path
                        d={linePath}
                        fill="none"
                        stroke="#3859ff"
                        strokeWidth={2.5}
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    )}
                    {coords.map((c, idx) => (
                      <g
                        key={idx}
                        onMouseEnter={() => setHoveredIdx(idx)}
                        onMouseLeave={() => setHoveredIdx(null)}
                      >
                        <circle
                          cx={c.x}
                          cy={c.y}
                          r={hoveredIdx === idx ? 5.5 : 4}
                          fill="#ffffff"
                          stroke="#3859ff"
                          strokeWidth={2.5}
                        />
                        <text
                          x={c.x}
                          y={c.y - 10}
                          textAnchor="middle"
                          className="fill-[#1c1c1e] text-[10px] font-bold"
                        >
                          {c.value.toLocaleString("en-US", {
                            maximumFractionDigits: 1,
                          })}
                        </text>
                        <text
                          x={c.x}
                          y={166}
                          textAnchor="middle"
                          className="fill-[#63656e] text-[10px] font-medium"
                        >
                          {c.label.slice(0, 9)}
                        </text>
                      </g>
                    ))}
                  </>
                );
              })()}
            </svg>
          </div>
        )}

        {chartData.chartType === "donut" && (
          <div className="flex items-center justify-center gap-5">
            <svg viewBox="0 0 160 160" className="w-40 h-40 shrink-0 -rotate-90">
              {(() => {
                const r = 56;
                const circ = 2 * Math.PI * r;
                let offset = 0;
                return series.points.slice(0, 8).map((pt, idx) => {
                  const frac = Math.max(0, pt.value) / sumVal;
                  const len = frac * circ;
                  const seg = (
                    <circle
                      key={idx}
                      cx={80}
                      cy={80}
                      r={r}
                      fill="none"
                      stroke={CHART_PALETTE[idx % CHART_PALETTE.length]}
                      strokeWidth={hoveredIdx === idx ? 24 : 20}
                      strokeDasharray={`${len} ${circ - len}`}
                      strokeDashoffset={-offset}
                      onMouseEnter={() => setHoveredIdx(idx)}
                      onMouseLeave={() => setHoveredIdx(null)}
                      className="transition-all duration-200"
                    />
                  );
                  offset += len;
                  return seg;
                });
              })()}
            </svg>
            <div className="space-y-1.5 min-w-0 flex-1 max-h-[168px] overflow-y-auto">
              {series.points.slice(0, 8).map((pt, idx) => {
                const pct = Math.round((Math.max(0, pt.value) / sumVal) * 100);
                return (
                  <div
                    key={idx}
                    onMouseEnter={() => setHoveredIdx(idx)}
                    onMouseLeave={() => setHoveredIdx(null)}
                    className="flex items-center justify-between gap-2 text-[11.5px]"
                  >
                    <span className="flex items-center gap-1.5 min-w-0">
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0"
                        style={{
                          backgroundColor:
                            CHART_PALETTE[idx % CHART_PALETTE.length],
                        }}
                      />
                      <span className="truncate text-[#1c1c1e] font-medium">
                        {pt.label}
                      </span>
                    </span>
                    <span className="font-bold text-[#555861] tabular-nums shrink-0">
                      {pct}%
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {chartData.chartType === "funnel" && (
          <div className="space-y-2 py-1">
            {series.points.slice(0, 7).map((pt, idx) => {
              const pct = Math.max(
                14,
                Math.round((Math.max(0, pt.value) / maxVal) * 100)
              );
              const color = CHART_PALETTE[idx % CHART_PALETTE.length];
              return (
                <div key={idx} className="flex items-center gap-2.5">
                  <span className="w-24 text-[11px] font-medium text-[#555861] truncate text-right shrink-0">
                    {pt.label}
                  </span>
                  <div className="flex-1 flex justify-center">
                    <div
                      style={{ width: `${pct}%`, backgroundColor: color }}
                      className="h-6 rounded-md text-white text-[11px] font-bold flex items-center justify-center px-2 transition-all duration-300"
                    >
                      {pt.value.toLocaleString("en-US", {
                        maximumFractionDigits: 1,
                      })}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Footer Total Summary */}
      <div className="px-3.5 py-2 border-t border-[#f2f2ef] flex items-center justify-between text-[11px] text-[#6d7078]">
        <span>
          {series.isLive
            ? `Linked to "${linkedTable?.content || "Table"}" (auto-updates)`
            : "Tip: Link to any Table on this board for live formula sync"}
        </span>
        <span className="font-semibold text-[#1c1c1e] tabular-nums">
          Total: {sumVal.toLocaleString("en-US", { maximumFractionDigits: 2 })}
        </span>
      </div>

      {renderAnchors()}
      {renderResizeHandle()}
    </div>
  );
}
