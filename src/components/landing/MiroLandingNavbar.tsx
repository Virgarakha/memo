"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ChevronDown, Menu, X } from "lucide-react";
import MiroBrandLogo from "@/components/brand/MiroBrandLogo";

interface NavColumn {
  heading: string;
  items: { label: string; href: string }[];
}

const MEGA_MENUS: Record<string, NavColumn[]> = {
  Product: [
    {
      heading: "Featured",
      items: [
        { label: "Intelligent Canvas™", href: "#intelligent-canvas" },
        { label: "Flows", href: "#use-cases" },
        { label: "Prototypes & Wireframes", href: "#use-cases" },
        { label: "Mermaid Diagrams", href: "/board/new?template=flowchart" },
        { label: "Engage", href: "#impact" },
      ],
    },
    {
      heading: "Platform",
      items: [
        { label: "AI Overview", href: "#teamwork-ai" },
        { label: "AI Workflows", href: "#intelligent-canvas" },
        { label: "Connectors", href: "#intelligent-canvas" },
        { label: "MCP Server", href: "#intelligent-canvas" },
        { label: "Explore AI Playbooks", href: "#get-started" },
        { label: "Blueprints", href: "#get-started" },
        { label: "Integrations", href: "#intelligent-canvas" },
        { label: "Security", href: "#footer" },
      ],
    },
    {
      heading: "Formats",
      items: [
        { label: "Whiteboard", href: "/board/new" },
        { label: "Diagrams", href: "/board/new?template=flowchart" },
        { label: "Kanban", href: "/board/new?template=kanban" },
        { label: "Timelines", href: "/board/new?template=roadmap" },
        { label: "TalkTrack", href: "#teamwork-ai" },
        { label: "Tables", href: "/board/new" },
        { label: "Docs", href: "/board/new" },
        { label: "Slides", href: "#intelligent-canvas" },
      ],
    },
  ],
  "Use Cases": [
    {
      heading: "Featured",
      items: [
        { label: "Explore AI Playbooks", href: "#use-cases" },
        { label: "Explore Templates", href: "#get-started" },
      ],
    },
    {
      heading: "General",
      items: [
        { label: "Diagramming", href: "#use-cases" },
        { label: "Workshops", href: "#use-cases" },
        { label: "Brainstorming", href: "/board/new?template=brainstorm" },
        { label: "Mind Maps", href: "/board/new?template=mindmap" },
        { label: "Concept Maps", href: "#use-cases" },
        { label: "Flowcharts", href: "/board/new?template=flowchart" },
      ],
    },
    {
      heading: "Specialized",
      items: [
        { label: "Roadmapping", href: "#use-cases" },
        { label: "Process Mapping", href: "#use-cases" },
        { label: "Technical Design & Documentation", href: "#use-cases" },
        { label: "Prototypes & Wireframes", href: "#use-cases" },
        { label: "Customer Journey Mapping", href: "#use-cases" },
        { label: "Research Synthesis", href: "#use-cases" },
      ],
    },
  ],
  Solutions: [
    {
      heading: "By Business Segment",
      items: [
        { label: "Enterprise", href: "#impact" },
        { label: "Small Businesses", href: "#use-cases" },
        { label: "Startups", href: "#get-started" },
      ],
    },
    {
      heading: "By Team",
      items: [
        { label: "Product Management", href: "#use-cases" },
        { label: "Design & UX", href: "#use-cases" },
        { label: "Engineering", href: "#intelligent-canvas" },
        { label: "Product Leadership & Ops", href: "#impact" },
        { label: "Operations", href: "#use-cases" },
        { label: "Marketing", href: "#use-cases" },
        { label: "IT", href: "#intelligent-canvas" },
      ],
    },
    {
      heading: "By Strategic Initiative",
      items: [
        { label: "Product Operating System", href: "#teamwork-ai" },
        { label: "AI Transformation", href: "#teamwork-ai" },
        { label: "Ways of Working Transformation", href: "#get-started" },
        { label: "Cloud & Software Transformation", href: "#intelligent-canvas" },
      ],
    },
  ],
  Resources: [
    {
      heading: "Learning",
      items: [
        { label: "Customer Stories", href: "#impact" },
        { label: "Academy", href: "#get-started" },
        { label: "Webinars", href: "#teamwork-ai" },
      ],
    },
    {
      heading: "Community & Support",
      items: [
        { label: "Help Center", href: "#get-started" },
        { label: "Events", href: "#get-started" },
        { label: "Community", href: "#get-started" },
        { label: "Blog", href: "#get-started" },
      ],
    },
    {
      heading: "Open Source",
      items: [
        { label: "GitHub Repository", href: "https://github.com/Virgarakha/memo" },
        { label: "Solution Partners", href: "#get-started" },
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
    <div className="sticky top-0 z-50 w-full">
      <nav
        ref={navRef}
        aria-label="Main navigation"
        className="relative box-border h-[72px] w-full px-4 py-2"
      >
        <div className="flex h-full items-center gap-6 rounded-2xl bg-white px-4 lg:px-10 shadow-[0_1px_2px_rgba(110,79,3,0.05)] border border-[#191812]/[0.04]">
          {/* Mobile menu toggle */}
          <div className="flex items-center lg:hidden">
            <button
              type="button"
              onClick={() => setMobileOpen((v) => !v)}
              aria-label={mobileOpen ? "Close menu" : "Open menu"}
              className="flex size-9 items-center justify-center rounded-md text-[#191812] hover:bg-[#f4f4f1] transition-colors cursor-pointer"
            >
              {mobileOpen ? (
                <X className="size-5" />
              ) : (
                <Menu className="size-5" />
              )}
            </button>
          </div>

          {/* Brand Logo */}
          <Link
            href="/"
            aria-label="Memo home page"
            className="rounded-md flex items-center shrink-0"
          >
            <MiroBrandLogo size="md" showWordmark />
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
              <a
                href="#get-started"
                className="inline-flex items-center rounded-md px-3 py-2 text-[14px] font-medium text-[#191812] hover:bg-[#f4f4f1] transition-colors"
              >
                Pricing
              </a>
            </li>
          </ul>

          {/* Right Actions */}
          <div className="ml-auto flex items-center gap-2 sm:gap-2.5">
            <a
              href="https://github.com/Virgarakha/memo"
              target="_blank"
              rel="noopener noreferrer"
              className="hidden xl:inline-flex items-center justify-center rounded-md px-3 py-2 text-[14px] font-medium text-[#191812] hover:bg-[#f4f4f1] transition-colors"
            >
              Contact sales
            </a>

            {isLoggedIn ? (
              <>
                <Link
                  href="/board/new"
                  className="hidden sm:inline-flex items-center justify-center h-9.5 px-3.5 rounded-[10px] border border-[#dededc] bg-white hover:bg-[#f4f4f1] text-[14px] font-medium text-[#191812] transition-colors"
                >
                  New board
                </Link>
                <Link
                  href="/dashboard"
                  className="inline-flex items-center justify-center h-9.5 px-4 rounded-[10px] bg-[#3859ff] hover:bg-[#314cd9] text-white text-[14px] font-medium transition-colors"
                >
                  Go to Boards
                </Link>
              </>
            ) : (
              <>
                <Link
                  href="/login"
                  className="inline-flex items-center justify-center h-9.5 px-3.5 rounded-[10px] border border-[#dededc] bg-white hover:bg-[#f4f4f1] text-[14px] font-medium text-[#191812] transition-colors"
                >
                  Login
                </Link>
                <Link
                  href={primaryCtaHref}
                  className="inline-flex items-center justify-center h-9.5 px-4 rounded-[10px] bg-[#3859ff] hover:bg-[#314cd9] text-white text-[14px] font-medium transition-colors"
                >
                  Sign up free
                </Link>
              </>
            )}
          </div>
        </div>

        {/* Desktop Mega Menu Popover */}
        {openMenu && MEGA_MENUS[openMenu] ? (
          <div className="hidden lg:block absolute left-4 right-4 top-[72px] z-50">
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
          </div>
        ) : null}

        {/* Mobile Menu Drawer */}
        {mobileOpen ? (
          <div className="lg:hidden absolute left-4 right-4 top-[72px] z-50 rounded-2xl bg-white border border-[#dededc] shadow-[0_16px_40px_rgba(25,24,18,0.12)] p-5 max-h-[80vh] overflow-y-auto space-y-5">
            {MENU_KEYS.map((key) => (
              <div key={key}>
                <p className="text-[12px] font-semibold uppercase tracking-[0.05em] text-[#6c6b65] mb-2">
                  {key}
                </p>
                <div className="grid grid-cols-2 gap-1.5">
                  {MEGA_MENUS[key][0].items.map((it) => (
                    <Link
                      key={it.label}
                      href={it.href}
                      onClick={() => setMobileOpen(false)}
                      className="rounded-lg px-2.5 py-1.5 text-[13.5px] font-medium text-[#191812] hover:bg-[#f4f4f1]"
                    >
                      {it.label}
                    </Link>
                  ))}
                </div>
              </div>
            ))}
            <div className="pt-3 border-t border-[#eeeeeb] flex flex-col gap-2">
              {isLoggedIn ? (
                <Link
                  href="/dashboard"
                  onClick={() => setMobileOpen(false)}
                  className="h-10 rounded-[10px] bg-[#3859ff] text-white font-medium text-[14px] flex items-center justify-center"
                >
                  Go to Boards
                </Link>
              ) : (
                <>
                  <Link
                    href="/login"
                    onClick={() => setMobileOpen(false)}
                    className="h-10 rounded-[10px] border border-[#dededc] text-[#191812] font-medium text-[14px] flex items-center justify-center"
                  >
                    Login
                  </Link>
                  <Link
                    href="/login?mode=signup"
                    onClick={() => setMobileOpen(false)}
                    className="h-10 rounded-[10px] bg-[#3859ff] text-white font-medium text-[14px] flex items-center justify-center"
                  >
                    Sign up free
                  </Link>
                </>
              )}
            </div>
          </div>
        ) : null}
      </nav>
    </div>
  );
}
