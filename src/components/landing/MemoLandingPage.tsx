"use client";

import React, { useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  ArrowUpRight,
  Check,
  Copy,
  LayoutGrid,
  Menu,
  Moon,
  Plus,
  RotateCcw,
  Sun,
  X,
} from "lucide-react";

function GitHubIcon({ className = "w-4 h-4" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
      className={className}
    >
      <path d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.53 1.032 1.53 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0 1 12 6.844a9.59 9.59 0 0 1 2.504.337c1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.02 10.02 0 0 0 22 12.017C22 6.484 17.522 2 12 2Z" />
    </svg>
  );
}
import MiroBrandLogo from "@/components/brand/MiroBrandLogo";
import { copyTextSafe } from "@/lib/id";

interface MemoLandingPageProps {
  isLoggedIn: boolean;
}

type DemoThemeKey = "paper" | "obsidian" | "blueprint";

interface DemoNode {
  id: string;
  kind: "frame" | "sticky" | "schema" | "doc";
  title: string;
  body: string;
  x: number;
  y: number;
  w: number;
  h: number;
  accent?: string;
}

const INITIAL_DEMO_NODES: DemoNode[] = [
  {
    id: "sticky-1",
    kind: "sticky",
    title: "Discovery",
    body: "Keep shared boards pinned on recipients' dashboards after they leave.",
    x: 44,
    y: 46,
    w: 204,
    h: 132,
    accent: "#fef3c7",
  },
  {
    id: "sticky-2",
    kind: "sticky",
    title: "Canvas UX",
    body: "Drag PDFs, Markdown, CSV, or .excalidraw directly onto the board.",
    x: 44,
    y: 208,
    w: 204,
    h: 132,
    accent: "#e0f2fe",
  },
  {
    id: "schema-1",
    kind: "schema",
    title: "boards",
    body: "id uuid PK\ntitle text\ncanvas_theme text\ncamera_views jsonb\npublic_access text",
    x: 326,
    y: 52,
    w: 214,
    h: 162,
  },
  {
    id: "doc-1",
    kind: "doc",
    title: "Release Checklist",
    body: "[x] 1:1 avatar & thumbnail crop\n[x] Single-frame embeds\n[ ] Ship v2.4 to memoco.online",
    x: 326,
    y: 244,
    w: 236,
    h: 122,
  },
];

const DEMO_EDGES: Array<{ from: string; to: string; label?: string }> = [
  { from: "sticky-1", to: "schema-1", label: "spec → db" },
  { from: "sticky-2", to: "doc-1", label: "ship" },
  { from: "schema-1", to: "doc-1" },
];

const DEMO_THEMES: Record<
  DemoThemeKey,
  {
    label: string;
    bg: string;
    dot: string;
    chromeBg: string;
    chromeBorder: string;
    chromeText: string;
    chromeMuted: string;
    cardBg: string;
    cardBorder: string;
    cardText: string;
    cardMuted: string;
    edgeStroke: string;
  }
> = {
  paper: {
    label: "Paper",
    bg: "#fafaf8",
    dot: "rgba(20, 20, 19, 0.14)",
    chromeBg: "#ffffff",
    chromeBorder: "#e6e5e0",
    chromeText: "#141413",
    chromeMuted: "#6f6e69",
    cardBg: "#ffffff",
    cardBorder: "#dfded8",
    cardText: "#141413",
    cardMuted: "#5e5d58",
    edgeStroke: "#8c8b85",
  },
  obsidian: {
    label: "Obsidian",
    bg: "#131417",
    dot: "rgba(255, 255, 255, 0.12)",
    chromeBg: "#1b1d22",
    chromeBorder: "#2c2f38",
    chromeText: "#f4f4f1",
    chromeMuted: "#989ba6",
    cardBg: "#1d2026",
    cardBorder: "#323642",
    cardText: "#f4f4f1",
    cardMuted: "#a4a8b4",
    edgeStroke: "#687082",
  },
  blueprint: {
    label: "Blueprint",
    bg: "#0e223a",
    dot: "rgba(186, 230, 253, 0.22)",
    chromeBg: "#122b49",
    chromeBorder: "#254873",
    chromeText: "#eff6ff",
    chromeMuted: "#93c5fd",
    cardBg: "#153255",
    cardBorder: "#2e5a8c",
    cardText: "#eff6ff",
    cardMuted: "#bfdbfe",
    edgeStroke: "#60a5fa",
  },
};

const MCP_SNIPPETS: Record<
  "antigravity" | "claude" | "cursor" | "codex",
  { label: string; file: string; code: string }
> = {
  antigravity: {
    label: "Antigravity",
    file: "~/.gemini/antigravity/mcp_config.json",
    code: `{
  "mcpServers": {
    "memo-canvas": {
      "serverUrl": "https://memoco.online/api/mcp",
      "headers": {
        "Authorization": "Bearer memo_pat_your_token"
      }
    }
  }
}`,
  },
  claude: {
    label: "Claude Code",
    file: "claude mcp add",
    code: `claude mcp add --transport http memo-canvas \\
  https://memoco.online/api/mcp \\
  --header "Authorization: Bearer memo_pat_your_token"`,
  },
  cursor: {
    label: "Cursor",
    file: ".cursor/mcp.json",
    code: `{
  "mcpServers": {
    "memo-canvas": {
      "url": "https://memoco.online/api/mcp",
      "headers": {
        "Authorization": "Bearer memo_pat_your_token"
      }
    }
  }
}`,
  },
  codex: {
    label: "Codex",
    file: "~/.codex/config.toml",
    code: `[mcp_servers.memo_canvas]
url = "https://memoco.online/api/mcp"
bearer_token_env_var = "MEMO_MCP_TOKEN"`,
  },
};

