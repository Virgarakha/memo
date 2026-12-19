"use client";

import { useMemo, useState } from "react";
import { createPortal } from "react-dom";
import type { ArtifactWidgetData, CanvasWidget, WidgetStyle } from "@/types/memo";
import { copyTextSafe } from "@/lib/id";
import {
  Check,
  Code2,
  Copy,
  Eye,
  GripHorizontal,
  Lock,
  Maximize2,
  MousePointerClick,
  Play,
  Sparkles,
  SplitSquareHorizontal,
  X,
} from "lucide-react";

export const DEFAULT_ARTIFACT_DASHBOARD_HTML = `<div class="app">
  <div class="top">
    <div>
      <span class="badge">LIVE ARTIFACT</span>
      <h1>Product Growth Pulse</h1>
    </div>
    <div class="seg" role="tablist">
      <button class="seg-btn active" data-range="7d">7D</button>
      <button class="seg-btn" data-range="30d">30D</button>
      <button class="seg-btn" data-range="90d">90D</button>
    </div>
  </div>
  <div class="kpis">
    <div class="kpi"><span class="lbl">Active Teams</span><strong id="k1">1,284</strong><em id="d1">+14.2%</em></div>
    <div class="kpi"><span class="lbl">Boards Created</span><strong id="k2">8,940</strong><em id="d2">+22.8%</em></div>
    <div class="kpi"><span class="lbl">AI Flows Run</span><strong id="k3">4,120</strong><em id="d3">+38.5%</em></div>
  </div>
  <div class="chart-box">
    <div class="chart-head"><span>Daily Collaboration Activity</span><span id="peak">Peak: 920</span></div>
    <div id="bars" class="bars"></div>
  </div>
</div>
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; font-family: Inter, system-ui, sans-serif; }
  body { background: #fbfaf8; color: #1c1c1e; padding: 18px; }
  .app { display: flex; flex-direction: column; gap: 14px; }
  .top { display: flex; align-items: center; justify-content: space-between; gap: 10px; flex-wrap: wrap; }
  .badge { font-size: 10px; font-weight: 700; letter-spacing: .08em; color: #3859ff; background: #eef2ff; padding: 3px 8px; border-radius: 999px; }
  h1 { font-size: 18px; font-weight: 700; margin-top: 4px; }
  .seg { display: inline-flex; background: #ecece8; padding: 3px; border-radius: 9px; gap: 2px; }
  .seg-btn { border: 0; background: transparent; padding: 5px 10px; font-size: 11px; font-weight: 600; color: #555861; border-radius: 7px; cursor: pointer; }
  .seg-btn.active { background: #fff; color: #1c1c1e; box-shadow: 0 1px 3px rgba(0,0,0,.08); }
  .kpis { display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px; }
  .kpi { background: #fff; border: 1px solid #e6e6e2; border-radius: 12px; padding: 12px; display: flex; flex-direction: column; gap: 3px; }
  .lbl { font-size: 11px; color: #656871; }
  .kpi strong { font-size: 20px; font-weight: 700; }
  .kpi em { font-style: normal; font-size: 11px; font-weight: 600; color: #059669; }
  .chart-box { background: #fff; border: 1px solid #e6e6e2; border-radius: 12px; padding: 14px; }
  .chart-head { display: flex; justify-content: space-between; font-size: 11.5px; font-weight: 600; color: #555861; margin-bottom: 12px; }
  .bars { display: flex; align-items: flex-end; gap: 8px; height: 115px; }
  .bar-col { flex: 1; display: flex; flex-direction: column; align-items: center; gap: 5px; height: 100%; justify-content: flex-end; }
  .bar { width: 100%; border-radius: 6px 6px 2px 2px; background: linear-gradient(180deg,#4262ff,#6d85ff); transition: height .28s ease; cursor: pointer; }
  .bar:hover { filter: brightness(1.08); }
  .bar-lbl { font-size: 10px; color: #8e8e93; }
</style>
<script>
  const DATA = {
    "7d": { k: ["1,284","8,940","4,120"], d: ["+14.2%","+22.8%","+38.5%"], labels: ["Mon","Tue","Wed","Thu","Fri","Sat","Sun"], vals: [54,72,66,89,96,48,61], peak: "Peak: 920" },
    "30d": { k: ["4,910","34.2k","17.8k"], d: ["+19.4%","+31.0%","+51.2%"], labels: ["W1","W2","W3","W4","W5","W6","W7"], vals: [42,58,64,71,84,88,98], peak: "Peak: 3.4k" },
    "90d": { k: ["12.4k","98.6k","52.1k"], d: ["+44.1%","+68.3%","+94.0%"], labels: ["M1","M2","M3","M4","M5","M6","M7"], vals: [30,44,52,65,78,86,100], peak: "Peak: 11.2k" }
  };
  function render(key) {
    const row = DATA[key];
    document.getElementById("k1").textContent = row.k[0];
    document.getElementById("k2").textContent = row.k[1];
    document.getElementById("k3").textContent = row.k[2];
    document.getElementById("d1").textContent = row.d[0];
    document.getElementById("d2").textContent = row.d[1];
    document.getElementById("d3").textContent = row.d[2];
    document.getElementById("peak").textContent = row.peak;
    const host = document.getElementById("bars");
    host.innerHTML = row.vals.map((v, i) => '<div class="bar-col"><div class="bar" style="height:' + v + '%" title="' + row.labels[i] + ': ' + v + '%"></div><span class="bar-lbl">' + row.labels[i] + '</span></div>').join("");
  }
  document.querySelectorAll(".seg-btn").forEach(btn => {
    btn.addEventListener("click", () => {
      document.querySelectorAll(".seg-btn").forEach(b => b.classList.remove("active"));
      btn.classList.add("active");
      render(btn.dataset.range);
    });
  });
  render("7d");
</script>`;

