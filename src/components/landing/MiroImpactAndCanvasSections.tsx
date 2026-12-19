/* eslint-disable @next/next/no-img-element */
"use client";

import React, { useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  Maximize2,
  MoreVertical,
  Play,
  Sparkles,
} from "lucide-react";

const TESTIMONIAL_CARDS = [
  {
    id: "pepsico",
    stat: "3.6x",
    label: "faster time to market",
    videoSrc:
      "https://framerusercontent.com/assets/HiaEWLgcnRSn2zuZ6KpM8fLquhU.mp4",
    posterSrc:
      "https://framerusercontent.com/images/uIRqtTqzgtqaVuWSUgkiU6DGgI.jpeg?scale-down-to=512&width=1265&height=746",
    logoSrc:
      "https://framerusercontent.com/images/qnmInj9GvDd6WOfIZhusYN3Zc.svg?width=170&height=72",
    company: "PepsiCo",
  },
  {
    id: "atkins",
    stat: "50%",
    label: "shorter planning process",
    videoSrc:
      "https://framerusercontent.com/assets/RFRFxk34lyIrm8YL9jefiBoUk8I.mp4",
    posterSrc:
      "https://framerusercontent.com/images/GHMgTmbz8qR7eeU8e7Oo86AVxIQ.jpeg?scale-down-to=512&width=720&height=1280",
    logoSrc:
      "https://framerusercontent.com/images/F9Usn38nwt2sWaJoruk1clYzR0g.svg?width=104&height=30",
    company: "AtkinsRéalis",
  },
  {
    id: "enterprise",
    stat: "2x",
    label: "faster time to market",
    videoSrc:
      "https://framerusercontent.com/assets/FNmet1EVdzlxlDw518uVkowKxw.mp4",
    posterSrc:
      "https://framerusercontent.com/images/ydQ4lfokqxcCYfp2CxNAzOzCc.jpeg?scale-down-to=512&width=1280&height=719",
    logoSrc:
      "https://framerusercontent.com/images/id3aQCVAlGsfjavYwoAaB4f3rWc.png?width=842&height=560",
    company: "Enterprise Customer",
  },
];

const SCALE_FACTS = [
  { value: "100M+", label: "people collaborating on Miro" },
  { value: "250+", label: "apps and integrations" },
  { value: "6,000+", label: "templates" },
];

const INTELLIGENT_CANVAS_CARDS = [
  {
    id: "canvas",
    title: "Intelligent Canvas",
    description:
      "See and shape the work on a shared visual canvas and decide what happens next",
    imageSrc:
      "https://framerusercontent.com/images/b8LZHCGjTt53iMJhOAsl0aUiRfw.png?width=1342&height=872",
    href: "/board/new",
  },
  {
    id: "create",
    title: "Create anything from anything",
    description:
      "Turn a prompt, a doc, or your data into a diagram, a timeline, or a deck, all on one canvas.",
    imageSrc:
      "https://framerusercontent.com/images/d2XJJlP10T7dBkutmAGzPiZqM8.png?width=1580&height=862",
    href: "/board/new?template=flowchart",
  },
  {
    id: "mcp",
    title: "MCP",
    description: "Any agent can work on the canvas",
    imageSrc:
      "https://framerusercontent.com/images/rNa8nBktlKklIUaRVbgwUDI.png?scale-down-to=1024&width=2168&height=1628",
    href: "/board/new",
  },
  {
    id: "connect",
    title: "Connect your tools",
    description:
      "Teams and AI work from shared context pulled from the tools you already use",
    imageSrc:
      "https://framerusercontent.com/images/0tGJK1sEgJhZ5yPF0W91m1W40.png?width=1266&height=1164",
    href: "/dashboard",
  },
];

