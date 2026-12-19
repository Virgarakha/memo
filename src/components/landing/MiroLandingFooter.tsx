/* eslint-disable @next/next/no-img-element */
"use client";

import React, { useState } from "react";
import Link from "next/link";
import { ChevronDown, Globe, ShieldCheck, Star } from "lucide-react";

interface FooterColumn {
  title: string;
  links: { label: string; href: string }[];
}

const FOOTER_COLUMNS: FooterColumn[] = [
  {
    title: "Product",
    links: [
      { label: "Apps & Integrations", href: "#intelligent-canvas" },
      { label: "Templates", href: "#get-started" },
      { label: "Developer Platform", href: "https://github.com/Virgarakha/memo" },
      { label: "Memo for Devices", href: "/dashboard" },
      { label: "Enterprise Guard", href: "#teamwork-ai" },
      { label: "Accessibility", href: "#use-cases" },
      { label: "Changelog", href: "https://github.com/Virgarakha/memo/commits" },
    ],
  },
  {
    title: "Solutions",
    links: [
      { label: "AI Platform", href: "#teamwork-ai" },
      { label: "Product Acceleration", href: "#use-cases" },
      { label: "Business Acceleration", href: "#impact" },
      { label: "Platform and Capabilities", href: "#intelligent-canvas" },
    ],
  },
  {
    title: "Tools",
    links: [
      { label: "Agile Tools", href: "/board/new?template=kanban" },
      { label: "Graphs", href: "/board/new?template=flowchart" },
      { label: "Online Sticky Notes", href: "/board/new?template=brainstorm" },
      { label: "Customer Journey Mapping", href: "#use-cases" },
      { label: "Wireframe", href: "/board/new" },
      { label: "Kanban Board", href: "/board/new?template=kanban" },
      { label: "AI Prototype Generator", href: "/board/new" },
      { label: "AI Diagram Generator", href: "/board/new?template=flowchart" },
      { label: "AI Flowchart Generator", href: "/board/new?template=flowchart" },
      { label: "AI Mind Map Generator", href: "/board/new?template=mindmap" },
      { label: "Online Whiteboard", href: "/board/new" },
      { label: "Diagram Online", href: "/board/new?template=flowchart" },
    ],
  },
  {
    title: "Resources",
    links: [
      { label: "Customer Stories", href: "#impact" },
      { label: "Academy", href: "#get-started" },
      { label: "Help Center", href: "#get-started" },
      { label: "Blog", href: "#get-started" },
      { label: "Status", href: "/dashboard" },
      { label: "Community", href: "https://github.com/Virgarakha/memo" },
      { label: "Events", href: "#teamwork-ai" },
      { label: "Solution Partners", href: "#get-started" },
      { label: "Security", href: "#footer" },
    ],
  },
  {
    title: "Company",
    links: [
      { label: "About Us", href: "https://github.com/Virgarakha/memo" },
      { label: "Careers 🚀", href: "https://github.com/Virgarakha/memo" },
      { label: "In the News", href: "#impact" },
    ],
  },
  {
    title: "Plans & Pricing",
    links: [
      { label: "Open Source (Free)", href: "/dashboard" },
      { label: "Business", href: "/dashboard" },
      { label: "Enterprise", href: "/dashboard" },
      { label: "Consultants", href: "/dashboard" },
      { label: "Education", href: "/dashboard" },
      { label: "Startups", href: "/dashboard" },
      { label: "NPOs", href: "/dashboard" },
      { label: "Contact sales", href: "https://github.com/Virgarakha/memo" },
    ],
  },
];

const COMPLIANCE_BADGES = [
  "ISO 42001 READY",
  "ISO 27001 CERTIFIED",
  "SOC 2 COMPLIANT",
  "GDPR COMPLIANT",
];