export const DEFAULT_ARTIFACT_CALCULATOR_HTML = `<div class="calc">
  <h2>SaaS ROI &amp; Team Savings Calculator</h2>
  <p class="sub">Drag the sliders to estimate monthly collaboration savings.</p>
  <label>Team Size: <strong id="tVal">15</strong> members<input id="team" type="range" min="2" max="100" value="15"/></label>
  <label>Hours Saved / Week / Person: <strong id="hVal">4</strong> hrs<input id="hrs" type="range" min="1" max="15" value="4"/></label>
  <label>Avg Hourly Rate: $<strong id="rVal">65</strong>/hr<input id="rate" type="range" min="20" max="200" step="5" value="65"/></label>
  <div class="out">
    <span>Estimated Monthly Value Saved</span>
    <strong id="total">$15,600 / mo</strong>
  </div>
</div>
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; font-family: Inter, system-ui, sans-serif; }
  body { background: #fff; color: #1c1c1e; padding: 20px; }
  .calc { display: flex; flex-direction: column; gap: 12px; }
  h2 { font-size: 16px; font-weight: 700; }
  .sub { font-size: 12px; color: #656871; }
  label { display: flex; flex-direction: column; gap: 5px; font-size: 12px; color: #3a3d45; }
  input[type=range] { width: 100%; accent-color: #3859ff; cursor: pointer; }
  .out { margin-top: 6px; padding: 14px; border-radius: 12px; background: #eef2ff; border: 1px solid #c7d4ff; display: flex; flex-direction: column; gap: 4px; }
  .out span { font-size: 11px; color: #3859ff; font-weight: 600; text-transform: uppercase; letter-spacing: .04em; }
  .out strong { font-size: 24px; color: #1c1c1e; }
</style>
<script>
  const ids = ["team","hrs","rate"];
  function calc() {
    const t = +document.getElementById("team").value;
    const h = +document.getElementById("hrs").value;
    const r = +document.getElementById("rate").value;
    document.getElementById("tVal").textContent = t;
    document.getElementById("hVal").textContent = h;
    document.getElementById("rVal").textContent = r;
    document.getElementById("total").textContent = "$" + (t * h * r * 4).toLocaleString() + " / mo";
  }
  ids.forEach(id => document.getElementById(id).addEventListener("input", calc));
  calc();
</script>`;

