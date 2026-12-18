import { generateUuid } from "@/lib/id";
import type { CanvasWidget } from "@/types/memo";

interface TopicRule {
  label: string;
  fill: string;
  stroke: string;
  stickyFill: string;
  keywords: RegExp;
}

const DOMAIN_TOPIC_RULES: TopicRule[] = [
  {
    label: "UX, UI & Desain Pengguna",
    fill: "#fdf4ff",
    stroke: "#d946ef",
    stickyFill: "#fae8ff",
    keywords:
      /\b(ui|ux|desain|design|wireframe|prototype|prototipe|layout|warna|font|user|pengguna|onboarding|mobile|tampilan|aksesibilitas|riset|interview|journey)\b/i,
  },
  {
    label: "Backend, Data & Arsitektur",
    fill: "#eff6ff",
    stroke: "#3b82f6",
    stickyFill: "#dbeafe",
    keywords:
      /\b(api|database|db|sql|postgres|supabase|auth|login|security|rls|server|cloud|backend|cache|redis|webhook|deploy|vercel|docker|schema|tabel|endpoint|latency|performa)\b/i,
  },
  {
    label: "AI, Otomasi & Integrasi",
    fill: "#f5f3ff",
    stroke: "#8b5cf6",
    stickyFill: "#ede9fe",
    keywords:
      /\b(ai|llm|gemini|openai|ollama|prompt|agent|sidekick|otomatis|otomasi|bot|vision|ocr|plugin|drive|notion|slack|integrasi|ml|prediksi|model)\b/i,
  },
  {
    label: "Bug, Risiko & Kendala",
    fill: "#fff1f2",
    stroke: "#f43f5e",
    stickyFill: "#ffe4e6",
    keywords:
      /\b(bug|error|gagal|lambat|crash|issue|masalah|risiko|kendala|blocker|fix|perbaiki|kurang|sulit|mahal|timeout|broken)\b/i,
  },
  {
    label: "Growth, Bisnis & Roadmap",
    fill: "#ecfdf5",
    stroke: "#10b981",
    stickyFill: "#d1fae5",
    keywords:
      /\b(kpi|target|launch|rilis|mvp|roadmap|q1|q2|q3|q4|sprint|marketing|komunitas|opensource|github|kontributor|adoption|growth|strategi|visibilitas|share)\b/i,
  },
];

const FALLBACK_FRAME_PALETTES = [
  { fill: "#fefce8", stroke: "#eab308" },
  { fill: "#f0fdf4", stroke: "#22c55e" },
  { fill: "#eff6ff", stroke: "#3b82f6" },
  { fill: "#fdf2f8", stroke: "#ec4899" },
];

const STOPWORDS = new Set([
  "dan",
  "yang",
  "untuk",
  "dari",
  "dengan",
  "pada",
  "dalam",
  "atau",
  "bisa",
  "agar",
  "lebih",
  "jadi",
  "saat",
  "akan",
  "sudah",
  "belum",
  "harus",
  "kita",
  "kami",
  "saya",
  "anda",
  "the",
  "and",
  "for",
  "with",
  "from",
  "into",
  "this",
  "that",
  "have",
  "need",
  "make",
  "buat",
  "tambah",
]);

function extractPrimaryKeyword(text: string): string | null {
  const tokens = text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/gi, " ")
    .split(/\s+/)
    .filter((w) => w.length >= 4 && !STOPWORDS.has(w));
  if (tokens.length === 0) return null;
  return tokens[0].charAt(0).toUpperCase() + tokens[0].slice(1);
}

/**
 * Clusters a list of sticky note widgets by semantic topic / keyword affinity,
 * creating clean auto-sized Topic Frames and arranging the stickies neatly inside each frame.
 */
