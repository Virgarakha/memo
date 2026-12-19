"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import { ChevronDown, Menu, X } from "lucide-react";
import MiroBrandLogo from "@/components/brand/MiroBrandLogo";

interface NavColumn {
  heading: string;
  items: { label: string; href: string }[];
}

const MEGA_MENUS: Record<string, NavColumn[]> = {
  Product: [
    {
      heading: "Core Workspace",
      items: [
        { label: "Memo Intelligent Canvas", href: "#intelligent-canvas" },
        { label: "AI Visual Flows", href: "#use-cases" },
        { label: "Prototypes & UI Sandbox", href: "#use-cases" },
        { label: "Mermaid Diagrams & Focus", href: "/board/new?template=flowchart" },
        { label: "Live Polls & Word Cloud", href: "#impact" },
      ],
    },
    {
      heading: "Platform & AI",
      items: [
        { label: "Memo Sidekick AI", href: "#teamwork-ai" },
        { label: "MCP Agent Bridge", href: "#intelligent-canvas" },
        { label: "Visual DB Designer (SQL/Prisma)", href: "#intelligent-canvas" },
        { label: "Public Form-to-Board", href: "#get-started" },
        { label: "Live KPI & API Cards", href: "#intelligent-canvas" },
        { label: "Visual Diff & Version History", href: "#teamwork-ai" },
        { label: "Webhooks & GitHub Sync", href: "#intelligent-canvas" },
      ],
    },
    {
      heading: "Canvas Formats",
      items: [
        { label: "Infinite Whiteboard", href: "/board/new" },
        { label: "Flowcharts & ERDs", href: "/board/new?template=flowchart" },
        { label: "Kanban & Sprint Boards", href: "/board/new?template=kanban" },
        { label: "Gantt Roadmaps", href: "/board/new?template=roadmap" },
        { label: "Talktrack & Slide Flows", href: "#teamwork-ai" },
        { label: "Formula Tables & Charts", href: "/board/new" },
        { label: "Structured Docs", href: "/board/new" },
        { label: "Native Mind Maps", href: "/board/new?template=mindmap" },
      ],
    },
  ],
  "Use Cases": [
    {
      heading: "Start Fast",
      items: [
        { label: "Community Explore Hub", href: "/explore" },
        { label: "Starter Templates", href: "#get-started" },
      ],
    },
    {
      heading: "Collaboration",
      items: [
        { label: "Architecture Diagramming", href: "#use-cases" },
        { label: "Facilitated Workshops", href: "#use-cases" },
        { label: "Brainstorming & Dot-Voting", href: "/board/new?template=brainstorm" },
        { label: "Keyboard Mind Mapping", href: "/board/new?template=mindmap" },
        { label: "Retrospectives", href: "/board/new?template=retro" },
        { label: "Flowcharts & Process Maps", href: "/board/new?template=flowchart" },
      ],
    },
    {
      heading: "Product & Engineering",
      items: [
        { label: "Quarterly Roadmapping", href: "#use-cases" },
        { label: "Database Schema Design", href: "#intelligent-canvas" },
        { label: "Technical Specs & PRDs", href: "#use-cases" },
        { label: "Interactive Prototypes", href: "#use-cases" },
        { label: "Customer Journey Mapping", href: "#use-cases" },
        { label: "Research Synthesis", href: "#use-cases" },
      ],
    },
  ],
  Solutions: [
    {
      heading: "By Team",
      items: [
        { label: "Product Management", href: "#use-cases" },
        { label: "Design & UX", href: "#use-cases" },
        { label: "Software Engineering", href: "#intelligent-canvas" },
        { label: "Startup Founders", href: "#impact" },
        { label: "Operations & Strategy", href: "#use-cases" },
      ],
    },
    {
      heading: "AI & MCP Workflows",
      items: [
        { label: "Antigravity + Memo MCP", href: "#hero" },
        { label: "Claude & Cursor Integration", href: "#hero" },
        { label: "BYOK AI Providers", href: "#teamwork-ai" },
        { label: "Meeting-to-Board Synthesis", href: "#teamwork-ai" },
      ],
    },
    {
      heading: "Deployment",
      items: [
        { label: "Memo Cloud (memoco.online)", href: "/dashboard" },
        { label: "Self-Hosted Deployment", href: "https://github.com/Virgarakha/memo" },
        { label: "Offline-First PWA", href: "#get-started" },
      ],
    },
  ],
  Resources: [
    {
      heading: "Developers",
      items: [
        { label: "GitHub Repository", href: "https://github.com/Virgarakha/memo" },
        { label: "Report an Issue", href: "https://github.com/Virgarakha/memo/issues" },
        { label: "Changelog & Commits", href: "https://github.com/Virgarakha/memo/commits" },
      ],
    },
    {
      heading: "Community",
      items: [
        { label: "Explore Community Boards", href: "/explore" },
        { label: "Starter Templates", href: "#get-started" },
        { label: "Quickstart Guides", href: "#get-started" },
      ],
    },
    {
      heading: "Integrations",
      items: [
        { label: "MCP Protocol Setup", href: "#intelligent-canvas" },
        { label: "GitHub README Live SVG", href: "#intelligent-canvas" },
        { label: "Export Studio (.PPTX / TSX)", href: "#teamwork-ai" },
      ],
    },
  ],
};