const STUDIO_MODES = [
  {
    id: "canvas",
    num: "01",
    title: "Infinite canvas with structure",
    summary:
      "Start loose with sticky notes, then graduate directly into Figma-style frames, layers, Mermaid flowcharts, and two-way SQL/Prisma ERD tables without switching tools.",
    details: [
      "Smart alignment guides, tidy-up grids, and nested frame layers",
      "Native Mermaid.js diagrams & SQL schema-to-ERD generator",
      "5 canvas themes (Paper, Obsidian, Blueprint, Sepia, High Contrast)",
    ],
  },
  {
    id: "present",
    num: "02",
    title: "Presentations & live workshops",
    summary:
      "Connect frames with directional flow arrows to define your slide deck, present full-screen to your team, run QR audience polls, or jump into a built-in WebRTC voice huddle.",
    details: [
      "Frame-to-frame slide flow arrows & synced team presentation mode",
      "Private brainstorming mode, workshop timer, and QR live polls",
      "Real-time multiplayer cursors with profile photos & follow mode",
    ],
  },
  {
    id: "ship",
    num: "03",
    title: "Docs, tables, and open ownership",
    summary:
      "Turn messy boards into clean Kanban sprints, structured tables, and live KPI cards. Export everything as portable JSON, SVG, PNG, or PDF—with zero seat tax.",
    details: [
      "Drag-and-drop PDFs (split per page), Markdown, CSV, & .excalidraw",
      "Cross-board My Tasks & @Mentions inbox right in your dashboard",
      "100% open source—use memoco.online or self-host on Vercel + Supabase",
    ],
  },
] as const;

const CAPABILITY_INDEX = [
  {
    num: "01",
    title: "Multi-file drop importer",
    desc: "Drop PDFs (auto-split into annotatable page cards), Markdown docs, CSV spreadsheets, or .excalidraw files directly onto the canvas.",
  },
  {
    num: "02",
    title: "One-click affinity clustering",
    desc: "Select messy brainstorm sticky notes and group them into titled topic frames alongside an executive synthesis checklist.",
  },
  {
    num: "03",
    title: "Saved views & frame embeds",
    desc: "Bookmark viewport coordinates with ?view= deep-links or embed a single isolated frame (?frame=) into Notion, Linear, or docs.",
  },
  {
    num: "04",
    title: "Public forms to board",
    desc: "Share a clean /form/[id] link so teammates or users submit intake cards straight onto your canvas without needing an account.",
  },
  {
    num: "05",
    title: "Visual diff version history",
    desc: "Inspect added, moved, or edited widgets across snapshots and cherry-pick individual objects back onto your live board.",
  },
  {
    num: "06",
    title: "Offline-first & GitHub live SVG",
    desc: "Install Memo as a local PWA with offline outbox sync, full .memo workspace backups, and live SVG previews for GitHub READMEs.",
  },
];

