import type { CanvasWidget, WidgetStyle } from "@/types/memo";
import {
  createEmptyDiagramData,
  DEFAULT_STARTER_MERMAID,
  parseMermaidToDiagram,
} from "@/lib/diagram-engine";
import { DEFAULT_CODE_SNIPPET } from "@/components/board/CodeBlockWidget";
import {
  DEFAULT_ARTIFACT_CALCULATOR_HTML,
  DEFAULT_ARTIFACT_DASHBOARD_HTML,
  DEFAULT_ARTIFACT_LANDING_HTML,
} from "@/components/board/ArtifactSandboxWidget";
import { generateUuid } from "@/lib/id";

export type FormatCategoryKey =
  | "prototype"
  | "diagram"
  | "code"
  | "artifact"
  | "chart"
  | "gantt"
  | "db_table"
  | "table"
  | "timeline"
  | "kanban"
  | "matrix"
  | "journey"
  | "doc"
  | "slides"
  | "engage"
  | "talktrack"
  | "flows"
  | "kpi_card";

export interface FormatBuildContext {
  boardId: string;
  pageId?: string;
  originX: number;
  originY: number;
  baseZ: number;
  userId: string | null;
  authorName: string;
}

function makeWidget(
  ctx: FormatBuildContext,
  partial: Omit<
    CanvasWidget,
    "id" | "board_id" | "rotation" | "is_locked" | "created_by" | "author_name"
  > & { id?: string }
): CanvasWidget {
  return {
    id: partial.id ?? generateUuid(),
    board_id: ctx.boardId,
    page_id: partial.page_id ?? ctx.pageId ?? "main",
    parent_frame_id: partial.parent_frame_id,
    type: partial.type,
    x: Math.round(partial.x),
    y: Math.round(partial.y),
    width: Math.round(partial.width),
    height: Math.round(partial.height),
    rotation: 0,
    z_index: partial.z_index,
    content: partial.content,
    style: partial.style,
    is_locked: false,
    created_by: ctx.userId,
    author_name: ctx.authorName,
  };
}