const GETTING_STARTED_CARDS = [
  {
    id: "pricing",
    badge: "Pricing",
    title: "Select a plan",
    imageSrc:
      "https://framerusercontent.com/images/nDl7hMgk3lz5P8pMtAuj1ud7Hy8.png?scale-down-to=512&width=540&height=420",
    href: "/dashboard",
  },
  {
    id: "templates",
    badge: "Templates",
    title: "Get started fast",
    imageSrc:
      "https://framerusercontent.com/images/9UpWE0ntDpz31gYdqHX0PnWoZo.png?scale-down-to=512&width=540&height=420",
    href: "/board/new?template=brainstorm",
  },
  {
    id: "partners",
    badge: "Solution Partners",
    title: "Explore the network",
    imageSrc:
      "https://framerusercontent.com/images/aWqMa3w2fGAiOiCaAifW1vI5iZ0.png?scale-down-to=512&width=540&height=420",
    href: "https://github.com/Virgarakha/memo",
  },
  {
    id: "community",
    badge: "Community",
    title: "Connect with Miro users",
    imageSrc:
      "https://framerusercontent.com/images/jE9EEchZdIvXR2nxDldppRlf4UQ.png?scale-down-to=512&width=540&height=420",
    href: "https://github.com/Virgarakha/memo",
  },
  {
    id: "blog",
    badge: "Blog",
    title: "Dive in to ways of working",
    imageSrc:
      "https://framerusercontent.com/images/54fgARxfE1yaO0U194V6yowtGTQ.png?scale-down-to=512&width=540&height=420",
    href: "/board/new?template=retro",
  },
  {
    id: "academy",
    badge: "Academy",
    title: "Get started with Miro",
    imageSrc:
      "https://framerusercontent.com/images/sKiwlC23bqmQuePnZcGOiejWtHU.png?scale-down-to=512&width=540&height=420",
    href: "/board/new?template=flowchart",
  },
];

