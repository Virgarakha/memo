import { type NextRequest } from "next/server";
import type {
  SelectedTargetMeta,
  SidekickCanvasDrop,
  SidekickPersonaId,
} from "@/lib/ai-sidekick";

interface IncomingHistoryItem {
  role: "user" | "assistant";
  content: string;
}

interface SidekickRequestBody {
  prompt?: string;
  persona?: SidekickPersonaId;
  boardContext?: string;
  externalAppContext?: string;
  selectedTargets?: SelectedTargetMeta[];
  history?: IncomingHistoryItem[];
  forcedFormat?: SidekickCanvasDrop["kind"] | null;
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

1. Jika user meminta mengisi teks, menambahkan biografi/penjelasan/tulisan, memasukkan konten ("masukkan ke sini", "tulis di sini", "di dalam teks/shape ini", "tambahkan bio..."), mengedit, memperbaiki, memperluas, meringkas ke objek tersebut, atau menerjemahkan objek yang sedang dipilih:
   -> JANGAN membuat widget "doc" baru atau objek terpisah!
   -> WAJIB gunakan "canvasDrop" dengan "kind": "update_selected", "autoInsert": true, dan isi "updates": [{ "targetId": "${selectedTargets[0].id}", "mode": "replace" | "append", "text": "Teks lengkap yang rapi..." }].
   -> Gunakan "mode": "replace" apabila isi lama objek masih kosong, berupa teks percobaan/placeholder (misal "apa aja yang bisa diketik disini", "Ketik teks...", "Label..."), atau user meminta mengisi/mengubah; gunakan "mode": "append" hanya jika objek sudah berisi konten nyata yang relevan dan user meminta melanjutkan/menambah di bawahnya.
   -> Jika objek terpilih bertipe "doc", kamu juga boleh mengisi field "doc" di dalam item "updates".
2. HANYA buat objek baru terpisah ("flowchart", "table", "kanban", "doc", "slides", "stickies", dll.) apabila user SECARA EKSPLISIT meminta dibuatkan komponen/diagram baru yang berbeda jenis (misalnya: "ubah teks ini menjadi diagram flowchart baru", "buatkan 3 slide presentasi dari teks ini", atau "buat tabel baru").`
      : "";

  return `${personaRole}
Tugasmu membantu user berdiskusi, merangkum isi board, mengedit langsung objek yang dipilih user di kanvas, melakukan brainstorming, dan menghasilkan objek visual ke kanvas board.${forcedRule}${selectionRule}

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
- Jika kind = "text" (membuat teks biasa baru di kanvas tanpa kotak Doc):
  tambahkan "textBlock": { "text": "Isi teks..." }
- Jika kind = "shape" (membuat 1 kotak shape baru berisi teks):
  tambahkan "shapeBlock": { "text": "Isi teks di dalam shape...", "variant": "rounded" | "pill" | "circle" | "diamond" }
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
  }.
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

/**
 * Guardrail: If the user currently selected a `text`, `shape`, or `sticky` widget
 * and did NOT explicitly request a separate structured component (e.g. flowchart, table, kanban, PRD/doc baru, slides),
 * convert an accidental `doc` / `text` / `shape` drop into an in-place `update_selected` on the selected widget!
 */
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
    const formattedLines: string[] = [];
    if (drop.doc.title) {
      formattedLines.push(drop.doc.title);
    }
    if (drop.doc.subtitle) {
      formattedLines.push(drop.doc.subtitle);
    }
    for (const blk of drop.doc.blocks) {
      if (blk.kind === "heading") {
        formattedLines.push(`\n${blk.text}`);
      } else if (blk.kind === "todo") {
        formattedLines.push(`• ${blk.text}`);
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

  const persona: SidekickPersonaId = body.persona || "copilot";
  const boardContext = (body.boardContext || "").slice(0, 14_000);
  const externalAppContext = (body.externalAppContext || "")
    .trim()
    .slice(0, 14_000);
  const selectedTargets = Array.isArray(body.selectedTargets)
    ? body.selectedTargets.slice(0, 12)
    : [];
  const history = Array.isArray(body.history) ? body.history.slice(-10) : [];

  const contents: Array<{
    role: "user" | "model";
    parts: Array<{ text: string }>;
  }> = [];

  for (const h of history) {
    if (!h.content?.trim()) continue;
    contents.push({
      role: h.role === "assistant" ? "model" : "user",
      parts: [{ text: h.content.slice(0, 3000) }],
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
      const normalizedDrop = normalizeDropForSelectedTarget(
        structured.canvasDrop,
        prompt,
        selectedTargets,
        body.forcedFormat
      );

      return Response.json({
        reply: structured.reply,
        followUpSuggestions: structured.followUpSuggestions,
        canvasDrop: normalizedDrop,
        model: data.modelVersion || modelName,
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
