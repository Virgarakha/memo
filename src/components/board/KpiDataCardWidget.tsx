"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import type {
  CanvasWidget,
  KpiCardWidgetData,
  KpiCsvAggregation,
  KpiDataSource,
  WidgetStyle,
} from "@/types/memo";
import {
  Activity,
  ArrowDownRight,
  ArrowUpRight,
  FileSpreadsheet,
  GitBranch,
  Globe,
  GripHorizontal,
  Loader2,
  Lock,
  RefreshCw,
  Settings2,
} from "lucide-react";

interface KpiDataCardWidgetProps {
  widget: CanvasWidget;
  editable: boolean;
  isSelected: boolean;
  peerSelectionColor?: string;
  onPointerDownHeader: (e: React.PointerEvent, widget: CanvasWidget) => void;
  onUpdateWidget: (
    widgetId: string,
    patch: { content?: string; style?: WidgetStyle; width?: number; height?: number }
  ) => void;
  renderAnchors: () => React.ReactNode;
  renderResizeHandle: () => React.ReactNode;
}

function stopEvents(e: React.SyntheticEvent) {
  e.stopPropagation();
}

function parseCsvSummary(
  csvText: string,
  colName: string,
  agg: KpiCsvAggregation
): { headers: string[]; formatted: string; numeric: number | null; series: number[] } {
  const lines = csvText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length === 0) {
    return { headers: [], formatted: "0", numeric: 0, series: [] };
  }
  const headers = lines[0].split(",").map((h) => h.trim().replace(/^"|"$/g, ""));
  const colIdx = Math.max(
    0,
    headers.findIndex((h) => h.toLowerCase() === colName.toLowerCase())
  );
  const nums: number[] = [];
  for (let i = 1; i < lines.length; i++) {
    const cells = lines[i].split(",").map((c) => c.trim().replace(/^"|"$/g, ""));
    const val = Number((cells[colIdx] ?? "").replace(/[^0-9.-]/g, ""));
    if (Number.isFinite(val)) nums.push(val);
  }
  if (agg === "count") {
    const cnt = Math.max(0, lines.length - 1);
    return { headers, formatted: cnt.toLocaleString("en-US"), numeric: cnt, series: nums.slice(-10) };
  }
  if (nums.length === 0) {
    return { headers, formatted: "0", numeric: 0, series: [] };
  }
  let res = 0;
  if (agg === "sum") res = nums.reduce((a, b) => a + b, 0);
  else if (agg === "avg") res = nums.reduce((a, b) => a + b, 0) / nums.length;
  else if (agg === "max") res = Math.max(...nums);
  else if (agg === "min") res = Math.min(...nums);

  const formatted = Number.isInteger(res)
    ? res.toLocaleString("en-US")
    : res.toLocaleString("en-US", { maximumFractionDigits: 2 });

  return { headers, formatted, numeric: res, series: nums.slice(-12) };
}

