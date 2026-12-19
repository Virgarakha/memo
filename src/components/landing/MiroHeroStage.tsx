/* eslint-disable @next/next/no-img-element */
"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion } from "motion/react";
import { ArrowRight, ArrowUp, Mic, Plus } from "lucide-react";
import MiroCustomerLogos from "./MiroCustomerLogos";

const AGENT_PROMPTS: Record<string, string> = {
  claude:
    "Map this process as a workflow diagram so the whole team can follow it",
  cursor:
    "Turn our architecture notes and SQL schema into a system diagram on the canvas",
  codex:
    "Break this product spec into engineering milestones and dependencies",
  kiro: "Synthesize customer interview stickies into Q3 roadmap priorities",
};

function CollaboratorPill({
  name,
  avatarUrl,
  color,
  cursorSide = "bottom-right",
}: {
  name: string;
  avatarUrl: string;
  color: string;
  cursorSide?: "bottom-right" | "top-left";
}) {
  return (
    <div
      className="inline-flex items-center gap-1.5 rounded-full bg-white/95 pl-1 pr-2.5 py-1 shadow-[0_4px_12px_rgba(0,0,0,0.10)] border border-[#191812]/10 select-none pointer-events-none relative"
    >
      <img
        src={avatarUrl}
        alt={name}
        className="size-6 rounded-full object-cover"
      />
      <span className="text-[12.5px] font-medium text-[#191812] leading-none">
        {name}
      </span>
      <svg
        width="14"
        height="14"
        viewBox="0 0 16 16"
        fill="none"
        className={`absolute ${
          cursorSide === "top-left"
            ? "-top-2.5 -left-2.5"
            : "-bottom-2.5 -right-2.5 rotate-90"
        }`}
      >
        <path
          d="M2.2 1.8L14.2 6.5L8.6 8.8L6.3 14.4L2.2 1.8Z"
          fill={color}
          stroke="#ffffff"
          strokeWidth="1.4"
          strokeLinejoin="round"
        />
      </svg>
    </div>
  );
}

