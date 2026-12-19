"use client";

import React, { useRef } from "react";
import Link from "next/link";
import {
  Activity,
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  ClipboardList,
  Cpu,
  Database,
  Download,
  GitCompareArrows,
  GitFork,
  Layers,
  LayoutTemplate,
  Maximize2,
  Mic,
  MoreVertical,
  Play,
  Sparkles,
  Users,
  Vote,
  Workflow,
} from "lucide-react";

const IMPACT_HIGHLIGHT_CARDS = [
  {
    id: "ai-flows",
    tag: "AI Visual Flows",
    stat: "3.6x",
    label: "faster from messy stickies to structured specs & schemas",
    detail: "Chain upstream boards straight into Docs, Kanban, Mermaid diagrams, and KPIs.",
    gradient: "from-[#111827] via-[#1e293b] to-[#134e4a]",
    accent: "#2dd4bf",
    Icon: Workflow,
  },
  {
    id: "mcp-agents",
    tag: "Native MCP Server",
    stat: "5+",
    label: "AI coding agents connected directly to your Memo canvas",
    detail: "Antigravity, Claude, Cursor, Codex, and Kiro read and draw live via MCP.",
    gradient: "from-[#171725] via-[#1e1b4b] to-[#312e81]",
    accent: "#818cf8",
    Icon: Cpu,
  },
  {
    id: "open-source",
    tag: "100% Open Source",
    stat: "$0",
    label: "per seat — unlimited boards, collaborators, and self-hosting",
    detail: "No paywalls, no seat tax, full .memo backup & offline-first PWA support.",
    gradient: "from-[#1c1917] via-[#292524] to-[#1e3a5f]",
    accent: "#60a5fa",
    Icon: Layers,
  },
];

const SCALE_FACTS = [
  { value: "25+", label: "native canvas widgets & formats in Memo" },
  { value: "100%", label: "open-source & free with zero seat limits" },
  { value: "Real-time", label: "WebRTC voice huddle, cursors & live polls" },
];

const INTELLIGENT_CANVAS_CARDS = [
  {
    id: "canvas",
    badge: "Canvas Engine",
    title: "Memo Intelligent Canvas",
    description:
      "Shape ideas on an infinite multiplayer board with frames, auto-layout, 5 themes, and pressure-sensitive pen ink.",
    href: "/board/new",
    accent: "#3859ff",
    Icon: Layers,
    bullets: ["Figma-style frames & layers", "Visual Diff & Cherry-Pick history", "Offline-first PWA sync"],
  },
  {
    id: "create",
    badge: "AI Flows & Diagrams",
    title: "Create anything from anything",
    description:
      "Turn a prompt, SQL schema, or sticky cluster into Mermaid diagrams, Prisma models, live prototypes, or .PPTX slides.",
    href: "/board/new?template=flowchart",
    accent: "#14b8a6",
    Icon: GitFork,
    bullets: ["2-way SQL / Prisma / Drizzle ERD", "Make Real sketch-to-UI sandbox", "Chained multi-step AI Flows"],
  },
  {
    id: "mcp",
    badge: "MCP Protocol",
    title: "Connect any AI agent via MCP",
    description:
      "Give Google Antigravity, Claude, Cursor, and Codex secure API tokens to inspect and draw directly on Memo boards.",
    href: "/board/new",
    accent: "#7c3aed",
    Icon: Cpu,
    bullets: ["One-click MCP config snippets", "Scoped personal access tokens", "Live agent cursor presence"],
  },
  {
    id: "connect",
    badge: "Live Data & Intake",
    title: "Forms, Live Polls & API Cards",
    description:
      "Collect public responses without login via /form/[id], run QR audience polls, and track GitHub or REST API KPIs live.",
    href: "/dashboard",
    accent: "#f59e0b",
    Icon: Activity,
    bullets: ["Public Form-to-Board collector", "QR Live Polls & Word Clouds", "GitHub README live SVG embed"],
  },
];