export const DEFAULT_ARTIFACT_LANDING_HTML = `<div class="hero">
  <span class="pill">Interactive Prototype Card</span>
  <h1>Ship visual specs 3x faster</h1>
  <p>Click tabs below to preview live states right on your Memo canvas.</p>
  <div class="tabs">
    <button class="t active" data-tab="0">Design</button>
    <button class="t" data-tab="1">Build</button>
    <button class="t" data-tab="2">Ship</button>
  </div>
  <div id="panel" class="panel"></div>
  <button id="cta" class="cta">Upvote Concept (12)</button>
</div>
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; font-family: Inter, system-ui, sans-serif; }
  body { background: #141519; color: #fff; padding: 22px; }
  .hero { display: flex; flex-direction: column; gap: 12px; }
  .pill { align-self: flex-start; font-size: 10px; font-weight: 700; padding: 4px 9px; border-radius: 999px; background: rgba(66,98,255,.25); color: #9db0ff; }
  h1 { font-size: 20px; line-height: 1.2; }
  p { font-size: 12.5px; color: #a1a4b2; }
  .tabs { display: flex; gap: 6px; }
  .t { flex: 1; padding: 7px; border-radius: 9px; border: 1px solid #2b2e3a; background: #1e2029; color: #c7cad5; font-size: 12px; font-weight: 600; cursor: pointer; }
  .t.active { background: #3859ff; border-color: #3859ff; color: #fff; }
  .panel { padding: 13px; border-radius: 12px; background: #1d1f27; border: 1px solid #2d303c; font-size: 12.5px; line-height: 1.5; color: #e5e7eb; min-height: 68px; }
  .cta { padding: 10px 14px; border-radius: 10px; border: 0; background: #ffd02f; color: #1c1c1e; font-size: 12.5px; font-weight: 700; cursor: pointer; }
</style>
<script>
  const COPY = [
    "Sketch flows, run blind voting, and align product specs in one shared canvas.",
    "Export diagrams as Mermaid, sync GitHub issues, and connect AI agents via MCP.",
    "Present slides live with screen share or embed interactive boards anywhere."
  ];
  let votes = 12;
  const panel = document.getElementById("panel");
  panel.textContent = COPY[0];
  document.querySelectorAll(".t").forEach(btn => {
    btn.addEventListener("click", () => {
      document.querySelectorAll(".t").forEach(b => b.classList.remove("active"));
      btn.classList.add("active");
      panel.textContent = COPY[+btn.dataset.tab];
    });
  });
  document.getElementById("cta").addEventListener("click", (e) => {
    votes += 1;
    e.target.textContent = "Upvote Concept (" + votes + ") ✓";
  });
</script>`;