export default function MiroHeroStage({
  isLoggedIn,
}: {
  isLoggedIn: boolean;
}) {
  const router = useRouter();
  const [workEmail, setWorkEmail] = useState("");
  const [activeAgent, setActiveAgent] = useState<string>("claude");
  const [promptText, setPromptText] = useState<string>(AGENT_PROMPTS.claude);

  function handleSignupSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (isLoggedIn) {
      router.push("/dashboard");
      return;
    }
    const trimmed = workEmail.trim();
    if (trimmed) {
      router.push(`/login?mode=signup&email=${encodeURIComponent(trimmed)}`);
    } else {
      router.push("/login?mode=signup");
    }
  }

  function handlePromptRun() {
    if (isLoggedIn) {
      router.push("/board/new?template=flowchart");
    } else {
      router.push(
        `/login?mode=signup&next=${encodeURIComponent("/board/new?template=flowchart")}`
      );
    }
  }

  return (
    <section id="hero" className="w-full px-4 py-2">
      <div className="relative w-full bg-white rounded-[32px] min-h-[750px] pt-[50px] sm:pt-[58px] pb-9 shadow-[0_1px_24px_rgba(0,0,0,0.03)] overflow-hidden flex flex-col items-center justify-between gap-10">
        {/* Top Centered Heading + Signup Block */}
        <div className="relative z-20 w-full max-w-[760px] px-6 flex flex-col items-center text-center">
          <h1 className="font-miro-apris text-[40px] sm:text-[56px] leading-[1.05] tracking-[-0.02em] text-[#191812] text-balance">
            Human collaboration at the speed of AI
          </h1>

          <p className="mt-4 text-[16px] sm:text-[18px] leading-[1.5] text-[#555a6a] max-w-[540px] text-balance">
            The Intelligent Canvas where your team and agents think, plan, and
            build together
          </p>

          {/* Dynamic Signup Block */}
          <div className="mt-7 w-full max-w-[400px]">
            {isLoggedIn ? (
              <div className="flex flex-wrap items-center justify-center gap-2.5">
                <Link
                  href="/dashboard"
                  className="inline-flex items-center justify-center gap-2 h-12 px-6 rounded-xl bg-[#2a2923] hover:bg-[#191812] text-white text-[15px] font-medium transition-colors"
                >
                  <span>Go to Boards</span>
                  <ArrowRight className="size-4" />
                </Link>
                <Link
                  href="/board/new"
                  className="inline-flex items-center justify-center h-12 px-5 rounded-xl border border-[#dededc] bg-white hover:bg-[#f4f4f1] text-[#191812] text-[15px] font-medium transition-colors"
                >
                  New board
                </Link>
              </div>
            ) : (
              <form
                onSubmit={handleSignupSubmit}
                className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2"
              >
                <input
                  type="email"
                  value={workEmail}
                  onChange={(e) => setWorkEmail(e.target.value)}
                  placeholder="Enter your work email"
                  aria-label="Enter your work email"
                  className="flex-1 h-12 rounded-xl border border-[#d8dae2] bg-white px-4 text-[14.5px] text-[#191812] placeholder:text-[#6c6b65] focus:outline-none focus:border-[#3859ff] focus:ring-2 focus:ring-[#3859ff]/15 transition"
                />
                <button
                  type="submit"
                  className="h-12 px-5 rounded-xl bg-[#2a2923] hover:bg-[#191812] active:bg-[#0d0c07] text-white text-[14.5px] font-medium whitespace-nowrap transition-colors cursor-pointer shrink-0"
                >
                  Sign up free
                </button>
              </form>
            )}
          </div>
        </div>

        {/* Interactive Visual Stage */}
        <div className="relative z-10 w-full max-w-[1380px] h-[350px] sm:h-[430px] lg:h-[450px]">
          {/* Blurred Warm Yellow & Magenta Ambient Glow */}
          <div
            aria-hidden="true"
            className="miro-hero-aura pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[340px] sm:w-[540px] h-[240px] sm:h-[300px] opacity-80"
          />

          {/* Left-Top Draggable Table Card */}
          <motion.div
            drag
            dragMomentum={false}
            dragSnapToOrigin
            whileTap={{ scale: 0.985, cursor: "grabbing" }}
            className="hidden md:block absolute -left-16 xl:left-6 -top-4 w-[320px] xl:w-[388px] cursor-grab z-10 animate-miro-float-slow"
          >
            <img
              src="https://framerusercontent.com/images/X9P9B9t1LdPrXWW794yPzZbWK58.svg?width=520&height=370"
              alt="Interactive sprint planning table"
              draggable={false}
              className="w-full h-auto rounded-2xl shadow-[0_10px_30px_rgba(25,24,18,0.08)] select-none pointer-events-none"
            />
          </motion.div>

          {/* Left-Bottom Draggable Doc Card */}
          <motion.div
            drag
            dragMomentum={false}
            dragSnapToOrigin
            whileTap={{ scale: 0.985, cursor: "grabbing" }}
            className="hidden lg:block absolute left-14 xl:left-32 -bottom-3 w-[225px] xl:w-[255px] cursor-grab z-20 animate-miro-float-alt"
          >
            <img
              src="https://framerusercontent.com/images/QeyLBoPrWkgQgRWBRSNHgjvygE.svg?width=347&height=292"
              alt="Product specification doc card"
              draggable={false}
              className="w-full h-auto rounded-2xl shadow-[0_12px_32px_rgba(25,24,18,0.09)] select-none pointer-events-none"
            />
          </motion.div>

          {/* Right Draggable Workflow Diagram Card + Live Collaborator Cursors */}
          <motion.div
            drag
            dragMomentum={false}
            dragSnapToOrigin
            whileTap={{ scale: 0.985, cursor: "grabbing" }}
            className="hidden md:block absolute -right-32 xl:-right-16 top-6 w-[430px] xl:w-[560px] cursor-grab z-10 animate-miro-float-alt"
          >
            <div className="relative">
              <img
                src="https://framerusercontent.com/images/0vI8qnLAcRrcJnR1mD6Zvz1Juqo.svg?width=784&height=418"
                alt="Collaborative workflow diagram"
                draggable={false}
                className="w-full h-auto rounded-2xl shadow-[0_12px_34px_rgba(25,24,18,0.08)] select-none pointer-events-none"
              />
              {/* Collaborator Rad */}
              <div className="absolute -top-4 left-12">
                <CollaboratorPill
                  name="Rad"
                  avatarUrl="https://framerusercontent.com/images/hxmGIee0j4wLp4wcDyiGOm9PY.png?width=543&height=543"
                  color="#3859ff"
                  cursorSide="bottom-right"
                />
              </div>
              {/* Collaborator Brie */}
              <div className="absolute bottom-6 left-28">
                <CollaboratorPill
                  name="Brie"
                  avatarUrl="https://framerusercontent.com/images/N9yF3kgyckNB0yHBBJHC73oYtg4.png?width=543&height=543"
                  color="#e87ef1"
                  cursorSide="top-left"
                />
              </div>
            </div>
          </motion.div>

          {/* Center AI Agent Icons + Glassmorphic Prompt Widget */}
          <div className="absolute left-1/2 -translate-x-1/2 bottom-8 sm:bottom-12 z-30 w-[340px] sm:w-[392px] flex flex-col items-center gap-4">
            {/* 4 Draggable Frosted-Glass AI Agent Squares (Claude, Cursor, Codex, Kiro) */}
            <div className="flex items-center justify-center gap-2.5">
              {/* Claude */}
              <motion.button
                type="button"
                drag
                dragMomentum={false}
                dragSnapToOrigin
                onClick={() => {
                  setActiveAgent("claude");
                  setPromptText(AGENT_PROMPTS.claude);
                }}
                style={{ rotate: -6 }}
                whileHover={{ scale: 1.06 }}
                whileTap={{ scale: 0.96 }}
                title="Claude agent prompt"
                className={`size-[56px] rounded-[12px] backdrop-blur-md bg-white/75 border flex items-center justify-center shadow-[0_2px_10px_rgba(0,0,0,0.08)] cursor-grab active:cursor-grabbing transition-colors ${
                  activeAgent === "claude"
                    ? "border-[#d97757]"
                    : "border-white/80"
                }`}
              >
                <svg
                  viewBox="0 0 29.036 28.551"
                  className="size-7"
                  aria-label="Claude"
                >
                  <path
                    d="M 6.156 19.794 L 11.47 16.042 L 11.537 15.759 L 11.426 15.615 L 11.151 15.645 L 10.2 15.685 L 6.964 15.936 L 4.153 16.114 L 1.426 16.253 L 0.728 16.179 L 0 15.406 L 0.022 14.98 L 0.556 14.535 L 1.385 14.521 L 3.214 14.454 L 5.959 14.356 L 7.948 14.265 L 10.908 14.261 L 11.374 14.212 L 11.42 14.018 L 11.249 13.919 L 11.112 13.815 L 8.091 12.205 L 4.826 10.512 L 3.105 9.52 L 2.178 9.023 L 1.684 8.518 L 1.37 7.336 L 2.064 6.392 L 3.126 6.353 L 3.403 6.396 L 4.558 7.103 L 7.024 8.626 L 10.234 10.5 L 10.708 10.816 L 10.869 10.674 L 10.881 10.585 L 10.652 10.279 L 8.723 7.529 L 6.681 4.739 L 5.782 3.589 L 5.501 2.872 C 5.397 2.577 5.318 2.327 5.285 2.016 L 6.051 0.713 L 6.528 0.502 L 7.737 0.536 L 8.285 0.918 L 9.203 2.529 L 10.684 5.063 L 12.925 8.483 L 13.583 9.499 L 13.978 10.461 L 14.119 10.754 L 14.307 10.734 L 14.288 10.56 L 14.227 8.507 L 14.247 5.977 L 14.183 2.731 L 14.182 1.814 L 14.517 0.681 L 15.348 0 L 16.081 0.259 L 16.742 1.019 L 16.718 1.557 L 16.61 3.803 L 16.306 7.336 L 16.114 9.7 L 16.368 9.674 L 16.628 9.353 L 17.641 7.672 L 19.358 5.002 L 20.127 3.933 L 21.031 2.745 L 21.63 2.163 L 22.865 2.033 L 23.916 3.285 L 23.655 4.719 L 22.553 6.46 L 21.642 7.933 L 20.345 10.121 L 19.572 11.843 L 19.672 11.963 L 19.896 11.918 L 23.234 10.836 L 25.044 10.31 L 27.206 9.703 L 28.251 10.062 L 28.41 10.522 L 28.119 11.527 L 25.826 12.354 L 23.122 13.195 L 19.111 14.595 L 19.065 14.637 L 19.13 14.703 L 21.002 14.683 L 21.799 14.642 L 23.739 14.439 L 27.381 14.329 L 28.39 14.852 L 29.036 15.554 L 29.002 16.144 L 27.626 17.034 L 25.616 16.776 L 20.924 16.17 L 19.312 15.944 L 19.095 15.967 L 19.109 16.096 L 20.552 17.234 L 23.176 19.141 L 26.472 21.61 L 26.698 22.282 L 26.369 22.865 L 25.956 22.849 L 23.11 21.148 L 21.999 20.363 L 19.49 18.67 L 19.337 18.686 L 19.358 18.889 L 19.971 19.608 L 23.219 23.518 L 23.5 24.792 L 23.34 25.232 L 22.641 25.562 L 21.827 25.5 L 19.943 23.375 L 17.976 20.964 L 16.365 18.788 L 16.209 18.901 L 16.315 27.644 L 15.984 28.127 L 15.147 28.551 L 14.362 28.076 L 13.882 27.225 L 14.082 25.425 L 14.305 23.078 L 14.491 21.213 L 14.592 18.908 L 14.717 18.133 L 14.698 18.084 L 14.533 18.123 L 13.065 20.651 L 10.828 24.439 L 8.995 26.858 L 8.521 27.106 L 7.618 26.752 L 7.615 25.954 L 8.019 25.201 L 10.494 21.277 L 11.98 18.851 L 12.956 17.438 L 12.928 17.252 L 12.863 17.259 L 5.793 22.966 L 4.46 23.281 L 3.821 22.799 L 3.799 21.901 L 4.044 21.582 L 6.16 19.778 L 6.153 19.786 Z"
                    fill="rgb(217,119,87)"
                  />
                </svg>
              </motion.button>

              {/* Cursor */}
              <motion.button
                type="button"
                drag
                dragMomentum={false}
                dragSnapToOrigin
                onClick={() => {
                  setActiveAgent("cursor");
                  setPromptText(AGENT_PROMPTS.cursor);
                }}
                style={{ rotate: 5 }}
                whileHover={{ scale: 1.06 }}
                whileTap={{ scale: 0.96 }}
                title="Cursor agent prompt"
                className={`size-[56px] rounded-[12px] backdrop-blur-md bg-white/75 border flex items-center justify-center shadow-[0_2px_10px_rgba(0,0,0,0.08)] cursor-grab active:cursor-grabbing transition-colors ${
                  activeAgent === "cursor"
                    ? "border-[#191812]"
                    : "border-white/80"
                }`}
              >
                <svg
                  viewBox="0 0 29.228 29.141"
                  className="size-7"
                  aria-label="Cursor"
                >
                  <path
                    d="M 27.504 8.297 C 27.647 8.401 27.76 8.541 27.833 8.702 C 27.905 8.863 27.933 9.04 27.916 9.216 L 26.509 22.561 C 26.471 22.919 26.244 23.23 25.915 23.376 L 13.719 28.789 C 13.327 28.963 12.872 28.915 12.525 28.664 L 1.726 20.842 C 1.433 20.63 1.277 20.28 1.314 19.921 L 2.721 6.574 C 2.76 6.217 2.986 5.907 3.314 5.761 L 15.511 0.35 C 15.903 0.176 16.358 0.223 16.705 0.475 L 27.503 8.296 Z M 26.677 9.215 C 26.617 9.081 26.49 8.989 26.344 8.973 L 4.145 6.647 C 3.996 6.631 3.922 6.824 4.042 6.911 L 14.283 14.329 C 14.487 14.478 14.597 14.723 14.571 14.974 L 13.248 27.526 C 13.233 27.675 13.425 27.747 13.514 27.627 L 26.633 9.624 C 26.72 9.505 26.737 9.349 26.677 9.215 Z"
                    fill="#191812"
                  />
                </svg>
              </motion.button>

              {/* Codex */}
              <motion.button
                type="button"
                drag
                dragMomentum={false}
                dragSnapToOrigin
                onClick={() => {
                  setActiveAgent("codex");
                  setPromptText(AGENT_PROMPTS.codex);
                }}
                style={{ rotate: -4 }}
                whileHover={{ scale: 1.06 }}
                whileTap={{ scale: 0.96 }}
                title="Codex agent prompt"
                className={`size-[56px] rounded-[12px] backdrop-blur-md bg-white/75 border flex items-center justify-center shadow-[0_2px_10px_rgba(0,0,0,0.08)] cursor-grab active:cursor-grabbing transition-colors ${
                  activeAgent === "codex"
                    ? "border-[#3941ff]"
                    : "border-white/80"
                }`}
              >
                <svg
                  viewBox="0 0 29.228 29.141"
                  className="size-7"
                  aria-label="Codex"
                >
                  <defs>
                    <linearGradient
                      id="miro-hero-codex-grad"
                      x1="0.44"
                      x2="0.56"
                      y1="0"
                      y2="1"
                    >
                      <stop offset="0" stopColor="rgb(177,167,255)" />
                      <stop offset="1" stopColor="rgb(57,65,255)" />
                    </linearGradient>
                  </defs>
                  <path
                    d="M 9.091 2.619 C 10.083 2.085 11.197 1.812 12.325 1.828 C 13.778 1.843 15.121 2.318 16.356 3.252 C 17.894 2.742 19.454 2.719 20.889 3.206 L 21.136 3.293 C 22.645 3.868 23.891 4.973 24.64 6.4 C 25.016 7.099 25.246 7.842 25.333 8.636 C 25.416 9.224 25.414 9.82 25.325 10.407 C 26.322 11.335 27.024 12.35 27.411 13.496 C 28.041 15.492 27.81 17.377 26.72 19.147 L 26.549 19.406 C 25.813 20.449 24.787 21.254 23.598 21.724 C 23.302 22.663 23.097 23.367 22.656 24.096 C 21.543 25.931 19.744 27.073 17.604 27.286 C 15.898 27.456 14.323 26.992 12.874 25.896 C 12.181 26.115 11.622 26.2 11.012 26.257 C 10.041 26.351 9.062 26.222 8.148 25.882 C 7.191 25.528 6.331 24.957 5.635 24.213 C 4.683 22.973 3.744 20.893 3.904 18.784 C 3.124 18.038 2.532 17.284 2.124 16.43 C 1.45 14.997 1.437 13.217 1.545 12.449 C 1.86 10.806 2.655 9.459 3.925 8.41 C 4.45 8.008 5.033 7.687 5.675 7.405 C 5.862 6.452 6.184 5.623 6.662 4.883 C 7.263 3.933 8.099 3.153 9.091 2.619 Z M 15.685 17.221 C 15.203 17.3 14.867 17.739 14.918 18.223 C 14.968 18.707 15.389 19.068 15.877 19.043 L 21.099 18.496 C 21.816 18.476 22.027 17.549 21.749 16.979 C 21.54 16.739 21.221 16.624 20.907 16.674 L 15.685 17.222 Z M 9.114 11.137 C 8.818 10.726 8.244 10.632 7.831 10.928 C 7.419 11.223 7.325 11.796 7.621 12.207 L 9.784 15.2 L 8.288 18.449 C 8.177 18.922 8.613 19.65 8.911 19.721 C 9.523 19.792 9.836 19.421 9.959 19.213 L 11.676 15.48 C 11.815 15.181 11.78 14.83 11.586 14.563 Z"
                    fill="url(#miro-hero-codex-grad)"
                  />
                </svg>
              </motion.button>

              {/* Kiro */}
              <motion.button
                type="button"
                drag
                dragMomentum={false}
                dragSnapToOrigin
                onClick={() => {
                  setActiveAgent("kiro");
                  setPromptText(AGENT_PROMPTS.kiro);
                }}
                style={{ rotate: 6 }}
                whileHover={{ scale: 1.06 }}
                whileTap={{ scale: 0.96 }}
                title="Kiro agent prompt"
                className={`size-[56px] rounded-[12px] backdrop-blur-md bg-white/75 border flex items-center justify-center shadow-[0_2px_10px_rgba(0,0,0,0.08)] cursor-grab active:cursor-grabbing transition-colors ${
                  activeAgent === "kiro"
                    ? "border-[#9047ff]"
                    : "border-white/80"
                }`}
              >
                <svg
                  viewBox="0 0 31.739 31.645"
                  className="size-7"
                  aria-label="Kiro"
                >
                  <path
                    d="M 8.552 0.58 L 26.212 2.431 C 27.409 2.838 29.468 3.839 31.08 7.712 L 29.299 26.16 C 28.816 27.484 26.481 30.399 24.619 30.882 L 5.366 29.197 C 3.075 28.055 1.095 25.907 0.579 23.145 L 2.438 5.516 C 3.707 2.31 5.754 0.789 8.552 0.58 Z"
                    fill="rgb(144,71,255)"
                  />
                  <path
                    d="M 16.796 6.374 C 18.414 6.481 19.261 6.749 20.098 7.194 C 22.849 8.656 23.852 11.412 23.826 14.373 C 23.802 17.003 23.304 19.339 22.066 21.676 C 21.143 23.42 19.989 24.78 18.051 25.418 C 16.834 25.593 15.652 24.521 15.499 23.991 C 14.358 24.615 11.968 25.229 9.78 23.086 C 9.668 22.245 10.063 21.263 10.504 20.564 C 9.478 20.886 7.627 21.11 7.565 19.504 C 7.535 18.701 8.237 17.985 8.624 17.323 C 9.33 16.117 9.86 13.383 12.178 8.317 C 13.412 7.058 15.037 6.41 16.796 6.374 Z"
                    fill="#ffffff"
                  />
                  <circle cx="17.1" cy="13.3" r="1.3" fill="#000000" />
                  <circle cx="20.3" cy="13.5" r="1.3" fill="#000000" />
                </svg>
              </motion.button>
            </div>

            {/* Glassmorphic AI Prompt Border + Prompt Box */}
            <div className="w-full rounded-[16px] p-3 bg-white/35 backdrop-blur-md border border-white/80 shadow-[0_14px_40px_rgba(25,24,18,0.12)]">
              <div className="w-full rounded-[12px] bg-white/95 px-3.5 py-3.5 shadow-[0_1px_3px_rgba(0,0,0,0.05)] flex flex-col gap-2.5">
                <textarea
                  rows={2}
                  value={promptText}
                  onChange={(e) => setPromptText(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !e.shiftKey) {
                      e.preventDefault();
                      handlePromptRun();
                    }
                  }}
                  aria-label="Canvas AI prompt"
                  className="w-full resize-none border-0 bg-transparent p-0 text-[14.5px] leading-[1.42] text-[#191812] focus:outline-none"
                />

                <div className="flex items-center justify-between pt-0.5">
                  <button
                    type="button"
                    onClick={handlePromptRun}
                    aria-label="Attach context"
                    className="size-7 rounded-lg flex items-center justify-center text-[#222428] hover:bg-[#f4f4f1] transition-colors cursor-pointer"
                  >
                    <Plus className="size-4" strokeWidth={1.8} />
                  </button>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={handlePromptRun}
                      aria-label="Voice prompt"
                      className="size-7 rounded-lg flex items-center justify-center text-[#222428] hover:bg-[#f4f4f1] transition-colors cursor-pointer"
                    >
                      <Mic className="size-4" strokeWidth={1.8} />
                    </button>
                    <button
                      type="button"
                      onClick={handlePromptRun}
                      aria-label="Generate on canvas"
                      className="size-7 rounded-[10px] bg-[#1c1c1c] hover:bg-black text-white flex items-center justify-center transition-colors cursor-pointer"
                    >
                      <ArrowUp className="size-4" strokeWidth={2.1} />
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Bottom Enterprise Logo Strip */}
        <MiroCustomerLogos />
      </div>
    </section>
  );
}