export default function MiroLandingFooter() {
  const [openAccordion, setOpenAccordion] = useState<string | null>(null);

  return (
    <footer id="footer" className="p-2.5 sm:p-4 text-white">
      <div className="bg-[#0d0c07] rounded-[24px] sm:rounded-[32px] px-5 sm:px-10 py-10 sm:py-16">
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
                    {expanded ? (
                      <ul className="list-none m-0 p-0 pt-2.5 pb-1 space-y-2">
                        {col.links.map((lnk) => (
                          <li key={lnk.label}>
                            <Link
                              href={lnk.href}
                              className="text-[13px] text-white/80 hover:text-white block"
                            >
                              {lnk.label}
                            </Link>
                          </li>
                        ))}
                      </ul>
                    ) : null}
                  </div>
                );
              })}
            </div>
          </nav>

          {/* Compliance Badges & Reviews Row */}
          <div className="py-8 border-t border-[#2a2923] flex flex-col lg:flex-row lg:items-center justify-between gap-6">
            <div className="flex flex-wrap items-center gap-3">
              {COMPLIANCE_BADGES.map((badge) => (
                <span
                  key={badge}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#2a2923] bg-[#191812] px-3 py-1.5 text-[11px] font-semibold tracking-[0.04em] text-white/85"
                >
                  <ShieldCheck className="size-3.5 text-[#fde050]" />
                  {badge}
                </span>
              ))}
            </div>

            <div className="flex items-center gap-2.5 text-[13px] text-white/80">
              <div className="flex items-center gap-0.5 text-[#fde050]">
                {Array.from({ length: 5 }).map((_, idx) => (
                  <Star key={idx} className="size-3.5 fill-[#fde050]" />
                ))}
              </div>
              <span>20,000+ reviews from Capterra, G2 and Trustradius</span>
            </div>
          </div>

          {/* Language, Social & App Badges Row */}
          <div className="py-6 flex flex-wrap items-center justify-between gap-6">
            <div className="flex flex-wrap items-center gap-5">
              <button
                type="button"
                className="inline-flex items-center gap-1.5 text-[13px] text-white hover:opacity-75 transition-opacity cursor-pointer"
              >
                <Globe className="size-3.5" />
                <span>English</span>
              </button>

              <div className="flex items-center gap-4 text-white/80 text-[13px]">
                <a
                  href="https://github.com/Virgarakha/memo"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hover:text-white transition-colors"
                >
                  GitHub
                </a>
                <a
                  href="https://x.com"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hover:text-white transition-colors"
                >
                  X
                </a>
                <a
                  href="https://linkedin.com"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hover:text-white transition-colors"
                >
                  LinkedIn
                </a>
                <a
                  href="https://youtube.com"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hover:text-white transition-colors"
                >
                  YouTube
                </a>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <img
                src="https://images.ctfassets.net/x3tur5ylnyf2/32kQ9JkxEseUIjSm18OLKy/3263ebe3fe9c1ab1c992827edebc83a9/Download_on_the_App_Store_Badge_US-UK_RGB_blk_092917_3.svg"
                alt="Download on the App Store"
                width={120}
                height={40}
                loading="lazy"
                className="h-9 w-auto"
              />
              <img
                src="https://images.ctfassets.net/x3tur5ylnyf2/7Lryw2nfTo2luGgMD2TnoY/4b56104f1efaa82f79886cf1d94408f2/google-play-badge.svg"
                alt="Download on Google Play"
                width={135}
                height={40}
                loading="lazy"
                className="h-9 w-auto"
              />
            </div>
          </div>

          <hr className="m-0 h-px border-0 bg-[#2a2923]" />

          {/* Bottom Legal & Brand Mark Row */}
          <div className="pt-6 flex flex-wrap items-center justify-between gap-6 text-[13px] leading-[18px]">
            <div className="flex items-center gap-3">
              <svg
                width="24"
                height="24"
                viewBox="0 0 24 24"
                fill="none"
                aria-hidden="true"
              >
                <path
                  d="M0 6C0 2.68629 2.68629 0 6 0H18C21.3137 0 24 2.68629 24 6V18C24 21.3137 21.3137 24 18 24H6C2.68629 24 0 21.3137 0 18V6Z"
                  fill="#FFDD33"
                />
                <path
                  fillRule="evenodd"
                  clipRule="evenodd"
                  d="M15.9558 4.57495H13.7771L15.5927 7.76487L11.5985 4.57495H9.41982L11.4169 8.47384L7.24116 4.57495H5.0625L7.24116 9.53775L5.0625 19.4625H7.24116L11.4169 8.82878L9.41982 19.4625H11.5985L15.5927 8.11981L13.7771 19.4625H15.9558L19.95 7.0559L15.9558 4.57495Z"
                  fill="#1C1C1E"
                />
              </svg>
              <p className="m-0 text-white/90">Memo © 2026</p>
            </div>

            <div className="flex flex-wrap gap-x-6 gap-y-2 text-white/85">
              <Link
                href="/login"
                className="hover:opacity-75 transition-opacity no-underline"
              >
                Terms of Service
              </Link>
              <Link
                href="/login"
                className="hover:opacity-75 transition-opacity no-underline"
              >
                Privacy Policy
              </Link>
              <Link
                href="/"
                className="hover:opacity-75 transition-opacity no-underline"
              >
                Manage Cookies
              </Link>
              <Link
                href="/"
                className="hover:opacity-75 transition-opacity no-underline"
              >
                Do Not Sell or Share My Personal Information
              </Link>
            </div>
          </div>
        </div>
      </div>
    </footer>
  );
}