const MENU_KEYS = Object.keys(MEGA_MENUS);

export default function MiroLandingNavbar({
  isLoggedIn,
}: {
  isLoggedIn: boolean;
}) {
  const [openMenu, setOpenMenu] = useState<string | null>(null);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [mobileSection, setMobileSection] = useState<string | null>("Product");
  const navRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    function handleOutside(e: MouseEvent) {
      if (navRef.current && !navRef.current.contains(e.target as Node)) {
        setOpenMenu(null);
      }
    }
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, []);

  const primaryCtaHref = isLoggedIn ? "/dashboard" : "/login?mode=signup";

  return (
    <motion.div
      initial={{ opacity: 0, y: -12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
      className="sticky top-0 z-50 w-full"
    >
      <nav
        ref={navRef}
        aria-label="Main navigation"
        className="relative box-border h-[64px] sm:h-[72px] w-full px-2.5 sm:px-4 py-1.5 sm:py-2"
      >
        <div className="flex h-full items-center gap-2 sm:gap-4 lg:gap-6 rounded-xl sm:rounded-2xl bg-white/95 backdrop-blur-md px-2.5 sm:px-4 lg:px-10 shadow-[0_1px_2px_rgba(110,79,3,0.05)] border border-[#191812]/[0.05]">
          {/* Mobile menu toggle */}
          <div className="flex items-center lg:hidden shrink-0">
            <button
              type="button"
              onClick={() => setMobileOpen((v) => !v)}
              aria-label={mobileOpen ? "Close menu" : "Open menu"}
              aria-expanded={mobileOpen}
              className="flex size-9 items-center justify-center rounded-lg text-[#191812] hover:bg-[#f4f4f1] active:bg-[#eeeeeb] transition-colors cursor-pointer"
            >
              {mobileOpen ? (
                <X className="size-5" />
              ) : (
                <Menu className="size-5" />
              )}
            </button>
          </div>

          {/* Memo Brand Logo */}
          <Link
            href="/"
            aria-label="Memo home page"
            className="rounded-md flex items-center shrink-0"
          >
            <span className="sm:hidden">
              <MiroBrandLogo size="sm" showWordmark />
            </span>
            <span className="hidden sm:inline-flex">
              <MiroBrandLogo size="md" showWordmark />
            </span>
          </Link>

          {/* Desktop Navigation Items */}
          <ul className="m-0 hidden list-none items-center gap-1 p-0 lg:flex">
            {MENU_KEYS.map((key) => {
              const isOpen = openMenu === key;
              return (
                <li key={key}>
                  <button
                    type="button"
                    onClick={() =>
                      setOpenMenu((prev) => (prev === key ? null : key))
                    }
                    aria-expanded={isOpen}
                    className={`inline-flex items-center gap-1 rounded-md px-3 py-2 text-[14px] font-medium text-[#191812] transition-colors cursor-pointer ${
                      isOpen ? "bg-[#f4f4f1]" : "hover:bg-[#f4f4f1]"
                    }`}
                  >
                    <span>{key}</span>
                    <ChevronDown
                      className={`size-3.5 text-[#42413a] transition-transform duration-150 ${
                        isOpen ? "rotate-180" : ""
                      }`}
                    />
                  </button>
                </li>
              );
            })}
            <li>
              <Link
                href="/explore"
                className="inline-flex items-center rounded-md px-3 py-2 text-[14px] font-medium text-[#191812] hover:bg-[#f4f4f1] transition-colors"
              >
                Explore
              </Link>
            </li>
            <li>
              <a
                href="#get-started"
                className="inline-flex items-center rounded-md px-3 py-2 text-[14px] font-medium text-[#191812] hover:bg-[#f4f4f1] transition-colors"
              >
                Templates
              </a>
            </li>
          </ul>

          {/* Right Actions */}
          <div className="ml-auto flex items-center gap-1.5 sm:gap-2.5 shrink-0">
            <a
              href="https://github.com/Virgarakha/memo"
              target="_blank"
              rel="noopener noreferrer"
              className="hidden xl:inline-flex items-center justify-center rounded-md px-3 py-2 text-[14px] font-medium text-[#191812] hover:bg-[#f4f4f1] transition-colors"
            >
              GitHub ↗
            </a>

            {isLoggedIn ? (
              <>
                <Link
                  href="/board/new"
                  className="hidden sm:inline-flex items-center justify-center h-9 sm:h-9.5 px-3.5 rounded-[10px] border border-[#dededc] bg-white hover:bg-[#f4f4f1] text-[13.5px] sm:text-[14px] font-medium text-[#191812] transition-colors"
                >
                  New board
                </Link>
                <Link
                  href="/dashboard"
                  className="inline-flex items-center justify-center h-8.5 sm:h-9.5 px-3 sm:px-4 rounded-[9px] sm:rounded-[10px] bg-[#3859ff] hover:bg-[#314cd9] text-white text-[13px] sm:text-[14px] font-medium whitespace-nowrap transition-colors"
                >
                  Go to Boards
                </Link>
              </>
            ) : (
              <>
                <Link
                  href="/login"
                  className="inline-flex items-center justify-center h-8.5 sm:h-9.5 px-2.5 sm:px-3.5 rounded-[9px] sm:rounded-[10px] border border-[#dededc] bg-white hover:bg-[#f4f4f1] text-[13px] sm:text-[14px] font-medium text-[#191812] whitespace-nowrap transition-colors"
                >
                  Login
                </Link>
                <Link
                  href={primaryCtaHref}
                  className="inline-flex items-center justify-center h-8.5 sm:h-9.5 px-3 sm:px-4 rounded-[9px] sm:rounded-[10px] bg-[#3859ff] hover:bg-[#314cd9] text-white text-[13px] sm:text-[14px] font-medium whitespace-nowrap transition-colors"
                >
                  Start free
                </Link>
              </>
            )}
          </div>
        </div>

        {/* Desktop Mega Menu Popover */}
        <AnimatePresence>
          {openMenu && MEGA_MENUS[openMenu] ? (
            <motion.div
              key={openMenu}
              initial={{ opacity: 0, y: -8, scale: 0.985 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -6, scale: 0.985 }}
              transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
              className="hidden lg:block absolute left-4 right-4 top-[72px] z-50"
            >
              <div className="max-w-[960px] rounded-2xl bg-white border border-[#dededc] shadow-[0_16px_40px_rgba(25,24,18,0.10)] p-7 grid grid-cols-3 gap-8">
              {MEGA_MENUS[openMenu].map((col) => (
                <div key={col.heading}>
                  <p className="text-[11.5px] font-semibold uppercase tracking-[0.06em] text-[#6c6b65] mb-3">
                    {col.heading}
                  </p>
                  <ul className="space-y-1.5 list-none m-0 p-0">
                    {col.items.map((item) => {
                      const isExternal = item.href.startsWith("http");
                      return (
                        <li key={item.label}>
                          {isExternal ? (
                            <a
                              href={item.href}
                              target="_blank"
                              rel="noopener noreferrer"
                              onClick={() => setOpenMenu(null)}
                              className="block rounded-lg px-2.5 py-1.5 text-[14px] font-medium text-[#191812] hover:bg-[#f4f4f1] transition-colors"
                            >
                              {item.label}
                            </a>
                          ) : (
                            <Link
                              href={item.href}
                              onClick={() => setOpenMenu(null)}
                              className="block rounded-lg px-2.5 py-1.5 text-[14px] font-medium text-[#191812] hover:bg-[#f4f4f1] transition-colors"
                            >
                              {item.label}
                            </Link>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                </div>
              ))}
            </div>
          </motion.div>
        ) : null}
        </AnimatePresence>

        {/* Mobile Full Accordion Menu Drawer */}
        <AnimatePresence>
          {mobileOpen ? (
            <>
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.18 }}
                onClick={() => setMobileOpen(false)}
                className="lg:hidden fixed inset-0 top-[64px] bg-black/20 backdrop-blur-[1px] z-40"
              />
              <motion.div
                initial={{ opacity: 0, y: -12, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -10, scale: 0.98 }}
                transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
                className="lg:hidden absolute left-2.5 right-2.5 top-[64px] sm:top-[72px] z-50 rounded-2xl bg-white border border-[#dededc] shadow-[0_18px_44px_rgba(25,24,18,0.16)] p-4 max-h-[calc(100dvh-76px)] overflow-y-auto flex flex-col gap-2"
              >
              <div className="divide-y divide-[#eeeeeb]">
                {MENU_KEYS.map((key) => {
                  const expanded = mobileSection === key;
                  return (
                    <div key={key} className="py-1.5">
                      <button
                        type="button"
                        onClick={() =>
                          setMobileSection((prev) =>
                            prev === key ? null : key
                          )
                        }
                        className="w-full flex items-center justify-between py-2 px-1 text-[15px] font-semibold text-[#191812] cursor-pointer"
                      >
                        <span>{key}</span>
                        <ChevronDown
                          className={`size-4 text-[#42413a] transition-transform ${
                            expanded ? "rotate-180" : ""
                          }`}
                        />
                      </button>

                      <AnimatePresence initial={false}>
                        {expanded ? (
                          <motion.div
                            initial={{ opacity: 0, height: 0 }}
                            animate={{ opacity: 1, height: "auto" }}
                            exit={{ opacity: 0, height: 0 }}
                            transition={{ duration: 0.18, ease: "easeOut" }}
                            className="overflow-hidden pb-2.5 pt-1 space-y-3"
                          >
                          {MEGA_MENUS[key].map((col) => (
                            <div key={col.heading}>
                              <p className="px-2 text-[11px] font-semibold uppercase tracking-[0.06em] text-[#6c6b65] mb-1">
                                {col.heading}
                              </p>
                              <div className="grid grid-cols-1 min-[380px]:grid-cols-2 gap-1">
                                {col.items.map((it) => {
                                  const isExt = it.href.startsWith("http");
                                  return isExt ? (
                                    <a
                                      key={it.label}
                                      href={it.href}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      onClick={() => setMobileOpen(false)}
                                      className="rounded-lg px-2.5 py-2 text-[13.5px] font-medium text-[#191812] hover:bg-[#f4f4f1] active:bg-[#eeeeeb]"
                                    >
                                      {it.label}
                                    </a>
                                  ) : (
                                    <Link
                                      key={it.label}
                                      href={it.href}
                                      onClick={() => setMobileOpen(false)}
                                      className="rounded-lg px-2.5 py-2 text-[13.5px] font-medium text-[#191812] hover:bg-[#f4f4f1] active:bg-[#eeeeeb]"
                                    >
                                      {it.label}
                                    </Link>
                                  );
                                })}
                              </div>
                            </div>
                          ))}
                          </motion.div>
                        ) : null}
                      </AnimatePresence>
                    </div>
                  );
                })}

                <div className="py-1.5 flex items-center justify-between gap-2">
                  <Link
                    href="/explore"
                    onClick={() => setMobileOpen(false)}
                    className="py-2 px-1 text-[15px] font-semibold text-[#3859ff]"
                  >
                    Explore
                  </Link>
                  <a
                    href="#get-started"
                    onClick={() => setMobileOpen(false)}
                    className="flex-1 py-2 px-2 text-[15px] font-semibold text-[#191812]"
                  >
                    Templates
                  </a>
                  <a
                    href="https://github.com/Virgarakha/memo"
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => setMobileOpen(false)}
                    className="py-2 px-2 text-[13.5px] font-medium text-[#42413a]"
                  >
                    GitHub ↗
                  </a>
                </div>
              </div>

              <div className="pt-2 border-t border-[#eeeeeb] grid grid-cols-2 gap-2">
                {isLoggedIn ? (
                  <>
                    <Link
                      href="/board/new"
                      onClick={() => setMobileOpen(false)}
                      className="h-11 rounded-[10px] border border-[#dededc] text-[#191812] font-medium text-[14px] flex items-center justify-center"
                    >
                      New board
                    </Link>
                    <Link
                      href="/dashboard"
                      onClick={() => setMobileOpen(false)}
                      className="h-11 rounded-[10px] bg-[#3859ff] text-white font-medium text-[14px] flex items-center justify-center"
                    >
                      Go to Boards
                    </Link>
                  </>
                ) : (
                  <>
                    <Link
                      href="/login"
                      onClick={() => setMobileOpen(false)}
                      className="h-11 rounded-[10px] border border-[#dededc] text-[#191812] font-medium text-[14px] flex items-center justify-center"
                    >
                      Login
                    </Link>
                    <Link
                      href="/login?mode=signup"
                      onClick={() => setMobileOpen(false)}
                      className="h-11 rounded-[10px] bg-[#3859ff] text-white font-medium text-[14px] flex items-center justify-center"
                    >
                      Start free
                    </Link>
                  </>
                )}
              </div>
              </motion.div>
            </>
          ) : null}
        </AnimatePresence>
      </nav>
    </motion.div>
  );
}
