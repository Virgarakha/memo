"use client";

import React, { useRef } from "react";
import Link from "next/link";
import { motion } from "motion/react";
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  Check,
  Maximize2,
  Mic,
  MoreVertical,
  Play,
  Sparkles,
} from "lucide-react";

const SCALE_FACTS = [
  { value: "25+", label: "native canvas widgets, formats & diagrams" },
  { value: "$0", label: "per seat — free forever with zero paywalls" },
  { value: "5", label: "canvas themes, live voice huddle & offline PWA" },
];

const CANVAS_CAROUSEL_ITEMS = [
  {
    id: "canvas",
    badge: "Canvas Engine",
    title: "Frames, layers, and five canvas themes",
    description:
      "Organize sprawling boards with Figma-style nested frames, saved camera bookmarks, and instant switching between Paper, Obsidian, and Blueprint.",
    href: "/board/new",
  },
  {
    id: "diagrams",
    badge: "Diagrams & SQL",
    title: "Mermaid flows and two-way SQL ERDs",
    description:
      "Draw flowcharts, model relational tables visually, and export clean PostgreSQL DDL, Prisma, or Drizzle schemas directly from your board.",
    href: "/board/new?template=flowchart",
  },
  {
    id: "mcp",
    badge: "Native MCP",
    title: "Connect Antigravity, Claude, and Cursor",
    description:
      "Generate a personal token and let your coding agent inspect boards, draw architecture diagrams, or create sprint specs over HTTP MCP.",
    href: "/dashboard",
  },
  {
    id: "embed",
    badge: "Forms & Embeds",
    title: "Public intake forms and single-frame embeds",
    description:
      "Collect cards without login via /form links, run QR audience polls, or embed one isolated frame (?frame=) into Notion, Linear, or docs.",
    href: "/dashboard",
  },
] as const;

const GETTING_STARTED_CARDS = [
  {
    id: "workspace-free",
    badge: "Free Forever",
    title: "Use free on memoco.online",
    subtitle: "Unlimited boards, live collaboration, and full .memo backups.",
    href: "/dashboard",
  },
  {
    id: "templates",
    badge: "Templates",
    title: "Start from a ready layout",
    subtitle: "Flowcharts, Kanban sprints, retros, and mind maps built in.",
    href: "/board/new?template=brainstorm",
  },
  {
    id: "explore",
    badge: "Community",
    title: "Explore public Memo boards",
    subtitle: "Clone workflows and templates shared by other makers.",
    href: "/explore",
  },
  {
    id: "forms",
    badge: "Intake Forms",
    title: "Collect ideas via public link",
    subtitle: "Turn any frame into a zero-login form or QR dropbox.",
    href: "/board/new",
  },
  {
    id: "db-designer",
    badge: "DB Studio",
    title: "Visual SQL & Prisma ERD",
    subtitle: "Design database tables visually and export production code.",
    href: "/board/new?template=flowchart",
  },
  {
    id: "export",
    badge: "Export Studio",
    title: "Ship decks, code & backups",
    subtitle: "Export to .PPTX, React TSX, Markdown, SVG, or .memo JSON.",
    href: "/dashboard",
  },
] as const;