export function buildFormatPreset(
  category: FormatCategoryKey,
  presetKey: string,
  ctx: FormatBuildContext
): CanvasWidget[] {
  const { originX: x, originY: y, baseZ: z } = ctx;

  // 1. TABLE PRESETS
  if (category === "table") {
    if (presetKey === "project_tracker") {
      return [
        makeWidget(ctx, {
          parent_frame_id: null,
          type: "table",
          x,
          y,
          width: 680,
          height: 310,
          z_index: z + 1,
          content: "Project Tracker",
          style: {
            fill: "#ffffff",
            stroke: "#16a34a",
            tableData: {
              columns: [
                { id: "c1", name: "Workstream / Task", kind: "text" },
                { id: "c2", name: "Owner", kind: "owner" },
                { id: "c3", name: "Status", kind: "status" },
                { id: "c4", name: "Priority", kind: "priority" },
              ],
              rows: [
                {
                  id: generateUuid(),
                  c1: "Riset Arsitektur & User Flow",
                  c2: ctx.authorName,
                  c3: "Done",
                  c4: "High",
                },
                {
                  id: generateUuid(),
                  c1: "Implementasi Infinite Canvas & Formats",
                  c2: "Frontend Team",
                  c3: "In Progress",
                  c4: "High",
                },
                {
                  id: generateUuid(),
                  c1: "Uji Coba Kolaborasi Realtime & RLS",
                  c2: "QA Lead",
                  c3: "Todo",
                  c4: "Medium",
                },
              ],
            },
          },
        }),
      ];
    }

    if (presetKey === "product_backlog") {
      return [
        makeWidget(ctx, {
          parent_frame_id: null,
          type: "table",
          x,
          y,
          width: 700,
          height: 320,
          z_index: z + 1,
          content: "Product Backlog",
          style: {
            fill: "#ffffff",
            stroke: "#16a34a",
            tableData: {
              columns: [
                { id: "c1", name: "User Story / Feature", kind: "text" },
                { id: "c2", name: "Priority", kind: "priority" },
                { id: "c3", name: "Sprint", kind: "text" },
                { id: "c4", name: "Status", kind: "status" },
              ],
              rows: [
                {
                  id: generateUuid(),
                  c1: "Sebagai PM, saya bisa membuat Table & Kanban di kanvas",
                  c2: "High",
                  c3: "Sprint 12",
                  c4: "In Progress",
                },
                {
                  id: generateUuid(),
                  c1: "Sebagai fasilitator, saya bisa merekam Talktrack",
                  c2: "Medium",
                  c3: "Sprint 12",
                  c4: "Todo",
                },
                {
                  id: generateUuid(),
                  c1: "Sebagai tamu, saya bisa membuka link publik Visitor",
                  c2: "High",
                  c3: "Sprint 11",
                  c4: "Done",
                },
              ],
            },
          },
        }),
      ];
    }

    if (presetKey === "dependency_tracker") {
      return [
        makeWidget(ctx, {
          parent_frame_id: null,
          type: "table",
          x,
          y,
          width: 700,
          height: 310,
          z_index: z + 1,
          content: "Dependency Tracker",
          style: {
            fill: "#ffffff",
            stroke: "#16a34a",
            tableData: {
              columns: [
                { id: "c1", name: "Deliverable", kind: "text" },
                { id: "c2", name: "Depends On (Team)", kind: "owner" },
                { id: "c3", name: "Risk Level", kind: "priority" },
                { id: "c4", name: "Status", kind: "status" },
              ],
              rows: [
                {
                  id: generateUuid(),
                  c1: "Auth SSO & Magic Link",
                  c2: "Platform Security",
                  c3: "High",
                  c4: "Done",
                },
                {
                  id: generateUuid(),
                  c1: "Realtime Broadcast Sync",
                  c2: "Core Infra",
                  c3: "Medium",
                  c4: "In Progress",
                },
                {
                  id: generateUuid(),
                  c1: "Mobile UI Kit Finalization",
                  c2: "Design System",
                  c3: "Low",
                  c4: "Blocked",
                },
              ],
            },
          },
        }),
      ];
    }

    // Default: Miro "Table view" (Title | Text | Text with 5 clean rows)
    return [
      makeWidget(ctx, {
        parent_frame_id: null,
        type: "table",
        x,
        y,
        width: 780,
        height: 416,
        z_index: z + 1,
        content: "Table view",
        style: {
          fill: "#ffffff",
          stroke: "#16a34a",
          tableData: {
            columns: [
              { id: "c1", name: "Title", kind: "text" },
              { id: "c2", name: "Text", kind: "text" },
              { id: "c3", name: "Text", kind: "text" },
            ],
            rows: Array.from({ length: 5 }, () => ({
              id: generateUuid(),
              c1: "",
              c2: "",
              c3: "",
            })),
          },
        },
      }),
    ];
  }

  // 2. TIMELINE PRESETS
  if (category === "timeline") {
    const title =
      presetKey === "quarterly_roadmap"
        ? "Quarterly Product Roadmap"
        : presetKey === "release_schedule"
          ? "Sprint Release Schedule"
          : "Project Timeline";
    const periods =
      presetKey === "release_schedule"
        ? ["Week 1", "Week 2", "Week 3", "Week 4", "Week 5", "Week 6"]
        : ["Q1", "Q2", "Q3", "Q4", "H1 Next", "H2 Next"];

    return [
      makeWidget(ctx, {
        parent_frame_id: null,
        type: "timeline",
        x,
        y,
        width: 740,
        height: 310,
        z_index: z + 1,
        content: title,
        style: {
          timelineData: {
            periods,
            bars: [
              {
                id: generateUuid(),
                lane: "Discovery",
                label: "User Research & Architecture",
                startCol: 0,
                span: 2,
                color: "#818cf8",
              },
              {
                id: generateUuid(),
                lane: "Core Build",
                label: "Canvas Engine + Structured Formats",
                startCol: 1,
                span: 3,
                color: "#34d399",
              },
              {
                id: generateUuid(),
                lane: "Growth & GTM",
                label: "Public Launch & Enterprise Onboarding",
                startCol: 3,
                span: 3,
                color: "#fbbf24",
              },
            ],
          },
        },
      }),
    ];
  }

  // 3. KANBAN PRESETS
  if (category === "kanban") {
    const isBug = presetKey === "bug_triage";
    return [
      makeWidget(ctx, {
        parent_frame_id: null,
        type: "kanban",
        x,
        y,
        width: 780,
        height: 390,
        z_index: z + 1,
        content: isBug
          ? "Bug Triage Kanban"
          : presetKey === "sprint_board"
            ? "Agile Sprint Board"
            : "Kanban Board",
        style: {
          kanbanData: {
            columns: [
              {
                id: "col-todo",
                title: isBug ? "Reported" : "To Do",
                color: "#e2e8f0",
                cards: [
                  {
                    id: generateUuid(),
                    text: isBug
                      ? "Periksa validasi form login mobile"
                      : "Desain skema notifikasi in-app",
                    tag: isBug ? "P1" : "Design",
                  },
                  {
                    id: generateUuid(),
                    text: isBug
                      ? "Optimasi ukuran ekspor PNG besar"
                      : "Integrasi template Journey Map",
                    tag: isBug ? "P2" : "Product",
                  },
                ],
              },
              {
                id: "col-doing",
                title: isBug ? "Investigating" : "In Progress",
                color: "#bfdbfe",
                cards: [
                  {
                    id: generateUuid(),
                    text: "Implementasi menu Formats ala Miro",
                    tag: "Core",
                  },
                ],
              },
              {
                id: "col-done",
                title: isBug ? "Resolved" : "Done",
                color: "#bbf7d0",
                cards: [
                  {
                    id: generateUuid(),
                    text: "Realtime WebSocket + RLS Multi-tenant",
                    tag: "Infra",
                  },
                ],
              },
            ],
          },
        },
      }),
    ];
  }

  // 4. MATRIX PRESETS
  if (category === "matrix") {
    const isSwot = presetKey === "swot";
    const isEisenhower = presetKey === "eisenhower";
    return [
      makeWidget(ctx, {
        parent_frame_id: null,
        type: "matrix",
        x,
        y,
        width: 640,
        height: 460,
        z_index: z + 1,
        content: isSwot
          ? "SWOT Analysis Matrix"
          : isEisenhower
            ? "Eisenhower Decision Matrix"
            : "Impact vs. Effort Matrix",
        style: {
          matrixData: {
            xAxisLabel: isSwot
              ? "Internal vs External"
              : isEisenhower
                ? "Urgency →"
                : "Implementation Effort →",
            yAxisLabel: isSwot ? "Helpful / Harmful" : "Business Impact ↑",
            quadrants: isSwot
              ? [
                  {
                    id: "q1",
                    title: "💪 Strengths",
                    color: "#dcfce7",
                    items: ["Realtime cepat 60fps", "Akses Visitor tanpa login"],
                  },
                  {
                    id: "q2",
                    title: "⚠️ Weaknesses",
                    color: "#fef9c3",
                    items: ["Butuh edukasi shortcut baru"],
                  },
                  {
                    id: "q3",
                    title: "🚀 Opportunities",
                    color: "#e0e7ff",
                    items: ["Otomasi AI Sidekicks & Flows"],
                  },
                  {
                    id: "q4",
                    title: "🛡️ Threats",
                    color: "#fee2e2",
                    items: ["Kompetisi suite dokumen tradisional"],
                  },
                ]
              : [
                  {
                    id: "q1",
                    title: "⚡ Quick Wins (High Impact, Low Effort)",
                    color: "#dcfce7",
                    items: ["Template siap pakai 1-klik", "Live voting sticky"],
                  },
                  {
                    id: "q2",
                    title: "🏔️ Major Bets (High Impact, High Effort)",
                    color: "#e0e7ff",
                    items: ["Multi-step Canvas Flows", "Talktrack camera tour"],
                  },
                  {
                    id: "q3",
                    title: "🧩 Fill-Ins (Low Impact, Low Effort)",
                    color: "#fef9c3",
                    items: ["Variasi tema grid tambahan"],
                  },
                  {
                    id: "q4",
                    title: "⏸️ Defer / Avoid (Low Impact, High Effort)",
                    color: "#fee2e2",
                    items: ["Integrasi legacy on-prem"],
                  },
                ],
          },
        },
      }),
    ];
  }

  // 5. JOURNEY MAP
  if (category === "journey") {
    return [
      makeWidget(ctx, {
        parent_frame_id: null,
        type: "journey",
        x,
        y,
        width: 820,
        height: 360,
        z_index: z + 1,
        content: "Customer Journey Map",
        style: {
          journeyData: {
            stages: [
              "1. Awareness",
              "2. Onboarding",
              "3. First Collaboration",
              "4. Team Adoption",
            ],
            rows: [
              {
                label: "User Action",
                cells: [
                  "Membuka landing page Memo",
                  "Daftar & otomatis masuk First Board",
                  "Share link Visitor ke rekan tim",
                  "Membuat Spaces & standar Blueprints",
                ],
              },
              {
                label: "Emotion & Pain",
                cells: [
                  "🤔 Penasaran dengan kecepatan",
                  "😊 Senang langsung siap pakai",
                  "🤩 Kagum kursor bergerak real-time",
                  "🚀 Produktif lintas divisi",
                ],
              },
              {
                label: "Opportunity",
                cells: [
                  "Tampilkan demo interaktif",
                  "Rekomendasi template sesuai role",
                  "1-klik copy link tanpa friksi",
                  "Analitik aktivitas Space",
                ],
              },
            ],
          },
        },
      }),
    ];
  }

  // 6. MEMO DOC
  if (category === "doc") {
    return [
      makeWidget(ctx, {
        parent_frame_id: null,
        type: "doc",
        x,
        y,
        width: 520,
        height: 450,
        z_index: z + 1,
        content: "Product Requirements Document (PRD)",
        style: {
          docData: {
            subtitle: `Disusun oleh ${ctx.authorName} • Dokumen Hidup di Kanvas`,
            blocks: [
              {
                id: generateUuid(),
                kind: "heading",
                text: "1. Latar Belakang & Tujuan",
              },
              {
                id: generateUuid(),
                kind: "paragraph",
                text: "Menyatukan proses brainstorming bebas dengan dokumen spesifikasi, tabel tracker, dan prototipe interaktif dalam satu kanvas tanpa berpindah tab.",
              },
              {
                id: generateUuid(),
                kind: "heading",
                text: "2. Kriteria Keberhasilan (Checklist)",
              },
              {
                id: generateUuid(),
                kind: "todo",
                text: "Menu Formats bertingkat dengan template Table, Kanban, & Timeline",
                checked: true,
              },
              {
                id: generateUuid(),
                kind: "todo",
                text: "Generator otomatis menggunakan Sidekicks & eksekusi Flows",
                checked: false,
              },
              {
                id: generateUuid(),
                kind: "todo",
                text: "Rekaman tur kamera Talktrack langsung di atas kanvas",
                checked: false,
              },
            ],
          },
        },
      }),
    ];
  }

  // 7. PROTOTYPE
  if (category === "prototype") {
    const isDesktop = presetKey === "web_dashboard";
    return [
      makeWidget(ctx, {
        parent_frame_id: null,
        type: "prototype",
        x,
        y,
        width: isDesktop ? 560 : 320,
        height: isDesktop ? 390 : 520,
        z_index: z + 1,
        content: isDesktop
          ? "Web App UI Prototype"
          : "Mobile App UI Prototype",
        style: {
          prototypeData: {
            device: isDesktop ? "desktop" : "mobile",
            appName: "Memo Pulse",
            activeScreen: 0,
            screens: [
              {
                title: "Home Overview",
                hero: "Selamat Pagi! 3 Sprint Aktif Hari Ini",
                items: [
                  "⚡ Design Review bersama Tim Produk (10:00)",
                  "📊 Product Backlog telah diperbarui",
                  "✅ 12 Tugas selesai minggu ini",
                ],
                cta: "Mulai Sesi Baru",
              },
              {
                title: "Analytics & Insights",
                hero: "Konversi Onboarding Naik +28%",
                items: [
                  "👥 1.420 Kolaborator Aktif",
                  "⏱️ Rata-rata Time-to-Value: 18 detik",
                  "🌟 Skor Kepuasan Tim: 4.9 / 5.0",
                ],
                cta: "Bagikan Laporan",
              },
            ],
          },
        },
      }),
    ];
  }

  // 8. DIAGRAM (Miro Diagram Container with Quick-Start Options & Focus Editor)
  if (category === "diagram") {
    const prefilled = presetKey === "flowchart_sample";
    const diagramData = prefilled
      ? (() => {
          const parsed = parseMermaidToDiagram(DEFAULT_STARTER_MERMAID);
          return {
            direction: parsed.direction,
            mermaidCode: DEFAULT_STARTER_MERMAID,
            nodes: parsed.nodes,
            edges: parsed.edges,
          };
        })()
      : createEmptyDiagramData();

    return [
      makeWidget(ctx, {
        parent_frame_id: null,
        type: "diagram",
        x,
        y,
        width: 840,
        height: 470,
        z_index: z + 1,
        content: "Diagram",
        style: {
          fill: "#ffffff",
          stroke: "#d97706",
          diagramData,
        },
      }),
    ];
  }

  // 9. SLIDES (3-Slide 16:9 Presentation Deck on Canvas)
  if (category === "slides") {
    const s1 = generateUuid();
    const s2 = generateUuid();
    const s3 = generateUuid();
    return [
      makeWidget(ctx, {
        id: s1,
        parent_frame_id: null,
        type: "frame",
        x,
        y,
        width: 560,
        height: 320,
        z_index: 1,
        content: "Slide 1 • Executive Vision",
        style: { fill: "#ffffff", stroke: "#ef4444" },
      }),
      makeWidget(ctx, {
        parent_frame_id: s1,
        type: "text",
        x: x + 45,
        y: y + 95,
        width: 470,
        height: 90,
        z_index: z + 2,
        content: "🚀 Product Strategy Kickoff\nMenyatukan Ide, Dokumen, & Eksekusi",
        style: { fontSize: 24, textColor: "#0f172a" },
      }),
      makeWidget(ctx, {
        id: s2,
        parent_frame_id: null,
        type: "frame",
        x: x + 610,
        y,
        width: 560,
        height: 320,
        z_index: 1,
        content: "Slide 2 • Key Insights",
        style: { fill: "#fff1f2", stroke: "#f43f5e" },
      }),
      makeWidget(ctx, {
        parent_frame_id: s2,
        type: "sticky",
        x: x + 650,
        y: y + 70,
        width: 220,
        height: 180,
        z_index: z + 3,
        content: "💡 Temuan Utama:\nTim bergerak 3x lebih cepat saat PRD & prototipe berada di satu kanvas.",
        style: { fill: "#fef08a", fontSize: 15 },
      }),
      makeWidget(ctx, {
        parent_frame_id: s2,
        type: "sticky",
        x: x + 905,
        y: y + 70,
        width: 220,
        height: 180,
        z_index: z + 4,
        content: "📈 Target Q2:\nAdopsi penuh pada 100% sesi sprint planning.",
        style: { fill: "#bbf7d0", fontSize: 15 },
      }),
      makeWidget(ctx, {
        id: s3,
        parent_frame_id: null,
        type: "frame",
        x: x + 1220,
        y,
        width: 560,
        height: 320,
        z_index: 1,
        content: "Slide 3 • Next Steps",
        style: { fill: "#ffffff", stroke: "#ef4444" },
      }),
      makeWidget(ctx, {
        parent_frame_id: s3,
        type: "shape",
        x: x + 1350,
        y: y + 110,
        width: 300,
        height: 100,
        z_index: z + 5,
        content: "Klik 'Present' di Top Bar untuk mulai Slide Show →",
        style: {
          variant: "rounded",
          fill: "#ffe4e6",
          stroke: "#e11d48",
          strokeWidth: 2,
          textColor: "#881337",
          fontSize: 15,
        },
      }),
    ];
  }

  // 10. ENGAGE ACTIVITIES (Interactive Live Poll / 1-5 Pulse Scale / Word Cloud)
  if (category === "engage") {
    if (presetKey === "wordcloud") {
      return [
        makeWidget(ctx, {
          parent_frame_id: null,
          type: "engage",
          x,
          y,
          width: 420,
          height: 320,
          z_index: z + 1,
          content: "Live Word Cloud",
          style: {
            engageData: {
              mode: "wordcloud",
              question: "Describe our next release in one word:",
              options: [],
              words: [
                { text: "Fast", count: 4 },
                { text: "Collaborative", count: 3 },
                { text: "AI-First", count: 5 },
                { text: "Clean", count: 2 },
              ],
              allowPublicVote: true,
              hideResults: false,
            },
          },
        }),
      ];
    }

    if (presetKey === "scale") {
      return [
        makeWidget(ctx, {
          parent_frame_id: null,
          type: "engage",
          x,
          y,
          width: 420,
          height: 300,
          z_index: z + 1,
          content: "Team Sentiment Pulse",
          style: {
            engageData: {
              mode: "scale",
              question: "How confident are you about our launch timeline?",
              options: [],
              scaleCounts: { "1": 0, "2": 1, "3": 2, "4": 4, "5": 3 },
              scaleMinLabel: "Needs Work",
              scaleMaxLabel: "Ship Ready",
              allowPublicVote: true,
              hideResults: false,
            },
          },
        }),
      ];
    }

    return [
      makeWidget(ctx, {
        parent_frame_id: null,
        type: "engage",
        x,
        y,
        width: 420,
        height: 330,
        z_index: z + 1,
        content: "Live Pulse Poll",
        style: {
          engageData: {
            mode: "poll",
            question: "Which focus area delivers the biggest impact next sprint?",
            options: [
              { id: "opt1", label: "AI Flows & Canvas Automation", votes: 3 },
              { id: "opt2", label: "Live Data & KPI Dashboards", votes: 2 },
              { id: "opt3", label: "Mobile Touch & Offline Mode", votes: 1 },
            ],
            allowPublicVote: true,
            hideResults: false,
          },
        },
      }),
    ];
  }

  // 11. FLOWS (Multi-Step Connected AI/Smart Canvas Pipeline)
  if (category === "flows") {
    const srcFrameId = generateUuid();
    const st1 = generateUuid();
    const st2 = generateUuid();
    const flowNode1 = generateUuid();
    const flowNode2 = generateUuid();

    return [
      makeWidget(ctx, {
        id: srcFrameId,
        parent_frame_id: null,
        type: "frame",
        x,
        y,
        width: 490,
        height: 320,
        z_index: 1,
        content: "Step 1 • Input Sticky Insights",
        style: { fill: "#faf5ff", stroke: "#c084fc" },
      }),
      makeWidget(ctx, {
        id: st1,
        parent_frame_id: srcFrameId,
        type: "sticky",
        x: x + 28,
        y: y + 60,
        width: 205,
        height: 190,
        z_index: z + 2,
        content: "Checkout satu klik untuk pelanggan berlangganan",
        style: { fill: "#fef08a", fontSize: 15, votes: 5 },
      }),
      makeWidget(ctx, {
        id: st2,
        parent_frame_id: srcFrameId,
        type: "sticky",
        x: x + 255,
        y: y + 60,
        width: 205,
        height: 190,
        z_index: z + 3,
        content: "Notifikasi status pesanan real-time via WhatsApp & App",
        style: { fill: "#bbf7d0", fontSize: 15, votes: 4 },
      }),
      makeWidget(ctx, {
        id: flowNode1,
        parent_frame_id: null,
        type: "flow",
        x: x + 580,
        y: y + 40,
        width: 340,
        height: 235,
        z_index: z + 4,
        content: "Flow Step 2 • Synthesize Action Table",
        style: {
          flowData: {
            targetFormat: "table",
            prompt: "Konversi seluruh ide sticky notes di Frame hulu menjadi Tabel Prioritas Backlog.",
            status: "idle",
          },
        },
      }),
      makeWidget(ctx, {
        id: flowNode2,
        parent_frame_id: null,
        type: "flow",
        x: x + 1010,
        y: y + 40,
        width: 340,
        height: 235,
        z_index: z + 5,
        content: "Flow Step 3 • Generate PRD & Prototype",
        style: {
          flowData: {
            targetFormat: "doc",
            prompt: "Susun dokumen spesifikasi PRD otomatis dari hasil sintesis ide tim.",
            status: "idle",
          },
        },
      }),
      makeWidget(ctx, {
        parent_frame_id: null,
        type: "connector",
        x: x + 490,
        y: y + 160,
        width: 90,
        height: 10,
        z_index: z + 6,
        content: "Context",
        style: {
          fromId: srcFrameId,
          toId: flowNode1,
          stroke: "#9333ea",
          strokeWidth: 2.5,
          routing: "curved",
          endArrow: true,
        },
      }),
      makeWidget(ctx, {
        parent_frame_id: null,
        type: "connector",
        x: x + 920,
        y: y + 160,
        width: 90,
        height: 10,
        z_index: z + 7,
        content: "Chain",
        style: {
          fromId: flowNode1,
          toId: flowNode2,
          stroke: "#9333ea",
          strokeWidth: 2.5,
          routing: "curved",
          endArrow: true,
        },
      }),
    ];
  }

  // 12. DEVELOPER CODE BLOCK & SQL -> ERD SCHEMA
  if (category === "code") {
    const isTs = presetKey === "typescript";
    const isPy = presetKey === "python";
    return [
      makeWidget(ctx, {
        parent_frame_id: null,
        type: "code",
        x,
        y,
        width: 520,
        height: 340,
        z_index: z + 1,
        content: isTs ? "api-handler.ts" : isPy ? "pipeline.py" : "schema.sql",
        style: {
          codeData: {
            language: isTs ? "typescript" : isPy ? "python" : "sql",
            theme: "dark",
            showLineNumbers: true,
            code: isTs
              ? `export async function syncBoardWidgets(boardId: string) {\n  const res = await fetch(\`/api/boards/\${boardId}/svg\`);\n  if (!res.ok) throw new Error("Sync failed");\n  return await res.text();\n}`
              : isPy
                ? `def cluster_sticky_notes(notes: list[str]) -> dict[str, list[str]]:\n    clusters: dict[str, list[str]] = {}\n    for note in notes:\n        key = note.split()[0].lower() if note else "general"\n        clusters.setdefault(key, []).append(note)\n    return clusters`
                : DEFAULT_CODE_SNIPPET,
          },
        },
      }),
    ];
  }

  // 13. LIVE INTERACTIVE HTML / TAILWIND / CHART ARTIFACT SANDBOX
  if (category === "artifact") {
    const isCalc = presetKey === "calculator";
    const isLanding = presetKey === "landing";
    return [
      makeWidget(ctx, {
        parent_frame_id: null,
        type: "artifact",
        x,
        y,
        width: isCalc ? 440 : isLanding ? 460 : 580,
        height: isCalc ? 400 : isLanding ? 410 : 420,
        z_index: z + 1,
        content: isCalc
          ? "ROI & Savings Calculator"
          : isLanding
            ? "Interactive Concept Card"
            : "Live KPI Dashboard Artifact",
        style: {
          artifactData: {
            preset: isCalc ? "calculator" : isLanding ? "landing" : "dashboard",
            theme: isLanding ? "dark" : "light",
            html: isCalc
              ? DEFAULT_ARTIFACT_CALCULATOR_HTML
              : isLanding
                ? DEFAULT_ARTIFACT_LANDING_HTML
                : DEFAULT_ARTIFACT_DASHBOARD_HTML,
          },
        },
      }),
    ];
  }

  // 14. DATA-LINKED LIVE CHARTS (AND FORMULA TABLE + CHART BUNDLE)
  if (category === "chart") {
    if (presetKey === "linked_bundle") {
      const tableId = generateUuid();
      const chartId = generateUuid();
      return [
        makeWidget(ctx, {
          id: tableId,
          parent_frame_id: null,
          type: "table",
          x,
          y,
          width: 500,
          height: 320,
          z_index: z + 1,
          content: "Quarterly Growth Metrics (Formulas)",
          style: {
            fill: "#ffffff",
            tableData: {
              columns: [
                { id: "c1", name: "Quarter", kind: "text" },
                { id: "c2", name: "Revenue ($k)", kind: "text" },
                { id: "c3", name: "Active Users", kind: "text" },
              ],
              rows: [
                { id: "r1", c1: "Q1", c2: "48", c3: "1200" },
                { id: "r2", c1: "Q2", c2: "74", c3: "2150" },
                { id: "r3", c1: "Q3", c2: "105", c3: "3400" },
                { id: "r4", c1: "Q4", c2: "142", c3: "4900" },
                { id: "r5", c1: "Total", c2: "=SUM(B1:B4)", c3: "=SUM(C1:C4)" },
              ],
            },
          },
        }),
        makeWidget(ctx, {
          id: chartId,
          parent_frame_id: null,
          type: "chart",
          x: x + 530,
          y,
          width: 460,
          height: 320,
          z_index: z + 2,
          content: "Live Quarterly Revenue",
          style: {
            fill: "#ffffff",
            chartData: {
              title: "Live Quarterly Revenue",
              chartType: "bar",
              sourceTableWidgetId: tableId,
              labelColumnId: "c1",
              valueColumnId: "c2",
            },
          },
        }),
      ];
    }

    const chartType =
      presetKey === "line" || presetKey === "donut" || presetKey === "funnel"
        ? presetKey
        : "bar";

    return [
      makeWidget(ctx, {
        parent_frame_id: null,
        type: "chart",
        x,
        y,
        width: 460,
        height: 320,
        z_index: z + 1,
        content:
          chartType === "donut"
            ? "Channel Distribution"
            : chartType === "line"
              ? "Monthly Growth Trend"
              : chartType === "funnel"
                ? "Conversion Funnel"
                : "KPI Bar Chart",
        style: {
          fill: "#ffffff",
          chartData: {
            title: "Live Metrics Chart",
            chartType,
            sourceTableWidgetId: null,
            fallbackRows:
              chartType === "funnel"
                ? [
                    { label: "Visited", value: 1200 },
                    { label: "Signed Up", value: 640 },
                    { label: "Activated", value: 390 },
                    { label: "Retained", value: 245 },
                  ]
                : [
                    { label: "Q1", value: 48 },
                    { label: "Q2", value: 74 },
                    { label: "Q3", value: 105 },
                    { label: "Q4", value: 142 },
                  ],
          },
        },
      }),
    ];
  }

  // 15. INTERACTIVE GANTT ROADMAP & TIMELINE
  if (category === "gantt") {
    const todayIso = new Date().toISOString().slice(0, 10);
    return [
      makeWidget(ctx, {
        parent_frame_id: null,
        type: "gantt",
        x,
        y,
        width: 780,
        height: 340,
        z_index: z + 1,
        content:
          presetKey === "launch"
            ? "Product Launch Gantt"
            : "Engineering Sprint Roadmap",
        style: {
          fill: "#ffffff",
          ganttData: {
            startDateIso: todayIso,
            totalDays: 28,
            tasks: [
              {
                id: generateUuid(),
                title: "Discovery & Architecture",
                lane: "Design",
                owner: "Product",
                startDay: 0,
                durationDays: 5,
                progress: 100,
                color: "#8b5cf6",
                dependsOnId: null,
              },
              {
                id: generateUuid(),
                title: "Core Canvas Implementation",
                lane: "Engineering",
                owner: "Frontend",
                startDay: 4,
                durationDays: 9,
                progress: 50,
                color: "#3859ff",
                dependsOnId: null,
              },
              {
                id: generateUuid(),
                title: "API & Realtime Sync",
                lane: "Engineering",
                owner: "Backend",
                startDay: 6,
                durationDays: 8,
                progress: 25,
                color: "#0ea5e9",
                dependsOnId: null,
              },
              {
                id: generateUuid(),
                title: "QA Testing & Release",
                lane: "Launch",
                owner: "QA Lead",
                startDay: 14,
                durationDays: 6,
                progress: 0,
                color: "#10b981",
                dependsOnId: null,
              },
            ],
          },
        },
      }),
    ];
  }

  // 16. INTERACTIVE VISUAL DATABASE TABLE (2-WAY ERD <-> SQL / PRISMA / DRIZZLE)
  if (category === "db_table") {
    if (presetKey === "users_projects") {
      const usersId = generateUuid();
      const projectsId = generateUuid();
      return [
        makeWidget(ctx, {
          id: usersId,
          parent_frame_id: null,
          type: "db_table",
          x,
          y,
          width: 310,
          height: 230,
          z_index: z + 1,
          content: "users",
          style: {
            fill: "#ffffff",
            dbTableData: {
              tableName: "users",
              schemaName: "public",
              accentColor: "#3859ff",
              columns: [
                { id: generateUuid(), name: "id", dataType: "uuid", isPk: true, isNullable: false },
                { id: generateUuid(), name: "email", dataType: "text", isUnique: true, isNullable: false },
                { id: generateUuid(), name: "full_name", dataType: "text", isNullable: true },
                { id: generateUuid(), name: "created_at", dataType: "timestamptz", isNullable: false },
              ],
            },
          },
        }),
        makeWidget(ctx, {
          id: projectsId,
          parent_frame_id: null,
          type: "db_table",
          x: x + 390,
          y,
          width: 310,
          height: 260,
          z_index: z + 2,
          content: "projects",
          style: {
            fill: "#ffffff",
            dbTableData: {
              tableName: "projects",
              schemaName: "public",
              accentColor: "#10b981",
              columns: [
                { id: generateUuid(), name: "id", dataType: "uuid", isPk: true, isNullable: false },
                {
                  id: generateUuid(),
                  name: "owner_id",
                  dataType: "uuid",
                  isFk: true,
                  referencesTable: "users",
                  isNullable: false,
                },
                { id: generateUuid(), name: "title", dataType: "text", isNullable: false },
                { id: generateUuid(), name: "metadata", dataType: "jsonb", isNullable: false },
                { id: generateUuid(), name: "created_at", dataType: "timestamptz", isNullable: false },
              ],
            },
          },
        }),
        makeWidget(ctx, {
          parent_frame_id: null,
          type: "connector",
          x: 0,
          y: 0,
          width: 0,
          height: 0,
          z_index: z + 3,
          content: "1:N owner_id",
          style: {
            fromId: projectsId,
            toId: usersId,
            routing: "elbow",
            stroke: "#3859ff",
            strokeWidth: 2,
            startArrowStyle: "crowfoot",
            endArrowStyle: "circle",
            lineStyle: "solid",
          },
        }),
      ];
    }

    return [
      makeWidget(ctx, {
        parent_frame_id: null,
        type: "db_table",
        x,
        y,
        width: 310,
        height: 230,
        z_index: z + 1,
        content: "items",
        style: {
          fill: "#ffffff",
          dbTableData: {
            tableName: "items",
            schemaName: "public",
            accentColor: "#3859ff",
            columns: [
              { id: generateUuid(), name: "id", dataType: "uuid", isPk: true, isNullable: false },
              { id: generateUuid(), name: "name", dataType: "text", isNullable: false },
              { id: generateUuid(), name: "status", dataType: "text", isNullable: false },
              { id: generateUuid(), name: "created_at", dataType: "timestamptz", isNullable: false },
            ],
          },
        },
      }),
    ];
  }

  // 17. LIVE KPI & EXTERNAL DATA CARDS (JSON API / GitHub Live / CSV)
  if (category === "kpi_card") {
    if (presetKey === "github_repo") {
      return [
        makeWidget(ctx, {
          parent_frame_id: null,
          type: "kpi_card",
          x,
          y,
          width: 320,
          height: 220,
          z_index: z + 1,
          content: "GitHub Repo Stars",
          style: {
            kpiData: {
              source: "github_repo",
              metricLabel: "GitHub Stars (vercel/next.js)",
              value: "130,000+",
              delta: "Live",
              deltaPositive: true,
              accentColor: "#1c1c1e",
              githubRepo: "vercel/next.js",
              githubMetric: "stargazers_count",
              sparkline: [118000, 121000, 124500, 127200, 130000],
              refreshIntervalSec: 0,
            },
          },
        }),
      ];
    }

    if (presetKey === "json_api") {
      return [
        makeWidget(ctx, {
          parent_frame_id: null,
          type: "kpi_card",
          x,
          y,
          width: 320,
          height: 220,
          z_index: z + 1,
          content: "Live JSON API KPI",
          style: {
            kpiData: {
              source: "json_api",
              metricLabel: "External API Metric",
              value: "—",
              delta: "HTTPS",
              deltaPositive: true,
              accentColor: "#4262ff",
              apiUrl: "https://api.github.com/repos/Virgarakha/memo",
              jsonPath: "stargazers_count",
              sparkline: [10, 14, 18, 22, 26],
              refreshIntervalSec: 60,
            },
          },
        }),
      ];
    }

    if (presetKey === "csv") {
      return [
        makeWidget(ctx, {
          parent_frame_id: null,
          type: "kpi_card",
          x,
          y,
          width: 320,
          height: 220,
          z_index: z + 1,
          content: "CSV Revenue Metric",
          style: {
            kpiData: {
              source: "csv",
              metricLabel: "Total Q1-Q4 Revenue",
              value: "72,000",
              prefix: "$",
              delta: "+24.2%",
              deltaPositive: true,
              accentColor: "#10b981",
              csvText:
                "Month,Revenue,Signups\nJan,12400,320\nFeb,15800,410\nMar,19200,530\nApr,24600,680",
              csvColumn: "Revenue",
              csvAgg: "sum",
              sparkline: [12400, 15800, 19200, 24600],
            },
          },
        }),
      ];
    }

    return [
      makeWidget(ctx, {
        parent_frame_id: null,
        type: "kpi_card",
        x,
        y,
        width: 320,
        height: 215,
        z_index: z + 1,
        content: "Executive KPI",
        style: {
          kpiData: {
            source: "manual",
            metricLabel: "Active Weekly Teams",
            value: "1,480",
            delta: "+18.4%",
            deltaPositive: true,
            accentColor: "#4262ff",
            sparkline: [840, 920, 1080, 1210, 1340, 1480],
          },
        },
      }),
    ];
  }

  return [];
}

