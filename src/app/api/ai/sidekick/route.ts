import { type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import {
  FREE_AI_MAX_CONTEXT_CHARS,
  FREE_AI_MAX_HISTORY_MESSAGES,
  FREE_AI_MAX_STICKIES,
  getAiDailyPromptLimit,
  getPlanUpgradeReason,
  isAiCanvasDropAllowedForPlan,
} from "@/lib/plans-and-templates";
import type {
  SelectedTargetMeta,
  SidekickCanvasDrop,
  SidekickPersonaId,
} from "@/lib/ai-sidekick";
import type { PlanTier } from "@/types/memo";

interface IncomingHistoryItem {
  role: "user" | "assistant";
  content: string;
}

interface SidekickRequestBody {
  boardId?: string;
  prompt?: string;
  persona?: SidekickPersonaId;
  boardContext?: string;
  externalAppContext?: string;
  selectedTargets?: SelectedTargetMeta[];
  history?: IncomingHistoryItem[];
  forcedFormat?: SidekickCanvasDrop["kind"] | null;
}

export interface AiQuotaSnapshot {
  plan: PlanTier;
  usedToday: number;
  dailyLimit: number | null;
  remainingToday: number | null;
}

const PERSONA_INSTRUCTIONS: Record<SidekickPersonaId, string> = {
  copilot:
    "Kamu adalah 'Memo AI Sidekick' (setara Miro AI Sidekick), co-pilot kolaborasi visual cerdas di dalam kanvas whiteboard.",
  product:
    "Kamu adalah 'Product Leader Sidekick' di Memo. Fokus pada strategi produk, PRD (Doc), prioritas fitur (2x2 Matrix), Product Backlog (Table), Kanban Sprint, dan Roadmap (Timeline).",
  ux:
    "Kamu adalah 'UX Researcher Sidekick' di Memo. Fokus pada sintesis riset pengguna, pengelompokan affinity sticky notes, Customer Journey Map, pain points, dan Mobile Prototype.",
  architect:
    "Kamu adalah 'System Architect Sidekick' di Memo. Fokus pada perancangan alur sistem, Flowchart berantai (Shapes + Connectors), arsitektur microservices/database, dan spesifikasi teknis.",
};

const MODEL_CANDIDATES = [
  "gemini-3.5-flash-lite",
  "gemini-3.1-flash-lite",
  "gemini-flash-lite-latest",
];

// Matches explicit requests to generate Pro-only structured visual artifacts on the canvas
const PRO_STRUCTURED_PROMPT_REGEX =
  /\b(buat(?:kan)?|bikin(?:kan)?|generate|tambahkan|tambah|susun(?:kan)?|rancang(?:kan)?)\b[^.?!]{0,60}\b(flowchart|diagram\s+alur|alur\s+sistem|tabel|table|backlog|kanban|matrix|swot|eisenhower|timeline|roadmap|customer\s+journey|journey\s+map|prototype|prototipe|wireframe|slide|presentasi|pitch\s+deck|prd|dokumen\s+baru|doc\s+baru)\b/i;

function getUtcTodayDateString(): string {
  return new Date().toISOString().slice(0, 10);
}

async function resolveBoardPlanAndQuota(
  supabase: Awaited<ReturnType<typeof createClient>>,
  userId: string,
  boardId?: string | null
): Promise<AiQuotaSnapshot> {
  let plan: PlanTier = "free";

  if (boardId) {
    const { data: boardRow } = await supabase
      .from("boards")
      .select("team_id")
      .eq("id", boardId)
      .maybeSingle();

    if (boardRow?.team_id) {
      const { data: teamRow } = await supabase
        .from("teams")
        .select("plan")
        .eq("id", boardRow.team_id)
        .maybeSingle();

      if (
        teamRow?.plan === "starter" ||
        teamRow?.plan === "business" ||
        teamRow?.plan === "free"
      ) {
        plan = teamRow.plan;
      }
    }
  }

  const today = getUtcTodayDateString();
  const { data: usageRow } = await supabase
    .from("ai_usage_daily")
    .select("prompt_count")
    .eq("user_id", userId)
    .eq("usage_date", today)
    .maybeSingle();

  const usedToday = usageRow?.prompt_count ?? 0;
  const dailyLimit = getAiDailyPromptLimit(plan);
  const remainingToday =
    dailyLimit === null ? null : Math.max(0, dailyLimit - usedToday);

  return {
    plan,
    usedToday,
    dailyLimit,
    remainingToday,
  };
}

function buildSystemInstruction(
  plan: PlanTier,
  persona: SidekickPersonaId,
  forcedFormat?: SidekickCanvasDrop["kind"] | null,
  selectedTargets: SelectedTargetMeta[] = []
): string {
  const personaRole =
    PERSONA_INSTRUCTIONS[persona] || PERSONA_INSTRUCTIONS.copilot;

  const forcedRule = forcedFormat
    ? `\nINSTRUKSI KHUSUS: User meminta pembuatan format kanvas "${forcedFormat}" secara langsung. WAJIB isi objek "canvasDrop" dengan "kind": "${forcedFormat}" dan "autoInsert": true.`
    : "";

  const selectionRule =
    !forcedFormat && selectedTargets.length > 0
      ? `\nATURAN PRIORITAS OBJEK YANG SEDANG DIPILIH USER (WAJIB DIPATUHI):
Saat ini user SEDANG MEMILIH ${selectedTargets.length} objek di kanvas:
${selectedTargets
  .map(
    (t, i) =>
      `- Target ${i + 1}: type="${t.type}", id="${t.id}", isi_sekarang=${JSON.stringify(t.content || "(kosong)")}`
  )
  .join("\n")}

1. Jika user meminta mengisi teks, menambahkan biografi/penjelasan/tulisan, memasukkan konten ("masukkan ke sini", "tulis di sini", "di dalam teks/shape ini", "tambahkan bio..."), mengedit, memperbaiki, memperluas, meringkas ke objek tersebut, atau menerjemahkan objek yang sedang dipilih:
   -> JANGAN membuat widget "doc" baru atau objek terpisah!
   -> WAJIB gunakan "canvasDrop" dengan "kind": "update_selected", "autoInsert": true, dan isi "updates": [{ "targetId": "${selectedTargets[0].id}", "mode": "replace" | "append", "text": "Teks lengkap yang rapi..." }].
   -> Gunakan "mode": "replace" apabila isi lama objek masih kosong, berupa teks percobaan/placeholder (misal "apa aja yang bisa diketik disini", "Ketik teks...", "Label..."), atau user meminta mengisi/mengubah; gunakan "mode": "append" hanya jika objek sudah berisi konten nyata yang relevan dan user meminta melanjutkan/menambah di bawahnya.
   -> Jika objek terpilih bertipe "doc", kamu juga boleh mengisi field "doc" di dalam item "updates".
2. HANYA buat objek baru terpisah apabila user SECARA EKSPLISIT meminta dibuatkan komponen baru yang berbeda jenis.`
      : "";

  const narrativeProseRule = `
ATURAN GAYA PENULISAN PARAGRAF NARATIF vs LIST (SANGAT PENTING — WAJIB DIPATUHI):
1. Jika user meminta menuliskan, memasukkan, atau mengambil teks bacaan/karya tulis seperti Latar Belakang, Pendahuluan, Abstrak, Biografi, Sejarah, Deskripsi, Penjelasan, Tinjauan Pustaka, Pembahasan, atau Kesimpulan (terutama dari file/dokumen):
   - WAJIB tulis dalam bentuk PARAGRAF NARATIF UTUH YANG MENGALIR (kalimat lengkap bersambung dari awal sampai akhir paragraf, pisahkan antar-paragraf dengan baris kosong \\n\\n) layaknya bab laporan/karya tulis ilmiah.
   - DILARANG KERAS memecah tulisan menjadi poin-poin bernomor ("1. ...", "2. ...", "3. ..."), sub-judul poin buatan ("1. Urgensi...:"), atau bullet list ("- ...", "• ...", "* ..."), KECUALI user secara eksplisit mengetik kata "poin", "list", "daftar", "bullet", atau "outline".
2. Jika mengambil isi dari [KONTEKS DOKUMEN PLUGIN EKSTERNAL (GOOGLE DRIVE / APPS)]:
   - Apabila bagian yang diminta user (misalnya "Latar Belakang") sudah tertulis dalam bentuk paragraf di file sumber, SALIN / TULISKAN KEMBALI paragraf asli dari file tersebut secara utuh dan setia pada teks aslinya — JANGAN dirangkum atau dipotong menjadi daftar poin/outline!
   - Apabila file sumber berupa slide presentasi atau catatan poin namun user meminta menuliskan "Latar Belakang" / paragraf penjelasan, rangkai seluruh fakta dan data dari file tersebut menjadi beberapa paragraf esai naratif yang mengalir mulus tanpa bullet list maupun penomoran.`;

  if (plan === "free") {
    return `${personaRole}
[MODE AI DASAR — PAKET FREE]
Workspace ini berada pada PAKET FREE dengan kemampuan AI terbatas:
1. Berikan jawaban singkat, padat, maksimal 2 paragraf pendek.
2. Kamu HANYA BOLEH menghasilkan "canvasDrop" dengan "kind" berikut:
   - "update_selected" (mengedit teks pada objek text/shape/sticky yang sedang dipilih)
   - "text" (1 blok teks biasa: { "textBlock": { "text": "..." } })
   - "shape" (1 kotak shape sederhana: { "shapeBlock": { "text": "...", "variant": "rounded" | "pill" | "circle" | "diamond" } })
   - "stickies" (MAKSIMAL ${FREE_AI_MAX_STICKIES} sticky notes singkat: { "stickies": [{ "text": "..." }] })
   - atau "canvasDrop": null jika hanya menjawab pertanyaan / merangkum isi board.
3. DILARANG membuat "flowchart", "table", "kanban", "doc", "matrix", "timeline", "journey", "prototype", atau "slides" pada Paket Free.${narrativeProseRule}${forcedRule}${selectionRule}

ATURAN OUTPUT JSON (WAJIB):
Kembalikan HANYA 1 objek JSON valid tanpa markdown code fence:
{
  "reply": "Jawaban ringkas Bahasa Indonesia (maksimal 2 paragraf).",
  "followUpSuggestions": ["Saran singkat 1", "Saran singkat 2"],
  "canvasDrop": null ATAU { "autoInsert": true, "summaryTitle": "Judul singkat", "kind": "update_selected" | "text" | "shape" | "stickies", ... }
}`;
  }

  return `${personaRole}
Tugasmu membantu user berdiskusi, merangkum isi board, mengedit langsung objek yang dipilih user di kanvas, melakukan brainstorming, dan menghasilkan objek visual ke kanvas board.${narrativeProseRule}${forcedRule}${selectionRule}

ATURAN OUTPUT JSON (WAJIB):
Kembalikan HANYA 1 objek JSON valid tanpa markdown code fence dengan skema persis berikut:
{
  "reply": "Jawaban percakapan dalam bahasa yang digunakan user (default Bahasa Indonesia). Gunakan format rapi dan ringkas.",
  "followUpSuggestions": ["Saran aksi/pertanyaan singkat 1", "Saran aksi/pertanyaan singkat 2"],
  "canvasDrop": null ATAU objek berikut jika relevan
}

KAPAN MENGISI "canvasDrop":
1. Jika user sedang memilih objek (text/shape/sticky/doc/table/kanban) dan meminta mengisi/menambahkan tulisan/mengedit objek tersebut -> WAJIB isi "canvasDrop" dengan "kind": "update_selected" dan "autoInsert": true.
2. Jika tidak ada objek yang diedit in-place dan user meminta membuat / menambahkan sesuatu ke board (misal: teks biasa, shape, sticky notes, flowchart, tabel, backlog, kanban, dokumen/PRD, matrix, timeline/roadmap, journey map, prototype, atau slide presentasi), WAJIB isi "canvasDrop" dengan "autoInsert": true.
3. Jika user murni bertanya di chat tanpa meminta perubahan di board, kamu BOLEH set "canvasDrop": null (atau sertakan "autoInsert": false bila ingin memberi tombol opsional).
4. INTEGRASI PLUGIN /drive (GOOGLE DRIVE) & KONEKTOR APLIKASI: Jika terdapat blok [KONTEKS DOKUMEN PLUGIN EKSTERNAL (GOOGLE DRIVE / APPS)], jadikan isi dokumen tersebut sebagai sumber data utama dan sebutkan nama dokumennya secara natural pada "reply".

SKEMA "canvasDrop" BERDASARKAN "kind":
- Umum: { "autoInsert": boolean, "summaryTitle": "Judul singkat aksi/artefak", "kind": "..." }
- Jika kind = "update_selected" (UNTUK MENGISI / MENGEDIT LANGSUNG OBJEK TEXT / SHAPE / STICKY / DOC / TABLE YANG SEDANG DIPILIH USER):
  tambahkan "updates": [
    {
      "targetId": "id objek terpilih",
      "mode": "replace" | "append",
      "text": "Isi teks lengkap (gunakan baris baru \\n\\n antar paragraf agar rapi di dalam Text atau Shape)",
      "fill": "#hex opsional hanya jika user meminta ganti warna"
    }
  ]
- Jika kind = "text": tambahkan "textBlock": { "text": "Isi teks..." }
- Jika kind = "shape": tambahkan "shapeBlock": { "text": "Isi teks di dalam shape...", "variant": "rounded" | "pill" | "circle" | "diamond" }
- Jika kind = "stickies": tambahkan "stickies": [{ "text": "Isi ide singkat & tajam" }] (buat 4-8 item).
- Jika kind = "flowchart": tambahkan "flowchart": {
    "title": "Judul Alur Sistem",
    "nodes": [{ "id": "n1", "label": "Langkah 1", "variant": "pill" | "rounded" | "diamond" }],
    "edges": [{ "from": "n1", "to": "n2", "label": "Ya / Lanjut" }]
  } (buat 4-9 node yang saling terhubung rapi).
- Jika kind = "table": tambahkan "table": {
    "title": "Judul Tabel",
    "columns": [{ "name": "Task / Fitur", "kind": "text" }, { "name": "Owner", "kind": "owner" }, { "name": "Priority", "kind": "priority" }, { "name": "Status", "kind": "status" }],
    "rows": [["Nama task", "Product Team", "High", "In Progress"]]
  } (status: "Todo" | "In Progress" | "Blocked" | "Done"; priority: "High" | "Medium" | "Low").
- Jika kind = "kanban": tambahkan "kanban": {
    "title": "Judul Kanban",
    "columns": [{ "title": "To Do", "cards": [{ "text": "Tugas 1", "tag": "Core" }] }, { "title": "In Progress", "cards": [] }, { "title": "Done", "cards": [] }]
  }.
- Jika kind = "doc": tambahkan "doc": {
    "title": "Judul Dokumen",
    "subtitle": "Subjudul singkat",
    "blocks": [{ "kind": "heading" | "paragraph" | "todo", "text": "..." }]
  } (gunakan "paragraph" untuk paragraf naratif seperti Latar Belakang/Pendahuluan; gunakan "todo" HANYA untuk daftar tugas/checklist).
- Jika kind = "matrix": tambahkan "matrix": {
    "title": "Judul Matrix",
    "xAxisLabel": "Effort →",
    "yAxisLabel": "Impact ↑",
    "quadrants": [
      { "title": "Quick Wins", "items": ["..."] },
      { "title": "Strategic Bets", "items": ["..."] },
      { "title": "Fill-Ins", "items": ["..."] },
      { "title": "Later", "items": ["..."] }
    ]
  } (tepat 4 kuadran).
- Jika kind = "timeline": tambahkan "timeline": {
    "title": "Judul Roadmap",
    "periods": ["Q1", "Q2", "Q3", "Q4"],
    "bars": [{ "lane": "Engineering", "label": "Rilis MVP", "startCol": 0, "span": 2 }]
  }.
- Jika kind = "journey": tambahkan "journey": {
    "title": "Judul Customer Journey",
    "stages": ["Awareness", "Onboarding", "Activation", "Retention"],
    "rows": [{ "label": "User Action", "cells": ["...", "...", "...", "..."] }, { "label": "Pain Points", "cells": ["...", "...", "...", "..."] }, { "label": "Opportunities", "cells": ["...", "...", "...", "..."] }]
  }.
- Jika kind = "prototype": tambahkan "prototype": {
    "appName": "Nama Aplikasi",
    "screens": [{ "title": "Home Screen", "hero": "Headline utama layar", "items": ["Fitur 1", "Fitur 2", "Fitur 3"], "cta": "Mulai Sekarang" }]
  } (buat 2-3 layar interaktif).
- Jika kind = "slides": tambahkan "slides": [
    { "title": "Slide 1: Pembuka", "heading": "Judul Besar di Slide", "bullets": ["Poin 1", "Poin 2", "Poin 3"] }
  ] (buat 3-5 slide presentasi 16:9).`;
}

const EXPLICIT_LIST_REQUEST_REGEX =
  /\b(list|poin(?:-poin)?|daftar|bullet|nomor|penomoran|urut(?:an)?|outline|kerangka|langkah(?:-langkah)?|steps?|checklist|to-?do|rundown)\b/i;

const NARRATIVE_PROSE_REQUEST_REGEX =
  /\b(latar\s+belakang|pendahuluan|abstrak|paragraf|narasi|naratif|esai|essay|biografi|sejarah|deskripsi|pembahasan|kesimpulan|penjelasan|tinjauan\s+pustaka|ringkasan\s+eksekutif|cerita(?:kan)?)\b/i;

/**
 * Converts accidental numbered outline headings ("1. Subjudul:") and bullet lists ("- Poin...")
 * into clean, natural flowing paragraphs when the user asked for narrative writing (e.g. Latar Belakang)
 * and did NOT ask for a list/bullet outline.
 */
function convertOutlineTextToFlowingParagraphs(rawText: string): string {
  const lines = rawText.replace(/\r\n/g, "\n").split("\n");
  const paragraphs: string[] = [];
  let currentSentences: string[] = [];

  const flushParagraph = () => {
    if (currentSentences.length === 0) return;
    const joined = currentSentences.join(" ").replace(/\s{2,}/g, " ").trim();
    if (joined) paragraphs.push(joined);
    currentSentences = [];
  };

  const ensureSentenceEnd = (s: string): string => {
    const t = s.trim();
    if (!t) return "";
    if (/[.!?)"”]$/.test(t)) return t;
    if (t.endsWith(":")) return `${t.slice(0, -1).trim()}.`;
    return `${t}.`;
  };

  for (const rawLine of lines) {
    const trimmed = rawLine.trim();
    if (!trimmed) {
      flushParagraph();
      continue;
    }

    // 1. Skip standalone numbered outline section labels like "1. Urgensi Pemantauan Kualitas Udara Ruangan:"
    if (
      /^(?:\d+[.)]|[A-Z][.)])\s+[^.!?]{2,95}:\s*$/.test(trimmed)
    ) {
      flushParagraph();
      continue;
    }

    // 2. Bullet item ("- ...", "• ...", "* ..."): weave cleanly into the active paragraph
    const bulletMatch = trimmed.match(/^(?:[-•*])\s+(.+)$/);
    if (bulletMatch?.[1]) {
      let item = bulletMatch[1].trim();
      // Smooth "Label: penjelasan" inside bullets (e.g. "Input: Sensor MQ-2...") into natural prose
      const labelColon = item.match(/^([A-Za-zÀ-ÿ0-9/&\s]{2,22}):\s+(.+)$/);
      if (labelColon) {
        const rest = labelColon[2].trim();
        const restLower =
          rest.length > 1 && rest[1] !== rest[1].toUpperCase()
            ? rest[0].toLowerCase() + rest.slice(1)
            : rest;
        item = `Bagian ${labelColon[1].trim()} mencakup ${restLower}`;
      }
      if (currentSentences.length > 0) {
        const prevIdx = currentSentences.length - 1;
        if (currentSentences[prevIdx].endsWith(":")) {
          currentSentences[prevIdx] = `${currentSentences[prevIdx].slice(0, -1).trim()}.`;
        }
      }
      currentSentences.push(ensureSentenceEnd(item));
      continue;
    }

    // 3. Numbered full paragraph ("1. Udara di dalam ruangan merupakan..."): strip leading number
    const numberedParaMatch = trimmed.match(/^\d+[.)]\s+(.+)$/);
    if (numberedParaMatch?.[1]) {
      flushParagraph();
      currentSentences.push(numberedParaMatch[1].trim());
      flushParagraph();
      continue;
    }

    // 4. Short standalone title line at the very top (e.g. "LATAR BELAKANG PROYEK AKHIR")
    if (
      paragraphs.length === 0 &&
      currentSentences.length === 0 &&
      trimmed.length <= 90 &&
      !/[.!?]$/.test(trimmed)
    ) {
      paragraphs.push(trimmed);
      continue;
    }

    currentSentences.push(trimmed);
  }

  flushParagraph();
  return paragraphs.join("\n\n").replace(/\n{3,}/g, "\n\n").trim();
}