export function clusterStickyWidgetsIntoFrames(params: {
  stickiesToCluster: CanvasWidget[];
  allWidgets: CanvasWidget[];
  boardId: string;
  userId: string | null;
  authorName: string;
}): {
  nextAllWidgets: CanvasWidget[];
  createdFrames: CanvasWidget[];
  updatedStickies: CanvasWidget[];
  clusterCount: number;
} | null {
  const stickies = params.stickiesToCluster.filter(
    (w) => w.type === "sticky" && !w.is_locked
  );
  if (stickies.length < 2) return null;

  const buckets = new Map<
    string,
    {
      label: string;
      fill: string;
      stroke: string;
      items: CanvasWidget[];
    }
  >();

  const unmatched: CanvasWidget[] = [];

  for (const st of stickies) {
    const content = (st.content || "").trim();
    const matchedRule = DOMAIN_TOPIC_RULES.find((r) => r.keywords.test(content));
    if (matchedRule) {
      const existing = buckets.get(matchedRule.label);
      if (existing) {
        existing.items.push(st);
      } else {
        buckets.set(matchedRule.label, {
          label: matchedRule.label,
          fill: matchedRule.fill,
          stroke: matchedRule.stroke,
          items: [st],
        });
      }
    } else {
      unmatched.push(st);
    }
  }

  // Group remaining stickies by shared keyword or sticky fill color
  if (unmatched.length > 0) {
    const kwFreq = new Map<string, number>();
    for (const st of unmatched) {
      const kw = extractPrimaryKeyword(st.content || "");
      if (kw) kwFreq.set(kw, (kwFreq.get(kw) ?? 0) + 1);
    }

    for (const st of unmatched) {
      const kw = extractPrimaryKeyword(st.content || "");
      const hasSharedKw = kw && (kwFreq.get(kw) ?? 0) >= 2;
      const key = hasSharedKw
        ? `Topik: ${kw}`
        : buckets.size === 0 && unmatched.length >= 4
          ? `Ide & Catatan #${(unmatched.indexOf(st) % 2) + 1}`
          : "Ide & Diskusi Umum";
      const pal =
        FALLBACK_FRAME_PALETTES[buckets.size % FALLBACK_FRAME_PALETTES.length];
      const existing = buckets.get(key);
      if (existing) {
        existing.items.push(st);
      } else {
        buckets.set(key, {
          label: key,
          fill: pal.fill,
          stroke: pal.stroke,
          items: [st],
        });
      }
    }
  }

  const groups = Array.from(buckets.values()).filter((g) => g.items.length > 0);
  if (groups.length === 0) return null;

  // Compute anchor origin from the bounding box of the selected stickies
  const startOriginX = Math.round(Math.min(...stickies.map((s) => s.x)));
  const startOriginY = Math.round(Math.min(...stickies.map((s) => s.y)));
  const maxExistingZ = params.allWidgets.reduce(
    (m, w) => Math.max(m, w.z_index),
    0
  );

  const createdFrames: CanvasWidget[] = [];
  const updatedStickyById = new Map<string, CanvasWidget>();

  const pad = 28;
  const headerTopPad = 36;
  const gap = 18;
  const frameGapX = 48;
  const frameGapY = 56;
  const maxFramesPerRow = Math.min(3, Math.max(2, groups.length));

  let cursorX = startOriginX;
  let cursorY = startOriginY;
  let rowMaxHeight = 0;

  groups.forEach((grp, gIdx) => {
    if (gIdx > 0 && gIdx % maxFramesPerRow === 0) {
      cursorX = startOriginX;
      cursorY += rowMaxHeight + frameGapY;
      rowMaxHeight = 0;
    }

    const cols = grp.items.length <= 2 ? grp.items.length : 2;
    const cellW = 210;
    const cellH = 190;
    const rowsCount = Math.ceil(grp.items.length / cols);

    const frameW = pad * 2 + cols * cellW + Math.max(0, cols - 1) * gap;
    const frameH =
      headerTopPad + pad + rowsCount * cellH + Math.max(0, rowsCount - 1) * gap;

    const frameId = generateUuid();
    const frameWidget: CanvasWidget = {
      id: frameId,
      board_id: params.boardId,
      parent_frame_id: null,
      type: "frame",
      x: cursorX,
      y: cursorY,
      width: Math.max(300, frameW),
      height: Math.max(250, frameH),
      rotation: 0,
      z_index: 1,
      content: `${grp.label} (${grp.items.length})`,
      style: {
        fill: grp.fill,
        stroke: grp.stroke,
        borderRadius: 18,
        framePadding: pad,
        autoHug: true,
      },
      is_locked: false,
      created_by: params.userId,
      author_name: params.authorName,
    };
    createdFrames.push(frameWidget);

    grp.items.forEach((st, idx) => {
      const c = idx % cols;
      const r = Math.floor(idx / cols);
      const nextSticky: CanvasWidget = {
        ...st,
        parent_frame_id: frameId,
        x: cursorX + pad + c * (cellW + gap),
        y: cursorY + headerTopPad + r * (cellH + gap),
        width: cellW,
        height: cellH,
        z_index: maxExistingZ + idx + 2,
      };
      updatedStickyById.set(st.id, nextSticky);
    });

    cursorX += frameWidget.width + frameGapX;
    rowMaxHeight = Math.max(rowMaxHeight, frameWidget.height);
  });

  const updatedStickies = Array.from(updatedStickyById.values());
  const nextAllWidgets = [
    ...createdFrames,
    ...params.allWidgets.map((w) => updatedStickyById.get(w.id) ?? w),
  ];

  return {
    nextAllWidgets,
    createdFrames,
    updatedStickies,
    clusterCount: createdFrames.length,
  };
}
