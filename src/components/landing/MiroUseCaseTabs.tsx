"use client";

import React, { useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import MiroBrandLogo from "@/components/brand/MiroBrandLogo";
import {
  Activity,
  BarChart3,
  CheckSquare,
  Database,
  GitFork,
  Layers,
  Map as MapIcon,
  Smartphone,
  Sparkles,
  Vote,
} from "lucide-react";

interface UseCaseTab {
  id: string;
  label: string;
  heading: string;
  bullets: string[];
  ctaLabel: string;
  templateKey: string;
  boardTitle: string;
}

const USE_CASE_TABS: UseCaseTab[] = [
  {
    id: "research",
    label: "Research",
    heading: "Turn raw research into shared direction in Memo",
    bullets: [
      "Pull insights from Antigravity, Claude, or public intake forms straight onto one Memo canvas",
      "Cluster sticky notes automatically and surface themes together",
      "Chain AI Visual Flows from raw interviews into structured PRDs and tables",
    ],
    ctaLabel: "Open Research Board",
    templateKey: "brainstorm",
    boardTitle: "User Discovery & Synthesis",
  },
  {
    id: "roadmap",
    label: "Roadmap & Planning",
    heading: "Build a roadmap your whole squad owns",
    bullets: [
      "Combine formula tables, live charts, Kanban boards, and Gantt timelines on one canvas",
      "Sync GitHub Issues & PRs two-way so engineering and product stay aligned",
      "Track live KPI metric cards connected to your APIs or CSV data",
    ],
    ctaLabel: "Open Roadmap Board",
    templateKey: "kanban",
    boardTitle: "Q4 Product Delivery Roadmap",
  },
  {
    id: "diagrams",
    label: "Diagrams & DB",
    heading: "Map systems and schemas. Make them executable.",
    bullets: [
      "Generate Mermaid flowcharts, ERDs, and architecture graphs from prompts or SQL",
      "Design tables in Memo Visual DB Designer and export clean SQL, Prisma, or Drizzle code",
      "Embed live auto-updating board SVGs directly inside your GitHub README",
    ],
    ctaLabel: "Open Diagram Board",
    templateKey: "flowchart",
    boardTitle: "System Architecture & ERD",
  },
  {
    id: "workshops",
    label: "Workshops",
    heading: "Run energized workshops without switching tools",
    bullets: [
      "Facilitate blind dot-voting, planning poker, spin-the-wheel, and live QR audience polls",
      "Collect anonymous ideas via Public Form-to-Board links and interactive Word Clouds",
      "Present connected slide flows live with Q&A, teleprompter, and WebRTC voice huddle",
    ],
    ctaLabel: "Open Workshop Board",
    templateKey: "retro",
    boardTitle: "Sprint Retro & Live Polls",
  },
  {
    id: "journey",
    label: "Journey map",
    heading: "See the entire customer experience end to end",
    bullets: [
      "Connect user interviews, journey phases, and live UI prototypes on one infinite surface",
      "Collaborate with multiplayer cursors, cursor chat, laser pointer, and threaded comments",
      "Compare versions visually with Git-style Diff and per-object Cherry-Pick restore",
    ],
    ctaLabel: "Open Journey Map",
    templateKey: "brainstorm",
    boardTitle: "Onboarding Customer Journey",
  },
  {
    id: "design",
    label: "Product design",
    heading: "Move from rough sketch to interactive prototype fast",
    bullets: [
      "Sketch wireframes and use Make Real to turn drawings into live interactive HTML sandboxes",
      "Link clickable hotspots across frames and preview inside Memo Prototype Device Player",
      "Export frames cleanly to PowerPoint (.PPTX), React TSX, PRD Markdown, or PDF",
    ],
    ctaLabel: "Open Design Board",
    templateKey: "mindmap",
    boardTitle: "Mobile App Wireframes & Flow",
  },
];

function MemoCanvasPreview({ tabId, boardTitle }: { tabId: string; boardTitle: string }) {
  return (
    <div
      className="relative w-full aspect-[1.555/1] rounded-[18px] sm:rounded-[20px] bg-[#fafaf8] border border-[#dededc] shadow-[0_12px_36px_rgba(25,24,18,0.06)] overflow-hidden flex flex-col select-none"
      style={{
        backgroundImage: "radial-gradient(#d8d8d2 1px, transparent 1px)",
        backgroundSize: "18px 18px",
      }}
    >
      {/* Authentic Memo Top Chrome Bar */}
      <div className="px-3 sm:px-4 py-2.5 flex items-center justify-between gap-2 z-10">
        <div className="inline-flex items-center gap-2 px-2.5 py-1.5 rounded-xl bg-white/95 border border-[#e4e4e0] shadow-xs">
          <MiroBrandLogo size="sm" showWordmark={false} />
          <span className="text-[11px] sm:text-xs font-semibold text-[#191812] truncate max-w-[160px] sm:max-w-[240px]">
            {boardTitle}
          </span>
        </div>
        <div className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-white/95 border border-[#e4e4e0] shadow-xs">
          <span className="size-2 rounded-full bg-emerald-500" />
          <span className="text-[10.5px] font-semibold text-[#191812]">
            Live · 4 online
          </span>
          <span className="ml-1 px-2 py-0.5 rounded-md bg-[#3859ff] text-white text-[10px] font-semibold">
            Share
          </span>
        </div>
      </div>

      {/* Tab-Specific Authentic Memo Canvas Content */}
      <div className="flex-1 p-3 sm:p-5 flex items-center justify-center">
        {tabId === "research" && (
          <div className="w-full grid grid-cols-3 gap-2.5 sm:gap-3.5 items-stretch">
            <div className="col-span-2 rounded-xl bg-white/95 border border-[#e4e4e0] p-3 shadow-xs space-y-2">
              <div className="flex items-center justify-between text-[10.5px] font-semibold text-[#555a6a]">
                <span>Clustered User Stickies</span>
                <span className="text-[#3859ff]">AI Auto-Clustered</span>
              </div>
              <div className="grid grid-cols-2 gap-2 text-[10.5px]">
                <div className="p-2.5 rounded-lg bg-[#fff394] text-[#191812] font-medium">
                  &ldquo;Need public intake form without login&rdquo;
                </div>
                <div className="p-2.5 rounded-lg bg-[#c6f6d5] text-[#191812] font-medium">
                  &ldquo;Export schema directly to Prisma &amp; SQL&rdquo;
                </div>
                <div className="p-2.5 rounded-lg bg-[#dbeafe] text-[#191812] font-medium">
                  &ldquo;Connect Antigravity MCP to board&rdquo;
                </div>
                <div className="p-2.5 rounded-lg bg-[#fce7f3] text-[#191812] font-medium">
                  &ldquo;Live audience QR word cloud in slides&rdquo;
                </div>
              </div>
            </div>
            <div className="rounded-xl bg-white border border-violet-200 p-3 shadow-xs flex flex-col justify-between">
              <div className="flex items-center gap-1.5 text-violet-700 text-[10.5px] font-bold">
                <Sparkles className="size-3.5" />
                <span>Memo AI Flow</span>
              </div>
              <p className="text-[10.5px] text-[#555a6a] leading-snug">
                4 sticky inputs → Synthesized into Q4 PRD &amp; KPI targets.
              </p>
              <span className="inline-flex items-center justify-center h-6 rounded-md bg-[#191812] text-white text-[10px] font-semibold">
                Synced ✓
              </span>
            </div>
          </div>
        )}

        {tabId === "roadmap" && (
          <div className="w-full grid grid-cols-12 gap-3 items-stretch">
            <div className="col-span-8 rounded-xl bg-white border border-[#e4e4e0] p-3 shadow-xs space-y-2">
              <div className="flex items-center gap-1.5 text-[11px] font-bold text-[#191812]">
                <BarChart3 className="size-3.5 text-[#3859ff]" />
                <span>Gantt Sprint Roadmap</span>
              </div>
              <div className="space-y-2 text-[10px]">
                <div className="flex items-center gap-2">
                  <span className="w-16 text-[#555a6a] truncate">MCP Core</span>
                  <div className="flex-1 h-4 rounded-full bg-[#f3f3f1] overflow-hidden">
                    <div className="w-[75%] h-full rounded-full bg-[#3859ff]" />
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <span className="w-16 text-[#555a6a] truncate">DB Studio</span>
                  <div className="flex-1 h-4 rounded-full bg-[#f3f3f1] overflow-hidden">
                    <div className="ml-[20%] w-[62%] h-full rounded-full bg-[#14b8a6]" />
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <span className="w-16 text-[#555a6a] truncate">Mobile UX</span>
                  <div className="flex-1 h-4 rounded-full bg-[#f3f3f1] overflow-hidden">
                    <div className="ml-[35%] w-[55%] h-full rounded-full bg-amber-400" />
                  </div>
                </div>
              </div>
            </div>
            <div className="col-span-4 rounded-xl bg-white border border-[#e4e4e0] p-3 shadow-xs flex flex-col justify-between">
              <div className="flex items-center gap-1 text-[10px] font-bold text-[#3859ff]">
                <Activity className="size-3" />
                <span>LIVE KPI</span>
              </div>
              <div>
                <p className="text-xl sm:text-2xl font-extrabold text-[#191812] tabular-nums">
                  98.4%
                </p>
                <p className="text-[10px] text-emerald-700 font-semibold">
                  +14% velocity
                </p>
              </div>
            </div>
          </div>
        )}

        {tabId === "diagrams" && (
          <div className="w-full grid grid-cols-2 gap-3 items-center">
            <div className="rounded-xl bg-white border border-[#e4e4e0] p-3 shadow-xs space-y-2">
              <div className="flex items-center gap-1.5 text-[11px] font-bold text-[#191812]">
                <Database className="size-3.5 text-[#3859ff]" />
                <span>public.boards</span>
              </div>
              <div className="space-y-1 font-mono text-[10px] text-[#42413a]">
                <div className="flex justify-between"><span>PK id</span><span className="text-[#8e8e93]">uuid</span></div>
                <div className="flex justify-between"><span>title</span><span className="text-[#8e8e93]">text</span></div>
                <div className="flex justify-between"><span>public_access</span><span className="text-[#8e8e93]">text</span></div>
              </div>
            </div>
            <div className="rounded-xl bg-white border border-emerald-200 p-3 shadow-xs space-y-2">
              <div className="flex items-center gap-1.5 text-[11px] font-bold text-[#191812]">
                <GitFork className="size-3.5 text-emerald-600" />
                <span>public.board_forms</span>
              </div>
              <div className="space-y-1 font-mono text-[10px] text-[#42413a]">
                <div className="flex justify-between"><span>PK id</span><span className="text-[#8e8e93]">uuid</span></div>
                <div className="flex justify-between"><span>FK board_id</span><span className="text-[#3859ff]">→ boards</span></div>
                <div className="flex justify-between"><span>fields</span><span className="text-[#8e8e93]">jsonb</span></div>
              </div>
            </div>
          </div>
        )}

        {tabId === "workshops" && (
          <div className="w-full grid grid-cols-2 gap-3 items-stretch">
            <div className="rounded-xl bg-white border border-rose-200 p-3 shadow-xs space-y-2">
              <div className="flex items-center justify-between text-[10.5px] font-bold text-rose-700">
                <span className="inline-flex items-center gap-1">
                  <Vote className="size-3.5" />
                  <span>Live QR Poll</span>
                </span>
                <span>24 votes</span>
              </div>
              {[
                { label: "AI Visual Flows", pct: 54 },
                { label: "Visual Diff", pct: 29 },
                { label: "Live KPIs", pct: 17 },
              ].map((opt) => (
                <div key={opt.label} className="space-y-0.5 text-[10px]">
                  <div className="flex justify-between font-medium text-[#191812]">
                    <span>{opt.label}</span>
                    <span>{opt.pct}%</span>
                  </div>
                  <div className="h-2 rounded-full bg-rose-50 overflow-hidden">
                    <div
                      style={{ width: `${opt.pct}%` }}
                      className="h-full rounded-full bg-rose-500"
                    />
                  </div>
                </div>
              ))}
            </div>
            <div className="rounded-xl bg-white border border-[#e4e4e0] p-3 shadow-xs flex flex-col justify-center items-center gap-1.5 text-center">
              <span className="text-[10px] font-bold uppercase tracking-wider text-[#8e8e93]">
                Live Word Cloud
              </span>
              <div className="flex flex-wrap items-center justify-center gap-2 font-bold">
                <span className="text-base text-[#3859ff]">Fast</span>
                <span className="text-sm text-[#14b8a6]">Collaborative</span>
                <span className="text-xs text-violet-600">Clean</span>
                <span className="text-sm text-amber-600">Realtime</span>
              </div>
            </div>
          </div>
        )}

        {tabId === "journey" && (
          <div className="w-full rounded-xl bg-white border border-[#e4e4e0] p-3 shadow-xs space-y-2">
            <div className="flex items-center gap-1.5 text-[11px] font-bold text-[#191812]">
              <MapIcon className="size-3.5 text-[#14b8a6]" />
              <span>Customer Journey Map</span>
            </div>
            <div className="grid grid-cols-3 gap-2 text-[10px]">
              {[
                { stage: "1. Discover", note: "Opens memoco.online & explores templates" },
                { stage: "2. Collaborate", note: "Shares link, starts WebRTC Huddle + AI Flow" },
                { stage: "3. Ship", note: "Exports SQL schema & embeds SVG in GitHub" },
              ].map((s) => (
                <div
                  key={s.stage}
                  className="p-2 rounded-lg bg-[#fafaf8] border border-[#ecece9] space-y-1"
                >
                  <p className="font-bold text-[#191812]">{s.stage}</p>
                  <p className="text-[#555a6a] leading-snug">{s.note}</p>
                </div>
              ))}
            </div>
          </div>
        )}

        {tabId === "design" && (
          <div className="w-full grid grid-cols-2 gap-3 items-stretch">
            <div className="rounded-xl bg-white border border-[#e4e4e0] p-3 shadow-xs space-y-2">
              <div className="flex items-center gap-1.5 text-[11px] font-bold text-[#191812]">
                <Smartphone className="size-3.5 text-[#3859ff]" />
                <span>Interactive Prototype</span>
              </div>
              <div className="rounded-lg bg-[#fafaf8] border border-[#ecece9] p-2.5 space-y-1.5">
                <div className="h-2.5 w-20 rounded bg-[#191812]" />
                <div className="h-2 w-full rounded bg-[#dededc]" />
                <div className="h-6 w-full rounded-md bg-[#3859ff] flex items-center justify-center text-[9.5px] text-white font-semibold">
                  Clickable Hotspot → Screen 2
                </div>
              </div>
            </div>
            <div className="rounded-xl bg-white border border-[#e4e4e0] p-3 shadow-xs space-y-2">
              <div className="flex items-center gap-1.5 text-[11px] font-bold text-[#191812]">
                <Layers className="size-3.5 text-[#14b8a6]" />
                <span>Export Studio</span>
              </div>
              <div className="space-y-1.5 text-[10px] text-[#42413a]">
                <div className="flex items-center gap-1.5"><CheckSquare className="size-3 text-emerald-600" /><span>React TSX + Tailwind</span></div>
                <div className="flex items-center gap-1.5"><CheckSquare className="size-3 text-emerald-600" /><span>PowerPoint (.PPTX)</span></div>
                <div className="flex items-center gap-1.5"><CheckSquare className="size-3 text-emerald-600" /><span>PRD Markdown (.MD)</span></div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default function MiroUseCaseTabs({
  isLoggedIn,
}: {
  isLoggedIn: boolean;
}) {
  const [activeId, setActiveId] = useState<string>("research");
  const activeTab =
    USE_CASE_TABS.find((t) => t.id === activeId) ?? USE_CASE_TABS[0];

  const targetPath = `/board/new?template=${activeTab.templateKey}`;
  const ctaHref = isLoggedIn
    ? targetPath
    : `/login?mode=signup&next=${encodeURIComponent(targetPath)}`;

  return (
    <section
      id="use-cases"
      className="w-full py-12 sm:py-[84px] sm:pb-[120px] px-3.5 sm:px-10 flex flex-col items-center"
    >
      <motion.div
        initial={{ opacity: 0, y: 24 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, amount: 0.12 }}
        transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
        className="w-full max-w-[1200px] flex flex-col items-center gap-7 sm:gap-14"
      >
        {/* Pill Tab Selector with Shared Spring Indicator */}
        <div
          role="tablist"
          aria-label="Memo workspace use cases"
          className="w-full max-w-[1000px] p-1.5 rounded-2xl bg-[#eeeeeb] grid grid-cols-2 min-[480px]:grid-cols-3 lg:flex items-center gap-1.5"
        >
          {USE_CASE_TABS.map((tab) => {
            const isActive = tab.id === activeTab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => setActiveId(tab.id)}
                className={`relative lg:flex-1 px-3 sm:px-4 py-2.5 rounded-xl text-[13px] sm:text-[14px] font-medium text-center truncate transition-colors cursor-pointer ${
                  isActive
                    ? "text-[#191812]"
                    : "text-[#42413a] hover:text-[#191812]"
                }`}
              >
                {isActive && (
                  <motion.span
                    layoutId="memo-usecase-active-pill"
                    transition={{ type: "spring", stiffness: 460, damping: 34 }}
                    className="absolute inset-0 rounded-xl bg-white shadow-[0_1px_8px_rgba(0,0,0,0.06)]"
                  />
                )}
                <span className="relative z-10">{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* Active Tab Content Grid */}
        <AnimatePresence mode="wait">
          <motion.div
            key={activeTab.id}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
            className="w-full max-w-[1100px] grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-center"
          >
            {/* Left Copy Column */}
            <div className="order-2 lg:order-1 lg:col-span-5 flex flex-col items-start gap-5 sm:gap-7 px-1 sm:px-6">
              <h2 className="font-miro-roobert text-[25px] sm:text-[36px] font-normal tracking-[-0.02em] leading-[1.16] text-[#191812] text-balance">
                {activeTab.heading}
              </h2>

              <ul className="space-y-3 sm:space-y-3.5 list-none m-0 p-0">
                {activeTab.bullets.map((bullet, idx) => (
                  <motion.li
                    key={bullet}
                    initial={{ opacity: 0, x: -8 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ duration: 0.25, delay: idx * 0.05 }}
                    className="flex items-start gap-2.5 sm:gap-3 text-[14.5px] sm:text-[15px] leading-[1.5] text-[#42413a]"
                  >
                    <span className="mt-2 size-1.5 rounded-full bg-[#191812]/50 shrink-0" />
                    <span>{bullet}</span>
                  </motion.li>
                ))}
              </ul>

              <Link
                href={ctaHref}
                className="w-full sm:w-auto inline-flex items-center justify-center h-11 px-5 rounded-xl bg-[#2a2923] hover:bg-[#191812] text-white text-[14.5px] font-medium transition-colors"
              >
                {activeTab.ctaLabel}
              </Link>
            </div>

            {/* Right Native Memo Canvas Preview */}
            <motion.div
              whileHover={{ y: -2 }}
              transition={{ duration: 0.2 }}
              className="order-1 lg:order-2 lg:col-span-7"
            >
              <MemoCanvasPreview
                tabId={activeTab.id}
                boardTitle={activeTab.boardTitle}
              />
            </motion.div>
          </motion.div>
        </AnimatePresence>
      </motion.div>
    </section>
  );
}