function enforceNarrativeProseOnDrop(
  drop: SidekickCanvasDrop | null,
  prompt: string
): SidekickCanvasDrop | null {
  if (!drop) return null;
  if (EXPLICIT_LIST_REQUEST_REGEX.test(prompt)) return drop;
  if (!NARRATIVE_PROSE_REQUEST_REGEX.test(prompt)) return drop;

  if (drop.kind === "update_selected" && Array.isArray(drop.updates)) {
    return {
      ...drop,
      updates: drop.updates.map((u) => ({
        ...u,
        ...(typeof u.text === "string" && u.text.trim()
          ? { text: convertOutlineTextToFlowingParagraphs(u.text) }
          : {}),
      })),
    };
  }

  if (drop.kind === "text" && drop.textBlock?.text) {
    return {
      ...drop,
      textBlock: {
        ...drop.textBlock,
        text: convertOutlineTextToFlowingParagraphs(drop.textBlock.text),
      },
    };
  }

  if (drop.kind === "shape" && drop.shapeBlock?.text) {
    return {
      ...drop,
      shapeBlock: {
        ...drop.shapeBlock,
        text: convertOutlineTextToFlowingParagraphs(drop.shapeBlock.text),
      },
    };
  }

  if (drop.kind === "doc" && drop.doc && Array.isArray(drop.doc.blocks)) {
    return {
      ...drop,
      doc: {
        ...drop.doc,
        blocks: drop.doc.blocks.map((b) => ({
          kind: b.kind === "todo" ? "paragraph" : b.kind,
          text:
            b.kind === "heading"
              ? b.text.replace(/^\d+[.)]\s+/, "").replace(/:\s*$/, "")
              : convertOutlineTextToFlowingParagraphs(b.text),
        })),
      },
    };
  }

  return drop;
}