/**
 * Smart "Create with Sidekicks" generator: turns any user prompt into a customized Format on the canvas.
 */
export function buildSidekicksGeneratedFormat(
  category: FormatCategoryKey,
  prompt: string,
  ctx: FormatBuildContext
): CanvasWidget[] {
  const cleanTopic = prompt.trim() || "Inisiatif Produk Baru";
  const segments = cleanTopic
    .split(/[,.;\n]+/)
    .map((s) => s.trim())
    .filter(Boolean);
  const mainTitle = segments[0].slice(0, 56);

  const items =
    segments.length >= 3
      ? segments.slice(0, 4)
      : [
          `Riset & Desain Kebutuhan: ${mainTitle}`,
          `Implementasi Fitur Inti: ${mainTitle}`,
          `Integrasi Data, Keamanan & Pengujian QA`,
          `Peluncuran & Evaluasi Metrik Pengguna`,
        ];

  if (category === "kanban") {
    return [
      makeWidget(ctx, {
        parent_frame_id: null,
        type: "kanban",
        x: ctx.originX,
        y: ctx.originY,
        width: 780,
        height: 390,
        z_index: ctx.baseZ + 1,
        content: `✨ ${mainTitle} — Kanban`,
        style: {
          kanbanData: {
            columns: [
              {
                id: "col-1",
                title: "To Do",
                color: "#e2e8f0",
                cards: items.slice(1).map((t, i) => ({
                  id: generateUuid(),
                  text: t,
                  tag: i === 0 ? "Core" : "Next",
                })),
              },
              {
                id: "col-2",
                title: "In Progress",
                color: "#bfdbfe",
                cards: [
                  {
                    id: generateUuid(),
                    text: items[0],
                    tag: "Active",
                  },
                ],
              },
              {
                id: "col-3",
                title: "Done",
                color: "#bbf7d0",
                cards: [
                  {
                    id: generateUuid(),
                    text: `Kickoff ruang lingkup ${mainTitle}`,
                    tag: "Kickoff",
                  },
                ],
              },
            ],
          },
        },
      }),
    ];
  }

  if (category === "timeline") {
    return [
      makeWidget(ctx, {
        parent_frame_id: null,
        type: "timeline",
        x: ctx.originX,
        y: ctx.originY,
        width: 740,
        height: 320,
        z_index: ctx.baseZ + 1,
        content: `✨ ${mainTitle} — Timeline`,
        style: {
          timelineData: {
            periods: ["Phase 1", "Phase 2", "Phase 3", "Phase 4", "Phase 5", "Launch"],
            bars: items.slice(0, 3).map((it, idx) => ({
              id: generateUuid(),
              lane: `Stream ${idx + 1}`,
              label: it,
              startCol: idx,
              span: 2 + (idx % 2),
              color: ["#818cf8", "#34d399", "#fbbf24"][idx % 3],
            })),
          },
        },
      }),
    ];
  }

  if (category === "matrix") {
    return [
      makeWidget(ctx, {
        parent_frame_id: null,
        type: "matrix",
        x: ctx.originX,
        y: ctx.originY,
        width: 640,
        height: 450,
        z_index: ctx.baseZ + 1,
        content: `✨ ${mainTitle} — Matrix`,
        style: {
          matrixData: {
            xAxisLabel: "Effort →",
            yAxisLabel: "Impact ↑",
            quadrants: [
              {
                id: "q1",
                title: "⚡ Quick Wins",
                color: "#dcfce7",
                items: [items[0]],
              },
              {
                id: "q2",
                title: "🏔️ Strategic Bets",
                color: "#e0e7ff",
                items: [items[1] || mainTitle],
              },
              {
                id: "q3",
                title: "🧩 Incremental",
                color: "#fef9c3",
                items: [items[2] || "Optimasi UX lanjutan"],
              },
              {
                id: "q4",
                title: "⏸️ Later",
                color: "#fee2e2",
                items: [items[3] || "Ekspansi fase berikutnya"],
              },
            ],
          },
        },
      }),
    ];
  }

  if (category === "doc") {
    return [
      makeWidget(ctx, {
        parent_frame_id: null,
        type: "doc",
        x: ctx.originX,
        y: ctx.originY,
        width: 520,
        height: 440,
        z_index: ctx.baseZ + 1,
        content: `✨ Brief: ${mainTitle}`,
        style: {
          docData: {
            subtitle: `Dihasilkan dengan Sidekicks oleh ${ctx.authorName}`,
            blocks: [
              {
                id: generateUuid(),
                kind: "heading",
                text: "Ringkasan Eksekutif",
              },
              {
                id: generateUuid(),
                kind: "paragraph",
                text: cleanTopic,
              },
              {
                id: generateUuid(),
                kind: "heading",
                text: "Rencana Aksi Utama",
              },
              ...items.map((it) => ({
                id: generateUuid(),
                kind: "todo" as const,
                text: it,
                checked: false,
              })),
            ],
          },
        },
      }),
    ];
  }

  if (category === "prototype") {
    return [
      makeWidget(ctx, {
        parent_frame_id: null,
        type: "prototype",
        x: ctx.originX,
        y: ctx.originY,
        width: 330,
        height: 520,
        z_index: ctx.baseZ + 1,
        content: `✨ Prototype: ${mainTitle}`,
        style: {
          prototypeData: {
            device: "mobile",
            appName: mainTitle.slice(0, 22),
            activeScreen: 0,
            screens: [
              {
                title: "Main Experience",
                hero: mainTitle,
                items: items.slice(0, 3),
                cta: "Lanjutkan Sekarang",
              },
              {
                title: "Confirmation",
                hero: "Siap Digunakan ✓",
                items: ["Status aktif", "Sinkronisasi otomatis", "Notifikasi aktif"],
                cta: "Selesai",
              },
            ],
          },
        },
      }),
    ];
  }

  // Default: Sidekicks Table
  return [
    makeWidget(ctx, {
      parent_frame_id: null,
      type: "table",
      x: ctx.originX,
      y: ctx.originY,
      width: 680,
      height: 310,
      z_index: ctx.baseZ + 1,
      content: `✨ ${mainTitle}`,
      style: {
        tableData: {
          columns: [
            { id: "c1", name: "Action Item", kind: "text" },
            { id: "c2", name: "Owner", kind: "owner" },
            { id: "c3", name: "Priority", kind: "priority" },
            { id: "c4", name: "Status", kind: "status" },
          ],
          rows: items.map((it, i) => ({
            id: generateUuid(),
            c1: it,
            c2: ctx.authorName,
            c3: i < 2 ? "High" : "Medium",
            c4: i === 0 ? "In Progress" : "Todo",
          })),
        },
      },
    }),
  ];
}

