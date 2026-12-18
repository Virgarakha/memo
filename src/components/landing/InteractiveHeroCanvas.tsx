"use client";

import { useRef, useState } from "react";
import { Code2, Layers, MousePointer2, Network } from "lucide-react";

interface MiniCard {
  id: string;
  kind: "sticky" | "code" | "node";
  x: number;
  y: number;
  w: number;
  h: number;
  fill: string;
  border: string;
  title?: string;
  body: string;
  meta?: string;
}

const INITIAL_CARDS: MiniCard[] = [
  {
    id: "s1",
    kind: "sticky",
    x: 42,
    y: 78,
    w: 186,
    h: 132,
    fill: "#fff6b3",
    border: "#e8dc84",
    body: "Reduce onboarding friction by opening guest boards without signup.",
    meta: "4 votes",
  },
  {
    id: "s2",
    kind: "sticky",
    x: 246,
    y: 94,
    w: 186,
    h: 132,
    fill: "#dcfce7",
    border: "#b8ebc9",
    body: "Sync offline edits in an outbox queue and flush on reconnect.",
    meta: "6 votes",
  },
  {
    id: "code1",
    kind: "code",
    x: 472,
    y: 68,
    w: 252,
    h: 158,
    fill: "#141518",
    border: "#2a2d34",
    title: "schema.sql",
    body: "CREATE TABLE boards (\n  id uuid PRIMARY KEY,\n  team_id uuid REFERENCES teams(id),\n  public_access text\n);",
  },
  {
    id: "erd1",
    kind: "node",
    x: 780,
    y: 96,
    w: 196,
    h: 108,
    fill: "#ffffff",
    border: "#d4d6dd",
    title: "boards",
    body: "id: uuid (PK)\nteam_id: uuid → teams\npublic_access: text",
  },
];