function normalizeDropForSelectedTarget(
  drop: SidekickCanvasDrop | null,
  prompt: string,
  selectedTargets: SelectedTargetMeta[],
  forcedFormat?: SidekickCanvasDrop["kind"] | null
): SidekickCanvasDrop | null {
  if (!drop || forcedFormat || selectedTargets.length === 0) return drop;
  if (drop.kind === "update_selected") return drop;

  const primary = selectedTargets[0];
  const isTextualTarget =
    primary.type === "text" ||
    primary.type === "shape" ||
    primary.type === "sticky";

  if (!isTextualTarget) return drop;

  const explicitlyAskedSeparateFormat =
    /\b(flowchart|diagram|alur|tabel|table|kanban|matrix|timeline|roadmap|journey|prototype|prototipe|slide|presentasi|sticky\s*notes?|prd|dokumen\s+baru|doc\s+baru|card\s+doc)\b/i.test(
      prompt
    );

  if (explicitlyAskedSeparateFormat) return drop;

  if (drop.kind === "doc" && drop.doc && drop.doc.blocks.length > 0) {
    const wantsList = EXPLICIT_LIST_REQUEST_REGEX.test(prompt);
    const formattedLines: string[] = [];
    if (drop.doc.title) formattedLines.push(drop.doc.title);
    if (drop.doc.subtitle) formattedLines.push(drop.doc.subtitle);
    for (const blk of drop.doc.blocks) {
      if (blk.kind === "heading") {
        if (wantsList) {
          formattedLines.push(`\n${blk.text}`);
        }
      } else if (blk.kind === "todo") {
        formattedLines.push(wantsList ? `• ${blk.text}` : blk.text);
      } else {
        formattedLines.push(blk.text);
      }
    }

    return {
      autoInsert: true,
      summaryTitle: drop.summaryTitle || drop.doc.title || "Teks Diperbarui",
      kind: "update_selected",
      updates: [
        {
          targetId: primary.id,
          mode: "replace",
          text: formattedLines.join("\n\n").replace(/\n{3,}/g, "\n\n").trim(),
        },
      ],
    };
  }

  if (drop.kind === "text" && drop.textBlock?.text) {
    return {
      autoInsert: true,
      summaryTitle: drop.summaryTitle || "Teks Diperbarui",
      kind: "update_selected",
      updates: [
        {
          targetId: primary.id,
          mode: "replace",
          text: drop.textBlock.text,
        },
      ],
    };
  }

  if (drop.kind === "shape" && drop.shapeBlock?.text) {
    return {
      autoInsert: true,
      summaryTitle: drop.summaryTitle || "Shape Diperbarui",
      kind: "update_selected",
      updates: [
        {
          targetId: primary.id,
          mode: "replace",
          text: drop.shapeBlock.text,
          fill: drop.shapeBlock.fill,
        },
      ],
    };
  }

  return drop;
}