const GETTING_STARTED_CARDS = [
  {
    id: "open-source",
    badge: "Open Source",
    title: "100% Free & Self-Hostable",
    subtitle: "Inspect the code, deploy on Vercel + Supabase, or use memoco.online.",
    href: "https://github.com/Virgarakha/memo",
    Icon: Layers,
    accent: "bg-indigo-50 text-[#3859ff]",
  },
  {
    id: "templates",
    badge: "Templates",
    title: "Get started fast in Memo",
    subtitle: "Start from flowcharts, Kanban sprints, retros, or mind maps.",
    href: "/board/new?template=brainstorm",
    Icon: LayoutTemplate,
    accent: "bg-teal-50 text-teal-700",
  },
  {
    id: "explore",
    badge: "Community Hub",
    title: "Explore Memo boards",
    subtitle: "Clone community templates published by makers and teams.",
    href: "/explore",
    Icon: Users,
    accent: "bg-amber-50 text-amber-700",
  },
  {
    id: "forms",
    badge: "Intake Forms",
    title: "Collect ideas via public link",
    subtitle: "Share /form links or QR codes that drop stickies live on canvas.",
    href: "/board/new",
    Icon: ClipboardList,
    accent: "bg-rose-50 text-rose-700",
  },
  {
    id: "db-designer",
    badge: "DB Studio",
    title: "Visual SQL & Prisma ERD",
    subtitle: "Design database tables visually and export production schemas.",
    href: "/board/new?template=flowchart",
    Icon: Database,
    accent: "bg-violet-50 text-violet-700",
  },
  {
    id: "export",
    badge: "Export Studio",
    title: "Ship decks, code & docs",
    subtitle: "Export any Memo board to .PPTX, React TSX, PRD Markdown, or SVG.",
    href: "/dashboard",
    Icon: Download,
    accent: "bg-sky-50 text-sky-700",
  },
];

