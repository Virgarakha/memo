import { type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import type {
  SelectedTargetMeta,
  SidekickCanvasDrop,
  SidekickPersonaId,
} from "@/lib/ai-sidekick";
import type { AiProviderId } from "@/lib/ai-provider-settings";
import type { PlanTier } from "@/types/memo";

interface IncomingHistoryItem {
  role: "user" | "assistant";
  content: string;
}

interface IncomingProviderConfig {
  provider?: AiProviderId;
  apiKey?: string;
  model?: string;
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
  providerConfig?: IncomingProviderConfig | null;
  imageAttachment?: {
    mimeType: string;
    base64Data: string;
    name?: string;
  } | null;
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

function createUnlimitedQuotaSnapshot(): AiQuotaSnapshot {
  return {
    plan: "business",
    usedToday: 0,
    dailyLimit: null,
    remainingToday: null,
  };
}

function buildSystemInstruction(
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

1. Jika salah satu objek terpilih bertipe "diagram" (kartu Diagram kosong maupun sudah berisi) dan user meminta membuatkan/menggambar flowchart, diagram alur, arsitektur, atau proses:
   -> WAJIB gunakan "canvasDrop" dengan "kind": "flowchart", "autoInsert": true, dan isi "flowchart": { "title": "Judul Flowchart...", "nodes": [...], "edges": [...] } (buat 6-11 langkah lengkap dengan terminator "pill", proses "rounded", dan keputusan/validasi "diamond" beserta label panah Ya/Tidak dan loop jika relevan).
   -> Sebutkan secara natural pada "reply" bahwa diagram sudah digambar di dalam kartu Diagram yang sedang dipilih user.
2. Jika user meminta mengisi teks, menambahkan biografi/penjelasan/tulisan, memasukkan konten ("masukkan ke sini", "tulis di sini", "di dalam teks/shape ini", "tambahkan bio..."), mengedit, memperbaiki, memperluas, meringkas ke objek selain "diagram", atau menerjemahkan objek yang sedang dipilih:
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
  let cleaned = rawText
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();

  if (!cleaned.startsWith("{")) {
    const firstBrace = cleaned.indexOf("{");
    const lastBrace = cleaned.lastIndexOf("}");
    if (firstBrace !== -1 && lastBrace > firstBrace) {
      cleaned = cleaned.slice(firstBrace, lastBrace + 1);
    }
  }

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

export async function GET() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return Response.json(
      { error: "Sesi login diperlukan." },
      { status: 401 }
    );
  }

  return Response.json({ quota: createUnlimitedQuotaSnapshot() });
}

export async function POST(request: NextRequest) {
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

  const providerId: AiProviderId =
    body.providerConfig?.provider === "gemini" ||
    body.providerConfig?.provider === "openai" ||
    body.providerConfig?.provider === "openrouter"
      ? body.providerConfig.provider
      : "server_default";

  const customApiKey = body.providerConfig?.apiKey?.trim() || "";
  const customModel = body.providerConfig?.model?.trim() || "";

  const geminiApiKey =
    providerId === "gemini" && customApiKey
      ? customApiKey
      : process.env.GEMINI_API_KEY?.trim() || "";

  if (
    (providerId === "server_default" || providerId === "gemini") &&
    !geminiApiKey
  ) {
    return Response.json(
      {
        error:
          "API Key Gemini belum tersedia. Buka menu ⋮ → Pengaturan AI Provider (BYOK) untuk memasukkan API Key Anda sendiri.",
      },
      { status: 400 }
    );
  }

  if (
    (providerId === "openai" || providerId === "openrouter") &&
    !customApiKey
  ) {
    return Response.json(
      {
        error: `API Key untuk ${providerId === "openai" ? "OpenAI" : "OpenRouter"} belum diisi di Pengaturan AI Provider (BYOK).`,
      },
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

  const persona: SidekickPersonaId = body.persona || "copilot";
  const boardContext = (body.boardContext || "").slice(0, 14_000);
  const externalAppContext = (body.externalAppContext || "").trim().slice(0, 28_000);
  const selectedTargets = Array.isArray(body.selectedTargets)
    ? body.selectedTargets.slice(0, 12)
    : [];
  const history = Array.isArray(body.history)
    ? body.history.slice(-10)
    : [];

  const contents: Array<{
    role: "user" | "model";
    parts: Array<
      | { text: string }
      | { inline_data: { mime_type: string; data: string } }
    >;
  }> = [];

  for (const h of history) {
    if (!h.content?.trim()) continue;
    contents.push({
      role: h.role === "assistant" ? "model" : "user",
      parts: [{ text: h.content.slice(0, 3000) }],
    });
  }

  let validVisionImage: {
    mimeType: string;
    base64Data: string;
    name: string;
  } | null = null;
  if (
    body.imageAttachment &&
    typeof body.imageAttachment.base64Data === "string" &&
    typeof body.imageAttachment.mimeType === "string"
  ) {
    const mime = body.imageAttachment.mimeType.toLowerCase().trim();
    const allowedMimes = ["image/jpeg", "image/png", "image/webp"];
    const strippedBase64 = body.imageAttachment.base64Data
      .replace(/^data:image\/[a-z0-9.+-]+;base64,/i, "")
      .trim();
    if (
      allowedMimes.includes(mime) &&
      strippedBase64.length > 32 &&
      strippedBase64.length <= 4_500_000
    ) {
      validVisionImage = {
        mimeType: mime,
        base64Data: strippedBase64,
        name: (body.imageAttachment.name || "gambar.jpg").slice(0, 80),
      };
    }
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

  const visionInstructionSection = validVisionImage
    ? `\n\n[INSTRUKSI MULTIMODAL VISION — GAMBAR TERLAMPIR: "${validVisionImage.name}"]\nAnalisis secara teliti seluruh teks, catatan tulisan tangan, sticky notes, tabel, struktur diagram alur (flowchart), slide, atau sketsa wireframe UI pada gambar yang dilampirkan. Jika user meminta mengonversi/mengekstrak gambar ke kanvas (atau meminta merapikan foto papan tulis/screenshot), WAJIB hasilkan "canvasDrop" ("autoInsert": true) dengan "kind" yang paling cocok dengan isi visual gambar ("flowchart", "stickies", "table", "kanban", "slides", "prototype", atau "doc").`
    : "";

  const contextualUserPrompt = `[KONTEKS KANVAS BOARD SAAT INI]\n${boardContext || "Board kosong."}${selectedSection}${externalSection}${visionInstructionSection}\n\n[PERMINTAAN USER]\n${prompt}`;
  contents.push({
    role: "user",
    parts: validVisionImage
      ? [
          {
            inline_data: {
              mime_type: validVisionImage.mimeType,
              data: validVisionImage.base64Data,
            },
          },
          { text: contextualUserPrompt },
        ]
      : [{ text: contextualUserPrompt }],
  });

  const systemInstruction = buildSystemInstruction(
    persona,
    body.forcedFormat,
    selectedTargets
  );

  // OpenAI & OpenRouter BYOK Execution Path
  if (providerId === "openai" || providerId === "openrouter") {
    const endpoint =
      providerId === "openai"
        ? "https://api.openai.com/v1/chat/completions"
        : "https://openrouter.ai/api/v1/chat/completions";
    const targetModel =
      customModel ||
      (providerId === "openai" ? "gpt-4o-mini" : "google/gemini-2.5-flash");

    type OpenAiMessageContent =
      | string
      | Array<
          | { type: "text"; text: string }
          | { type: "image_url"; image_url: { url: string } }
        >;

    const oaiMessages: Array<{
      role: "system" | "user" | "assistant";
      content: OpenAiMessageContent;
    }> = [{ role: "system", content: systemInstruction }];

    for (const h of history) {
      if (!h.content?.trim()) continue;
      oaiMessages.push({
        role: h.role === "assistant" ? "assistant" : "user",
        content: h.content.slice(0, 3000),
      });
    }

    oaiMessages.push({
      role: "user",
      content: validVisionImage
        ? [
            {
              type: "image_url",
              image_url: {
                url: `data:${validVisionImage.mimeType};base64,${validVisionImage.base64Data}`,
              },
            },
            { type: "text", text: contextualUserPrompt },
          ]
        : contextualUserPrompt,
    });

    try {
      const headers: Record<string, string> = {
        "Content-Type": "application/json",
        Authorization: `Bearer ${customApiKey}`,
      };
      if (providerId === "openrouter") {
        headers["HTTP-Referer"] = "https://github.com/Virgarakha/memo";
        headers["X-Title"] = "Memo Open-Source Workspace";
      }

      const res = await fetch(endpoint, {
        method: "POST",
        headers,
        body: JSON.stringify({
          model: targetModel,
          messages: oaiMessages,
          temperature: 0.6,
          max_tokens: 4096,
        }),
      });

      if (!res.ok) {
        const errBody = await res.text();
        return Response.json(
          {
            error: `${providerId === "openai" ? "OpenAI" : "OpenRouter"} (${targetModel}) HTTP ${res.status}: ${errBody.slice(0, 220)}`,
          },
          { status: 502 }
        );
      }

      const oaiData = (await res.json()) as {
        choices?: Array<{ message?: { content?: string } }>;
        model?: string;
      };
      const rawText = oaiData.choices?.[0]?.message?.content?.trim() ?? "";
      if (!rawText) {
        return Response.json(
          { error: "Respons model kosong." },
          { status: 502 }
        );
      }

      const structured = parseGeminiJsonSafe(rawText);
      const normalizedDrop = enforceNarrativeProseOnDrop(
        normalizeDropForSelectedTarget(
          structured.canvasDrop,
          prompt,
          selectedTargets,
          body.forcedFormat
        ),
        prompt
      );

      return Response.json({
        reply: structured.reply,
        followUpSuggestions: structured.followUpSuggestions,
        canvasDrop: normalizedDrop,
        model: oaiData.model || targetModel,
        quota: createUnlimitedQuotaSnapshot(),
      });
    } catch (err) {
      return Response.json(
        {
          error:
            err instanceof Error
              ? err.message
              : "Gagal menghubungi provider AI BYOK.",
        },
        { status: 502 }
      );
    }
  }

  let lastErrorMsg = "Gagal menghubungi Google AI Studio Gemini API.";
  const candidateModels = customModel
    ? [customModel, ...MODEL_CANDIDATES.filter((m) => m !== customModel)]
    : MODEL_CANDIDATES;

  for (const modelName of candidateModels) {
    try {
      const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${modelName}:generateContent?key=${encodeURIComponent(geminiApiKey)}`;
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
            maxOutputTokens: 4096,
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
      const normalizedDrop = enforceNarrativeProseOnDrop(
        normalizeDropForSelectedTarget(
          structured.canvasDrop,
          prompt,
          selectedTargets,
          body.forcedFormat
        ),
        prompt
      );

      return Response.json({
        reply: structured.reply,
        followUpSuggestions: structured.followUpSuggestions,
        canvasDrop: normalizedDrop,
        model: data.modelVersion || modelName,
        quota: createUnlimitedQuotaSnapshot(),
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