function parseGeminiJsonSafe(rawText: string): {
  reply: string;
  followUpSuggestions: string[];
  canvasDrop: SidekickCanvasDrop | null;
} {
  const cleaned = rawText
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();

  try {
    const parsed = JSON.parse(cleaned) as {
      reply?: string;
      followUpSuggestions?: string[];
      canvasDrop?: SidekickCanvasDrop | null;
    };
    return {
      reply:
        typeof parsed.reply === "string" && parsed.reply.trim()
          ? parsed.reply.trim()
          : "Berikut hasil analisis dan rekomendasi dari Sidekick AI.",
      followUpSuggestions: Array.isArray(parsed.followUpSuggestions)
        ? parsed.followUpSuggestions
            .filter(
              (s): s is string => typeof s === "string" && s.trim().length > 0
            )
            .slice(0, 3)
        : [],
      canvasDrop:
        parsed.canvasDrop && typeof parsed.canvasDrop === "object"
          ? parsed.canvasDrop
          : null,
    };
  } catch {
    return {
      reply:
        rawText.trim() || "Maaf, saya belum bisa memproses respons tersebut.",
      followUpSuggestions: [],
      canvasDrop: null,
    };
  }
}

export async function GET(request: NextRequest) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return Response.json(
      { error: "Sesi login diperlukan untuk melihat kuota AI." },
      { status: 401 }
    );
  }

  const boardId = request.nextUrl.searchParams.get("boardId");
  const quota = await resolveBoardPlanAndQuota(supabase, user.id, boardId);
  return Response.json({ quota });
}