function InteractiveCanvasPlayground({ isLoggedIn }: { isLoggedIn: boolean }) {
  const stageRef = useRef<HTMLDivElement | null>(null);
  const dragRef = useRef<{
    id: string;
    pointerId: number;
    startClientX: number;
    startClientY: number;
    origX: number;
    origY: number;
  } | null>(null);

  const [themeKey, setThemeKey] = useState<DemoThemeKey>("paper");
  const [nodes, setNodes] = useState<DemoNode[]>(INITIAL_DEMO_NODES);
  const [activeId, setActiveId] = useState<string | null>("sticky-1");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [noteCount, setNoteCount] = useState(1);

  const theme = DEMO_THEMES[themeKey];
  const nodeMap = useMemo(() => new Map(nodes.map((n) => [n.id, n])), [nodes]);
  const activeNode = activeId ? nodeMap.get(activeId) ?? null : null;

  function handlePointerDownNode(
    e: React.PointerEvent<HTMLDivElement>,
    node: DemoNode
  ) {
    if (editingId === node.id) return;
    e.stopPropagation();
    setActiveId(node.id);
    dragRef.current = {
      id: node.id,
      pointerId: e.pointerId,
      startClientX: e.clientX,
      startClientY: e.clientY,
      origX: node.x,
      origY: node.y,
    };
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  }

  function handlePointerMoveNode(e: React.PointerEvent<HTMLDivElement>) {
    if (!dragRef.current) return;
    const stage = stageRef.current;
    const maxW = stage ? stage.clientWidth : 640;
    const maxH = stage ? stage.clientHeight : 400;
    const dx = e.clientX - dragRef.current.startClientX;
    const dy = e.clientY - dragRef.current.startClientY;
    const id = dragRef.current.id;
    const origX = dragRef.current.origX;
    const origY = dragRef.current.origY;

    setNodes((prev) =>
      prev.map((n) => {
        if (n.id !== id) return n;
        const clampedX = Math.max(12, Math.min(maxW - n.w - 12, origX + dx));
        const clampedY = Math.max(12, Math.min(maxH - n.h - 12, origY + dy));
        return { ...n, x: Math.round(clampedX), y: Math.round(clampedY) };
      })
    );
  }

  function handlePointerUpNode(e: React.PointerEvent<HTMLDivElement>) {
    if (!dragRef.current) return;
    dragRef.current = null;
    try {
      (e.currentTarget as HTMLElement).releasePointerCapture(e.pointerId);
    } catch {
      // ignore
    }
  }

  function handleAddSticky() {
    const stageW = stageRef.current?.clientWidth ?? 640;
    const nextNum = noteCount + 1;
    setNoteCount(nextNum);
    const palette = ["#fef3c7", "#dcfce7", "#e0f2fe", "#fce7f3"];
    const newId = `user-note-${nextNum}`;
    const nextNode: DemoNode = {
      id: newId,
      kind: "sticky",
      title: `Note ${nextNum}`,
      body: "Double-click to edit or drag me anywhere on the canvas.",
      x: Math.max(24, Math.min(stageW - 220, 120 + ((nextNum * 34) % 240))),
      y: 72 + ((nextNum * 28) % 160),
      w: 196,
      h: 120,
      accent: palette[nextNum % palette.length],
    };
    setNodes((prev) => [...prev.slice(-7), nextNode]);
    setActiveId(newId);
  }

  function handleTidyGrid() {
    const stageW = stageRef.current?.clientWidth ?? 640;
    const cols = stageW < 520 ? 1 : 2;
    const colW = cols === 1 ? 260 : 254;
    const padX = 32;
    const padY = 32;
    setNodes((prev) =>
      prev.map((n, idx) => {
        const col = idx % cols;
        const row = Math.floor(idx / cols);
        return {
          ...n,
          x: padX + col * colW,
          y: padY + row * 168,
        };
      })
    );
  }

  function handleResetDemo() {
    setNodes(INITIAL_DEMO_NODES);
    setActiveId("sticky-1");
    setEditingId(null);
  }

  return (
    <div
      style={{
        backgroundColor: theme.chromeBg,
        borderColor: theme.chromeBorder,
      }}
      className="w-full rounded-[16px] border overflow-hidden shadow-[0_18px_50px_-24px_rgba(20,20,19,0.2)] transition-colors duration-200"
    >
      {/* Interactive Toolbar Chrome */}
      <div
        style={{
          backgroundColor: theme.chromeBg,
          borderColor: theme.chromeBorder,
          color: theme.chromeText,
        }}
        className="px-3 sm:px-4 h-12 border-b flex items-center justify-between gap-2 text-[12px]"
      >
        <div className="flex items-center gap-2 min-w-0">
          <span className="inline-flex items-center gap-1.5 font-mono text-[11px] px-2 py-0.5 rounded-md border border-current/15 shrink-0">
            <span className="w-1.5 h-1.5 rounded-full bg-[#14b8a6]" />
            <span>live sandbox</span>
          </span>
          <span
            style={{ color: theme.chromeMuted }}
            className="hidden sm:inline truncate text-[12px]"
          >
            product-architecture.memo
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={handleAddSticky}
            className="h-7 px-2.5 rounded-md border border-current/15 hover:bg-current/5 text-[11.5px] font-medium inline-flex items-center gap-1 cursor-pointer transition"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Note</span>
          </button>
          <button
            type="button"
            onClick={handleTidyGrid}
            className="h-7 px-2.5 rounded-md border border-current/15 hover:bg-current/5 text-[11.5px] font-medium inline-flex items-center gap-1 cursor-pointer transition"
            title="Align cards into a clean grid"
          >
            <LayoutGrid className="w-3.5 h-3.5" />
            <span className="hidden min-[460px]:inline">Tidy</span>
          </button>
          <button
            type="button"
            onClick={handleResetDemo}
            className="w-7 h-7 rounded-md border border-current/15 hover:bg-current/5 flex items-center justify-center cursor-pointer transition"
            title="Reset sandbox layout"
            aria-label="Reset sandbox layout"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>

          <div className="h-4 w-px bg-current/15 mx-0.5" />

          {/* Theme Switcher */}
          <div className="inline-flex items-center rounded-md border border-current/15 p-0.5">
            {(["paper", "obsidian", "blueprint"] as DemoThemeKey[]).map((k) => {
              const active = themeKey === k;
              return (
                <button
                  key={k}
                  type="button"
                  onClick={() => setThemeKey(k)}
                  title={`${DEMO_THEMES[k].label} theme`}
                  className={`h-6 px-2 rounded-[4px] text-[11px] font-medium transition cursor-pointer inline-flex items-center gap-1 ${
                    active
                      ? "bg-[#0d2a2e] text-white"
                      : "opacity-70 hover:opacity-100"
                  }`}
                >
                  {k === "paper" && <Sun className="w-3 h-3" />}
                  {k === "obsidian" && <Moon className="w-3 h-3" />}
                  <span className="hidden md:inline">{DEMO_THEMES[k].label}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Live Draggable Canvas Surface */}
      <div className="w-full overflow-x-auto">
        <div
          ref={stageRef}
          onPointerDown={() => {
            setActiveId(null);
            setEditingId(null);
          }}
          style={{
            backgroundColor: theme.bg,
            backgroundImage: `radial-gradient(${theme.dot} 1px, transparent 1px)`,
            backgroundSize: "20px 20px",
          }}
          className="relative w-full min-w-[600px] h-[390px] sm:h-[430px] overflow-hidden select-none touch-none transition-colors duration-200"
        >
        {/* Dynamic SVG Connectors */}
        <svg className="absolute inset-0 w-full h-full pointer-events-none overflow-visible">
          <defs>
            <marker
              id="landing-arrow"
              viewBox="0 0 10 10"
              refX="8"
              refY="5"
              markerWidth="6"
              markerHeight="6"
              orient="auto-start-reverse"
            >
              <path d="M 0 1.5 L 9 5 L 0 8.5 z" fill={theme.edgeStroke} />
            </marker>
          </defs>
          {DEMO_EDGES.map((edge, idx) => {
            const from = nodeMap.get(edge.from);
            const to = nodeMap.get(edge.to);
            if (!from || !to) return null;

            const startX =
              to.x > from.x + from.w * 0.5 ? from.x + from.w : from.x + from.w / 2;
            const startY =
              to.x > from.x + from.w * 0.5 ? from.y + from.h / 2 : from.y + from.h;
            const endX =
              to.x > from.x + from.w * 0.5 ? to.x : to.x + to.w / 2;
            const endY =
              to.x > from.x + from.w * 0.5 ? to.y + to.h / 2 : to.y;

            const dx = (endX - startX) * 0.45;
            const d =
              to.x > from.x + from.w * 0.5
                ? `M ${startX} ${startY} C ${startX + dx} ${startY}, ${endX - dx} ${endY}, ${endX} ${endY}`
                : `M ${startX} ${startY} C ${startX} ${startY + 40}, ${endX} ${endY - 40}, ${endX} ${endY}`;

            const midX = (startX + endX) / 2;
            const midY = (startY + endY) / 2;

            return (
              <g key={idx}>
                <path
                  d={d}
                  fill="none"
                  stroke={theme.edgeStroke}
                  strokeWidth={1.5}
                  strokeDasharray={idx === 2 ? "4 4" : undefined}
                  markerEnd="url(#landing-arrow)"
                />
                {edge.label && (
                  <g transform={`translate(${midX}, ${midY})`}>
                    <rect
                      x={-30}
                      y={-10}
                      width={60}
                      height={20}
                      rx={5}
                      fill={theme.chromeBg}
                      stroke={theme.chromeBorder}
                    />
                    <text
                      textAnchor="middle"
                      dominantBaseline="central"
                      fill={theme.chromeMuted}
                      fontSize={10}
                      fontFamily="var(--font-jetbrains-mono), monospace"
                    >
                      {edge.label}
                    </text>
                  </g>
                )}
              </g>
            );
          })}
        </svg>

        {/* Draggable Canvas Objects */}
        {nodes.map((node) => {
          const isSelected = activeId === node.id;
          const isEditing = editingId === node.id;
          const isSticky = node.kind === "sticky";

          return (
            <div
              key={node.id}
              onPointerDown={(e) => handlePointerDownNode(e, node)}
              onPointerMove={handlePointerMoveNode}
              onPointerUp={handlePointerUpNode}
              onDoubleClick={(e) => {
                e.stopPropagation();
                setActiveId(node.id);
                setEditingId(node.id);
              }}
              style={{
                left: node.x,
                top: node.y,
                width: node.w,
                minHeight: node.h,
                backgroundColor: isSticky
                  ? themeKey === "paper"
                    ? node.accent || "#fef3c7"
                    : theme.cardBg
                  : theme.cardBg,
                borderColor: isSelected
                  ? "#0f766e"
                  : isSticky && themeKey === "paper"
                    ? "rgba(20,20,19,0.12)"
                    : theme.cardBorder,
                color:
                  isSticky && themeKey === "paper" ? "#141413" : theme.cardText,
              }}
              className={`absolute rounded-[10px] border p-3 transition-shadow ${
                isEditing ? "cursor-text" : "cursor-grab active:cursor-grabbing"
              } ${
                isSelected
                  ? "ring-2 ring-[#0f766e]/25 shadow-md z-20"
                  : "shadow-[0_2px_8px_rgba(0,0,0,0.05)] z-10 hover:shadow-md"
              }`}
            >
              {/* Header row */}
              <div className="flex items-center justify-between gap-2 mb-1.5">
                <span className="text-[11px] font-mono uppercase tracking-[0.04em] opacity-65 truncate">
                  {node.kind === "schema"
                    ? `table · ${node.title}`
                    : node.title}
                </span>
                {node.kind === "schema" && (
                  <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-[#0f766e]/15 text-[#0f766e] font-semibold">
                    SQL
                  </span>
                )}
              </div>

              {/* Editable or Rendered Body */}
              {isEditing ? (
                <textarea
                  autoFocus
                  value={node.body}
                  onChange={(e) => {
                    const val = e.target.value;
                    setNodes((prev) =>
                      prev.map((n) => (n.id === node.id ? { ...n, body: val } : n))
                    );
                  }}
                  onBlur={() => setEditingId(null)}
                  onPointerDown={(e) => e.stopPropagation()}
                  rows={4}
                  className="w-full bg-transparent text-[12.5px] leading-snug resize-none focus:outline-none font-sans"
                />
              ) : node.kind === "schema" ? (
                <pre className="text-[11.5px] leading-[1.55] font-mono whitespace-pre-wrap opacity-90">
                  {node.body}
                </pre>
              ) : (
                <p className="text-[12.5px] leading-[1.48] whitespace-pre-wrap">
                  {node.body}
                </p>
              )}

              {/* Selection corner handles */}
              {isSelected && (
                <>
                  <span className="absolute -top-1 -left-1 w-2 h-2 rounded-[2px] bg-white border border-[#0f766e]" />
                  <span className="absolute -top-1 -right-1 w-2 h-2 rounded-[2px] bg-white border border-[#0f766e]" />
                  <span className="absolute -bottom-1 -left-1 w-2 h-2 rounded-[2px] bg-white border border-[#0f766e]" />
                  <span className="absolute -bottom-1 -right-1 w-2 h-2 rounded-[2px] bg-white border border-[#0f766e]" />
                </>
              )}
            </div>
          );
        })}

        {/* Subtle Non-Intrusive Multiplayer Presence Pill */}
        <div
          style={{
            backgroundColor: theme.chromeBg,
            borderColor: theme.chromeBorder,
            color: theme.chromeText,
          }}
          className="hidden sm:flex absolute right-4 bottom-4 z-20 items-center gap-2 px-2.5 py-1.5 rounded-lg border text-[11px] shadow-xs pointer-events-none"
        >
          <span className="w-2 h-2 rounded-full bg-[#14b8a6]" />
          <span className="font-medium">MCP Agent</span>
          <span style={{ color: theme.chromeMuted }} className="font-mono">
            synced
          </span>
        </div>
      </div>
      </div>

      {/* Bottom Status Bar */}
      <div
        style={{
          backgroundColor: theme.chromeBg,
          borderColor: theme.chromeBorder,
          color: theme.chromeMuted,
        }}
        className="px-3 sm:px-4 h-9 border-t flex items-center justify-between gap-3 text-[11px] font-mono"
      >
        <span className="truncate">
          {activeNode
            ? `${activeNode.title} · x:${activeNode.x} y:${activeNode.y}`
            : "Drag any card · Double-click text to edit"}
        </span>
        <div className="flex items-center gap-3 shrink-0">
          <span className="hidden sm:inline">{nodes.length} objects</span>
          <Link
            href={isLoggedIn ? "/board/new" : "/login?mode=signup&next=%2Fboard%2Fnew"}
            className="text-[#0f766e] hover:underline font-sans font-semibold inline-flex items-center gap-1"
          >
            <span>Open full canvas</span>
            <ArrowUpRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </div>
    </div>
  );
}

export default function MemoLandingPage({ isLoggedIn }: MemoLandingPageProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [activeStudioIdx, setActiveStudioIdx] = useState(0);
  const [activeMcpClient, setActiveMcpClient] = useState<
    "antigravity" | "claude" | "cursor" | "codex"
  >("antigravity");
  const [copiedMcp, setCopiedMcp] = useState(false);

  const primaryHref = isLoggedIn ? "/dashboard" : "/login?mode=signup";
  const newBoardHref = isLoggedIn
    ? "/board/new"
    : "/login?mode=signup&next=%2Fboard%2Fnew";

  async function handleCopyMcp() {
    await copyTextSafe(MCP_SNIPPETS[activeMcpClient].code);
    setCopiedMcp(true);
    window.setTimeout(() => setCopiedMcp(false), 1800);
  }

  return (
    <div className="min-h-screen bg-[#fbfbf9] text-[#141413] selection:bg-[#0f766e]/18 selection:text-[#0d2a2e] flex flex-col">
      {/* Minimal Sticky Header */}
      <header className="sticky top-0 z-40 bg-[#fbfbf9]/90 backdrop-blur-md border-b border-[#e8e7e2]">
        <div className="max-w-[1160px] mx-auto px-4 sm:px-6 h-15 flex items-center justify-between gap-4">
          <div className="flex items-center gap-8">
            <Link href="/" aria-label="Memo Home" className="shrink-0">
              <MiroBrandLogo size="sm" />
            </Link>

            <nav className="hidden md:flex items-center gap-6 text-[13.5px] font-medium text-[#52514c]">
              <a href="#workspace" className="hover:text-[#141413] transition">
                Workspace
              </a>
              <a href="#mcp" className="hover:text-[#141413] transition">
                MCP Server
              </a>
              <a href="#capabilities" className="hover:text-[#141413] transition">
                Capabilities
              </a>
              <Link href="/explore" className="hover:text-[#141413] transition">
                Explore
              </Link>
            </nav>
          </div>

          <div className="hidden md:flex items-center gap-2.5">
            <a
              href="https://github.com/Virgarakha/memo"
              target="_blank"
              rel="noreferrer"
              className="h-9 px-3 rounded-lg text-[13px] font-medium text-[#52514c] hover:text-[#141413] hover:bg-[#efeee9] inline-flex items-center gap-1.5 transition"
            >
              <GitHubIcon className="w-4 h-4" />
              <span>GitHub</span>
            </a>

            {!isLoggedIn && (
              <Link
                href="/login"
                className="h-9 px-3.5 rounded-lg text-[13px] font-medium text-[#141413] hover:bg-[#efeee9] inline-flex items-center transition"
              >
                Log in
              </Link>
            )}

            <Link
              href={primaryHref}
              className="h-9 px-4 rounded-lg bg-[#0d2a2e] hover:bg-[#133b40] text-white text-[13px] font-semibold inline-flex items-center gap-1.5 transition"
            >
              <span>{isLoggedIn ? "Open dashboard" : "Start a board"}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          <button
            type="button"
            onClick={() => setMobileMenuOpen((v) => !v)}
            className="md:hidden w-9 h-9 rounded-lg border border-[#e4e3de] bg-white flex items-center justify-center text-[#141413] cursor-pointer"
            aria-label="Toggle navigation"
          >
            {mobileMenuOpen ? (
              <X className="w-4 h-4" />
            ) : (
              <Menu className="w-4 h-4" />
            )}
          </button>
        </div>

        {/* Mobile Nav Drawer */}
        {mobileMenuOpen && (
          <div className="md:hidden border-t border-[#e8e7e2] bg-white px-4 py-4 space-y-2 text-[14px]">
            <a
              href="#workspace"
              onClick={() => setMobileMenuOpen(false)}
              className="block py-2 font-medium text-[#141413]"
            >
              Workspace
            </a>
            <a
              href="#mcp"
              onClick={() => setMobileMenuOpen(false)}
              className="block py-2 font-medium text-[#141413]"
            >
              MCP Server
            </a>
            <a
              href="#capabilities"
              onClick={() => setMobileMenuOpen(false)}
              className="block py-2 font-medium text-[#141413]"
            >
              Capabilities
            </a>
            <Link
              href="/explore"
              onClick={() => setMobileMenuOpen(false)}
              className="block py-2 font-medium text-[#141413]"
            >
              Explore Community
            </Link>
            <div className="pt-3 border-t border-[#ecebe6] flex items-center gap-2">
              {!isLoggedIn && (
                <Link
                  href="/login"
                  className="flex-1 h-10 rounded-lg border border-[#dcdbd5] text-center text-[13.5px] font-semibold flex items-center justify-center"
                >
                  Log in
                </Link>
              )}
              <Link
                href={primaryHref}
                className="flex-1 h-10 rounded-lg bg-[#0d2a2e] text-white text-center text-[13.5px] font-semibold flex items-center justify-center"
              >
                {isLoggedIn ? "Open dashboard" : "Start a board"}
              </Link>
            </div>
          </div>
        )}
      </header>

      <main className="flex-1">
        {/* SECTION 1: Editorial Hero + Live Interactive Canvas */}
        <section className="max-w-[1160px] mx-auto px-4 sm:px-6 pt-12 sm:pt-18 pb-16 sm:pb-24">
          <div className="max-w-[760px]">
            <p className="font-mono text-[11.5px] uppercase tracking-[0.12em] text-[#0f766e] font-semibold mb-4">
              Open-source visual workspace
            </p>
            <h1 className="font-[family-name:var(--font-figtree)] text-[38px] sm:text-[58px] lg:text-[66px] font-extrabold leading-[1.03] tracking-[-0.035em] text-[#141413] text-balance">
              Think together on one canvas. Ship with your team and AI.
            </h1>
            <p className="mt-5 text-[16px] sm:text-[18.5px] leading-[1.58] text-[#575650] max-w-[620px]">
              Memo brings an infinite multiplayer whiteboard, diagrams, tables,
              presentations, and a native MCP server into one fast, open-source
              workspace—without seat limits or paywalls.
            </p>

            <div className="mt-7 flex flex-wrap items-center gap-3">
              <Link
                href={newBoardHref}
                className="h-11 px-5 rounded-[10px] bg-[#0d2a2e] hover:bg-[#133b40] text-white text-[14px] font-semibold inline-flex items-center gap-2 transition"
              >
                <span>Start a blank board</span>
                <ArrowRight className="w-4 h-4" />
              </Link>

              <Link
                href="/explore"
                className="h-11 px-5 rounded-[10px] border border-[#dcdbd5] bg-white hover:bg-[#f4f3ef] text-[#141413] text-[14px] font-semibold inline-flex items-center gap-2 transition"
              >
                <span>Explore community</span>
              </Link>
            </div>

            <p className="mt-4 font-mono text-[11.5px] text-[#787770]">
              MIT open source · Works offline (PWA) · Self-host on Vercel &amp;
              Supabase
            </p>
          </div>

          {/* Interactive Live Canvas Artifact */}
          <div className="mt-10 sm:mt-12">
            <InteractiveCanvasPlayground isLoggedIn={isLoggedIn} />
          </div>
        </section>

        {/* SECTION 2: Interactive Studio Showcase (3 Core Workflows) */}
        <section
          id="workspace"
          className="border-t border-[#e8e7e2] bg-white py-16 sm:py-24"
        >
          <div className="max-w-[1160px] mx-auto px-4 sm:px-6">
            <div className="max-w-[580px] mb-10 sm:mb-14">
              <p className="font-mono text-[11.5px] uppercase tracking-[0.12em] text-[#787770] mb-3">
                How teams work in Memo
              </p>
              <h2 className="font-[family-name:var(--font-figtree)] text-[28px] sm:text-[40px] font-bold leading-[1.1] tracking-[-0.03em] text-[#141413]">
                From rough sketches to structured specs in the same room.
              </h2>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start">
              {/* Left Tabs */}
              <div className="lg:col-span-5 divide-y divide-[#ecebe6] border-t border-b border-[#ecebe6]">
                {STUDIO_MODES.map((mode, idx) => {
                  const isActive = activeStudioIdx === idx;
                  return (
                    <button
                      key={mode.id}
                      type="button"
                      onClick={() => setActiveStudioIdx(idx)}
                      className={`w-full text-left py-5 px-3 -mx-3 rounded-lg transition cursor-pointer ${
                        isActive ? "bg-[#f8f7f4]" : "hover:bg-[#fafaf8]"
                      }`}
                    >
                      <div className="flex items-baseline gap-3">
                        <span
                          className={`font-mono text-[12px] font-semibold ${
                            isActive ? "text-[#0f766e]" : "text-[#94938c]"
                          }`}
                        >
                          {mode.num}
                        </span>
                        <div className="flex-1 min-w-0">
                          <h3 className="text-[16px] font-semibold text-[#141413]">
                            {mode.title}
                          </h3>
                          {isActive && (
                            <div className="mt-2.5 space-y-3">
                              <p className="text-[14px] leading-[1.6] text-[#575650]">
                                {mode.summary}
                              </p>
                              <ul className="space-y-1.5 text-[13px] text-[#3a3935]">
                                {mode.details.map((d) => (
                                  <li
                                    key={d}
                                    className="flex items-start gap-2"
                                  >
                                    <span className="mt-1.5 w-1.5 h-1.5 rounded-full bg-[#0f766e] shrink-0" />
                                    <span>{d}</span>
                                  </li>
                                ))}
                              </ul>
                            </div>
                          )}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Right Crisp Architectural Preview */}
              <div className="lg:col-span-7">
                <div className="rounded-[14px] border border-[#e5e4df] bg-[#fafaf8] p-5 sm:p-7 min-h-[340px] flex flex-col justify-between">
                  {activeStudioIdx === 0 && (
                    <div className="space-y-4">
                      <div className="flex items-center justify-between font-mono text-[11px] text-[#787770]">
                        <span>VISUAL ERD + MERMAID</span>
                        <span>SQL ↔ CANVAS</span>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div className="rounded-lg border border-[#dfded8] bg-white p-3.5">
                          <div className="flex items-center justify-between pb-2 mb-2 border-b border-[#ecebe6]">
                            <span className="font-mono text-[12px] font-semibold text-[#141413]">
                              public.boards
                            </span>
                            <span className="font-mono text-[10px] text-[#0f766e]">
                              PK
                            </span>
                          </div>
                          <div className="space-y-1 font-mono text-[11.5px] text-[#52514c]">
                            <div className="flex justify-between">
                              <span>id</span>
                              <span className="text-[#8d8c86]">uuid</span>
                            </div>
                            <div className="flex justify-between">
                              <span>team_id</span>
                              <span className="text-[#8d8c86]">uuid FK</span>
                            </div>
                            <div className="flex justify-between">
                              <span>canvas_theme</span>
                              <span className="text-[#8d8c86]">text</span>
                            </div>
                            <div className="flex justify-between">
                              <span>camera_views</span>
                              <span className="text-[#8d8c86]">jsonb</span>
                            </div>
                          </div>
                        </div>

                        <div className="rounded-lg border border-[#dfded8] bg-white p-3.5">
                          <div className="flex items-center justify-between pb-2 mb-2 border-b border-[#ecebe6]">
                            <span className="font-mono text-[12px] font-semibold text-[#141413]">
                              public.board_widgets
                            </span>
                            <span className="font-mono text-[10px] text-[#0f766e]">
                              1:N
                            </span>
                          </div>
                          <div className="space-y-1 font-mono text-[11.5px] text-[#52514c]">
                            <div className="flex justify-between">
                              <span>id</span>
                              <span className="text-[#8d8c86]">uuid</span>
                            </div>
                            <div className="flex justify-between">
                              <span>board_id</span>
                              <span className="text-[#8d8c86]">uuid FK</span>
                            </div>
                            <div className="flex justify-between">
                              <span>parent_frame_id</span>
                              <span className="text-[#8d8c86]">uuid</span>
                            </div>
                            <div className="flex justify-between">
                              <span>type</span>
                              <span className="text-[#8d8c86]">widget_enum</span>
                            </div>
                          </div>
                        </div>
                      </div>
                      <div className="rounded-lg border border-dashed border-[#d6d5ce] px-3.5 py-2.5 flex items-center justify-between text-[12px] text-[#575650]">
                        <span>
                          Export directly to PostgreSQL DDL, Prisma, or Drizzle
                          schema
                        </span>
                        <span className="font-mono text-[11px] text-[#0f766e]">
                          .sql / .prisma
                        </span>
                      </div>
                    </div>
                  )}

                  {activeStudioIdx === 1 && (
                    <div className="space-y-4">
                      <div className="flex items-center justify-between font-mono text-[11px] text-[#787770]">
                        <span>PRESENTATION FLOW</span>
                        <span>3 CONNECTED FRAMES</span>
                      </div>
                      <div className="grid grid-cols-3 gap-3 items-center">
                        {[
                          { idx: "01", title: "Problem", note: "User research" },
                          { idx: "02", title: "Architecture", note: "Flow + ERD" },
                          { idx: "03", title: "Roadmap", note: "Q3 milestones" },
                        ].map((slide, i) => (
                          <div
                            key={slide.idx}
                            className={`rounded-lg border p-3 bg-white ${
                              i === 0
                                ? "border-[#0f766e] ring-2 ring-[#0f766e]/15"
                                : "border-[#dfded8]"
                            }`}
                          >
                            <span className="font-mono text-[10px] text-[#0f766e]">
                              SLIDE {slide.idx}
                            </span>
                            <p className="text-[13px] font-semibold text-[#141413] mt-1">
                              {slide.title}
                            </p>
                            <p className="text-[11.5px] text-[#787770] mt-0.5">
                              {slide.note}
                            </p>
                          </div>
                        ))}
                      </div>
                      <div className="rounded-lg bg-[#141413] text-[#f4f4f1] px-4 py-3 flex items-center justify-between text-[12px]">
                        <div className="flex items-center gap-2">
                          <span className="w-2 h-2 rounded-full bg-[#14b8a6]" />
                          <span className="font-medium">
                            Keynote Present Mode · Synced with 4 viewers
                          </span>
                        </div>
                        <span className="font-mono text-[11px] text-[#a4a8b4]">
                          1 / 3
                        </span>
                      </div>
                    </div>
                  )}

                  {activeStudioIdx === 2 && (
                    <div className="space-y-4">
                      <div className="flex items-center justify-between font-mono text-[11px] text-[#787770]">
                        <span>STRUCTURED TABLE + INBOX</span>
                        <span>REALTIME SYNC</span>
                      </div>
                      <div className="rounded-lg border border-[#dfded8] bg-white overflow-hidden">
                        <div className="grid grid-cols-12 px-3.5 py-2 bg-[#f5f4f0] border-b border-[#e8e7e2] font-mono text-[10.5px] text-[#6f6e69]">
                          <span className="col-span-6">TASK</span>
                          <span className="col-span-3">STATUS</span>
                          <span className="col-span-3">OWNER</span>
                        </div>
                        {[
                          {
                            task: "Crop uploaded thumbnails (16:9)",
                            status: "Done",
                            owner: "Virga",
                          },
                          {
                            task: "PDF multi-page drop importer",
                            status: "In review",
                            owner: "Raka",
                          },
                          {
                            task: "Single-frame Notion embed",
                            status: "Ready",
                            owner: "Dina",
                          },
                        ].map((row) => (
                          <div
                            key={row.task}
                            className="grid grid-cols-12 px-3.5 py-2.5 border-b last:border-b-0 border-[#f0efe9] text-[12.5px] items-center"
                          >
                            <span className="col-span-6 font-medium text-[#141413] truncate pr-2">
                              {row.task}
                            </span>
                            <span className="col-span-3 font-mono text-[11px] text-[#0f766e]">
                              {row.status}
                            </span>
                            <span className="col-span-3 text-[#6f6e69]">
                              {row.owner}
                            </span>
                          </div>
                        ))}
                      </div>
                      <div className="text-[12px] text-[#575650] flex items-center justify-between">
                        <span>
                          Every open item surfaces in your cross-board My Tasks
                          inbox.
                        </span>
                        <span className="font-mono text-[11px] text-[#787770]">
                          CSV / JSON
                        </span>
                      </div>
                    </div>
                  )}

                  <div className="mt-6 pt-4 border-t border-[#e8e7e2] flex items-center justify-between">
                    <span className="text-[12px] text-[#6f6e69]">
                      Built with Next.js, React 19, and Supabase Realtime
                    </span>
                    <Link
                      href={newBoardHref}
                      className="text-[12.5px] font-semibold text-[#0d2a2e] hover:text-[#0f766e] inline-flex items-center gap-1"
                    >
                      <span>Try it live</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </Link>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* SECTION 3: Native MCP Server for Coding Agents */}
        <section
          id="mcp"
          className="border-t border-[#e8e7e2] bg-[#fbfbf9] py-16 sm:py-24"
        >
          <div className="max-w-[1160px] mx-auto px-4 sm:px-6 grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
            <div className="lg:col-span-5 space-y-4">
              <p className="font-mono text-[11.5px] uppercase tracking-[0.12em] text-[#0f766e] font-semibold">
                Model Context Protocol
              </p>
              <h2 className="font-[family-name:var(--font-figtree)] text-[28px] sm:text-[38px] font-bold leading-[1.1] tracking-[-0.03em] text-[#141413]">
                Give your coding agent hands on the whiteboard.
              </h2>
              <p className="text-[15px] leading-[1.6] text-[#575650]">
                Generate a personal access token from your dashboard and connect
                Antigravity, Claude Code, Cursor, or Codex directly to your Memo
                boards over HTTP MCP.
              </p>

              <div className="pt-2 space-y-2.5 font-mono text-[12px]">
                {[
                  {
                    fn: "memo_create_diagram_from_mermaid",
                    note: "Draw flowcharts & sequence diagrams",
                  },
                  {
                    fn: "memo_create_erd_from_sql",
                    note: "Turn SQL migrations into visual tables",
                  },
                  {
                    fn: "memo_create_kanban_or_doc",
                    note: "Write specs & sprint cards from code",
                  },
                ].map((tool) => (
                  <div
                    key={tool.fn}
                    className="rounded-lg border border-[#e6e5e0] bg-white px-3 py-2.5"
                  >
                    <p className="text-[#0d2a2e] font-semibold truncate">
                      {tool.fn}()
                    </p>
                    <p className="font-sans text-[12px] text-[#6f6e69] mt-0.5">
                      {tool.note}
                    </p>
                  </div>
                ))}
              </div>
            </div>

            <div className="lg:col-span-7">
              <div className="rounded-[14px] bg-[#141413] text-[#f4f4f1] border border-[#2a2a28] overflow-hidden">
                {/* Client Tabs + Copy */}
                <div className="px-3.5 py-2.5 border-b border-white/10 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1">
                    {(
                      ["antigravity", "claude", "cursor", "codex"] as const
                    ).map((clientKey) => {
                      const active = activeMcpClient === clientKey;
                      return (
                        <button
                          key={clientKey}
                          type="button"
                          onClick={() => setActiveMcpClient(clientKey)}
                          className={`h-7 px-2.5 rounded-md text-[12px] font-medium transition cursor-pointer ${
                            active
                              ? "bg-white/14 text-white"
                              : "text-white/55 hover:text-white/90"
                          }`}
                        >
                          {MCP_SNIPPETS[clientKey].label}
                        </button>
                      );
                    })}
                  </div>

                  <button
                    type="button"
                    onClick={() => void handleCopyMcp()}
                    className="h-7 px-2.5 rounded-md bg-white/10 hover:bg-white/18 text-[11.5px] font-mono text-white/90 inline-flex items-center gap-1.5 cursor-pointer transition"
                  >
                    {copiedMcp ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-[#5eead4]" />
                        <span>Copied</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        <span>Copy</span>
                      </>
                    )}
                  </button>
                </div>

                {/* File path */}
                <div className="px-4 py-2 border-b border-white/6 font-mono text-[11px] text-white/45">
                  {MCP_SNIPPETS[activeMcpClient].file}
                </div>

                {/* Code Block */}
                <pre className="p-4 sm:p-5 font-mono text-[12.5px] sm:text-[13px] leading-[1.65] text-[#e7e6e1] overflow-x-auto">
                  <code>{MCP_SNIPPETS[activeMcpClient].code}</code>
                </pre>
              </div>
            </div>
          </div>
        </section>

        {/* SECTION 4: Hairline Architectural Capability Index */}
        <section
          id="capabilities"
          className="border-t border-[#e8e7e2] bg-white py-16 sm:py-24"
        >
          <div className="max-w-[1160px] mx-auto px-4 sm:px-6">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
              <div>
                <p className="font-mono text-[11.5px] uppercase tracking-[0.12em] text-[#787770] mb-3">
                  Shipped &amp; ready today
                </p>
                <h2 className="font-[family-name:var(--font-figtree)] text-[28px] sm:text-[38px] font-bold leading-[1.1] tracking-[-0.03em] text-[#141413]">
                  Quiet details that save hours every week.
                </h2>
              </div>
              <Link
                href="/explore"
                className="text-[13.5px] font-semibold text-[#0d2a2e] hover:text-[#0f766e] inline-flex items-center gap-1 shrink-0"
              >
                <span>Browse community templates</span>
                <ArrowUpRight className="w-4 h-4" />
              </Link>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 border-t border-l border-[#e6e5e0]">
              {CAPABILITY_INDEX.map((item) => (
                <div
                  key={item.num}
                  className="p-6 border-r border-b border-[#e6e5e0] bg-white hover:bg-[#fafaf8] transition-colors"
                >
                  <span className="font-mono text-[11.5px] text-[#0f766e] font-semibold">
                    {item.num}
                  </span>
                  <h3 className="mt-2.5 text-[15.5px] font-semibold text-[#141413]">
                    {item.title}
                  </h3>
                  <p className="mt-2 text-[13.5px] leading-[1.6] text-[#5e5d58]">
                    {item.desc}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* SECTION 5: Honest Open-Source Closing Band */}
        <section className="border-t border-[#e8e7e2] bg-[#f4f3ef] py-16 sm:py-20">
          <div className="max-w-[1160px] mx-auto px-4 sm:px-6 flex flex-col md:flex-row md:items-center justify-between gap-8">
            <div className="max-w-[560px]">
              <h2 className="font-[family-name:var(--font-figtree)] text-[28px] sm:text-[38px] font-bold leading-[1.1] tracking-[-0.03em] text-[#141413]">
                Free on memoco.online. Free to fork and self-host.
              </h2>
              <p className="mt-3 text-[15px] leading-[1.58] text-[#575650]">
                No trial countdowns, no per-editor upsells. Create a board in
                seconds or inspect the full source code on GitHub.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3 shrink-0">
              <Link
                href={primaryHref}
                className="h-11 px-5 rounded-[10px] bg-[#0d2a2e] hover:bg-[#133b40] text-white text-[14px] font-semibold inline-flex items-center gap-2 transition"
              >
                <span>{isLoggedIn ? "Go to dashboard" : "Open Memo"}</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
              <a
                href="https://github.com/Virgarakha/memo"
                target="_blank"
                rel="noreferrer"
                className="h-11 px-5 rounded-[10px] border border-[#d6d5ce] bg-white hover:bg-[#fbfbf9] text-[#141413] text-[14px] font-semibold inline-flex items-center gap-2 transition"
              >
                <GitHubIcon className="w-4 h-4" />
                <span>View source</span>
              </a>
            </div>
          </div>
        </section>
      </main>

      {/* Minimal Footer */}
      <footer className="border-t border-[#e8e7e2] bg-[#fbfbf9]">
        <div className="max-w-[1160px] mx-auto px-4 sm:px-6 py-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-[13px] text-[#6f6e69]">
          <div className="flex items-center gap-3">
            <MiroBrandLogo size="sm" />
            <span className="text-[#c4c3bc]">·</span>
            <span>Open-source collaborative workspace</span>
          </div>

          <div className="flex flex-wrap items-center gap-5">
            <Link href="/dashboard" className="hover:text-[#141413] transition">
              Dashboard
            </Link>
            <Link href="/explore" className="hover:text-[#141413] transition">
              Explore
            </Link>
            <Link href="/login" className="hover:text-[#141413] transition">
              Log in
            </Link>
            <a
              href="https://github.com/Virgarakha/memo"
              target="_blank"
              rel="noreferrer"
              className="hover:text-[#141413] transition"
            >
              GitHub
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}
