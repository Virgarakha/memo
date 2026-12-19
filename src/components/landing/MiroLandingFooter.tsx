"use client";

import React, { useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import { ChevronDown, Globe, ShieldCheck, Sparkles } from "lucide-react";
import MiroBrandLogo from "@/components/brand/MiroBrandLogo";

interface FooterColumn {
  title: string;
  links: { label: string; href: string }[];
}

const FOOTER_COLUMNS: FooterColumn[] = [
  {
    title: "Product",
    links: [
      { label: "Memo Intelligent Canvas", href: "#intelligent-canvas" },
      { label: "AI Visual Flows", href: "#teamwork-ai" },
      { label: "Public Form-to-Board", href: "#get-started" },
      { label: "Live Polls & Word Cloud", href: "#impact" },
      { label: "Visual Diff & History", href: "#teamwork-ai" },
      { label: "Offline-First PWA", href: "/dashboard" },
      { label: "Changelog", href: "https://github.com/Virgarakha/memo/commits" },
    ],
  },
  {
    title: "AI & MCP",
    links: [
      { label: "Memo Sidekick AI", href: "#teamwork-ai" },
      { label: "MCP Agent Bridge", href: "#intelligent-canvas" },
      { label: "Antigravity + Claude + Cursor", href: "#hero" },
      { label: "Make Real Sketch-to-UI", href: "#use-cases" },
      { label: "Meeting-to-Board AI", href: "#teamwork-ai" },
    ],
  },
  {
    title: "Canvas Tools",
    links: [
      { label: "Online Whiteboard", href: "/board/new" },
      { label: "Mermaid Diagrams", href: "/board/new?template=flowchart" },
      { label: "Visual DB Designer (SQL/Prisma)", href: "/board/new?template=flowchart" },
      { label: "Kanban & Gantt Roadmap", href: "/board/new?template=kanban" },
      { label: "Keyboard Mind Maps", href: "/board/new?template=mindmap" },
      { label: "Live KPI & API Cards", href: "/board/new" },
      { label: "Interactive Prototypes", href: "/board/new" },
      { label: "Export Studio (.PPTX/TSX)", href: "/dashboard" },
    ],
  },
  {
    title: "Community",
    links: [
      { label: "Explore Community Hub", href: "/explore" },
      { label: "Starter Templates", href: "#get-started" },
      { label: "GitHub Repository", href: "https://github.com/Virgarakha/memo" },
      { label: "Issue Tracker", href: "https://github.com/Virgarakha/memo/issues" },
      { label: "Discussions", href: "https://github.com/Virgarakha/memo" },
    ],
  },
  {
    title: "Workspace",
    links: [
      { label: "100% Free Forever", href: "/dashboard" },
      { label: "Self-Host on Vercel + Supabase", href: "https://github.com/Virgarakha/memo" },
      { label: "BYOK AI Providers", href: "/dashboard" },
      { label: "Full .memo JSON Backup", href: "/dashboard" },
    ],
  },
  {
    title: "Get Started",
    links: [
      { label: "Open Memo Cloud", href: "/dashboard" },
      { label: "Create Blank Board", href: "/board/new" },
      { label: "Sign In with Google", href: "/login" },
      { label: "Explore Public Templates", href: "/explore" },
    ],
  },
];

const OPEN_SOURCE_BADGES = [
  "FREE FOREVER",
  "REALTIME COLLAB",
  "MCP NATIVE",
  "OFFLINE-FIRST PWA",
];

export default function MiroLandingFooter() {
  const [openAccordion, setOpenAccordion] = useState<string | null>(null);

  return (
    <footer id="footer" className="p-2.5 sm:p-4 text-white">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, amount: 0.08 }}
        transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
        className="bg-[#0d0c07] rounded-[24px] sm:rounded-[32px] px-5 sm:px-10 py-10 sm:py-16"
      >
        <div className="max-w-[1200px] mx-auto">
          {/* Desktop 6-Column Navigation */}
          <nav aria-label="Footer navigation">
            <div className="hidden lg:grid grid-cols-6 gap-x-6 gap-y-8 py-8">
              {FOOTER_COLUMNS.map((col) => (
                <div key={col.title} className="min-w-0">
                  <p className="m-0 mb-4 font-bold text-[14px] leading-5 text-white">
                    {col.title}
                  </p>
                  <ul className="list-none m-0 p-0 space-y-2.5">
                    {col.links.map((lnk) => {
                      const isExt = lnk.href.startsWith("http");
                      return (
                        <li key={lnk.label}>
                          {isExt ? (
                            <a
                              href={lnk.href}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-[13px] leading-[18px] text-white/85 hover:text-white hover:opacity-75 transition-opacity no-underline"
                            >
                              {lnk.label}
                            </a>
                          ) : (
                            <Link
                              href={lnk.href}
                              className="text-[13px] leading-[18px] text-white/85 hover:text-white hover:opacity-75 transition-opacity no-underline"
                            >
                              {lnk.label}
                            </Link>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                </div>
              ))}
            </div>

            {/* Mobile Accordion Navigation */}
            <div className="lg:hidden divide-y divide-[#2a2923] py-4">
              {FOOTER_COLUMNS.map((col) => {
                const expanded = openAccordion === col.title;
                return (
                  <div key={col.title} className="py-3">
                    <button
                      type="button"
                      onClick={() =>
                        setOpenAccordion((prev) =>
                          prev === col.title ? null : col.title
                        )
                      }
                      className="w-full flex items-center justify-between text-left font-bold text-[14px] text-white py-1 cursor-pointer"
                    >
                      <span>{col.title}</span>
                      <ChevronDown
                        className={`size-4 transition-transform ${
                          expanded ? "rotate-180" : ""
                        }`}
                      />
                    </button>
                    <AnimatePresence initial={false}>
                      {expanded ? (
                        <motion.ul
                          initial={{ opacity: 0, height: 0 }}
                          animate={{ opacity: 1, height: "auto" }}
                          exit={{ opacity: 0, height: 0 }}
                          transition={{ duration: 0.18, ease: "easeOut" }}
                          className="overflow-hidden list-none m-0 p-0 pt-2.5 pb-1 space-y-2"
                        >
                          {col.links.map((lnk) => (
                            <li key={lnk.label}>
                              {lnk.href.startsWith("http") ? (
                                <a
                                  href={lnk.href}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="text-[13px] text-white/80 hover:text-white block"
                                >
                                  {lnk.label}
                                </a>
                              ) : (
                                <Link
                                  href={lnk.href}
                                  className="text-[13px] text-white/80 hover:text-white block"
                                >
                                  {lnk.label}
                                </Link>
                              )}
                            </li>
                          ))}
                        </motion.ul>
                      ) : null}
                    </AnimatePresence>
                  </div>
                );
              })}
            </div>
          </nav>

          {/* Platform Trust Badges Row */}
          <div className="py-8 border-t border-[#2a2923] flex flex-col lg:flex-row lg:items-center justify-between gap-6">
            <div className="flex flex-wrap items-center gap-3">
              {OPEN_SOURCE_BADGES.map((badge) => (
                <span
                  key={badge}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#2a2923] bg-[#191812] px-3 py-1.5 text-[11px] font-semibold tracking-[0.04em] text-white/85"
                >
                  <ShieldCheck className="size-3.5 text-[#2dd4bf]" />
                  {badge}
                </span>
              ))}
            </div>

            <div className="flex items-center gap-2 text-[13px] text-white/80">
              <Sparkles className="size-4 text-[#2dd4bf]" />
              <span>Built for open teams at memoco.online</span>
            </div>
          </div>

          {/* Language & Links Row */}
          <div className="py-6 flex flex-wrap items-center justify-between gap-6">
            <div className="flex flex-wrap items-center gap-5">
              <span className="inline-flex items-center gap-1.5 text-[13px] text-white/90">
                <Globe className="size-3.5" />
                <span>English</span>
              </span>

              <div className="flex items-center gap-4 text-white/80 text-[13px]">
                <a
                  href="https://github.com/Virgarakha/memo"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hover:text-white transition-colors"
                >
                  GitHub
                </a>
                <Link
                  href="/explore"
                  className="hover:text-white transition-colors"
                >
                  Explore
                </Link>
                <Link
                  href="/dashboard"
                  className="hover:text-white transition-colors"
                >
                  Workspace
                </Link>
              </div>
            </div>

            <Link
              href="/board/new"
              className="inline-flex items-center justify-center h-9 px-4 rounded-xl bg-[#3859ff] hover:bg-[#314cd9] text-white text-[13px] font-semibold transition-colors"
            >
              Launch Memo Free →
            </Link>
          </div>

          <hr className="m-0 h-px border-0 bg-[#2a2923]" />

          {/* Bottom Legal & Memo Origami Bird Mark Row */}
          <div className="pt-6 flex flex-wrap items-center justify-between gap-6 text-[13px] leading-[18px]">
            <div className="flex items-center gap-3">
              <MiroBrandLogo size="sm" showWordmark={false} />
              <p className="m-0 text-white/90 font-medium">
                Memo © 2026 · memoco.online
              </p>
            </div>

            <div className="flex flex-wrap gap-x-6 gap-y-2 text-white/80">
              <a
                href="https://github.com/Virgarakha/memo"
                target="_blank"
                rel="noopener noreferrer"
                className="hover:text-white transition-opacity no-underline"
              >
                License
              </a>
              <Link
                href="/login"
                className="hover:text-white transition-opacity no-underline"
              >
                Terms
              </Link>
              <Link
                href="/login"
                className="hover:text-white transition-opacity no-underline"
              >
                Privacy
              </Link>
            </div>
          </div>
        </div>
      </motion.div>
    </footer>
  );
}
