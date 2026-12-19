"use client";

import React, { useEffect, useState } from "react";

export interface LaserPoint {
  x: number;
  y: number;
  t: number;
}

export interface LaserStroke {
  id: string;
  clientId: string;
  authorName: string;
  color: string;
  points: LaserPoint[];
}

export const LASER_TTL_MS = 2200;

interface LaserTrailsOverlayProps {
  strokes: LaserStroke[];
  onPruneExpired: (cutoffTime: number) => void;
}

export function LaserPointerIcon({
  className = "w-[18px] h-[18px]",
}: {
  className?: string;
}) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <path d="M5 19L14.5 9.5" />
      <circle cx="17.5" cy="6.5" r="2.5" fill="currentColor" />
      <path d="M17.5 1.8V3" />
      <path d="M22.2 6.5H21" />
      <path d="M20.8 3.2L19.9 4.1" />
      <path d="M14.2 3.2L15.1 4.1" />
    </svg>
  );
}

export default function LaserTrailsOverlay({
  strokes,
  onPruneExpired,
}: LaserTrailsOverlayProps) {
  const [now, setNow] = useState<number>(() => Date.now());
  const hasStrokes = strokes.length > 0;

  useEffect(() => {
    if (!hasStrokes) return;
    let rafId = 0;
    let lastPrune = Date.now();

    const tick = () => {
      const ts = Date.now();
      setNow(ts);
      if (ts - lastPrune > 180) {
        lastPrune = ts;
        onPruneExpired(ts - LASER_TTL_MS);
      }
      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [hasStrokes, onPruneExpired]);

  if (!hasStrokes) return null;

  return (
    <>
      {strokes.map((stroke) => {
        const livePts = stroke.points.filter((p) => now - p.t < LASER_TTL_MS);
        if (livePts.length === 0) return null;

        let minX = Infinity;
        let minY = Infinity;
        let maxX = -Infinity;
        let maxY = -Infinity;
        for (const pt of livePts) {
          if (pt.x < minX) minX = pt.x;
          if (pt.y < minY) minY = pt.y;
          if (pt.x > maxX) maxX = pt.x;
          if (pt.y > maxY) maxY = pt.y;
        }
        const pad = 32;
        const boxX = minX - pad;
        const boxY = minY - pad;
        const boxW = Math.max(64, maxX - minX + pad * 2);
        const boxH = Math.max(64, maxY - minY + pad * 2);

        const tip = livePts[livePts.length - 1];
        const tipAge = Math.max(0, now - tip.t);
        const strokeAlpha = Math.max(
          0,
          Math.min(1, 1 - tipAge / LASER_TTL_MS)
        );

        const d = livePts
          .map((pt, idx) => `${idx === 0 ? "M" : "L"} ${pt.x} ${pt.y}`)
          .join(" ");

        const baseColor = stroke.color || "#ff3b30";

        return (
          <svg
            key={stroke.id}
            style={{
              left: boxX,
              top: boxY,
              opacity: strokeAlpha,
            }}
            width={boxW}
            height={boxH}
            viewBox={`${boxX} ${boxY} ${boxW} ${boxH}`}
            className="absolute pointer-events-none overflow-visible z-50"
          >
            {livePts.length >= 2 && (
              <>
                {/* Soft outer laser glow */}
                <path
                  d={d}
                  fill="none"
                  stroke={baseColor}
                  strokeOpacity={0.28}
                  strokeWidth={14}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                {/* Vivid mid laser beam */}
                <path
                  d={d}
                  fill="none"
                  stroke={baseColor}
                  strokeOpacity={0.88}
                  strokeWidth={5.5}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                {/* Bright hot inner core */}
                <path
                  d={d}
                  fill="none"
                  stroke="#ffffff"
                  strokeOpacity={0.92}
                  strokeWidth={2}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </>
            )}
            {/* Glowing laser tip */}
            <circle
              cx={tip.x}
              cy={tip.y}
              r={8}
              fill={baseColor}
              fillOpacity={0.32}
            />
            <circle cx={tip.x} cy={tip.y} r={4} fill={baseColor} />
            <circle cx={tip.x} cy={tip.y} r={1.8} fill="#ffffff" />
          </svg>
        );
      })}
    </>
  );
}