function CanvasFeatureArtwork({ id }: { id: string }) {
  if (id === "canvas") {
    return (
      <div className="w-full h-full flex flex-col justify-between gap-3">
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-medium text-[#555a6a]">
            Frame · Q4 Workspace
          </span>
          <div className="flex items-center gap-1.5">
            {["#fbfaf7", "#141418", "#0f2942", "#f5efe0", "#09090b"].map(
              (hex, i) => (
                <span
                  key={hex}
                  style={{ backgroundColor: hex }}
                  className={`size-4 rounded-full border ${
                    i === 0
                      ? "border-[#3859ff] ring-2 ring-[#3859ff]/20"
                      : "border-[#d8d8d2]"
                  }`}
                />
              )
            )}
          </div>
        </div>
        <div className="grid grid-cols-12 gap-2.5 flex-1">
          <div className="col-span-4 rounded-xl bg-white border border-[#e6e5e0] p-2.5 space-y-1.5 text-[10.5px]">
            <p className="font-semibold text-[#191812] text-[10px] uppercase tracking-wider text-[#6c6b65]">
              Layers
            </p>
            {["Frame 01", "  Sprint Table", "  Brief Doc", "Frame 02"].map(
              (layer, idx) => (
                <div
                  key={layer}
                  className={`px-2 py-1 rounded-md truncate ${
                    idx === 0
                      ? "bg-[#eef2ff] text-[#3859ff] font-semibold"
                      : "text-[#42413a]"
                  }`}
                >
                  {layer}
                </div>
              )
            )}
          </div>
          <div className="col-span-8 rounded-xl bg-white border border-[#3859ff]/40 p-3 flex flex-col justify-between relative">
            <span className="text-[10px] font-semibold text-[#3859ff]">
              Frame 01 · Auto-layout
            </span>
            <div className="grid grid-cols-2 gap-2 my-2">
              <div className="h-14 rounded-lg bg-[#fff5b8] border border-[#ebd97e] p-2 text-[10px] font-medium text-[#191812]">
                Crop covers 16:9
              </div>
              <div className="h-14 rounded-lg bg-[#e8f5ee] border border-[#c3e6d3] p-2 text-[10px] font-medium text-[#191812]">
                Saved camera views
              </div>
            </div>
            <div className="flex items-center justify-between text-[10px] text-[#6c6b65]">
              <span>Padding 24px · R16</span>
              <span>Synced</span>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (id === "diagrams") {
    return (
      <div className="w-full h-full flex flex-col justify-between gap-3">
        <div className="flex items-center justify-between text-[11px] text-[#555a6a]">
          <span className="font-medium">Visual DB Designer</span>
          <span className="font-mono text-[10px] px-2 py-0.5 rounded bg-white border border-[#e4e4e0] text-[#191812]">
            SQL · Prisma · Drizzle
          </span>
        </div>
        <div className="grid grid-cols-2 gap-4 items-center flex-1 relative">
          <div className="rounded-xl bg-white border border-[#dfded8] p-3 space-y-1.5 shadow-2xs">
            <p className="font-mono text-[11px] font-semibold text-[#191812] pb-1.5 border-b border-[#f0efe9]">
              boards
            </p>
            <div className="font-mono text-[10px] space-y-1 text-[#555a6a]">
              <div className="flex justify-between">
                <span className="text-[#191812] font-medium">id</span>
                <span>uuid PK</span>
              </div>
              <div className="flex justify-between">
                <span>title</span>
                <span>text</span>
              </div>
              <div className="flex justify-between">
                <span>camera_views</span>
                <span>jsonb</span>
              </div>
            </div>
          </div>

          <div className="rounded-xl bg-white border border-[#dfded8] p-3 space-y-1.5 shadow-2xs">
            <p className="font-mono text-[11px] font-semibold text-[#191812] pb-1.5 border-b border-[#f0efe9]">
              board_widgets
            </p>
            <div className="font-mono text-[10px] space-y-1 text-[#555a6a]">
              <div className="flex justify-between">
                <span className="text-[#191812] font-medium">id</span>
                <span>uuid PK</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#3859ff]">board_id</span>
                <span>FK → boards</span>
              </div>
              <div className="flex justify-between">
                <span>type</span>
                <span>text</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (id === "mcp") {
    return (
      <div className="w-full h-full flex flex-col justify-between gap-3">
        <div className="flex items-center justify-between text-[11px] text-[#555a6a]">
          <span className="font-mono">mcp_config.json</span>
          <span className="inline-flex items-center gap-1.5 text-[10.5px] font-medium text-[#0f766e]">
            <span className="size-1.5 rounded-full bg-[#14b8a6]" />
            HTTP MCP live
          </span>
        </div>
        <div className="rounded-xl bg-[#191812] text-[#f4f4f1] p-3.5 font-mono text-[10.5px] leading-[1.6] overflow-hidden flex-1 flex flex-col justify-center">
          <p className="text-[#9e9d96]">{"// Antigravity · Claude · Cursor"}</p>
          <p>{`{ "memo-canvas": {`}</p>
          <p className="pl-3 text-[#fde050]">{`"serverUrl": "https://memoco.online/api/mcp"`}</p>
          <p>{`} }`}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="w-full h-full flex flex-col justify-between gap-3">
      <div className="flex items-center justify-between text-[11px] text-[#555a6a]">
        <span className="font-medium">Live Poll &amp; Single-Frame Embed</span>
        <span className="font-mono text-[10px] text-[#3859ff]">
          /embed?frame=01
        </span>
      </div>
      <div className="rounded-xl bg-white border border-[#e4e4e0] p-3.5 space-y-2.5 flex-1 flex flex-col justify-center">
        {[
          { label: "PDF page drop importer", pct: "72%", w: "w-[72%]", bg: "bg-[#3859ff]" },
          { label: "AI affinity clustering", pct: "54%", w: "w-[54%]", bg: "bg-[#0f766e]" },
          { label: "Dark canvas themes", pct: "41%", w: "w-[41%]", bg: "bg-[#191812]" },
        ].map((bar) => (
          <div key={bar.label} className="space-y-1">
            <div className="flex justify-between text-[10.5px] font-medium text-[#191812]">
              <span>{bar.label}</span>
              <span className="text-[#6c6b65] tabular-nums">{bar.pct}</span>
            </div>
            <div className="h-2 rounded-full bg-[#f2f1ed] overflow-hidden">
              <div className={`h-full rounded-full ${bar.w} ${bar.bg}`} />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function ResourceSchematic({ id }: { id: string }) {
  if (id === "workspace-free") {
    return (
      <div className="w-full h-24 rounded-xl bg-[#fbfaf7] border border-[#ecebe6] p-3 flex flex-col justify-between font-mono text-[10px] text-[#555a6a]">
        <div className="flex items-center justify-between">
          <span className="text-[#191812] font-semibold">Unlimited Boards</span>
          <span className="text-[#0f766e]">$0 / seat</span>
        </div>
        <div className="space-y-1">
          <div className="h-1.5 w-3/4 rounded-full bg-[#dededc]" />
          <div className="h-1.5 w-1/2 rounded-full bg-[#e8e7e2]" />
        </div>
        <span className="text-[9.5px] text-[#8a8983]">memoco.online</span>
      </div>
    );
  }
  if (id === "templates") {
    return (
      <div className="w-full h-24 rounded-xl bg-[#fbfaf7] border border-[#ecebe6] p-3 grid grid-cols-3 gap-2 items-center">
        <div className="h-12 rounded-md bg-[#fff5b8] border border-[#ead980]" />
        <div className="h-12 rounded-md bg-[#eaf6f2] border border-[#c3e6d3]" />
        <div className="h-12 rounded-md bg-[#eef2ff] border border-[#cfd9ff]" />
      </div>
    );
  }
  if (id === "explore") {
    return (
      <div className="w-full h-24 rounded-xl bg-[#fbfaf7] border border-[#ecebe6] p-3 grid grid-cols-2 gap-2">
        <div className="rounded-lg bg-white border border-[#e6e5e0] p-2 flex flex-col justify-between">
          <div className="h-1.5 w-10 rounded bg-[#191812]/70" />
          <div className="flex gap-1">
            <span className="size-3 rounded-sm bg-[#fde050]" />
            <span className="size-3 rounded-sm bg-[#e0e2e8]" />
          </div>
        </div>
        <div className="rounded-lg bg-white border border-[#e6e5e0] p-2 flex flex-col justify-between">
          <div className="h-1.5 w-8 rounded bg-[#3859ff]/70" />
          <div className="flex gap-1">
            <span className="size-3 rounded-sm bg-[#d1f7ea]" />
            <span className="size-3 rounded-sm bg-[#eef2ff]" />
          </div>
        </div>
      </div>
    );
  }
  if (id === "forms") {
    return (
      <div className="w-full h-24 rounded-xl bg-[#fbfaf7] border border-[#ecebe6] p-3 flex flex-col justify-center gap-2">
        <div className="h-5 rounded-md bg-white border border-[#dededc] px-2 flex items-center text-[9.5px] text-[#8a8983]">
          Idea title...
        </div>
        <div className="flex items-center justify-between gap-2">
          <div className="h-5 flex-1 rounded-md bg-white border border-[#dededc]" />
          <span className="h-5 px-2.5 rounded-md bg-[#191812] text-white text-[9.5px] flex items-center font-medium">
            Submit
          </span>
        </div>
      </div>
    );
  }
  if (id === "db-designer") {
    return (
      <div className="w-full h-24 rounded-xl bg-[#fbfaf7] border border-[#ecebe6] p-3 flex items-center justify-between gap-2 font-mono text-[9px]">
        <div className="flex-1 rounded-md bg-white border border-[#dededc] p-1.5 space-y-1">
          <div className="font-semibold text-[#191812]">users</div>
          <div className="text-[#8a8983]">id uuid</div>
        </div>
        <span className="text-[#8a8983]">→</span>
        <div className="flex-1 rounded-md bg-white border border-[#dededc] p-1.5 space-y-1">
          <div className="font-semibold text-[#191812]">boards</div>
          <div className="text-[#3859ff]">owner_id</div>
        </div>
      </div>
    );
  }
  return (
    <div className="w-full h-24 rounded-xl bg-[#fbfaf7] border border-[#ecebe6] p-3 flex items-center justify-center gap-2 font-mono text-[10px]">
      {[".PPTX", ".TSX", ".SVG"].map((ext) => (
        <span
          key={ext}
          className="px-2 py-1 rounded-md bg-white border border-[#dededc] text-[#191812] font-medium"
        >
          {ext}
        </span>
      ))}
    </div>
  );
}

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
      {/* 1. Warm Editorial Craft Pillars (No dark AI-slop gradients!) */}
      <section
        id="impact"
        className="relative w-full py-12 sm:py-24 px-3.5 sm:px-8 flex flex-col items-center overflow-hidden"
      >
        <div className="relative w-full max-w-[1160px] flex flex-col items-center">
          {/* Subtle Floating Collaborator & Sidekick Pills on Desktop */}
          <motion.div
            initial={{ opacity: 0, x: -16 }}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={{ once: true, amount: 0.2 }}
            transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
            className="hidden lg:inline-flex items-center gap-1.5 rounded-full bg-white pl-1.5 pr-3 py-1 shadow-[0_4px_14px_rgba(0,0,0,0.06)] border border-[#dededc] absolute left-4 top-2 animate-miro-float-slow"
          >
            <span className="size-6 rounded-full bg-[#0f766e] text-white text-[10px] font-bold flex items-center justify-center">
              A
            </span>
            <span className="text-[12.5px] font-medium text-[#191812]">
              Aida
            </span>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, x: 16 }}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={{ once: true, amount: 0.2 }}
            transition={{ duration: 0.45, delay: 0.08, ease: [0.22, 1, 0.36, 1] }}
            className="hidden lg:inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1.5 shadow-[0_4px_14px_rgba(0,0,0,0.06)] border border-[#dededc] absolute right-6 top-6 animate-miro-float-alt"
          >
            <Sparkles className="size-3.5 text-[#3859ff]" />
            <span className="text-[12.5px] font-medium text-[#191812]">
              Memo Sidekick
            </span>
          </motion.div>

          <motion.h2
            initial={{ opacity: 0, y: 18 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.2 }}
            transition={{ duration: 0.48, ease: [0.22, 1, 0.36, 1] }}
            className="font-miro-apris text-[30px] min-[390px]:text-[34px] sm:text-[46px] leading-[1.08] tracking-[-0.02em] text-[#191812] text-center max-w-[740px] text-balance"
          >
            Built to move ideas from rough notes to shipped software
          </motion.h2>

          <motion.p
            initial={{ opacity: 0, y: 14 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.2 }}
            transition={{ duration: 0.45, delay: 0.08, ease: [0.22, 1, 0.36, 1] }}
            className="mt-3.5 sm:mt-4 text-[15px] sm:text-[17.5px] leading-[1.5] text-[#555a6a] text-center max-w-[540px]"
          >
            One shared visual space for product teams, designers, engineers, and
            the AI agents they work with.
          </motion.p>

          {/* 3 Warm Tactile Miro-Editorial Showcase Cards */}
          <div className="mt-9 sm:mt-12 w-full max-w-[1040px] flex md:grid md:grid-cols-3 gap-4 sm:gap-6 overflow-x-auto md:overflow-visible miro-no-scrollbar snap-x snap-mandatory pb-2 md:pb-0">
            {/* Card 1: Warm Butter Paper — AI Affinity Clustering */}
            <motion.div
              initial={{ opacity: 0, y: 22 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.12 }}
              transition={{ duration: 0.45, delay: 0.04, ease: [0.22, 1, 0.36, 1] }}
              whileHover={{ y: -4 }}
              className="snap-center shrink-0 w-[82vw] max-w-[320px] md:w-auto md:max-w-none rounded-[24px] bg-[#fff9e3] border border-[#efe2ad] p-6 flex flex-col justify-between min-h-[340px] sm:min-h-[372px] transition-shadow hover:shadow-[0_14px_30px_rgba(25,24,18,0.06)]"
            >
              <div className="rounded-2xl bg-white/95 border border-[#ece6cf] p-3.5 shadow-[0_4px_14px_rgba(25,24,18,0.04)] space-y-2">
                <div className="flex items-center justify-between text-[10.5px] font-semibold text-[#555a6a]">
                  <span>Theme Frame · Onboarding</span>
                  <span className="text-[#0f766e]">Clustered</span>
                </div>
                <div className="grid grid-cols-2 gap-1.5 text-[10px]">
                  <div className="p-2 rounded-lg bg-[#fff4b3] text-[#191812] font-medium">
                    Keep shared boards saved
                  </div>
                  <div className="p-2 rounded-lg bg-[#e6f7ef] text-[#191812] font-medium">
                    16:9 cover cropper
                  </div>
                </div>
                <div className="pt-1.5 border-t border-[#f2efe4] flex items-center gap-1.5 text-[10.5px] text-[#42413a]">
                  <Check className="size-3 text-[#0f766e]" />
                  <span>Executive synthesis doc created</span>
                </div>
              </div>

              <div className="mt-6 space-y-1.5">
                <p className="text-[11.5px] font-semibold uppercase tracking-[0.06em] text-[#7a6416]">
                  Affinity Synthesis
                </p>
                <h3 className="font-miro-apris text-[25px] leading-[1.15] text-[#191812]">
                  Turn messy stickies into clear next steps
                </h3>
                <p className="text-[13.5px] leading-[1.5] text-[#4c4a42]">
                  Select brainstorm notes and group them into themed frames plus
                  an actionable checklist in one click.
                </p>
              </div>
            </motion.div>

            {/* Card 2: Soft Periwinkle Paper — Native MCP Server */}
            <motion.div
              initial={{ opacity: 0, y: 22 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.12 }}
              transition={{ duration: 0.45, delay: 0.12, ease: [0.22, 1, 0.36, 1] }}
              whileHover={{ y: -4 }}
              className="snap-center shrink-0 w-[82vw] max-w-[320px] md:w-auto md:max-w-none rounded-[24px] bg-[#eef3ff] border border-[#d6e0ff] p-6 flex flex-col justify-between min-h-[340px] sm:min-h-[372px] transition-shadow hover:shadow-[0_14px_30px_rgba(25,24,18,0.06)]"
            >
              <div className="rounded-2xl bg-white/95 border border-[#dce4fa] p-3.5 shadow-[0_4px_14px_rgba(25,24,18,0.04)] space-y-2">
                <div className="flex items-center justify-between text-[10.5px] font-semibold text-[#555a6a]">
                  <span className="font-mono text-[#3859ff]">memo-canvas</span>
                  <span className="text-[10px] text-[#6c6b65]">MCP</span>
                </div>
                <div className="space-y-1.5 font-mono text-[10px] text-[#191812]">
                  <div className="px-2.5 py-1.5 rounded-lg bg-[#f6f8ff] border border-[#e3e9ff] truncate">
                    memo_create_diagram_from_mermaid()
                  </div>
                  <div className="px-2.5 py-1.5 rounded-lg bg-[#f6f8ff] border border-[#e3e9ff] truncate">
                    memo_create_erd_from_sql()
                  </div>
                </div>
              </div>

              <div className="mt-6 space-y-1.5">
                <p className="text-[11.5px] font-semibold uppercase tracking-[0.06em] text-[#314cd9]">
                  Model Context Protocol
                </p>
                <h3 className="font-miro-apris text-[25px] leading-[1.15] text-[#191812]">
                  Let your coding agents draw live on canvas
                </h3>
                <p className="text-[13.5px] leading-[1.5] text-[#454a5c]">
                  Connect Antigravity, Claude Code, Cursor, or Codex directly to
                  inspect boards and generate diagrams.
                </p>
              </div>
            </motion.div>

            {/* Card 3: Soft Eucalyptus Paper — Free Forever & Portable */}
            <motion.div
              initial={{ opacity: 0, y: 22 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.12 }}
              transition={{ duration: 0.45, delay: 0.2, ease: [0.22, 1, 0.36, 1] }}
              whileHover={{ y: -4 }}
              className="snap-center shrink-0 w-[82vw] max-w-[320px] md:w-auto md:max-w-none rounded-[24px] bg-[#eaf6f2] border border-[#cce7dd] p-6 flex flex-col justify-between min-h-[340px] sm:min-h-[372px] transition-shadow hover:shadow-[0_14px_30px_rgba(25,24,18,0.06)]"
            >
              <div className="rounded-2xl bg-white/95 border border-[#d6ebe3] p-3.5 shadow-[0_4px_14px_rgba(25,24,18,0.04)] space-y-2">
                <div className="flex items-center justify-between text-[10.5px] font-semibold text-[#555a6a]">
                  <span>Workspace Freedom</span>
                  <span className="text-[#0f766e]">Free</span>
                </div>
                <div className="grid grid-cols-2 gap-1.5 text-[10.5px]">
                  <div className="px-2.5 py-2 rounded-lg bg-[#f4fbf8] border border-[#d8eee6]">
                    <span className="block font-semibold text-[#191812]">
                      Unlimited
                    </span>
                    <span className="text-[#6c6b65] text-[9.5px]">
                      boards &amp; guests
                    </span>
                  </div>
                  <div className="px-2.5 py-2 rounded-lg bg-[#f4fbf8] border border-[#d8eee6]">
                    <span className="block font-semibold text-[#191812]">
                      Offline PWA
                    </span>
                    <span className="text-[#6c6b65] text-[9.5px]">
                      + .memo backup
                    </span>
                  </div>
                </div>
              </div>

              <div className="mt-6 space-y-1.5">
                <p className="text-[11.5px] font-semibold uppercase tracking-[0.06em] text-[#0f766e]">
                  Free Forever
                </p>
                <h3 className="font-miro-apris text-[25px] leading-[1.15] text-[#191812]">
                  Zero seat tax, portable backups anytime
                </h3>
                <p className="text-[13.5px] leading-[1.5] text-[#3f524c]">
                  Create unlimited boards on memoco.online with offline PWA sync
                  and full .memo workspace exports.
                </p>
              </div>
            </motion.div>
          </div>

          {/* 3 Clean Factual Scale Numbers */}
          <div className="mt-10 sm:mt-14 pt-4 sm:pt-6 w-full max-w-[820px] grid grid-cols-1 min-[480px]:grid-cols-3 gap-6 sm:gap-8 text-center">
            {SCALE_FACTS.map((fact, idx) => (
              <motion.div
                key={fact.value}
                initial={{ opacity: 0, y: 16 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.2 }}
                transition={{ duration: 0.42, delay: idx * 0.08, ease: [0.22, 1, 0.36, 1] }}
                className="flex flex-col items-center"
              >
                <p className="font-miro-apris text-[38px] sm:text-[52px] leading-none text-[#191812]">
                  {fact.value}
                </p>
                <p className="mt-2 text-[13.5px] sm:text-[14.5px] text-[#555a6a]">
                  {fact.label}
                </p>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* 2. Experience the Memo Canvas (Miro-Style Horizontal White Canvas Window) */}
      <section
        id="intelligent-canvas"
        className="w-full py-10 sm:py-20 px-2.5 sm:px-6"
      >
        <motion.div
          initial={{ opacity: 0, y: 24 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.1 }}
          transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
          className="max-w-[1320px] mx-auto rounded-[24px] sm:rounded-[32px] bg-white border border-[#dededc]/80 shadow-[0_8px_30px_rgba(25,24,18,0.04)] p-4 sm:p-10 overflow-hidden"
        >
          {/* Canvas Frame Top Bar */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3.5 sm:gap-4 pb-5 sm:pb-7 border-b border-[#eeeeeb]">
            <div className="flex flex-wrap items-center justify-between sm:justify-start gap-2.5 sm:gap-3">
              <h2 className="font-miro-roobert text-[23px] sm:text-[34px] font-normal tracking-[-0.02em] leading-[1.15] text-[#191812]">
                Experience the Memo Canvas
              </h2>

              <div className="inline-flex items-center gap-2 rounded-xl border border-[#e0e2e8] bg-[#fafafc] px-2.5 sm:px-3 py-1.5 shadow-2xs shrink-0">
                <span className="size-2.5 rounded-full bg-[#0f766e]" />
                <span className="text-[12.5px] sm:text-[13px] font-medium text-[#1c1c1e]">
                  Memo Slides
                </span>
                <span className="h-3.5 w-px bg-[#e0e2e8]" />
                <Play className="size-3 text-[#656b81] fill-[#656b81]" />
                <Maximize2 className="size-3 text-[#656b81]" />
                <MoreVertical className="size-3 text-[#656b81]" />
              </div>
            </div>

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

          {/* 4 Bespoke Miniature Canvas Showcase Cards */}
          <div
            ref={canvasTrackRef}
            className="mt-6 sm:mt-8 flex items-stretch gap-4 sm:gap-6 overflow-x-auto miro-no-scrollbar snap-x snap-mandatory pb-2"
          >
            {CANVAS_CAROUSEL_ITEMS.map((card, idx) => (
              <motion.div
                key={card.id}
                initial={{ opacity: 0, y: 18 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.12 }}
                transition={{ duration: 0.42, delay: idx * 0.07, ease: [0.22, 1, 0.36, 1] }}
                className="snap-start shrink-0 w-[calc(100vw-56px)] max-w-[440px] sm:max-w-none sm:w-[480px] lg:w-[540px] flex flex-col gap-3.5 sm:gap-4"
              >
                <motion.div
                  whileHover={{ y: -3 }}
                  transition={{ duration: 0.18 }}
                  className="w-full rounded-[18px] sm:rounded-[22px] bg-[#fbfaf7] border border-[#e6e5e0] p-5 sm:p-6 min-h-[235px] sm:min-h-[255px] flex"
                  style={{
                    backgroundImage:
                      "radial-gradient(rgba(25,24,18,0.11) 1px, transparent 1px)",
                    backgroundSize: "18px 18px",
                  }}
                >
                  <CanvasFeatureArtwork id={card.id} />
                </motion.div>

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
              </motion.div>
            ))}
          </div>
        </motion.div>
      </section>

      {/* 3. Warm Charcoal Editorial Spotlight (Cohesive Dark Canvas Stage, zero rainbow icon soup) */}
      <section id="teamwork-ai" className="w-full px-2.5 sm:px-4 py-4 sm:py-6">
        <motion.div
          initial={{ opacity: 0, y: 24 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.12 }}
          transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
          className="relative w-full max-w-[1360px] mx-auto rounded-[24px] sm:rounded-[32px] bg-[#191812] text-white py-12 sm:py-24 px-4 sm:px-12 overflow-hidden flex flex-col items-center text-center"
          style={{
            backgroundImage:
              "radial-gradient(rgba(255, 255, 255, 0.1) 1px, transparent 1px)",
            backgroundSize: "22px 22px",
          }}
        >
          <div className="relative z-10 max-w-[700px] flex flex-col items-center">
            <h2 className="font-miro-apris text-[32px] sm:text-[50px] leading-[1.08] text-white text-balance">
              Present, huddle, and drop files right onto your board
            </h2>
            <p className="mt-3.5 sm:mt-4 text-[15px] sm:text-[18px] leading-[1.5] text-[#bdbcb8] max-w-[540px]">
              Turn any chain of frames into a synced team presentation, talk
              live via WebRTC audio, or drop PDFs and Excalidraw files directly
              into your canvas.
            </p>
            <div className="mt-6 sm:mt-7 flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 w-full sm:w-auto">
              <Link
                href={isLoggedIn ? "/dashboard" : "/login?mode=signup"}
                className="inline-flex items-center justify-center h-11 px-5 rounded-xl bg-white hover:bg-[#f4f4f1] text-[#191812] text-[14.5px] font-medium transition-colors"
              >
                Open Memo Workspace
              </Link>
              <a
                href="https://github.com/Virgarakha/memo"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center h-11 px-5 rounded-xl bg-white/8 hover:bg-white/14 border border-white/14 text-white text-[14.5px] font-medium transition-colors"
              >
                View source on GitHub ↗
              </a>
            </div>
          </div>

          {/* Cohesive Dark Obsidian Canvas Preview Stage */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.15 }}
            transition={{ duration: 0.48, delay: 0.1, ease: [0.22, 1, 0.36, 1] }}
            className="relative z-10 mt-10 sm:mt-14 w-full max-w-[960px] rounded-[20px] bg-[#21201a] border border-white/12 p-4 sm:p-6 text-left shadow-[0_24px_60px_rgba(0,0,0,0.45)]"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 pb-4 mb-5 border-b border-white/10 text-[12px]">
              <div className="flex items-center gap-2">
                <span className="size-2 rounded-full bg-[#14b8a6]" />
                <span className="font-medium text-white">
                  Obsidian Canvas · Keynote Present &amp; Live Huddle
                </span>
              </div>
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/8 border border-white/12 text-[11.5px] text-[#e6e5e0]">
                <Mic className="size-3.5 text-[#14b8a6]" />
                <span>3 in voice huddle</span>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <motion.div
                whileHover={{ y: -3 }}
                transition={{ duration: 0.18 }}
                className="rounded-xl bg-[#191812] border border-white/10 p-4 space-y-2"
              >
                <span className="font-mono text-[10.5px] text-[#a4a39e]">
                  01 · MULTI-FILE DROP
                </span>
                <p className="text-[14.5px] font-medium text-white">
                  PDF, Markdown, CSV &amp; Excalidraw
                </p>
                <p className="text-[12.5px] leading-relaxed text-[#bdbcb8]">
                  Drop a multi-page PDF to split every page into annotatable
                  cards, or drop .excalidraw drawings to keep editing natively.
                </p>
              </motion.div>

              <motion.div
                whileHover={{ y: -3 }}
                transition={{ duration: 0.18 }}
                className="rounded-xl bg-[#191812] border border-white/10 p-4 space-y-2"
              >
                <span className="font-mono text-[10.5px] text-[#a4a39e]">
                  02 · TEAM PRESENTATIONS
                </span>
                <p className="text-[14.5px] font-medium text-white">
                  Slide flow arrows &amp; live sync
                </p>
                <p className="text-[12.5px] leading-relaxed text-[#bdbcb8]">
                  Link frames in any sequence, present full-screen in pure
                  black, and keep remote teammates synced slide by slide.
                </p>
              </motion.div>

              <motion.div
                whileHover={{ y: -3 }}
                transition={{ duration: 0.18 }}
                className="rounded-xl bg-[#191812] border border-white/10 p-4 space-y-2"
              >
                <span className="font-mono text-[10.5px] text-[#a4a39e]">
                  03 · VERSION DIFF &amp; INBOX
                </span>
                <p className="text-[14.5px] font-medium text-white">
                  Visual diff &amp; cross-board tasks
                </p>
                <p className="text-[12.5px] leading-relaxed text-[#bdbcb8]">
                  Cherry-pick past objects from snapshot diffs and jump straight
                  to open @mentions or Kanban cards from your dashboard.
                </p>
              </motion.div>
            </div>
          </motion.div>
        </motion.div>
      </section>

      {/* 4. "Start building with Memo" 6-Card Editorial Carousel */}
      <section
        id="get-started"
        className="w-full py-12 sm:py-20 px-3.5 sm:px-8 overflow-hidden"
      >
        <div className="max-w-[1200px] mx-auto">
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.2 }}
            transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
            className="flex items-center justify-between gap-3 mb-6 sm:mb-8"
          >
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
          </motion.div>

          <div
            ref={resourceTrackRef}
            className="flex items-stretch gap-3.5 sm:gap-5 overflow-x-auto miro-no-scrollbar snap-x snap-mandatory pb-4"
          >
            {GETTING_STARTED_CARDS.map((card, idx) => {
              const isExternal = card.href.startsWith("http");
              const resolved = resolveCta(card.href);
              const inner = (
                <motion.div
                  initial={{ opacity: 0, y: 18 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.12 }}
                  transition={{ duration: 0.4, delay: Math.min(idx * 0.05, 0.25), ease: [0.22, 1, 0.36, 1] }}
                  whileHover={{ y: -4 }}
                  className="group w-[248px] sm:w-[274px] h-[278px] sm:h-[296px] rounded-[20px] sm:rounded-[24px] bg-white border border-[#dededc]/90 hover:border-[#bdbcb8] shadow-[0_2px_12px_rgba(25,24,18,0.03)] hover:shadow-[0_12px_28px_rgba(25,24,18,0.08)] p-5 sm:p-6 flex flex-col justify-between transition-shadow overflow-hidden relative"
                >
                  <div className="flex items-center justify-between gap-2 relative z-10">
                    <span className="inline-flex items-center rounded-lg bg-[#f4f4f1] px-2.5 py-1 text-[11.5px] sm:text-[12px] font-medium text-[#42413a]">
                      {card.badge}
                    </span>
                    <span className="size-8 rounded-full bg-[#f4f4f1] group-hover:bg-[#191812] group-hover:text-white text-[#191812] flex items-center justify-center transition-colors">
                      <ArrowUpRight className="size-4" />
                    </span>
                  </div>

                  {/* Minimal Bespoke Drafting Schematic */}
                  <div className="my-3">
                    <ResourceSchematic id={card.id} />
                  </div>

                  <div className="space-y-1 relative z-10">
                    <h3 className="text-[17px] sm:text-[18px] font-medium leading-snug text-[#191812] tracking-[-0.01em]">
                      {card.title}
                    </h3>
                    <p className="text-[12.5px] leading-snug text-[#555a6a]">
                      {card.subtitle}
                    </p>
                  </div>
                </motion.div>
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