function buildSandboxedSrcDoc(rawHtml: string): string {
  const trimmed = rawHtml.trim();
  if (/^<!doctype\s+html/i.test(trimmed) || /^<html[\s>]/i.test(trimmed)) {
    return trimmed;
  }
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <style>
    html, body { margin: 0; padding: 0; min-height: 100%; }
  </style>
</head>
<body>
${trimmed}
</body>
</html>`;
}

interface ArtifactSandboxWidgetProps {
  widget: CanvasWidget;
  editable: boolean;
  isSelected: boolean;
  outlineStyle: string;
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
  onAskAiForArtifact?: (widget: CanvasWidget) => void;
  renderAnchors: () => React.ReactNode;
  renderResizeHandle: () => React.ReactNode;
}

export default function ArtifactSandboxWidget({
  widget,
  editable,
  isSelected,
  outlineStyle,
  onPointerDownHeader,
  onUpdateWidget,
  onAskAiForArtifact,
  renderAnchors,
  renderResizeHandle,
}: ArtifactSandboxWidgetProps) {
  const [viewMode, setViewMode] = useState<"preview" | "code" | "split">(
    "preview"
  );
  const [interactive, setInteractive] = useState(false);
  const [fullscreen, setFullscreen] = useState(false);
  const [copied, setCopied] = useState(false);

  const data: ArtifactWidgetData = widget.style.artifactData ?? {
    preset: "dashboard",
    html: DEFAULT_ARTIFACT_DASHBOARD_HTML,
    theme: "light",
  };

  const srcDoc = useMemo(() => buildSandboxedSrcDoc(data.html), [data.html]);

  function patchHtml(nextHtml: string) {
    onUpdateWidget(widget.id, {
      style: {
        ...widget.style,
        artifactData: {
          ...data,
          html: nextHtml,
        },
      },
    });
  }

  function renderSandboxBody(inModal = false) {
    const canInteractFrame = inModal || interactive;
    const unselectedDrag = !inModal && !isSelected;

    return (
      <div
        onPointerDown={(e) => {
          if (unselectedDrag) {
            e.preventDefault();
            onPointerDownHeader(e, widget);
            return;
          }
          e.stopPropagation();
        }}
        onWheel={(e) => {
          if (inModal || isSelected) e.stopPropagation();
        }}
        className={`flex-1 min-h-0 flex ${
          viewMode === "split" ? "flex-col sm:flex-row" : "flex-col"
        } overflow-hidden bg-white rounded-b-2xl ${
          unselectedDrag
            ? "cursor-grab active:cursor-grabbing select-none [&_*]:pointer-events-none"
            : ""
        }`}
      >
        {(viewMode === "code" || viewMode === "split") && (
          <div
            className={`${
              viewMode === "split"
                ? "h-1/2 sm:h-full sm:w-[44%] border-b sm:border-b-0 sm:border-r border-[#e4e4e0]"
                : "flex-1"
            } bg-[#111318] flex flex-col min-h-0`}
          >
            <div className="px-3 py-1.5 border-b border-white/10 flex items-center justify-between text-[11px] text-slate-400">
              <span className="font-mono">artifact.html (HTML + CSS + JS)</span>
              <button
                type="button"
                onClick={() => {
                  void copyTextSafe(data.html);
                  setCopied(true);
                  window.setTimeout(() => setCopied(false), 1500);
                }}
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-white/10 hover:bg-white/15 text-slate-200 cursor-pointer"
              >
                {copied ? (
                  <Check className="w-3 h-3 text-emerald-400" />
                ) : (
                  <Copy className="w-3 h-3" />
                )}
                <span>{copied ? "Copied" : "Copy"}</span>
              </button>
            </div>
            <textarea
              spellCheck={false}
              readOnly={!editable}
              value={data.html}
              onKeyDown={(e) => e.stopPropagation()}
              onChange={(e) => patchHtml(e.target.value)}
              className="flex-1 w-full p-3 bg-transparent text-slate-100 font-mono text-[12px] leading-relaxed resize-none focus:outline-none select-text"
            />
          </div>
        )}

        {(viewMode === "preview" || viewMode === "split") && (
          <div className="relative flex-1 min-h-0 bg-white">
            <iframe
              title={widget.content || "Live UI Sandbox"}
              srcDoc={srcDoc}
              sandbox="allow-scripts"
              className={`w-full h-full border-0 bg-white ${
                canInteractFrame ? "pointer-events-auto" : "pointer-events-none"
              }`}
            />

            {!canInteractFrame && isSelected && (
              <div
                onDoubleClick={() => setInteractive(true)}
                className="absolute inset-0 bg-transparent hover:bg-slate-950/5 transition flex items-end justify-center pb-3 group"
              >
                <button
                  type="button"
                  onClick={() => setInteractive(true)}
                  className="px-3 py-1.5 rounded-full bg-[#1c1c1e]/90 text-white text-[11px] font-semibold opacity-0 group-hover:opacity-100 transition inline-flex items-center gap-1.5 shadow-md cursor-pointer"
                >
                  <MousePointerClick className="w-3.5 h-3.5 text-[#ffd02f]" />
                  <span>Click to interact with live sandbox</span>
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    );
  }

  return (
    <>
      <div
        onPointerDown={(e) => onPointerDownHeader(e, widget)}
        style={{
          left: widget.x,
          top: widget.y,
          width: widget.width,
          height: widget.height,
          outline: outlineStyle,
        }}
        className="absolute rounded-2xl bg-white shadow-[0_8px_28px_rgba(15,23,42,0.10)] flex flex-col border border-[#e4e4e0]"
      >
        {/* Header Bar */}
        <div className="px-3 h-10 border-b border-[#ecece9] bg-[#fafaf9] rounded-t-2xl flex items-center justify-between gap-2 cursor-grab active:cursor-grabbing shrink-0">
          <div className="flex items-center gap-2 min-w-0 flex-1">
            <span className="w-6 h-6 rounded-lg bg-[#eef2ff] text-[#3859ff] flex items-center justify-center shrink-0">
              <Play className="w-3 h-3 fill-current" />
            </span>
            <span className="text-[10px] font-bold uppercase tracking-wider text-[#8e8e93] shrink-0">
              Sandbox
            </span>
            {editable ? (
              <input
                type="text"
                value={widget.content}
                onPointerDown={(e) => e.stopPropagation()}
                onKeyDown={(e) => e.stopPropagation()}
                onChange={(e) =>
                  onUpdateWidget(widget.id, { content: e.target.value })
                }
                className="font-semibold text-xs text-[#1c1c1e] bg-transparent focus:bg-white focus:px-1.5 py-0.5 rounded focus:outline-none focus:ring-1 focus:ring-[#3859ff] min-w-0 flex-1 select-text cursor-text"
              />
            ) : (
              <span className="font-semibold text-xs text-[#1c1c1e] truncate">
                {widget.content || "Live UI Sandbox"}
              </span>
            )}
          </div>

          <div
            onPointerDown={(e) => e.stopPropagation()}
            className="flex items-center gap-1 shrink-0"
          >
            {/* Preview / Split / Code toggle */}
            <div className="inline-flex items-center rounded-[7px] bg-[#eeeeeb] p-0.5">
              <button
                type="button"
                onClick={() => setViewMode("preview")}
                title="Live Preview"
                className={`w-6 h-6 rounded-[5px] flex items-center justify-center transition cursor-pointer ${
                  viewMode === "preview"
                    ? "bg-white text-[#1c1c1e] shadow-2xs"
                    : "text-[#656871] hover:text-[#1c1c1e]"
                }`}
              >
                <Eye className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setViewMode("split")}
                title="Split Preview & Code"
                className={`w-6 h-6 rounded-[5px] flex items-center justify-center transition cursor-pointer ${
                  viewMode === "split"
                    ? "bg-white text-[#1c1c1e] shadow-2xs"
                    : "text-[#656871] hover:text-[#1c1c1e]"
                }`}
              >
                <SplitSquareHorizontal className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setViewMode("code")}
                title="Edit HTML / CSS / JS"
                className={`w-6 h-6 rounded-[5px] flex items-center justify-center transition cursor-pointer ${
                  viewMode === "code"
                    ? "bg-white text-[#1c1c1e] shadow-2xs"
                    : "text-[#656871] hover:text-[#1c1c1e]"
                }`}
              >
                <Code2 className="w-3.5 h-3.5" />
              </button>
            </div>

            {viewMode !== "code" && (
              <button
                type="button"
                onClick={() => setInteractive((v) => !v)}
                title={
                  interactive
                    ? "Return to canvas drag mode"
                    : "Enable clicking & interacting inside sandbox"
                }
                className={`h-6.5 px-2 rounded-[6px] text-[10.5px] font-semibold transition cursor-pointer ${
                  interactive
                    ? "bg-[#3859ff] text-white"
                    : "bg-[#eeeeeb] hover:bg-[#e2e2de] text-[#1c1c1e]"
                }`}
              >
                {interactive ? "Live ✓" : "Interact"}
              </button>
            )}

            {editable && onAskAiForArtifact && (
              <button
                type="button"
                onClick={() => onAskAiForArtifact(widget)}
                title="Generate or refine this UI artifact with AI"
                className="w-6.5 h-6.5 rounded-[6px] bg-[#eef2ff] hover:bg-[#dfe6ff] text-[#3859ff] flex items-center justify-center cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5" />
              </button>
            )}

            <button
              type="button"
              onClick={() => setFullscreen(true)}
              title="Open Fullscreen Sandbox"
              className="w-6.5 h-6.5 rounded-[6px] hover:bg-[#ecece9] text-[#555861] flex items-center justify-center cursor-pointer"
            >
              <Maximize2 className="w-3.5 h-3.5" />
            </button>

            {widget.is_locked ? (
              <Lock className="w-3.5 h-3.5 text-amber-600" />
            ) : (
              <GripHorizontal className="w-4 h-4 text-slate-300 pointer-events-none" />
            )}
          </div>
        </div>

        {renderSandboxBody(false)}

        {renderAnchors()}
        {renderResizeHandle()}
      </div>

      {/* Fullscreen Sandbox Inspector Modal */}
      {fullscreen &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            onPointerDown={(e) => {
              e.stopPropagation();
              if (e.target === e.currentTarget) setFullscreen(false);
            }}
            className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6"
          >
            <div className="w-full max-w-5xl h-[86dvh] rounded-2xl bg-white border border-[#e4e4e0] shadow-2xl flex flex-col overflow-hidden">
              <div className="px-4 h-12 border-b border-[#ecece9] bg-[#fafaf9] flex items-center justify-between gap-2 shrink-0">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="w-7 h-7 rounded-lg bg-[#eef2ff] text-[#3859ff] flex items-center justify-center">
                    <Play className="w-3.5 h-3.5 fill-current" />
                  </span>
                  <h3 className="text-sm font-semibold text-[#1c1c1e] truncate">
                    {widget.content || "Live UI Sandbox"}
                  </h3>
                </div>
                <div className="flex items-center gap-2">
                  <div className="inline-flex items-center rounded-lg bg-[#eeeeeb] p-0.5 text-xs">
                    {(["preview", "split", "code"] as const).map((m) => (
                      <button
                        key={m}
                        type="button"
                        onClick={() => setViewMode(m)}
                        className={`px-2.5 py-1 rounded-md font-medium capitalize cursor-pointer ${
                          viewMode === m
                            ? "bg-white text-[#1c1c1e] shadow-2xs"
                            : "text-[#656871]"
                        }`}
                      >
                        {m}
                      </button>
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={() => setFullscreen(false)}
                    className="w-8 h-8 rounded-lg hover:bg-[#eeeeeb] text-[#555861] flex items-center justify-center cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>
              {renderSandboxBody(true)}
            </div>
          </div>,
          document.body
        )}
    </>
  );
}
