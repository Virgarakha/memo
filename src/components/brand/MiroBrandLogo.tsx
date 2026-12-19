import React from "react";

interface MemoBirdMarkProps {
  size?: number;
  withTile?: boolean;
  className?: string;
}

/**
 * Original Memo Brand Mark (#12 Origami Paper Bird):
 * 3-facet origami paper crane whose folded wings subtly form an 'M'.
 */
export function MemoBirdMark({
  size = 28,
  withTile = false,
  className = "",
}: MemoBirdMarkProps) {
  if (withTile) {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 64 64"
        fill="none"
        aria-hidden="true"
        className={`shrink-0 ${className}`}
      >
        <rect width="64" height="64" rx="16" fill="#0D2A2E" />
        <g transform="translate(5 5) scale(0.84)">
          <path d="M8 22L28 48L32 31L8 22Z" fill="#0F766E" />
          <path d="M56 16L32 31L40 49L56 16Z" fill="#14B8A6" />
          <path d="M28 48L40 49L32 31L28 48Z" fill="#115E59" />
          <path d="M8 22L24 14L32 31L8 22Z" fill="#5EEAD4" />
          <circle cx="51.5" cy="18" r="2.2" fill="#FFFFFF" />
        </g>
      </svg>
    );
  }

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      aria-hidden="true"
      className={`shrink-0 ${className}`}
    >
      <path d="M8 22L28 48L32 31L8 22Z" fill="#0F766E" />
      <path d="M56 16L32 31L40 49L56 16Z" fill="#14B8A6" />
      <path d="M28 48L40 49L32 31L28 48Z" fill="#0D2A2E" />
      <path d="M8 22L24 14L32 31L8 22Z" fill="#5EEAD4" />
      <circle cx="51.5" cy="18" r="2.2" fill="#FFFFFF" />
    </svg>
  );
}

interface MiroBrandLogoProps {
  showWordmark?: boolean;
  darkText?: boolean;
  size?: "sm" | "md" | "lg";
}

export default function MiroBrandLogo({
  showWordmark = true,
  darkText = true,
  size = "md",
}: MiroBrandLogoProps) {
  const iconSize = size === "sm" ? 28 : size === "lg" ? 40 : 32;
  const textClass =
    size === "sm"
      ? "text-[17px]"
      : size === "lg"
        ? "text-[24px]"
        : "text-[20px]";

  return (
    <span className="inline-flex items-center gap-2 select-none">
      <MemoBirdMark size={iconSize} />
      {showWordmark && (
        <span
          className={`font-miro-display font-extrabold tracking-[-0.04em] leading-none ${textClass} ${
            darkText ? "text-[#0D2A2E]" : "text-white"
          }`}
        >
          memo
        </span>
      )}
    </span>
  );
}