export default function MiroImpactAndCanvasSections({
  isLoggedIn,
}: {
  isLoggedIn: boolean;
}) {
  const canvasTrackRef = useRef<HTMLDivElement | null>(null);
  const resourceTrackRef = useRef<HTMLDivElement | null>(null);

  function scrollContainer(
    ref: React.RefObject<HTMLDivElement | null>,
    dir: -1 | 1,
    amount = 540
  ) {
    if (!ref.current) return;
    ref.current.scrollBy({ left: dir * amount, behavior: "smooth" });
  }

  function resolveCta(path: string) {
    if (path.startsWith("http")) return path;
    if (isLoggedIn) return path;
    return `/login?mode=signup&next=${encodeURIComponent(path)}`;
  }

  return (
    <div className="w-full flex flex-col">
      {/* 1. Memo Platform Impact & Scale Facts */}
      <section
        id="impact"
        className="relative w-full py-12 sm:py-24 px-3.5 sm:px-8 flex flex-col items-center overflow-hidden"
      >
        <div className="relative w-full max-w-[1160px] flex flex-col items-center">
          {/* Floating Collaborator & Sidekick Pills on Desktop */}
          <div className="hidden lg:inline-flex items-center gap-1.5 rounded-full bg-white pl-1.5 pr-3 py-1 shadow-[0_4px_14px_rgba(0,0,0,0.08)] border border-[#dededc] absolute left-4 top-2">
            <span className="size-6 rounded-full bg-[#14b8a6] text-white text-[10px] font-bold flex items-center justify-center">
              A
            </span>
            <span className="text-[12.5px] font-medium text-[#191812]">
              Aida
            </span>
          </div>

          <div className="hidden lg:inline-flex items-center gap-1.5 rounded-full p-[1.5px] miro-ai-gradient-ring shadow-[0_4px_14px_rgba(0,0,0,0.08)] absolute right-6 top-6">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1 text-[12.5px] font-medium text-[#191812]">
              <Sparkles className="size-3.5 text-[#3859ff]" />
              Memo Sidekick
            </span>
          </div>

          <h2 className="font-miro-apris text-[30px] min-[390px]:text-[34px] sm:text-[46px] leading-[1.08] tracking-[-0.02em] text-[#191812] text-center max-w-[760px] text-balance">
            The only thing more important than moving fast is moving the needle
          </h2>

          <p className="mt-3.5 sm:mt-4 text-[15px] sm:text-[17.5px] leading-[1.5] text-[#555a6a] text-center max-w-[560px]">
            See how modern product, design, and engineering teams build together
            in Memo
          </p>

          {/* 3 Native Memo Highlight Cards */}
          <div className="mt-9 sm:mt-12 w-full max-w-[1008px] flex md:grid md:grid-cols-3 gap-4 sm:gap-6 overflow-x-auto md:overflow-visible miro-no-scrollbar snap-x snap-mandatory pb-2 md:pb-0">
            {IMPACT_HIGHLIGHT_CARDS.map((card) => (
              <div
                key={card.id}
                className={`group snap-center shrink-0 w-[80vw] max-w-[310px] md:w-auto md:max-w-none relative h-[340px] sm:h-[390px] rounded-[20px] sm:rounded-[24px] overflow-hidden bg-gradient-to-br ${card.gradient} shadow-[0_12px_32px_rgba(25,24,18,0.12)] flex flex-col justify-between p-6 sm:p-7 text-white`}
              >
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute -right-12 -top-12 size-44 rounded-full opacity-20 blur-2xl"
                  style={{ backgroundColor: card.accent }}
                />

                {/* Top Tag */}
                <div className="relative z-10 flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 border border-white/15 px-3 py-1 text-[11.5px] font-semibold text-white/95">
                    <card.Icon className="size-3.5" style={{ color: card.accent }} />
                    {card.tag}
                  </span>
                </div>

                {/* Bottom Metric */}
                <div className="relative z-10 space-y-2.5">
                  <p className="font-miro-apris text-[44px] sm:text-[56px] leading-none tracking-[-0.02em]">
                    {card.stat}
                  </p>
                  <p className="text-[15px] sm:text-[16px] font-semibold text-white leading-snug">
                    {card.label}
                  </p>
                  <p className="text-[12.5px] text-white/70 leading-relaxed">
                    {card.detail}
                  </p>
                </div>
              </div>
            ))}
          </div>

          {/* 3 Scale Facts */}
          <div className="mt-10 sm:mt-14 pt-4 sm:pt-6 w-full max-w-[820px] grid grid-cols-1 min-[480px]:grid-cols-3 gap-6 sm:gap-8 text-center">
            {SCALE_FACTS.map((fact) => (
              <div key={fact.value} className="flex flex-col items-center">
                <p className="font-miro-apris text-[38px] sm:text-[52px] leading-none text-[#191812]">
                  {fact.value}
                </p>
                <p className="mt-2 text-[13.5px] sm:text-[14.5px] text-[#555a6a]">
                  {fact.label}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 2. Experience Memo Intelligent Canvas (Horizontal Canvas Window) */}
      <section
        id="intelligent-canvas"
        className="w-full py-10 sm:py-20 px-2.5 sm:px-6"
      >
        <div className="max-w-[1320px] mx-auto rounded-[24px] sm:rounded-[32px] bg-white border border-[#dededc]/80 shadow-[0_8px_30px_rgba(25,24,18,0.04)] p-4 sm:p-10 overflow-hidden">
          {/* Canvas Frame Top Bar */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3.5 sm:gap-4 pb-5 sm:pb-7 border-b border-[#eeeeeb]">
            <div className="flex flex-wrap items-center justify-between sm:justify-start gap-2.5 sm:gap-3">
              <h2 className="font-miro-roobert text-[23px] sm:text-[34px] font-normal tracking-[-0.02em] leading-[1.15] text-[#191812]">
                Experience the Memo Canvas
              </h2>

              {/* Memo Format Pill: Slides */}
              <div className="inline-flex items-center gap-2 rounded-xl border border-[#e0e2e8] bg-[#fafafc] px-2.5 sm:px-3 py-1.5 shadow-2xs shrink-0">
                <span className="size-2.5 rounded-full bg-[#14b8a6]" />
                <span className="text-[12.5px] sm:text-[13px] font-medium text-[#1c1c1e]">
                  Memo Slides
                </span>
                <span className="h-3.5 w-px bg-[#e0e2e8]" />
                <Play className="size-3 text-[#656b81] fill-[#656b81]" />
                <Maximize2 className="size-3 text-[#656b81]" />
                <MoreVertical className="size-3 text-[#656b81]" />
              </div>
            </div>

            {/* Collaborator + Carousel Buttons */}
            <div className="flex items-center justify-between sm:justify-end gap-3">
              <div className="inline-flex items-center gap-1.5 rounded-full bg-[#f4f4f1] px-3 py-1 border border-[#dededc] text-[12px] sm:text-[12.5px] font-medium text-[#191812]">
                <span className="size-2 rounded-full bg-[#3859ff]" />
                Chris · Editing
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => scrollContainer(canvasTrackRef, -1, 340)}
                  aria-label="Previous feature"
                  className="size-9 sm:size-10 rounded-full border border-[#dededc] bg-white hover:bg-[#f4f4f1] flex items-center justify-center text-[#191812] transition-colors cursor-pointer"
                >
                  <ArrowLeft className="size-4" />
                </button>
                <button
                  type="button"
                  onClick={() => scrollContainer(canvasTrackRef, 1, 340)}
                  aria-label="Next feature"
                  className="size-9 sm:size-10 rounded-full border border-[#dededc] bg-white hover:bg-[#f4f4f1] flex items-center justify-center text-[#191812] transition-colors cursor-pointer"
                >
                  <ArrowRight className="size-4" />
                </button>
              </div>
            </div>
          </div>

          {/* 4 Horizontal Native Memo Feature Cards */}
          <div
            ref={canvasTrackRef}
            className="mt-6 sm:mt-8 flex items-stretch gap-4 sm:gap-6 overflow-x-auto miro-no-scrollbar snap-x snap-mandatory pb-2"
          >
            {INTELLIGENT_CANVAS_CARDS.map((card) => (
              <div
                key={card.id}
                className="snap-start shrink-0 w-[calc(100vw-56px)] max-w-[440px] sm:max-w-none sm:w-[480px] lg:w-[540px] flex flex-col gap-3.5 sm:gap-4"
              >
                <div
                  className="w-full rounded-[18px] sm:rounded-[22px] bg-[#fafaf8] border border-[#e6e6e3] p-5 sm:p-6 flex flex-col justify-between gap-4 min-h-[220px] sm:min-h-[250px]"
                  style={{
                    backgroundImage:
                      "radial-gradient(#dcdcd6 1px, transparent 1px)",
                    backgroundSize: "18px 18px",
                  }}
                >
                  <div className="flex items-center justify-between">
                    <span
                      className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white border border-[#e4e4e0] text-[11.5px] font-semibold text-[#191812] shadow-2xs"
                    >
                      <card.Icon
                        className="size-3.5"
                        style={{ color: card.accent }}
                      />
                      {card.badge}
                    </span>
                    <span
                      className="size-2.5 rounded-full"
                      style={{ backgroundColor: card.accent }}
                    />
                  </div>

                  <div className="grid grid-cols-1 gap-2">
                    {card.bullets.map((b) => (
                      <div
                        key={b}
                        className="px-3.5 py-2.5 rounded-xl bg-white/95 border border-[#e8e8e4] shadow-2xs flex items-center gap-2.5 text-[13px] font-medium text-[#191812]"
                      >
                        <span
                          className="size-2 rounded-full shrink-0"
                          style={{ backgroundColor: card.accent }}
                        />
                        <span>{b}</span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2.5 sm:gap-3 px-0.5 sm:px-1">
                  <div className="max-w-[410px]">
                    <h3 className="text-[18px] sm:text-[20px] font-medium text-[#191812] tracking-[-0.015em]">
                      {card.title}
                    </h3>
                    <p className="mt-1 text-[14px] sm:text-[14.5px] leading-[1.48] text-[#555a6a]">
                      {card.description}
                    </p>
                  </div>
                  <Link
                    href={resolveCta(card.href)}
                    className="inline-flex items-center gap-1.5 text-[14px] font-medium text-[#191812] hover:text-[#3859ff] shrink-0 transition-colors"
                  >
                    <span>Try in Memo</span>
                    <ArrowRight className="size-4" />
                  </Link>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 3. Dark Spotlight Banner: "The open-source AI platform for teamwork" */}
      <section id="teamwork-ai" className="w-full px-2.5 sm:px-4 py-4 sm:py-6">
        <div
          className="relative w-full max-w-[1360px] mx-auto rounded-[24px] sm:rounded-[32px] bg-[#191812] text-white py-12 sm:py-24 px-4 sm:px-12 overflow-hidden flex flex-col items-center text-center"
          style={{
            backgroundImage:
              "radial-gradient(rgba(255, 255, 255, 0.12) 1px, transparent 1px)",
            backgroundSize: "22px 22px",
          }}
        >
          <div className="relative z-10 max-w-[740px] flex flex-col items-center">
            <span className="mb-4 inline-flex items-center gap-1.5 rounded-full bg-white/10 border border-white/15 px-3 py-1 text-[12px] font-medium text-[#2dd4bf]">
              <Sparkles className="size-3.5" />
              Memo Platform Capabilities
            </span>
            <h2 className="font-miro-apris text-[32px] sm:text-[50px] leading-[1.08] text-white text-balance">
              The open-source AI platform for teamwork
            </h2>
            <p className="mt-3.5 sm:mt-4 text-[15px] sm:text-[18px] leading-[1.5] text-[#bdbcb8] max-w-[560px]">
              Move beyond isolated AI chat tabs to real-time team and agent
              collaboration on one shared Memo canvas.
            </p>
            <div className="mt-6 sm:mt-7 flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 w-full sm:w-auto">
              <Link
                href={isLoggedIn ? "/dashboard" : "/login?mode=signup"}
                className="inline-flex items-center justify-center h-11 px-5 rounded-xl bg-white hover:bg-[#f4f4f1] text-[#191812] text-[14.5px] font-medium transition-colors"
              >
                Launch Memo Workspace
              </Link>
              <a
                href="https://github.com/Virgarakha/memo"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center h-11 px-5 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-white text-[14.5px] font-medium transition-colors"
              >
                Star on GitHub ↗
              </a>
            </div>
          </div>

          {/* Interactive Memo Capabilities Bento Grid (replaces Miro YouTube embed) */}
          <div className="relative z-10 mt-10 sm:mt-14 w-full max-w-[980px] grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5 sm:gap-4 text-left">
            {[
              {
                Icon: Workflow,
                title: "AI Visual Flows",
                desc: "Connect sticky notes and docs into chained AI steps that synthesize tables, PRDs, and Mermaid graphs.",
                accent: "text-violet-400",
              },
              {
                Icon: Mic,
                title: "WebRTC Voice Huddle",
                desc: "Jump into encrypted peer-to-peer board audio and screen sharing without leaving your canvas.",
                accent: "text-emerald-400",
              },
              {
                Icon: GitCompareArrows,
                title: "Visual Diff & Cherry-Pick",
                desc: "Inspect added, modified, and deleted widgets across snapshots and restore single objects cleanly.",
                accent: "text-amber-400",
              },
              {
                Icon: ClipboardList,
                title: "Public Form-to-Board",
                desc: "Turn any frame, Kanban, or table into a public /form link with QR code — zero login required.",
                accent: "text-sky-400",
              },
              {
                Icon: Vote,
                title: "Live Polls & Word Cloud",
                desc: "Run multiple-choice polls, 1–5 sentiment scales, and animated word clouds synced from audience phones.",
                accent: "text-rose-400",
              },
              {
                Icon: Database,
                title: "2-Way Visual DB Designer",
                desc: "Model tables visually on canvas and export production-ready PostgreSQL, Prisma, or Drizzle schemas.",
                accent: "text-teal-400",
              },
            ].map((feat) => (
              <div
                key={feat.title}
                className="rounded-2xl bg-white/[0.05] hover:bg-white/[0.08] border border-white/10 p-5 space-y-2 transition-colors"
              >
                <feat.Icon className={`size-5 ${feat.accent}`} />
                <h3 className="text-[15.5px] font-semibold text-white">
                  {feat.title}
                </h3>
                <p className="text-[13px] leading-relaxed text-[#bdbcb8]">
                  {feat.desc}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 4. "Need help getting started?" 6-Card Carousel */}
      <section
        id="get-started"
        className="w-full py-12 sm:py-20 px-3.5 sm:px-8 overflow-hidden"
      >
        <div className="max-w-[1200px] mx-auto">
          <div className="flex items-center justify-between gap-3 mb-6 sm:mb-8">
            <h2 className="font-miro-roobert text-[24px] sm:text-[36px] font-normal tracking-[-0.02em] leading-[1.15] text-[#191812]">
              Start building with Memo
            </h2>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => scrollContainer(resourceTrackRef, -1, 270)}
                aria-label="Scroll resources left"
                className="size-9 sm:size-10 rounded-full border border-[#dededc] bg-white hover:bg-[#f4f4f1] flex items-center justify-center text-[#191812] transition-colors cursor-pointer"
              >
                <ArrowLeft className="size-4" />
              </button>
              <button
                type="button"
                onClick={() => scrollContainer(resourceTrackRef, 1, 270)}
                aria-label="Scroll resources right"
                className="size-9 sm:size-10 rounded-full border border-[#dededc] bg-white hover:bg-[#f4f4f1] flex items-center justify-center text-[#191812] transition-colors cursor-pointer"
              >
                <ArrowRight className="size-4" />
              </button>
            </div>
          </div>

          <div
            ref={resourceTrackRef}
            className="flex items-stretch gap-3.5 sm:gap-5 overflow-x-auto miro-no-scrollbar snap-x snap-mandatory pb-4"
          >
            {GETTING_STARTED_CARDS.map((card) => {
              const isExternal = card.href.startsWith("http");
              const resolved = resolveCta(card.href);
              const inner = (
                <div className="group w-[240px] sm:w-[270px] h-[270px] sm:h-[296px] rounded-[20px] sm:rounded-[24px] bg-white border border-[#dededc]/90 hover:border-[#bdbcb8] shadow-[0_2px_12px_rgba(25,24,18,0.03)] hover:shadow-[0_12px_28px_rgba(25,24,18,0.08)] p-5 sm:p-6 flex flex-col justify-between transition-all overflow-hidden relative">
                  {/* Top Row: Category Pill + Arrow Up Right Button */}
                  <div className="flex items-center justify-between gap-2 relative z-10">
                    <span className="inline-flex items-center rounded-lg bg-[#f4f4f1] px-2.5 py-1 text-[11.5px] sm:text-[12px] font-medium text-[#42413a]">
                      {card.badge}
                    </span>
                    <span className="size-8 rounded-full bg-[#f4f4f1] group-hover:bg-[#191812] group-hover:text-white text-[#191812] flex items-center justify-center transition-colors">
                      <ArrowUpRight className="size-4" />
                    </span>
                  </div>

                  {/* Clean Memo Icon Tile */}
                  <div className="my-2 flex-1 flex items-center justify-start">
                    <div
                      className={`size-14 rounded-2xl ${card.accent} flex items-center justify-center transition-transform duration-300 group-hover:scale-105`}
                    >
                      <card.Icon className="size-7" />
                    </div>
                  </div>

                  {/* Title & Subtitle */}
                  <div className="space-y-1 relative z-10">
                    <h3 className="text-[17px] sm:text-[18px] font-medium leading-snug text-[#191812] tracking-[-0.01em]">
                      {card.title}
                    </h3>
                    <p className="text-[12.5px] leading-snug text-[#555a6a]">
                      {card.subtitle}
                    </p>
                  </div>
                </div>
              );

              return isExternal ? (
                <a
                  key={card.id}
                  href={resolved}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="snap-start shrink-0 no-underline"
                >
                  {inner}
                </a>
              ) : (
                <Link
                  key={card.id}
                  href={resolved}
                  className="snap-start shrink-0 no-underline"
                >
                  {inner}
                </Link>
              );
            })}
          </div>
        </div>
      </section>
    </div>
  );
}