export default function KpiDataCardWidget({
  widget,
  editable,
  isSelected,
  peerSelectionColor,
  onPointerDownHeader,
  onUpdateWidget,
  renderAnchors,
  renderResizeHandle,
}: KpiDataCardWidgetProps) {
  const [configuring, setConfiguring] = useState(false);
  const [syncing, setSyncing] = useState(false);

  const raw = widget.style.kpiData;
  const data: KpiCardWidgetData = useMemo(
    () => ({
      source: raw?.source ?? "manual",
      metricLabel: raw?.metricLabel ?? "Monthly Active Boards",
      value: raw?.value ?? "1,284",
      prefix: raw?.prefix ?? "",
      suffix: raw?.suffix ?? "",
      delta: raw?.delta ?? "+18.4%",
      deltaPositive: raw?.deltaPositive ?? true,
      accentColor: raw?.accentColor ?? "#4262ff",
      sparkline: raw?.sparkline ?? [640, 790, 860, 940, 1120, 1284],
      apiUrl: raw?.apiUrl ?? "https://api.github.com/repos/vercel/next.js",
      jsonPath: raw?.jsonPath ?? "stargazers_count",
      githubRepo: raw?.githubRepo ?? "vercel/next.js",
      githubMetric: raw?.githubMetric ?? "stargazers_count",
      csvText:
        raw?.csvText ??
        "Month,Revenue,Signups\nJan,12400,320\nFeb,15800,410\nMar,19200,530\nApr,24600,680",
      csvColumn: raw?.csvColumn ?? "Revenue",
      csvAgg: raw?.csvAgg ?? "sum",
      refreshIntervalSec: raw?.refreshIntervalSec ?? 0,
      lastSyncedAt: raw?.lastSyncedAt,
      lastError: raw?.lastError ?? null,
    }),
    [raw]
  );

  const outlineStyle = isSelected
    ? "2.5px solid #4f46e5"
    : peerSelectionColor
      ? `2.5px solid ${peerSelectionColor}`
      : "1px solid #e2e8f0";

  const unselectedDragClass = !isSelected
    ? "cursor-grab active:cursor-grabbing select-none [&_*]:pointer-events-none"
    : "";

  const patchKpi = useCallback(
    (patch: Partial<KpiCardWidgetData>) => {
      onUpdateWidget(widget.id, {
        style: {
          ...widget.style,
          kpiData: {
            ...data,
            ...patch,
          },
        },
      });
    },
    [data, onUpdateWidget, widget.id, widget.style]
  );

  const handleSyncNow = useCallback(async () => {
    if (syncing) return;
    if (data.source === "csv") {
      const parsed = parseCsvSummary(
        data.csvText ?? "",
        data.csvColumn ?? "",
        data.csvAgg ?? "sum"
      );
      patchKpi({
        value: parsed.formatted,
        sparkline: parsed.series.length > 1 ? parsed.series : data.sparkline,
        lastSyncedAt: new Date().toISOString(),
        lastError: null,
      });
      return;
    }

    if (data.source !== "json_api" && data.source !== "github_repo") return;

    const targetUrl =
      data.source === "github_repo"
        ? `https://api.github.com/repos/${(data.githubRepo || "vercel/next.js").trim()}`
        : (data.apiUrl || "").trim();
    const targetPath =
      data.source === "github_repo"
        ? data.githubMetric || "stargazers_count"
        : (data.jsonPath || "").trim();

    if (!targetUrl) return;
    setSyncing(true);
    try {
      const res = await fetch("/api/data-proxy", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: targetUrl, jsonPath: targetPath }),
      });
      const json = (await res.json()) as {
        ok?: boolean;
        value?: string;
        numericValue?: number | null;
        error?: string;
        fetchedAt?: string;
      };
      if (!res.ok || !json.ok) {
        patchKpi({ lastError: json.error || "Sync failed" });
      } else {
        const nextSpark =
          typeof json.numericValue === "number"
            ? [...(data.sparkline ?? []).slice(-9), json.numericValue]
            : data.sparkline;
        patchKpi({
          value: json.value ?? data.value,
          sparkline: nextSpark,
          lastSyncedAt: json.fetchedAt ?? new Date().toISOString(),
          lastError: null,
        });
      }
    } catch {
      patchKpi({ lastError: "Network error" });
    } finally {
      setSyncing(false);
    }
  }, [data, patchKpi, syncing]);

  // Auto-refresh timer if configured (> 0)
  useEffect(() => {
    const sec = data.refreshIntervalSec ?? 0;
    if (!sec || sec < 15) return;
    if (data.source !== "json_api" && data.source !== "github_repo") return;
    const id = window.setInterval(() => {
      void handleSyncNow();
    }, sec * 1000);
    return () => window.clearInterval(id);
  }, [data.refreshIntervalSec, data.source, handleSyncNow]);

  // Sparkline SVG path
  const sparkPath = useMemo(() => {
    const pts = data.sparkline && data.sparkline.length >= 2 ? data.sparkline : [1, 2, 2, 3];
    const min = Math.min(...pts);
    const max = Math.max(...pts);
    const range = Math.max(1e-6, max - min);
    const w = 240;
    const h = 44;
    const coords = pts.map((v, i) => {
      const x = (i / (pts.length - 1)) * w;
      const y = h - 4 - ((v - min) / range) * (h - 10);
      return [x, y] as const;
    });
    const line = coords
      .map(([x, y], i) => `${i === 0 ? "M" : "L"} ${x.toFixed(1)} ${y.toFixed(1)}`)
      .join(" ");
    const area = `${line} L ${w} ${h} L 0 ${h} Z`;
    return { line, area };
  }, [data.sparkline]);

  const SourceIcon =
    data.source === "github_repo"
      ? GitBranch
      : data.source === "json_api"
        ? Globe
        : data.source === "csv"
          ? FileSpreadsheet
          : Activity;

  const sourceBadge =
    data.source === "github_repo"
      ? "GitHub Live"
      : data.source === "json_api"
        ? "JSON API"
        : data.source === "csv"
          ? "CSV Data"
          : "Live KPI";

  const csvHeaders = useMemo(() => {
    if (data.source !== "csv") return [];
    return parseCsvSummary(data.csvText ?? "", data.csvColumn ?? "", data.csvAgg ?? "sum").headers;
  }, [data.csvAgg, data.csvColumn, data.csvText, data.source]);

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
      {/* Header */}
      <div
        onPointerDown={(e) => onPointerDownHeader(e, widget)}
        className="px-3.5 py-2 border-b border-slate-200/80 bg-slate-50/90 rounded-t-2xl flex items-center justify-between gap-2 cursor-grab active:cursor-grabbing"
      >
        <div className="flex items-center gap-2 min-w-0 flex-1">
          <span className="w-6 h-6 rounded-lg bg-[#eef2ff] text-[#4262ff] flex items-center justify-center shrink-0">
            <SourceIcon className="w-3.5 h-3.5" />
          </span>
          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 truncate">
            {sourceBadge}
          </span>
        </div>

        <div onPointerDown={stopEvents} className="flex items-center gap-1 shrink-0">
          {data.source !== "manual" && (
            <button
              type="button"
              disabled={syncing}
              onClick={() => void handleSyncNow()}
              title="Refresh live data"
              className="w-6 h-6 rounded-md hover:bg-slate-200/70 text-slate-600 flex items-center justify-center cursor-pointer"
            >
              {syncing ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin text-[#4262ff]" />
              ) : (
                <RefreshCw className="w-3.5 h-3.5" />
              )}
            </button>
          )}
          {editable && (
            <button
              type="button"
              onClick={() => setConfiguring((v) => !v)}
              title="Configure KPI data source"
              className={`w-6 h-6 rounded-md flex items-center justify-center cursor-pointer transition ${
                configuring
                  ? "bg-[#4262ff] text-white"
                  : "hover:bg-slate-200/70 text-slate-600"
              }`}
            >
              <Settings2 className="w-3.5 h-3.5" />
            </button>
          )}
          {widget.is_locked ? (
            <Lock className="w-3.5 h-3.5 text-amber-600" />
          ) : (
            <GripHorizontal className="w-4 h-4 text-slate-300" />
          )}
        </div>
      </div>

      {/* Body */}
      <div
        onPointerDown={(e) => {
          if (!isSelected) {
            e.preventDefault();
            onPointerDownHeader(e, widget);
            return;
          }
          e.stopPropagation();
        }}
        className={`p-4 flex flex-col justify-between gap-2.5 flex-1 ${unselectedDragClass}`}
      >
        <div className="space-y-1">
          {editable ? (
            <input
              type="text"
              value={data.metricLabel}
              onKeyDown={stopEvents}
              onChange={(e) => patchKpi({ metricLabel: e.target.value })}
              className="w-full text-xs font-semibold text-slate-500 bg-transparent focus:bg-slate-50 rounded px-0.5 focus:outline-none select-text"
            />
          ) : (
            <p className="text-xs font-semibold text-slate-500 truncate">
              {data.metricLabel}
            </p>
          )}

          <div className="flex items-baseline justify-between gap-2">
            <div className="text-3xl font-extrabold tracking-tight text-[#1c1c1e] tabular-nums truncate">
              {data.prefix}
              {data.value}
              {data.suffix}
            </div>

            {data.delta && (
              <span
                className={`inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full text-[11px] font-bold shrink-0 ${
                  data.deltaPositive !== false
                    ? "bg-emerald-50 text-emerald-700"
                    : "bg-rose-50 text-rose-700"
                }`}
              >
                {data.deltaPositive !== false ? (
                  <ArrowUpRight className="w-3 h-3" />
                ) : (
                  <ArrowDownRight className="w-3 h-3" />
                )}
                <span>{data.delta}</span>
              </span>
            )}
          </div>
        </div>

        {/* Mini Sparkline */}
        <svg viewBox="0 0 240 44" className="w-full h-11 overflow-visible">
          <defs>
            <linearGradient id={`kpi-grad-${widget.id}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={data.accentColor || "#4262ff"} stopOpacity="0.22" />
              <stop offset="100%" stopColor={data.accentColor || "#4262ff"} stopOpacity="0.01" />
            </linearGradient>
          </defs>
          <path d={sparkPath.area} fill={`url(#kpi-grad-${widget.id})`} />
          <path
            d={sparkPath.line}
            fill="none"
            stroke={data.accentColor || "#4262ff"}
            strokeWidth={2.2}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>

        {data.lastError && (
          <p className="text-[10.5px] font-medium text-rose-600 bg-rose-50 px-2 py-1 rounded-md truncate">
            {data.lastError}
          </p>
        )}

        <div className="flex items-center justify-between text-[10px] text-slate-400">
          <span className="truncate">
            {data.source === "github_repo"
              ? `${data.githubRepo} · ${data.githubMetric}`
              : data.source === "json_api"
                ? data.jsonPath || "JSON value"
                : data.source === "csv"
                  ? `${(data.csvAgg || "sum").toUpperCase()}(${data.csvColumn || "col"})`
                  : "Manual KPI"}
          </span>
          {data.lastSyncedAt && (
            <span className="shrink-0 tabular-nums">
              {new Date(data.lastSyncedAt).toLocaleTimeString([], {
                hour: "2-digit",
                minute: "2-digit",
              })}
            </span>
          )}
        </div>

        {/* Inline Source Configuration Panel */}
        {configuring && editable && (
          <div className="pt-2.5 border-t border-slate-200 space-y-2 text-[11px]">
            <div className="grid grid-cols-2 gap-1.5">
              <select
                value={data.source}
                onChange={(e) =>
                  patchKpi({ source: e.target.value as KpiDataSource, lastError: null })
                }
                className="h-7 px-2 rounded-lg border border-slate-200 bg-white font-semibold text-slate-800"
              >
                <option value="manual">Manual KPI</option>
                <option value="github_repo">GitHub Repo Live</option>
                <option value="json_api">HTTPS JSON API</option>
                <option value="csv">CSV Data Paste</option>
              </select>

              <select
                value={data.refreshIntervalSec ?? 0}
                onChange={(e) =>
                  patchKpi({ refreshIntervalSec: Number(e.target.value) })
                }
                className="h-7 px-2 rounded-lg border border-slate-200 bg-white text-slate-700"
              >
                <option value={0}>Manual sync</option>
                <option value={30}>Every 30s</option>
                <option value={60}>Every 1m</option>
                <option value={300}>Every 5m</option>
              </select>
            </div>

            {data.source === "manual" && (
              <div className="grid grid-cols-3 gap-1.5">
                <input
                  type="text"
                  value={data.prefix ?? ""}
                  onKeyDown={stopEvents}
                  onChange={(e) => patchKpi({ prefix: e.target.value })}
                  placeholder="Prefix ($)"
                  className="h-7 px-2 rounded-lg border border-slate-200"
                />
                <input
                  type="text"
                  value={data.value}
                  onKeyDown={stopEvents}
                  onChange={(e) => patchKpi({ value: e.target.value })}
                  placeholder="Value"
                  className="h-7 px-2 rounded-lg border border-slate-200 font-semibold"
                />
                <input
                  type="text"
                  value={data.delta ?? ""}
                  onKeyDown={stopEvents}
                  onChange={(e) => patchKpi({ delta: e.target.value })}
                  placeholder="Delta (+12%)"
                  className="h-7 px-2 rounded-lg border border-slate-200"
                />
              </div>
            )}

            {data.source === "github_repo" && (
              <div className="space-y-1.5">
                <input
                  type="text"
                  value={data.githubRepo ?? ""}
                  onKeyDown={stopEvents}
                  onChange={(e) => patchKpi({ githubRepo: e.target.value })}
                  placeholder="owner/repo (e.g. vercel/next.js)"
                  className="w-full h-7 px-2 rounded-lg border border-slate-200 font-mono"
                />
                <div className="flex items-center gap-1.5">
                  <select
                    value={data.githubMetric ?? "stargazers_count"}
                    onChange={(e) =>
                      patchKpi({
                        githubMetric: e.target.value as KpiCardWidgetData["githubMetric"],
                      })
                    }
                    className="flex-1 h-7 px-2 rounded-lg border border-slate-200 bg-white"
                  >
                    <option value="stargazers_count">Stars</option>
                    <option value="open_issues_count">Open Issues</option>
                    <option value="forks_count">Forks</option>
                    <option value="subscribers_count">Watchers</option>
                  </select>
                  <button
                    type="button"
                    onClick={() => void handleSyncNow()}
                    className="h-7 px-2.5 rounded-lg bg-[#4262ff] text-white font-semibold cursor-pointer"
                  >
                    Fetch
                  </button>
                </div>
              </div>
            )}

            {data.source === "json_api" && (
              <div className="space-y-1.5">
                <input
                  type="url"
                  value={data.apiUrl ?? ""}
                  onKeyDown={stopEvents}
                  onChange={(e) => patchKpi({ apiUrl: e.target.value })}
                  placeholder="https://api.example.com/metrics.json"
                  className="w-full h-7 px-2 rounded-lg border border-slate-200 font-mono"
                />
                <div className="flex items-center gap-1.5">
                  <input
                    type="text"
                    value={data.jsonPath ?? ""}
                    onKeyDown={stopEvents}
                    onChange={(e) => patchKpi({ jsonPath: e.target.value })}
                    placeholder="Dot path (e.g. data.total)"
                    className="flex-1 h-7 px-2 rounded-lg border border-slate-200 font-mono"
                  />
                  <button
                    type="button"
                    onClick={() => void handleSyncNow()}
                    className="h-7 px-2.5 rounded-lg bg-[#4262ff] text-white font-semibold cursor-pointer"
                  >
                    Fetch
                  </button>
                </div>
              </div>
            )}

            {data.source === "csv" && (
              <div className="space-y-1.5">
                <textarea
                  rows={3}
                  value={data.csvText ?? ""}
                  onKeyDown={stopEvents}
                  onChange={(e) => patchKpi({ csvText: e.target.value })}
                  placeholder="Paste CSV rows..."
                  className="w-full p-2 rounded-lg border border-slate-200 font-mono text-[10.5px] resize-none"
                />
                <div className="flex items-center gap-1.5">
                  <select
                    value={data.csvColumn ?? ""}
                    onChange={(e) => patchKpi({ csvColumn: e.target.value })}
                    className="flex-1 h-7 px-2 rounded-lg border border-slate-200 bg-white"
                  >
                    {csvHeaders.map((h) => (
                      <option key={h} value={h}>
                        {h}
                      </option>
                    ))}
                  </select>
                  <select
                    value={data.csvAgg ?? "sum"}
                    onChange={(e) =>
                      patchKpi({ csvAgg: e.target.value as KpiCsvAggregation })
                    }
                    className="h-7 px-2 rounded-lg border border-slate-200 bg-white"
                  >
                    <option value="sum">SUM</option>
                    <option value="avg">AVG</option>
                    <option value="count">COUNT</option>
                    <option value="max">MAX</option>
                    <option value="min">MIN</option>
                  </select>
                  <button
                    type="button"
                    onClick={() => void handleSyncNow()}
                    className="h-7 px-2.5 rounded-lg bg-[#4262ff] text-white font-semibold cursor-pointer"
                  >
                    Calc
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {renderAnchors()}
      {renderResizeHandle()}
    </div>
  );
}
