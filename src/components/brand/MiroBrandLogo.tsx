import React from "react";

interface MiroBrandLogoProps {
  showWordmark?: boolean;
  darkText?: boolean;
  size?: "sm" | "md" | "lg";
}

/**
 * Iconic Miro-inspired Brand Mark (#ffd02f sunshine yellow tile with slanted #050038 M-strokes)
 * paired with geometric tight-tracked Roobert/Figtree wordmark.
 */
export default function MiroBrandLogo({
  showWordmark = true,
  darkText = true,
  size = "md",
}: MiroBrandLogoProps) {
  const boxClass =
    size === "sm"
      ? "w-7 h-7 rounded-[7px]"
      : size === "lg"
        ? "w-10 h-10 rounded-[10px]"
        : "w-8 h-8 rounded-[8px]";

  const svgSize = size === "sm" ? 16 : size === "lg" ? 22 : 18;
  const textClass =
    size === "sm"
      ? "text-[17px]"
      : size === "lg"
        ? "text-[24px]"
        : "text-[20px]";

  return (
    <span className="inline-flex items-center gap-2 select-none">
      <span
        className={`${boxClass} bg-[#ffd02f] flex items-center justify-center shrink-0 shadow-[inset_0_-1px_0_rgba(5,0,56,0.12)]`}
      >
        <svg
          width={svgSize}
          height={svgSize}
          viewBox="0 0 24 24"
          fill="none"
          aria-hidden="true"
        >
          {/* Miro-style 3 slanted forward pillars forming 'M' */}
          <path
            d="M16.9 3.5H13.8L16.1 8.4L11.2 3.5H8.1L10.6 9.3L5.6 3.5H2.5L5.3 10.6L2.5 20.5H5.6L10.6 11.4L8.1 20.5H11.2L16.1 10.5L13.8 20.5H16.9L21.5 8.2L16.9 3.5Z"
            fill="#050038"
          />
        </svg>
      </span>
      {showWordmark && (
        <span
          className={`font-miro-display font-extrabold tracking-[-0.04em] leading-none ${textClass} ${
            darkText ? "text-[#050038]" : "text-white"
          }`}
        >
          memo
        </span>
      )}
    </span>
  );
}
