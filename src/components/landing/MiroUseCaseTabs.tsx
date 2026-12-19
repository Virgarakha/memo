"use client";

import React, { useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";

interface UseCaseTab {
  id: string;
  label: string;
  heading: string;
  bullets: string[];
  ctaLabel: string;
  templateKey: string;
  imageUrl: string;
}

const USE_CASE_TABS: UseCaseTab[] = [
  {
    id: "research",
    label: "Research",
    heading: "Turn research into shared direction",
    bullets: [
      "Pull outputs from Claude, NotebookLM, or any research tool into one canvas",
      "Review and surface what matters, together",
      "Flow insights back out to roadmaps, specs, or your next AI prompt",
    ],
    ctaLabel: "Explore research",
    templateKey: "brainstorm",
    imageUrl:
      "https://framerusercontent.com/images/TUnQ4cxR4MCJxGldUuwR6dA.png?scale-down-to=1024&width=5750&height=3234",
  },
  {
    id: "roadmap",
    label: "Roadmap & Planning",
    heading: "Build a roadmap your whole team owns",
    bullets: [
      "Bring strategy docs, customer priorities, and delivery timelines onto one canvas",
      "Spot dependencies early with product, design, and engineering together",
      "Turn approved plans straight into actionable boards and sprints",
    ],
    ctaLabel: "Explore roadmaps",
    templateKey: "kanban",
    imageUrl:
      "https://framerusercontent.com/images/xZnqD4ngWlNKrEWyolXWc79DUMs.png?scale-down-to=1024&width=5750&height=3234",
  },
  {
    id: "diagrams",
    label: "Diagrams",
    heading: "Map your processes. Make them visible to everyone.",
    bullets: [
      "Generate architecture diagrams, ERDs, and flowcharts from prompts or Mermaid code",
      "Co-edit technical systems in real time with smart connectors and shape libraries",
      "Keep living system documentation right next to team decisions",
    ],
    ctaLabel: "Explore diagrams",
    templateKey: "flowchart",
    imageUrl:
      "https://framerusercontent.com/images/8HmGLjGsxBsMlxJOo82ICoazDRg.png?scale-down-to=1024&width=5750&height=3234",
  },
  {
    id: "workshops",
    label: "Workshops",
    heading: "Turn notes into a workshop the team will love",
    bullets: [
      "Run energized brainstorms and retros with sticky clustering, voting, and timers",
      "Synthesize raw team input into structured next steps with AI Sidekicks",
      "Present connected frames live without exporting decks",
    ],
    ctaLabel: "Explore workshops",
    templateKey: "retro",
    imageUrl:
      "https://framerusercontent.com/images/CgcAFByLfOhjSkfM8sh0BXkW6gY.png?scale-down-to=1024&width=5750&height=3234",
  },
  {
    id: "journey",
    label: "Journey map",
    heading: "See the entire customer experience end to end",
    bullets: [
      "Connect user interviews, touchpoints, and product screens on a single canvas",
      "Identify high-impact friction points across teams in minutes",
      "Move seamlessly from journey insights into wireframes and experiments",
    ],
    ctaLabel: "Explore journey maps",
    templateKey: "brainstorm",
    imageUrl:
      "https://framerusercontent.com/images/TZPPTKa1lm7kdQ6ovnEyuPqQg.png?scale-down-to=1024&width=5750&height=3234",
  },
  {
    id: "design",
    label: "Product design",
    heading: "Move from rough concept to aligned prototype fast",
    bullets: [
      "Explore UI flows, specs, and live design critiques side by side",
      "Iterate with AI agents and stakeholders before committing engineering cycles",
      "Share interactive visual context your whole product squad can build from",
    ],
    ctaLabel: "Explore product design",
    templateKey: "mindmap",
    imageUrl:
      "https://framerusercontent.com/images/NKZoFN6aQGxQFUmUIGuevRqq9L8.png?scale-down-to=1024&width=5750&height=3234",
  },
];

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
      <div className="w-full max-w-[1200px] flex flex-col items-center gap-7 sm:gap-14">
        {/* Pill Tab Selector: 2x3 / 3x2 grid on mobile (exact Miro Framer mobile grid), single row on lg+ */}
        <div
          role="tablist"
          aria-label="Workspace use cases"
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
                className={`lg:flex-1 px-3 sm:px-4 py-2.5 rounded-xl text-[13px] sm:text-[14px] font-medium text-center truncate transition-all cursor-pointer ${
                  isActive
                    ? "bg-white text-[#191812] shadow-[0_1px_8px_rgba(0,0,0,0.06)]"
                    : "bg-transparent text-[#42413a] hover:text-[#191812] hover:bg-white/50"
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* Active Tab Content Grid (Image first on mobile so tab taps update right in view, Copy left on desktop) */}
        <AnimatePresence mode="wait">
          <motion.div
            key={activeTab.id}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.22, ease: "easeOut" }}
            className="w-full max-w-[1100px] grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-center"
          >
            {/* Left Copy Column (order-2 on mobile, order-1 on lg+) */}
            <div className="order-2 lg:order-1 lg:col-span-5 flex flex-col items-start gap-5 sm:gap-7 px-1 sm:px-6">
              <h2 className="font-miro-roobert text-[25px] sm:text-[36px] font-normal tracking-[-0.02em] leading-[1.16] text-[#191812] text-balance">
                {activeTab.heading}
              </h2>

              <ul className="space-y-3 sm:space-y-3.5 list-none m-0 p-0">
                {activeTab.bullets.map((bullet) => (
                  <li
                    key={bullet}
                    className="flex items-start gap-2.5 sm:gap-3 text-[14.5px] sm:text-[15px] leading-[1.5] text-[#42413a]"
                  >
                    <span className="mt-2 size-1.5 rounded-full bg-[#191812]/50 shrink-0" />
                    <span>{bullet}</span>
                  </li>
                ))}
              </ul>

              <Link
                href={ctaHref}
                className="w-full sm:w-auto inline-flex items-center justify-center h-11 px-5 rounded-xl bg-[#2a2923] hover:bg-[#191812] text-white text-[14.5px] font-medium transition-colors"
              >
                {activeTab.ctaLabel}
              </Link>
            </div>

            {/* Right Visual Canvas Preview (order-1 on mobile, order-2 on lg+) */}
            <div className="order-1 lg:order-2 lg:col-span-7">
              <div className="relative w-full aspect-[1.555/1] rounded-[18px] sm:rounded-[20px] bg-white border border-[#dededc]/80 shadow-[0_12px_36px_rgba(25,24,18,0.06)] overflow-hidden p-2 sm:p-5">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={activeTab.imageUrl}
                  alt={activeTab.heading}
                  decoding="async"
                  className="w-full h-full object-cover object-left-top rounded-[12px] sm:rounded-[14px]"
                />
              </div>
            </div>
          </motion.div>
        </AnimatePresence>
      </div>
    </section>
  );
}