export default function InteractiveHeroCanvas() {
  const [cards, setCards] = useState<MiniCard[]>(INITIAL_CARDS);
  const [clustered, setClustered] = useState(false);
  const [erdHighlighted, setErdHighlighted] = useState(false);
  const [selectedId, setSelectedId] = useState<string>("code1");
  const dragRef = useRef<{
    id: string;
    startX: number;
    startY: number;
    origX: number;
    origY: number;
  } | null>(null);

  function handleClusterToggle() {
    const next = !clustered;
    setClustered(next);
    setCards((prev) =>
      prev.map((c) => {
        if (c.id === "s1") {
          return next ? { ...c, x: 54, y: 104 } : { ...c, x: 42, y: 78 };
        }
        if (c.id === "s2") {
          return next ? { ...c, x: 254, y: 104 } : { ...c, x: 246, y: 94 };
        }
        return c;
      })
    );
  }

  const codeCard = cards.find((c) => c.id === "code1");
  const erdCard = cards.find((c) => c.id === "erd1");

  return (
    <div className="rounded-[12px] border border-[#e2e2df] bg-white shadow-[0_12px_36px_rgba(15,23,42,0.06),0_1px_2px_rgba(15,23,42,0.04)] overflow-hidden">
      {/* Minimal Workspace Top Chrome */}
      <div className="h-11 px-4 border-b border-[#ecece9] bg-[#fafaf9] flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <span className="text-[13px] font-semibold text-[#1c1c1e] truncate">
            Q2 Architecture &amp; Discovery
          </span>
          <span className="hidden sm:inline-flex items-center gap-1.5 text-[11.5px] text-[#6e6e73]">
            <span className="w-1.5 h-1.5 rounded-full bg-[#1c1c1e]/40" />
            Synced
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={handleClusterToggle}
            className={`h-7 px-2.5 rounded-[6px] border text-[12px] font-medium inline-flex items-center gap-1.5 transition cursor-pointer ${
              clustered
                ? "border-[#4262ff] bg-[#eef2ff] text-[#4262ff]"
                : "border-[#e2e2df] bg-white hover:bg-[#f5f5f3] text-[#1c1c1e]"
            }`}
          >
            <Layers className="w-3.5 h-3.5" strokeWidth={1.7} />
            <span>Cluster notes</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setErdHighlighted((v) => !v);
              setSelectedId("erd1");
            }}
            className={`h-7 px-2.5 rounded-[6px] border text-[12px] font-medium inline-flex items-center gap-1.5 transition cursor-pointer ${
              erdHighlighted
                ? "border-[#4262ff] bg-[#eef2ff] text-[#4262ff]"
                : "border-[#e2e2df] bg-white hover:bg-[#f5f5f3] text-[#1c1c1e]"
            }`}
          >
            <Network className="w-3.5 h-3.5" strokeWidth={1.7} />
            <span>SQL → ERD</span>
          </button>
        </div>
      </div>

      {/* Interactive Drag Surface */}
      <div
        onPointerMove={(e) => {
          const dr = dragRef.current;
          if (!dr) return;
          const dx = e.clientX - dr.startX;
          const dy = e.clientY - dr.startY;
          setCards((prev) =>
            prev.map((c) =>
              c.id === dr.id
                ? {
                    ...c,
                    x: Math.max(16, Math.min(820, dr.origX + dx)),
                    y: Math.max(24, Math.min(220, dr.origY + dy)),
                  }
                : c
            )
          );
        }}
        onPointerUp={() => {
          dragRef.current = null;
        }}
        onPointerLeave={() => {
          dragRef.current = null;
        }}
        style={{
          backgroundImage:
            "radial-gradient(rgba(28, 28, 30, 0.14) 1px, transparent 1px)",
          backgroundSize: "20px 20px",
        }}
        className="relative h-[340px] bg-[#fbfaf8] overflow-x-auto overflow-y-hidden select-none"
      >
        <div className="relative min-w-[1010px] h-full">
          {/* Topic Frame when clustered */}
          {clustered && (
            <div
              style={{ left: 36, top: 64, width: 422, height: 196 }}
              className="absolute rounded-[10px] border border-[#d4d6dd] bg-white/75 transition-all"
            >
              <span className="absolute -top-5 left-0 text-[11.5px] font-medium text-[#6e6e73]">
                Frame · Core Reliability &amp; Access
              </span>
            </div>
          )}

          {/* Smart Connector Wire between SQL Code Block & ERD Table Node */}
          {codeCard && erdCard && (
            <svg className="absolute inset-0 w-full h-full pointer-events-none">
              <defs>
                <marker
                  id="hero-arrow"
                  viewBox="0 0 10 10"
                  refX="8"
                  refY="5"
                  markerWidth="6"
                  markerHeight="6"
                  orient="auto-start-reverse"
                >
                  <path
                    d="M 0 1.5 L 9 5 L 0 8.5 z"
                    fill={erdHighlighted ? "#4262ff" : "#6e6e73"}
                  />
                </marker>
              </defs>
              <path
                d={`M ${codeCard.x + codeCard.w} ${codeCard.y + codeCard.h / 2} C ${
                  codeCard.x + codeCard.w + 34
                } ${codeCard.y + codeCard.h / 2}, ${erdCard.x - 34} ${
                  erdCard.y + erdCard.h / 2
                }, ${erdCard.x - 2} ${erdCard.y + erdCard.h / 2}`}
                fill="none"
                stroke={erdHighlighted ? "#4262ff" : "#8e8e93"}
                strokeWidth={erdHighlighted ? 2 : 1.5}
                markerEnd="url(#hero-arrow)"
              />
            </svg>
          )}

          {/* Draggable Canvas Objects */}
          {cards.map((card) => {
            const isSelected = selectedId === card.id;
            return (
              <div
                key={card.id}
                onPointerDown={(e) => {
                  setSelectedId(card.id);
                  dragRef.current = {
                    id: card.id,
                    startX: e.clientX,
                    startY: e.clientY,
                    origX: card.x,
                    origY: card.y,
                  };
                  try {
                    e.currentTarget.setPointerCapture(e.pointerId);
                  } catch {
                    // Ignore capture failures
                  }
                }}
                style={{
                  left: card.x,
                  top: card.y,
                  width: card.w,
                  height: card.h,
                  backgroundColor: card.fill,
                  borderColor: isSelected ? "#4262ff" : card.border,
                }}
                className={`absolute rounded-[8px] border transition-shadow cursor-grab active:cursor-grabbing ${
                  isSelected
                    ? "ring-1 ring-[#4262ff] shadow-[0_6px_18px_rgba(66,98,255,0.12)]"
                    : "shadow-[0_2px_6px_rgba(0,0,0,0.05)]"
                }`}
              >
                {card.kind === "sticky" && (
                  <div className="p-3.5 h-full flex flex-col justify-between">
                    <p className="text-[12.5px] leading-snug text-[#1c1c1e]">
                      {card.body}
                    </p>
                    <div className="flex items-center justify-between text-[11px] text-[#52525b]">
                      <span>Drag to move</span>
                      <span className="px-1.5 py-0.5 rounded bg-black/5 font-medium tabular-nums">
                        {card.meta}
                      </span>
                    </div>
                  </div>
                )}

                {card.kind === "code" && (
                  <div className="h-full flex flex-col text-white">
                    <div className="h-7 px-3 border-b border-white/10 flex items-center justify-between text-[11px] text-[#a1a1aa]">
                      <span className="inline-flex items-center gap-1.5 font-mono">
                        <Code2 className="w-3 h-3" />
                        {card.title}
                      </span>
                      <span className="font-mono text-[10px]">SQL</span>
                    </div>
                    <pre className="p-3 font-mono text-[11px] leading-[1.55] text-[#e4e4e7] overflow-hidden whitespace-pre-wrap">
                      {card.body}
                    </pre>
                  </div>
                )}

                {card.kind === "node" && (
                  <div className="h-full flex flex-col">
                    <div className="px-3 py-1.5 border-b border-[#ecece9] bg-[#f7f7f5] rounded-t-[7px] flex items-center justify-between">
                      <span className="font-mono text-[11.5px] font-semibold text-[#1c1c1e]">
                        {card.title}
                      </span>
                      <span className="text-[10px] text-[#6e6e73]">table</span>
                    </div>
                    <pre className="p-2.5 font-mono text-[11px] leading-[1.5] text-[#3a3a3c]">
                      {card.body}
                    </pre>
                  </div>
                )}
              </div>
            );
          })}

          {/* Multiplayer Presence Cursor */}
          <div className="hidden sm:flex items-center gap-1.5 absolute bottom-7 left-[430px] pointer-events-none">
            <MousePointer2 className="w-3.5 h-3.5 text-[#1c1c1e] fill-[#1c1c1e] -rotate-12" />
            <span className="px-2 py-0.5 rounded-[5px] bg-[#1c1c1e] text-white text-[11px] font-medium">
              Maya · reviewing schema
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