export default function MiroImpactAndCanvasSections({
  isLoggedIn,
}: {
  isLoggedIn: boolean;
}) {
  const canvasTrackRef = useRef<HTMLDivElement | null>(null);
  const resourceTrackRef = useRef<HTMLDivElement | null>(null);
  const [playingYoutube, setPlayingYoutube] = useState(false);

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
      {/* 1. Customer Impact, Video Testimonials & Scale Facts */}
      <section
        id="impact"
        className="relative w-full py-12 sm:py-24 px-3.5 sm:px-8 flex flex-col items-center overflow-hidden"
      >
        <div className="relative w-full max-w-[1160px] flex flex-col items-center">
          {/* Floating Collaborator & Sidekick Pills on Desktop */}
          <div className="hidden lg:inline-flex items-center gap-1.5 rounded-full bg-white pl-1 pr-3 py-1 shadow-[0_4px_14px_rgba(0,0,0,0.08)] border border-[#dededc] absolute left-4 top-2">
            <img
              src="https://framerusercontent.com/images/i7DJrlQt76AYLhaXr2qZ4A29hN8.jpg?scale-down-to=512&width=2048&height=2048"
              alt="Aida"
              className="size-6 rounded-full object-cover"
            />
            <span className="text-[12.5px] font-medium text-[#191812]">
              Aida
            </span>
          </div>

          <div className="hidden lg:inline-flex items-center gap-1.5 rounded-full p-[1.5px] miro-ai-gradient-ring shadow-[0_4px_14px_rgba(0,0,0,0.08)] absolute right-6 top-6">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1 text-[12.5px] font-medium text-[#191812]">
              <Sparkles className="size-3.5 text-[#8e83ff]" />
              Sidekick
            </span>
          </div>

          <h2 className="font-miro-apris text-[30px] min-[390px]:text-[34px] sm:text-[46px] leading-[1.08] tracking-[-0.02em] text-[#191812] text-center max-w-[760px] text-balance">
            The only thing more important than moving fast is moving the needle
          </h2>

          <p className="mt-3.5 sm:mt-4 text-[15px] sm:text-[17.5px] leading-[1.5] text-[#555a6a] text-center max-w-[540px]">
            See how over 250,000 companies are getting great done in Miro
          </p>

          {/* 3 Portrait Video Testimonial Cards (Swipeable horizontal snap on mobile or clean 3-col grid on md+) */}
          <div className="mt-9 sm:mt-12 w-full max-w-[1008px] flex md:grid md:grid-cols-3 gap-4 sm:gap-6 overflow-x-auto md:overflow-visible miro-no-scrollbar snap-x snap-mandatory pb-2 md:pb-0">
            {TESTIMONIAL_CARDS.map((card) => (
              <div
                key={card.id}
                className="group snap-center shrink-0 w-[78vw] max-w-[300px] md:w-auto md:max-w-none relative h-[350px] sm:h-[428px] rounded-[20px] sm:rounded-[24px] overflow-hidden bg-[#191812] shadow-[0_12px_32px_rgba(25,24,18,0.10)] flex flex-col justify-between p-5 sm:p-7"
              >
                <video
                  src={card.videoSrc}
                  poster={card.posterSrc}
                  autoPlay
                  loop
                  muted
                  playsInline
                  preload="metadata"
                  className="absolute inset-0 w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                />
                {/* Dark Gradient Scrim */}
                <div
                  aria-hidden="true"
                  className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/25 to-black/15"
                />

                {/* Top Company Logo */}
                <div className="relative z-10 flex items-center justify-between">
                  <img
                    src={card.logoSrc}
                    alt={card.company}
                    className="h-6 sm:h-7 w-auto max-w-[125px] object-contain brightness-0 invert opacity-95"
                  />
                </div>

                {/* Bottom Metric */}
                <div className="relative z-10 text-white">
                  <p className="font-miro-apris text-[42px] sm:text-[54px] leading-none tracking-[-0.02em]">
                    {card.stat}
                  </p>
                  <p className="mt-1.5 sm:mt-2 text-[14px] sm:text-[15px] font-medium text-white/90">
                    {card.label}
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

      {/* 2. Experience the Intelligent Canvas (Horizontal Canvas Window) */}
      <section
        id="intelligent-canvas"
        className="w-full py-10 sm:py-20 px-2.5 sm:px-6"
      >
        <div className="max-w-[1320px] mx-auto rounded-[24px] sm:rounded-[32px] bg-white border border-[#dededc]/80 shadow-[0_8px_30px_rgba(25,24,18,0.04)] p-4 sm:p-10 overflow-hidden">
          {/* Canvas Frame Top Bar */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3.5 sm:gap-4 pb-5 sm:pb-7 border-b border-[#eeeeeb]">
            <div className="flex flex-wrap items-center justify-between sm:justify-start gap-2.5 sm:gap-3">
              <h2 className="font-miro-roobert text-[23px] sm:text-[34px] font-normal tracking-[-0.02em] leading-[1.15] text-[#191812]">
                Experience the Intelligent Canvas
              </h2>

              {/* Miro Format Pill: Slides */}
              <div className="inline-flex items-center gap-2 rounded-xl border border-[#e0e2e8] bg-[#fafafc] px-2.5 sm:px-3 py-1.5 shadow-2xs shrink-0">
                <svg
                  width="14"
                  height="12"
                  viewBox="0 0 14 12"
                  fill="none"
                  aria-hidden="true"
                >
                  <path
                    d="M10.3335 3.99935V5.33268H8.3335V3.99935H10.3335Z"
                    fill="#DB4F4F"
                  />
                  <path
                    d="M10.3335 6.66602V7.99935H8.3335V6.66602H10.3335Z"
                    fill="#DB4F4F"
                  />
                  <path
                    d="M6.4285 5.65635C6.68744 5.81171 6.68744 6.18698 6.4285 6.34235L4.27263 7.63587C4.00602 7.79583 3.66683 7.60379 3.66683 7.29287V4.70582C3.66683 4.39491 4.00602 4.20286 4.27263 4.36283L6.4285 5.65635Z"
                    fill="#DB4F4F"
                  />
                  <path
                    d="M11.6668 0.666016C12.7714 0.666016 13.6668 1.56145 13.6668 2.66602V9.33268C13.6668 10.4373 12.7714 11.3327 11.6668 11.3327H2.3335C1.22893 11.3327 0.333496 10.4373 0.333496 9.33268V2.66602C0.333496 1.56145 1.22893 0.666016 2.3335 0.666016H11.6668ZM2.3335 1.99935C1.96531 1.99935 1.66683 2.29783 1.66683 2.66602V9.33268C1.66683 9.70087 1.96531 9.99935 2.3335 9.99935H11.6668C12.035 9.99935 12.3335 9.70087 12.3335 9.33268V2.66602C12.3335 2.29783 12.035 1.99935 11.6668 1.99935H2.3335Z"
                    fill="#DB4F4F"
                  />
                </svg>
                <span className="text-[12.5px] sm:text-[13px] font-medium text-[#1c1c1e]">
                  Slides
                </span>
                <span className="h-3.5 w-px bg-[#e0e2e8]" />
                <Play className="size-3 text-[#656b81] fill-[#656b81]" />
                <Maximize2 className="size-3 text-[#656b81]" />
                <MoreVertical className="size-3 text-[#656b81]" />
              </div>
            </div>

            {/* Collaborator Chris + Carousel Buttons */}
            <div className="flex items-center justify-between sm:justify-end gap-3">
              <div className="inline-flex items-center gap-1.5 rounded-full bg-[#f4f4f1] px-3 py-1 border border-[#dededc] text-[12px] sm:text-[12.5px] font-medium text-[#191812]">
                <span className="size-2 rounded-full bg-[#3859ff]" />
                Chris
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => scrollContainer(canvasTrackRef, -1, 340)}
                  aria-label="Previous slide"
                  className="size-9 sm:size-10 rounded-full border border-[#dededc] bg-white hover:bg-[#f4f4f1] flex items-center justify-center text-[#191812] transition-colors cursor-pointer"
                >
                  <ArrowLeft className="size-4" />
                </button>
                <button
                  type="button"
                  onClick={() => scrollContainer(canvasTrackRef, 1, 340)}
                  aria-label="Next slide"
                  className="size-9 sm:size-10 rounded-full border border-[#dededc] bg-white hover:bg-[#f4f4f1] flex items-center justify-center text-[#191812] transition-colors cursor-pointer"
                >
                  <ArrowRight className="size-4" />
                </button>
              </div>
            </div>
          </div>

          {/* 4 Horizontal Feature Cards */}
          <div
            ref={canvasTrackRef}
            className="mt-6 sm:mt-8 flex items-stretch gap-4 sm:gap-6 overflow-x-auto miro-no-scrollbar snap-x snap-mandatory pb-2"
          >
            {INTELLIGENT_CANVAS_CARDS.map((card) => (
              <div
                key={card.id}
                className="snap-start shrink-0 w-[calc(100vw-56px)] max-w-[460px] sm:max-w-none sm:w-[520px] lg:w-[580px] flex flex-col gap-3.5 sm:gap-4"
              >
                <div className="w-full aspect-[1.778/1] rounded-[16px] sm:rounded-[20px] bg-[#f4f4f1] border border-[#e6e6e3] overflow-hidden">
                  <img
                    src={card.imageSrc}
                    alt={card.title}
                    loading="lazy"
                    decoding="async"
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2.5 sm:gap-3 px-0.5 sm:px-1">
                  <div className="max-w-[430px]">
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
                    <span>Learn more</span>
                    <ArrowRight className="size-4" />
                  </Link>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 3. Dark Spotlight Banner: "The AI platform for teamwork" */}
      <section id="teamwork-ai" className="w-full px-2.5 sm:px-4 py-4 sm:py-6">
        <div
          className="relative w-full max-w-[1360px] mx-auto rounded-[24px] sm:rounded-[32px] bg-[#191812] text-white py-12 sm:py-28 px-4 sm:px-12 overflow-hidden flex flex-col items-center text-center"
          style={{
            backgroundImage:
              "radial-gradient(rgba(255, 255, 255, 0.12) 1px, transparent 1px)",
            backgroundSize: "22px 22px",
          }}
        >
          <div className="relative z-10 max-w-[720px] flex flex-col items-center">
            <h2 className="font-miro-apris text-[32px] sm:text-[50px] leading-[1.08] text-white text-balance">
              The AI platform for teamwork
            </h2>
            <p className="mt-3.5 sm:mt-4 text-[15px] sm:text-[18px] leading-[1.5] text-[#bdbcb8] max-w-[540px]">
              Move beyond individual AI productivity to team and cross-team
              collaboration with AI.
            </p>
            <Link
              href={isLoggedIn ? "/dashboard" : "/login?mode=signup"}
              className="mt-6 sm:mt-7 w-full sm:w-auto inline-flex items-center justify-center h-11 px-5 rounded-xl bg-white hover:bg-[#f4f4f1] text-[#191812] text-[14.5px] font-medium transition-colors"
            >
              Explore Intelligent Canvas
            </Link>
          </div>

          {/* Interactive Video Showcase */}
          <div className="relative z-10 mt-8 sm:mt-12 w-full max-w-[940px] aspect-video rounded-[16px] sm:rounded-[24px] overflow-hidden border border-white/15 bg-black shadow-[0_24px_64px_rgba(0,0,0,0.45)]">
            {playingYoutube ? (
              <iframe
                src="https://www.youtube-nocookie.com/embed/MjEgM6-O7Ts?autoplay=1&rel=0"
                title="Miro for Product Acceleration"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
                className="w-full h-full border-0"
              />
            ) : (
              <button
                type="button"
                onClick={() => setPlayingYoutube(true)}
                aria-label="Play Miro for Product Acceleration video"
                className="group relative w-full h-full block cursor-pointer"
              >
                <img
                  src="https://i.ytimg.com/vi_webp/MjEgM6-O7Ts/maxresdefault.webp"
                  alt="Miro for Product Acceleration"
                  loading="lazy"
                  className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.02]"
                />
                <div className="absolute inset-0 bg-black/25 group-hover:bg-black/15 transition-colors flex items-center justify-center">
                  <span className="size-13 sm:size-20 rounded-full bg-white/95 text-[#191812] shadow-[0_8px_28px_rgba(0,0,0,0.3)] flex items-center justify-center transition-transform group-hover:scale-105">
                    <Play className="size-5 sm:size-7 fill-[#191812] ml-0.5 sm:ml-1" />
                  </span>
                </div>
              </button>
            )}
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
              Need help getting started?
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
                <div className="group w-[236px] sm:w-[264px] h-[296px] sm:h-[330px] rounded-[20px] sm:rounded-[24px] bg-white border border-[#dededc]/90 hover:border-[#bdbcb8] shadow-[0_2px_12px_rgba(25,24,18,0.03)] hover:shadow-[0_12px_28px_rgba(25,24,18,0.08)] p-5 sm:p-6 flex flex-col justify-between transition-all overflow-hidden relative">
                  {/* Top Row: Category Pill + Arrow Up Right Button */}
                  <div className="flex items-center justify-between gap-2 relative z-10">
                    <span className="inline-flex items-center rounded-lg bg-[#f4f4f1] px-2.5 py-1 text-[11.5px] sm:text-[12px] font-medium text-[#42413a]">
                      {card.badge}
                    </span>
                    <span className="size-8 rounded-full bg-[#f4f4f1] group-hover:bg-[#191812] group-hover:text-white text-[#191812] flex items-center justify-center transition-colors">
                      <ArrowUpRight className="size-4" />
                    </span>
                  </div>

                  {/* Artwork */}
                  <div className="my-2 flex-1 flex items-center justify-center overflow-hidden">
                    <img
                      src={card.imageSrc}
                      alt={card.title}
                      loading="lazy"
                      decoding="async"
                      className="max-h-[146px] sm:max-h-[168px] w-auto object-contain transition-transform duration-300 group-hover:scale-105"
                    />
                  </div>

                  {/* Title */}
                  <h3 className="text-[17px] sm:text-[18px] font-medium leading-snug text-[#191812] tracking-[-0.01em] relative z-10">
                    {card.title}
                  </h3>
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