/**
 * Executes a `flow` node on the canvas: inspects connected upstream widgets (or board stickies)
 * and generates a live synthesized Table, Doc, or Prototype artifact right beside the Flow node!
 */
export function runFlowNodeSynthesis(
  flowWidget: CanvasWidget,
  allWidgets: CanvasWidget[],
  ctx: FormatBuildContext
): { updatedFlow: CanvasWidget; generatedArtifact: CanvasWidget } {
  // Gather upstream connected IDs
  const incomingSourceIds = new Set(
    allWidgets
      .filter(
        (w) => w.type === "connector" && w.style.toId === flowWidget.id && w.style.fromId
      )
      .map((w) => w.style.fromId!)
  );

  // Collect text from upstream frames' children, stickies, or tables
  const extractedLines: string[] = [];
  for (const w of allWidgets) {
    if (w.id === flowWidget.id || w.type === "connector" || w.type === "flow") {
      continue;
    }
    const isConnected =
      incomingSourceIds.size === 0 ||
      incomingSourceIds.has(w.id) ||
      (w.parent_frame_id !== null && incomingSourceIds.has(w.parent_frame_id));

    if (!isConnected) continue;

    if (w.type === "sticky" || w.type === "shape" || w.type === "text") {
      const txt = w.content.trim();
      if (txt) extractedLines.push(txt.replace(/\n+/g, " — "));
    } else if (w.type === "table" && w.style.tableData) {
      w.style.tableData.rows.forEach((r) => {
        const firstCol = w.style.tableData!.columns[0]?.id;
        if (firstCol && r[firstCol]) extractedLines.push(r[firstCol]);
      });
    }
  }

  const ideas =
    extractedLines.length > 0
      ? extractedLines.slice(0, 6)
      : [
          "Integrasi autentikasi cepat & aman",
          "Kolaborasi visual tim secara real-time",
          "Automasi pelaporan progres mingguan",
        ];

  const targetFmt = flowWidget.style.flowData?.targetFormat ?? "table";
  const outX = flowWidget.x;
  const outY = flowWidget.y + flowWidget.height + 44;

  let generatedStyle: WidgetStyle;
  let width = 660;
  let height = 290;
  let title = "⚡ Flow Output: Prioritized Table";

  if (targetFmt === "doc") {
    width = 520;
    height = 420;
    title = "⚡ Flow Output: Product Specification Doc";
    generatedStyle = {
      docData: {
        subtitle: `Disintesis otomatis dari ${ideas.length} input kanvas`,
        blocks: [
          {
            id: generateUuid(),
            kind: "heading",
            text: "1. Sintesis Kebutuhan Tim",
          },
          {
            id: generateUuid(),
            kind: "paragraph",
            text:
              flowWidget.style.flowData?.prompt ||
              "Dokumen ini dirangkum otomatis dari artefak hulu pada alur kerja kanvas.",
          },
          {
            id: generateUuid(),
            kind: "heading",
            text: "2. Scope & Deliverables",
          },
          ...ideas.map((idea) => ({
            id: generateUuid(),
            kind: "todo" as const,
            text: idea,
            checked: false,
          })),
        ],
      },
    };
  } else if (targetFmt === "prototype") {
    width = 330;
    height = 500;
    title = "⚡ Flow Output: Interactive Prototype";
    generatedStyle = {
      prototypeData: {
        device: "mobile",
        appName: "Flow Preview",
        activeScreen: 0,
        screens: [
          {
            title: "Generated UI",
            hero: ideas[0] || "Interactive Feature",
            items: ideas.slice(0, 3),
            cta: "Uji Alur Sekarang",
          },
        ],
      },
    };
  } else {
    generatedStyle = {
      tableData: {
        columns: [
          { id: "c1", name: "Synthesized Initiative", kind: "text" },
          { id: "c2", name: "Owner", kind: "owner" },
          { id: "c3", name: "Priority", kind: "priority" },
          { id: "c4", name: "Status", kind: "status" },
        ],
        rows: ideas.map((idea, idx) => ({
          id: generateUuid(),
          c1: idea,
          c2: ctx.authorName,
          c3: idx < 2 ? "High" : "Medium",
          c4: idx === 0 ? "In Progress" : "Todo",
        })),
      },
    };
  }

  const generatedArtifact = makeWidget(ctx, {
    parent_frame_id: null,
    type: targetFmt,
    x: outX,
    y: outY,
    width,
    height,
    z_index: ctx.baseZ + 1,
    content: title,
    style: generatedStyle,
  });

  const updatedFlow: CanvasWidget = {
    ...flowWidget,
    style: {
      ...flowWidget.style,
      flowData: {
        targetFormat: targetFmt,
        prompt:
          flowWidget.style.flowData?.prompt ??
          "Sintesis otomatis dari input kanvas",
        status: "done",
        lastSummary: `Berhasil memproses ${ideas.length} item (${new Date().toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" })})`,
      },
    },
  };

  return { updatedFlow, generatedArtifact };
}