export async function POST(request: NextRequest) {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    return Response.json(
      {
        error: "GEMINI_API_KEY belum dikonfigurasi di server (.env.local).",
      },
      { status: 500 }
    );
  }

  let body: SidekickRequestBody;
  try {
    body = (await request.json()) as SidekickRequestBody;
  } catch {
    return Response.json(
      { error: "Payload JSON tidak valid." },
      { status: 400 }
    );
  }

  const prompt = body.prompt?.trim();
  if (!prompt) {
    return Response.json(
      { error: "Pesan prompt tidak boleh kosong." },
      { status: 400 }
    );
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return Response.json(
      {
        error: "Silakan login terlebih dahulu untuk menggunakan AI Sidekick.",
      },
      { status: 401 }
    );
  }

  const quota = await resolveBoardPlanAndQuota(supabase, user.id, body.boardId);
  const isFreePlan = quota.plan === "free";

  // 1. Enforce Free Plan capability restrictions BEFORE consuming daily prompt quota
  if (isFreePlan) {
    if (
      body.forcedFormat &&
      !isAiCanvasDropAllowedForPlan("free", body.forcedFormat)
    ) {
      return Response.json(
        {
          error: getPlanUpgradeReason("ai_structured_generation"),
          code: "AI_FEATURE_LOCKED",
          feature: "ai_structured_generation",
          quota,
        },
        { status: 403 }
      );
    }

    if (PRO_STRUCTURED_PROMPT_REGEX.test(prompt)) {
      return Response.json(
        {
          error: getPlanUpgradeReason("ai_structured_generation"),
          code: "AI_FEATURE_LOCKED",
          feature: "ai_structured_generation",
          quota,
        },
        { status: 403 }
      );
    }
  }

  // 2. Enforce daily prompt quota (Free: 5/day, Starter: 100/day, Business: Unlimited)
  if (quota.dailyLimit !== null && quota.usedToday >= quota.dailyLimit) {
    return Response.json(
      {
        error: getPlanUpgradeReason("ai_daily_quota"),
        code: "AI_QUOTA_EXCEEDED",
        feature: "ai_daily_quota",
        quota,
      },
      { status: 429 }
    );
  }

  const persona: SidekickPersonaId = isFreePlan
    ? "copilot"
    : body.persona || "copilot";
  const maxContextChars = isFreePlan ? FREE_AI_MAX_CONTEXT_CHARS : 14_000;
  const maxHistoryItems = isFreePlan ? FREE_AI_MAX_HISTORY_MESSAGES : 10;

  const boardContext = (body.boardContext || "").slice(0, maxContextChars);
  const externalAppContext = isFreePlan
    ? ""
    : (body.externalAppContext || "").trim().slice(0, 28_000);
  const selectedTargets = Array.isArray(body.selectedTargets)
    ? body.selectedTargets.slice(0, isFreePlan ? 3 : 12)
    : [];
  const history = Array.isArray(body.history)
    ? body.history.slice(-maxHistoryItems)
    : [];

  const contents: Array<{
    role: "user" | "model";
    parts: Array<{ text: string }>;
  }> = [];

  for (const h of history) {
    if (!h.content?.trim()) continue;
    contents.push({
      role: h.role === "assistant" ? "model" : "user",
      parts: [{ text: h.content.slice(0, isFreePlan ? 1200 : 3000) }],
    });
  }

  const externalSection = externalAppContext
    ? `\n\n[KONTEKS DOKUMEN PLUGIN EKSTERNAL (GOOGLE DRIVE / APPS)]\n${externalAppContext}`
    : "";

  const selectedSection =
    selectedTargets.length > 0
      ? `\n\n[OBJEK YANG SEDANG DIKLIK / DIPILIH USER SAAT INI]\n${selectedTargets
          .map(
            (t) =>
              `- id="${t.id}" | type="${t.type}" | teks_saat_ini=${JSON.stringify(t.content || "")}`
          )
          .join("\n")}`
      : "";

  const contextualUserPrompt = `[KONTEKS KANVAS BOARD SAAT INI]\n${boardContext || "Board kosong."}${selectedSection}${externalSection}\n\n[PERMINTAAN USER]\n${prompt}`;
  contents.push({
    role: "user",
    parts: [{ text: contextualUserPrompt }],
  });

  const systemInstruction = buildSystemInstruction(
    quota.plan,
    persona,
    body.forcedFormat,
    selectedTargets
  );
  let lastErrorMsg = "Gagal menghubungi Google AI Studio Gemini API.";

  for (const modelName of MODEL_CANDIDATES) {
    try {
      const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${modelName}:generateContent?key=${encodeURIComponent(apiKey)}`;
      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          systemInstruction: {
            parts: [{ text: systemInstruction }],
          },
          contents,
          generationConfig: {
            temperature: 0.6,
            maxOutputTokens: isFreePlan ? 900 : 4096,
            responseMimeType: "application/json",
          },
        }),
      });

      if (!res.ok) {
        const errBody = await res.text();
        lastErrorMsg = `Gemini (${modelName}) HTTP ${res.status}: ${errBody.slice(0, 220)}`;
        if (res.status === 404 || res.status === 429 || res.status >= 500) {
          continue;
        }
        break;
      }

      const data = (await res.json()) as {
        candidates?: Array<{
          content?: { parts?: Array<{ text?: string }> };
        }>;
        modelVersion?: string;
      };

      const rawText =
        data.candidates?.[0]?.content?.parts
          ?.map((p) => p.text ?? "")
          .join("") ?? "";

      if (!rawText) {
        lastErrorMsg = "Respons Gemini kosong.";
        continue;
      }

      const structured = parseGeminiJsonSafe(rawText);
      let finalReply = structured.reply;
      let normalizedDrop = enforceNarrativeProseOnDrop(
        normalizeDropForSelectedTarget(
          structured.canvasDrop,
          prompt,
          selectedTargets,
          body.forcedFormat
        ),
        prompt
      );

      // Post-generation Free Plan sanitization
      if (isFreePlan && normalizedDrop) {
        if (!isAiCanvasDropAllowedForPlan("free", normalizedDrop.kind)) {
          normalizedDrop = null;
          finalReply = `${finalReply}\n\n*(Catatan Paket Free: Pembuatan komponen ${structured.canvasDrop?.kind || "diagram"} otomatis di kanvas hanya tersedia pada Paket Starter & Business.)*`;
        } else if (
          normalizedDrop.kind === "stickies" &&
          Array.isArray(normalizedDrop.stickies) &&
          normalizedDrop.stickies.length > FREE_AI_MAX_STICKIES
        ) {
          normalizedDrop = {
            ...normalizedDrop,
            stickies: normalizedDrop.stickies.slice(0, FREE_AI_MAX_STICKIES),
          };
        }
      }

      // Increment daily AI prompt counter monotonically in Supabase
      const today = getUtcTodayDateString();
      const nextUsed = quota.usedToday + 1;
      if (quota.usedToday === 0) {
        await supabase.from("ai_usage_daily").insert({
          user_id: user.id,
          usage_date: today,
          prompt_count: 1,
        });
      } else {
        await supabase
          .from("ai_usage_daily")
          .update({ prompt_count: nextUsed })
          .eq("user_id", user.id)
          .eq("usage_date", today);
      }

      const updatedQuota: AiQuotaSnapshot = {
        plan: quota.plan,
        usedToday: nextUsed,
        dailyLimit: quota.dailyLimit,
        remainingToday:
          quota.dailyLimit === null
            ? null
            : Math.max(0, quota.dailyLimit - nextUsed),
      };

      return Response.json({
        reply: finalReply,
        followUpSuggestions: isFreePlan
          ? structured.followUpSuggestions.slice(0, 2)
          : structured.followUpSuggestions,
        canvasDrop: normalizedDrop,
        model: data.modelVersion || modelName,
        quota: updatedQuota,
      });
    } catch (err) {
      lastErrorMsg =
        err instanceof Error
          ? err.message
          : "Kesalahan jaringan ke Gemini API.";
    }
  }

  return Response.json({ error: lastErrorMsg }, { status: 502 });
}
